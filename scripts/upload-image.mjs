import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, statSync } from "node:fs";
import {
  copyFile,
  mkdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import sharp from "sharp";
import {
  BODY_WIDTHS,
  buildManagedImageUrl,
  fitDimensions,
  isValidAssetId,
  LIGHTBOX_MAX_WIDTH,
  loadImageMetadataStrict,
  MAX_IMAGE_DIMENSION,
  METADATA_RELATIVE_PATH,
} from "../src/lib/images/imageMetadata.ts";

const ROOT_DIR = resolve(import.meta.dirname, "..");
const METADATA_PATH = resolve(ROOT_DIR, METADATA_RELATIVE_PATH);
const SUPPORTED_EXTS = new Set([
  ".avif",
  ".gif",
  ".heic",
  ".heif",
  ".jpeg",
  ".jpg",
  ".png",
  ".svg",
  ".webp",
]);
const NETWORK_ERROR_RE =
  /timed out|connection refused|unreachable|could not resolve|no route to host/i;
const AUTH_ERROR_RE =
  /permission denied|host key verification failed|too many authentication failures|publickey|authentication failed|no more authentication methods|connection closed by authenticating user|disconnected from authenticating user|remote host identification has changed|load key|unprotected private key/i;
const UNSAFE_SVG_RE =
  /<script\b|<foreignobject\b|\son[a-z]+\s*=|javascript\s*:/i;
const LOSSLESS_WEBP_MAX_PIXELS = 4_000_000;
const MAX_MANIFEST_DIMENSION = 100_000;

function loadLocalEnv() {
  const envPath = resolve(ROOT_DIR, ".env.local");
  if (existsSync(envPath)) {
    process.loadEnvFile(envPath);
  }
}

function getConfig() {
  loadLocalEnv();
  const localDir = resolve(
    process.env.MEDIA_LOCAL_DIR?.trim() ||
      resolve(ROOT_DIR, "..", "img.sylvan.me"),
  );
  return {
    localDir,
    originalsDir: join(localDir, "originals"),
    distDir: join(localDir, "dist"),
    sshUser: process.env.MEDIA_SSH_USER?.trim() || "",
    sshPort: process.env.MEDIA_SSH_PORT?.trim() || "22",
    sshHost: process.env.MEDIA_SSH_HOST?.trim() || "",
    sshFallbackHost: process.env.MEDIA_SSH_FALLBACK_HOST?.trim() || "",
    sshKey: process.env.MEDIA_SSH_KEY?.trim() || "",
    remoteDir: (
      process.env.MEDIA_REMOTE_DIR?.trim() || "/srv/img.sylvan.me"
    ).replace(/\/+$/, ""),
    rcloneRemote: (process.env.MEDIA_RCLONE_REMOTE?.trim() || "").replace(
      /\/+$/,
      "",
    ),
  };
}

function printHelp() {
  console.error(`Usage: pnpm img [options] [file ...]

When no file is passed on Windows, reads an image or copied image file(s) from the clipboard.

Options:
  --name <slug>       Optional ASCII slug prefix (defaults to filename or "img")
  --date <YYYY-MM>    Override YYYY/MM directory (defaults to current month)
  --photo             Force photo encoding profile (max lightbox width ${LIGHTBOX_MAX_WIDTH.photo}px)
  --ui                Force UI/screenshot profile (4:4:4 AVIF, max lightbox width ${LIGHTBOX_MAX_WIDTH.ui}px)
  --max-width <px>    Override lightbox max width (0 = keep original width up to ${MAX_IMAGE_DIMENSION}px)
  --alt <text>        Alt text used with --markdown
  --markdown          Print Markdown "![alt](url)" instead of bare URL to stdout
  --no-upload         Skip SSH upload to VPS (still writes originals/, dist/, and manifest)
  --no-r2             Skip optional rclone copy of originals to R2
  --force             Re-encode and re-upload even if content hash already exists
  --rebuild           Rebuild all entries in image-metadata.json from originals/
  --only <id>         With --rebuild, rebuild only one asset ID
  -h, --help          Show this help message`);
}

function parseArgs(argv) {
  const opts = {
    files: [],
    name: undefined,
    date: undefined,
    kind: undefined,
    maxWidth: undefined,
    alt: "",
    markdown: false,
    noUpload: false,
    noR2: false,
    force: false,
    rebuild: false,
    only: undefined,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg) continue;
    if (arg === "--") {
      opts.files.push(...argv.slice(i + 1));
      break;
    }
    switch (arg) {
      case "-h":
      case "--help":
        opts.help = true;
        break;
      case "--photo":
        opts.kind = "photo";
        break;
      case "--ui":
        opts.kind = "ui";
        break;
      case "--markdown":
        opts.markdown = true;
        break;
      case "--no-upload":
        opts.noUpload = true;
        break;
      case "--no-r2":
        opts.noR2 = true;
        break;
      case "--force":
        opts.force = true;
        break;
      case "--rebuild":
        opts.rebuild = true;
        break;
      case "--name":
        opts.name = argv[++i];
        if (!opts.name) throw new Error("--name requires a value");
        break;
      case "--date":
        opts.date = argv[++i];
        if (!opts.date || !/^\d{4}-(?:0[1-9]|1[0-2])$/.test(opts.date)) {
          throw new Error("--date must match YYYY-MM (month 01-12)");
        }
        break;
      case "--max-width": {
        const raw = argv[++i];
        if (!raw || !/^\d+$/.test(raw)) {
          throw new Error("--max-width must be a non-negative integer");
        }
        opts.maxWidth = Number(raw);
        break;
      }
      case "--alt":
        if (i + 1 >= argv.length) {
          throw new Error("--alt requires a value");
        }
        opts.alt = argv[++i] ?? "";
        break;
      case "--only":
        opts.only = argv[++i];
        if (!opts.only) throw new Error("--only requires an asset ID");
        break;
      default:
        if (arg.startsWith("-")) {
          throw new Error(`Unknown option: ${arg}`);
        }
        opts.files.push(arg);
        break;
    }
  }
  if (opts.only && !opts.rebuild) {
    throw new Error("--only can only be used together with --rebuild");
  }
  return opts;
}

function escapeMarkdownAlt(alt) {
  return alt.replace(/[\r\n]+/g, " ").replaceAll("]", "\\]");
}

function sameLocalPath(a, b) {
  return process.platform === "win32"
    ? a.toLowerCase() === b.toLowerCase()
    : a === b;
}

function assertUploadConfig(config) {
  if (!config.sshHost || !config.sshUser) {
    throw new Error(
      "MEDIA_SSH_HOST and MEDIA_SSH_USER must be set in .env.local (see .env.example), or pass --no-upload.",
    );
  }
  if (!/^\d+$/.test(config.sshPort)) {
    throw new Error(`Invalid MEDIA_SSH_PORT: "${config.sshPort}"`);
  }
  const port = Number(config.sshPort);
  if (port < 1 || port > 65535) {
    throw new Error(`MEDIA_SSH_PORT out of range (1-65535): ${port}`);
  }
}

function normalizeSlug(raw) {
  const cleaned = raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return cleaned || "img";
}

function currentYearMonth() {
  const now = new Date();
  const y = String(now.getFullYear());
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return [y, m];
}

function readWindowsClipboard(tempPngPath) {
  const escaped = tempPngPath.replaceAll("'", "''");
  const ps = [
    "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)",
    "Add-Type -AssemblyName System.Windows.Forms",
    "Add-Type -AssemblyName System.Drawing",
    "if ([System.Windows.Forms.Clipboard]::ContainsFileDropList()) {",
    "  foreach ($f in [System.Windows.Forms.Clipboard]::GetFileDropList()) {",
    "    Write-Output ('FILE:' + $f)",
    "  }",
    "} elseif ([System.Windows.Forms.Clipboard]::ContainsImage()) {",
    "  $img = [System.Windows.Forms.Clipboard]::GetImage()",
    "  if ($null -eq $img) { throw 'Clipboard returned empty image' }",
    "  try {",
    `    $img.Save('${escaped}', [System.Drawing.Imaging.ImageFormat]::Png)`,
    "  } finally {",
    "    $img.Dispose()",
    "  }",
    `  Write-Output 'IMAGE:${escaped}'`,
    "}",
  ].join("; ");

  const output = execFileSync(
    "powershell.exe",
    ["-NoProfile", "-STA", "-Command", ps],
    { encoding: "utf8" },
  ).trim();

  if (!output) return { paths: [], cleanup: [] };

  const paths = [];
  const cleanup = [];
  for (const line of output.split(/\r?\n/)) {
    if (line.startsWith("FILE:")) {
      paths.push(line.slice(5).trim());
    } else if (line.startsWith("IMAGE:")) {
      const p = line.slice(6).trim();
      paths.push(p);
      cleanup.push(p);
    }
  }
  return { paths, cleanup };
}

function findExistingByHash(manifest, hash8) {
  const suffix = `-${hash8}`;
  for (const [id, entry] of Object.entries(manifest)) {
    if (id.endsWith(suffix)) return { id, entry };
  }
  return null;
}

function detectKind(ext, override) {
  if (ext === ".svg") return "svg";
  if (ext === ".gif") return "gif";
  if (override) return override;
  return ext === ".png" ? "ui" : "photo";
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function encodeFromResized(resized, format, kind, isLightbox, pixels) {
  if (format === "avif") {
    // Note: sharp/libheif AVIF quality runs on a tighter scale than WebP/JPEG (default 50 ≈ JPEG 82).
    const options =
      kind === "ui"
        ? { quality: 68, effort: 6, chromaSubsampling: "4:4:4" }
        : { quality: 60, effort: 6 };
    const { data, info } = await resized
      .clone()
      .avif(options)
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  }

  if (kind === "ui") {
    const lossy = await resized
      .clone()
      .webp({
        quality: isLightbox ? 92 : 90,
        alphaQuality: 100,
        smartSubsample: true,
        effort: 5,
      })
      .toBuffer({ resolveWithObject: true });
    if (pixels <= LOSSLESS_WEBP_MAX_PIXELS) {
      const lossless = await resized
        .clone()
        .webp({ lossless: true, effort: 5 })
        .toBuffer({ resolveWithObject: true });
      if (lossless.data.length <= lossy.data.length) {
        return {
          data: lossless.data,
          width: lossless.info.width,
          height: lossless.info.height,
        };
      }
    }
    return {
      data: lossy.data,
      width: lossy.info.width,
      height: lossy.info.height,
    };
  }

  const { data, info } = await resized
    .clone()
    .webp({ quality: isLightbox ? 86 : 82, effort: 5 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

async function replaceDirSafely(stageDir, outDir) {
  if (!existsSync(outDir)) {
    await rename(stageDir, outDir);
    return;
  }
  const backupDir = `${outDir}.old-${process.pid}-${randomBytes(4).toString("hex")}`;
  await rename(outDir, backupDir);
  try {
    await rename(stageDir, outDir);
  } catch (error) {
    try {
      await rename(backupDir, outDir);
    } catch {}
    throw error;
  }
  await rm(backupDir, { recursive: true, force: true });
}

async function generateVariants({
  bytes,
  id,
  originalRel,
  kind,
  maxWidthOverride,
  distDir,
}) {
  const outDir = join(distDir, ...id.split("/"));
  const stageDir = `${outDir}.stage-${process.pid}`;
  await rm(stageDir, { recursive: true, force: true });
  await mkdir(stageDir, { recursive: true });

  const sizesSummary = [];

  try {
    if (kind === "svg" || kind === "gif") {
      if (kind === "svg") {
        const svgText = bytes.toString("utf8");
        if (UNSAFE_SVG_RE.test(svgText)) {
          throw new Error(
            `Refusing SVG with potentially unsafe markup (${originalRel}).`,
          );
        }
      }
      const meta = await sharp(bytes, { animated: false }).metadata();
      if (meta.format !== kind) {
        throw new Error(
          `File ${originalRel} has extension for ${kind}, but decoded format is "${meta.format ?? "unknown"}".`,
        );
      }
      const width = meta.width ?? 0;
      const height = meta.pageHeight ?? meta.height ?? 0;
      if (!width || !height) {
        throw new Error(`Could not determine dimensions for ${originalRel}`);
      }
      if (width > MAX_MANIFEST_DIMENSION || height > MAX_MANIFEST_DIMENSION) {
        throw new Error(
          `Dimensions ${width}x${height} exceed ${MAX_MANIFEST_DIMENSION}px limit (${originalRel}).`,
        );
      }
      if (kind === "gif" && bytes.length > 2 * 1024 * 1024) {
        console.error(
          `[img] hint: ${id} is ${formatKb(bytes.length)} GIF; consider MP4/WebM <video> for better performance.`,
        );
      }
      const fileName = kind === "svg" ? "image.svg" : "image.gif";
      await writeFile(join(stageDir, fileName), bytes);
      sizesSummary.push(`${fileName} (${formatKb(bytes.length)})`);

      await replaceDirSafely(stageDir, outDir);

      const entry = {
        kind,
        width,
        height,
        default: fileName,
        original: originalRel,
        variants: [],
        ...(kind === "gif"
          ? { lightbox: { file: fileName, width, height, format: "gif" } }
          : {}),
      };
      return { entry, outDir, sizesSummary };
    }

    const rawMeta = await sharp(bytes).metadata();
    const swaps =
      typeof rawMeta.orientation === "number" &&
      rawMeta.orientation >= 5 &&
      rawMeta.orientation <= 8;
    const origW = (swaps ? rawMeta.height : rawMeta.width) ?? 0;
    const origH = (swaps ? rawMeta.width : rawMeta.height) ?? 0;
    if (!origW || !origH) {
      throw new Error(`Could not determine dimensions for ${originalRel}`);
    }

    if (rawMeta.hasAlpha) {
      console.error(
        `[img] note: ${id} contains transparency (alpha channel); preview in dark mode to ensure legibility.`,
      );
    }

    const clampedOrig = fitDimensions(
      origW,
      origH,
      MAX_IMAGE_DIMENSION,
      MAX_IMAGE_DIMENSION,
    );
    const effectiveMaxW =
      maxWidthOverride !== undefined && maxWidthOverride > 0
        ? Math.min(clampedOrig.width, maxWidthOverride)
        : clampedOrig.width;
    const bodyWidths = [];
    for (const candidate of BODY_WIDTHS) {
      if (candidate < effectiveMaxW) {
        bodyWidths.push(candidate);
      }
    }
    const largestBreakpoint = BODY_WIDTHS[BODY_WIDTHS.length - 1];
    const maxBodyTarget =
      largestBreakpoint !== undefined && effectiveMaxW > largestBreakpoint
        ? largestBreakpoint
        : effectiveMaxW;
    if (!bodyWidths.includes(maxBodyTarget)) {
      bodyWidths.push(maxBodyTarget);
    }

    const lightboxCap =
      maxWidthOverride === 0
        ? MAX_IMAGE_DIMENSION
        : (maxWidthOverride ?? LIGHTBOX_MAX_WIDTH[kind]);
    const lightboxDims = fitDimensions(
      origW,
      origH,
      lightboxCap,
      MAX_IMAGE_DIMENSION,
    );

    const variants = [];
    const seenVariantKeys = new Set();
    let defaultWebpVariant;

    for (const bw of bodyWidths) {
      const resized = sharp(bytes).rotate().toColorspace("srgb").resize({
        width: bw,
        height: MAX_IMAGE_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      });
      for (const format of ["avif", "webp"]) {
        const encoded = await encodeFromResized(
          resized,
          format,
          kind,
          false,
          bw * Math.round((bw * origH) / origW),
        );
        const key = `${format}:${encoded.width}`;
        if (seenVariantKeys.has(key)) continue;
        seenVariantKeys.add(key);
        const fileName = `w${encoded.width}.${format}`;
        await writeFile(join(stageDir, fileName), encoded.data);
        sizesSummary.push(`${fileName} (${formatKb(encoded.data.length)})`);
        const variant = {
          file: fileName,
          width: encoded.width,
          height: encoded.height,
          format,
        };
        variants.push(variant);
        if (
          format === "webp" &&
          (!defaultWebpVariant || encoded.width > defaultWebpVariant.width)
        ) {
          defaultWebpVariant = variant;
        }
      }
    }

    let lightboxVariant = defaultWebpVariant;
    const needsSeparateFull =
      defaultWebpVariant !== undefined &&
      lightboxDims.width > defaultWebpVariant.width;
    if (needsSeparateFull) {
      const resized = sharp(bytes).rotate().toColorspace("srgb").resize({
        width: lightboxDims.width,
        height: MAX_IMAGE_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      });
      const encoded = await encodeFromResized(
        resized,
        "webp",
        kind,
        true,
        lightboxDims.width * lightboxDims.height,
      );
      const fileName = "full.webp";
      await writeFile(join(stageDir, fileName), encoded.data);
      sizesSummary.push(`${fileName} (${formatKb(encoded.data.length)})`);
      lightboxVariant = {
        file: fileName,
        width: encoded.width,
        height: encoded.height,
        format: "webp",
      };
    }

    if (!defaultWebpVariant || !lightboxVariant) {
      throw new Error(`Failed to construct default WebP variant for ${id}`);
    }

    await replaceDirSafely(stageDir, outDir);

    const entry = {
      kind,
      width: clampedOrig.width,
      height: clampedOrig.height,
      default: defaultWebpVariant.file,
      original: originalRel,
      variants,
      lightbox: lightboxVariant,
    };
    return { entry, outDir, sizesSummary };
  } catch (error) {
    await rm(stageDir, { recursive: true, force: true });
    throw error;
  }
}

function shellQuote(value) {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function pushViaSshHost(localAssetDir, id, host, config) {
  return new Promise((resolvePromise, rejectPromise) => {
    const parts = id.split("/");
    const ym = `${parts[0]}/${parts[1]}`;
    const leaf = parts[2];
    if (!leaf) {
      rejectPromise(new Error(`Invalid asset ID: ${id}`));
      return;
    }

    const remoteParent = `${config.remoteDir}/${ym}`;
    const remoteFinal = `${remoteParent}/${leaf}`;
    const remoteCmd = [
      "set -eu",
      "umask 022",
      `mkdir -m 755 -p ${shellQuote(remoteParent)}`,
      `tmp=${shellQuote(`${remoteParent}/.${leaf}.tmp-`)}$$`,
      `old=${shellQuote(`${remoteParent}/.${leaf}.old-`)}$$`,
      'cleanup() { rm -rf "$tmp"; if [ -e "$old" ] && [ ! -e ' +
        shellQuote(remoteFinal) +
        ' ]; then mv "$old" ' +
        shellQuote(remoteFinal) +
        ' || true; fi; rm -rf "$old"; }',
      "trap cleanup EXIT",
      'mkdir -m 755 -p "$tmp"',
      'tar -xf - -C "$tmp" --strip-components=1',
      'chmod 755 "$tmp"',
      'chmod 644 "$tmp"/*',
      `if [ -e ${shellQuote(remoteFinal)} ]; then mv ${shellQuote(remoteFinal)} "$old"; fi`,
      `mv "$tmp" ${shellQuote(remoteFinal)}`,
      'rm -rf "$old"',
      "trap - EXIT",
    ].join("; ");

    const sshArgs = [
      "-T",
      "-p",
      config.sshPort,
      "-o",
      "BatchMode=yes",
      "-o",
      "ConnectTimeout=6",
      "-o",
      "StrictHostKeyChecking=yes",
      "-o",
      "PreferredAuthentications=publickey",
      ...(config.sshKey
        ? ["-i", config.sshKey, "-o", "IdentitiesOnly=yes"]
        : []),
      "--",
      `${config.sshUser}@${host}`,
      remoteCmd,
    ];

    const tarProc = spawn(
      "tar",
      [
        "--format=ustar",
        "-C",
        dirname(localAssetDir),
        "-cf",
        "-",
        basename(localAssetDir),
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const sshProc = spawn("ssh", sshArgs, {
      stdio: ["pipe", "ignore", "pipe"],
    });

    let settled = false;
    const settle = (err) => {
      if (settled) return;
      settled = true;
      if (err) rejectPromise(err);
      else resolvePromise();
    };
    const killSibling = (proc) => {
      if (!proc.killed) {
        try {
          proc.kill();
        } catch {}
      }
    };

    let stderr = "";
    tarProc.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    sshProc.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    sshProc.stdin.on("error", () => {});
    tarProc.stdout.on("error", () => {});

    tarProc.on("error", (err) => {
      killSibling(sshProc);
      settle(err);
    });
    sshProc.on("error", (err) => {
      killSibling(tarProc);
      settle(err);
    });

    tarProc.stdout.pipe(sshProc.stdin);

    let tarCode = null;
    let sshCode = null;
    const maybeFinish = () => {
      if (tarCode === null || sshCode === null) return;
      if (tarCode === 0 && sshCode === 0) {
        settle();
      } else {
        const err = new Error(
          `SSH upload to ${host} failed (tar=${tarCode}, ssh=${sshCode}): ${stderr.trim()}`,
        );
        err.stderr = stderr;
        settle(err);
      }
    };
    tarProc.on("close", (code) => {
      tarCode = code ?? 1;
      if (tarCode !== 0 && sshCode === null) {
        sshProc.stdin.destroy();
        killSibling(sshProc);
      }
      maybeFinish();
    });
    sshProc.on("close", (code) => {
      sshCode = code ?? 1;
      if (sshCode !== 0 && tarCode === null) {
        killSibling(tarProc);
      }
      maybeFinish();
    });
  });
}

let activeSshHost = "";
let warnedMissingSshKey = false;

async function uploadToVps(localAssetDir, id, config) {
  if (!config.sshKey && !warnedMissingSshKey) {
    console.error(
      "[img] warning: MEDIA_SSH_KEY is unset; set it with IdentitiesOnly=yes in .env.local to avoid trying multiple SSH agent keys (Fail2ban).",
    );
    warnedMissingSshKey = true;
  }
  const targetHost = activeSshHost || config.sshHost;
  try {
    await pushViaSshHost(localAssetDir, id, targetHost, config);
    activeSshHost = targetHost;
    console.error(
      `[img] uploaded ${id} -> ${targetHost}:${config.remoteDir}/${id}/`,
    );
  } catch (error) {
    const stderr = String(error?.stderr ?? error?.message ?? "");
    const isAuthFailure = AUTH_ERROR_RE.test(stderr);
    const isNetworkFailure = NETWORK_ERROR_RE.test(stderr);
    if (
      targetHost === config.sshHost &&
      config.sshFallbackHost &&
      config.sshFallbackHost !== config.sshHost &&
      isNetworkFailure &&
      !isAuthFailure
    ) {
      console.error(
        `[img] primary ${config.sshHost} unreachable, falling back once to ${config.sshFallbackHost}...`,
      );
      await pushViaSshHost(localAssetDir, id, config.sshFallbackHost, config);
      activeSshHost = config.sshFallbackHost;
      console.error(
        `[img] uploaded ${id} -> ${config.sshFallbackHost}:${config.remoteDir}/${id}/`,
      );
      return;
    }
    if (isAuthFailure) {
      console.error(
        "[img] SSH authentication/host-key failed; NOT retrying to protect against Fail2ban.",
      );
    }
    throw error;
  }
}

let warnedMissingRclone = false;
function syncOriginalToR2(localOriginalPath, originalRel, config) {
  if (!config.rcloneRemote) {
    if (!warnedMissingRclone) {
      console.error(
        "[img] note: MEDIA_RCLONE_REMOTE is not set; original saved locally only.",
      );
      warnedMissingRclone = true;
    }
    return;
  }
  const destDir = `${config.rcloneRemote}/${dirname(originalRel).replaceAll("\\", "/")}`;
  try {
    execFileSync("rclone", ["copy", localOriginalPath, destDir], {
      stdio: ["ignore", "ignore", "pipe"],
      encoding: "utf8",
    });
    console.error(
      `[img] backed up original -> ${destDir}/${basename(originalRel)}`,
    );
  } catch (error) {
    const detail =
      error?.stderr?.toString().trim() || error?.message || String(error);
    console.error(
      `[img] warning: R2 backup failed (original is safe locally): ${detail}`,
    );
  }
}

async function saveManifest(manifest) {
  const ordered = Object.fromEntries(
    Object.entries(manifest).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
  await mkdir(dirname(METADATA_PATH), { recursive: true });
  const tmpPath = `${METADATA_PATH}.tmp-${process.pid}-${randomBytes(4).toString("hex")}`;
  await writeFile(tmpPath, `${JSON.stringify(ordered, null, 2)}\n`, "utf8");
  await rename(tmpPath, METADATA_PATH);
}

async function runRebuild(opts, config, manifest) {
  const entries = Object.entries(manifest).filter(([id]) =>
    opts.only ? id === opts.only : true,
  );
  if (entries.length === 0) {
    throw new Error(
      opts.only
        ? `Asset ID not found in manifest: ${opts.only}`
        : "No images registered in image-metadata.json.",
    );
  }

  for (const [id, existing] of entries) {
    const origPath = join(config.originalsDir, ...existing.original.split("/"));
    if (!existsSync(origPath) || !statSync(origPath).isFile()) {
      throw new Error(`Missing original file for ${id}: ${origPath}`);
    }
  }

  for (const [id, existing] of entries) {
    const origPath = join(config.originalsDir, ...existing.original.split("/"));
    const bytes = await readFile(origPath);
    const kind =
      existing.kind === "svg" || existing.kind === "gif"
        ? existing.kind
        : (opts.kind ?? existing.kind);
    const { entry, outDir, sizesSummary } = await generateVariants({
      bytes,
      id,
      originalRel: existing.original,
      kind,
      maxWidthOverride: opts.maxWidth,
      distDir: config.distDir,
    });
    console.error(`[img] rebuilt ${id} [${kind}]: ${sizesSummary.join(", ")}`);
    if (!opts.noUpload) {
      await uploadToVps(outDir, id, config);
    }
    manifest[id] = entry;
    await saveManifest(manifest);
  }
  console.error(`[img] rebuilt ${entries.length} asset(s).`);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const config = getConfig();
  if (!opts.noUpload) {
    assertUploadConfig(config);
  }

  const loaded = loadImageMetadataStrict(ROOT_DIR);
  if (loaded.errors.length > 0) {
    throw new Error(
      `Refusing to modify malformed ${METADATA_RELATIVE_PATH}:\n  - ${loaded.errors.join("\n  - ")}`,
    );
  }
  const manifest = { ...loaded.manifest };

  if (opts.rebuild) {
    await runRebuild(opts, config, manifest);
    return;
  }

  const cleanupPaths = [];
  let inputPaths = opts.files;

  try {
    if (inputPaths.length === 0) {
      if (process.platform !== "win32") {
        throw new Error("Please pass one or more image file paths.");
      }
      const tempPng = join(
        tmpdir(),
        `sylvan-img-clip-${process.pid}-${Date.now()}.png`,
      );
      cleanupPaths.push(tempPng);
      const clip = readWindowsClipboard(tempPng);
      inputPaths = clip.paths;
      for (const p of clip.cleanup) {
        if (!cleanupPaths.includes(p)) cleanupPaths.push(p);
      }
      if (inputPaths.length === 0) {
        throw new Error(
          "No image found in clipboard and no file paths provided.",
        );
      }
    }

    const resolvedInputs = inputPaths.map((rawPath) => {
      const absPath = resolve(rawPath);
      if (!existsSync(absPath) || !statSync(absPath).isFile()) {
        throw new Error(`File not found: ${rawPath}`);
      }
      const ext = extname(absPath).toLowerCase();
      if (!SUPPORTED_EXTS.has(ext)) {
        throw new Error(`Unsupported image extension "${ext}": ${rawPath}`);
      }
      return { rawPath, absPath, ext };
    });

    const formattedAlt = escapeMarkdownAlt(opts.alt);
    for (const { absPath, ext } of resolvedInputs) {
      const bytes = await readFile(absPath);
      const hash8 = createHash("sha256")
        .update(bytes)
        .digest("hex")
        .slice(0, 8);
      const existing = findExistingByHash(manifest, hash8);

      if (existing && !opts.force) {
        const existingDistDir = join(config.distDir, ...existing.id.split("/"));
        const existingDefault = join(existingDistDir, existing.entry.default);
        if (existsSync(existingDefault)) {
          const ignoredFlags = [
            opts.name && "--name",
            opts.date && "--date",
            opts.kind && `--${opts.kind}`,
            opts.maxWidth !== undefined && "--max-width",
          ].filter(Boolean);
          console.error(
            `[img] duplicate detected, reusing ${existing.id} (pass --force to re-encode/re-upload)`,
          );
          if (ignoredFlags.length > 0) {
            console.error(
              `[img] warning: ignored ${ignoredFlags.join(", ")} on duplicate match.`,
            );
          }
          const url = buildManagedImageUrl(existing.id, existing.entry.default);
          process.stdout.write(
            opts.markdown ? `![${formattedAlt}](${url})\n` : `${url}\n`,
          );
          continue;
        }
      }

      const [year, month] = opts.date
        ? opts.date.split("-")
        : currentYearMonth();
      const isClipboardTemp = cleanupPaths.some((p) =>
        sameLocalPath(p, absPath),
      );
      const baseSlug = opts.name
        ? normalizeSlug(opts.name)
        : isClipboardTemp
          ? "img"
          : normalizeSlug(basename(absPath, ext));
      const id = existing
        ? existing.id
        : `${year}/${month}/${baseSlug}-${hash8}`;
      if (!isValidAssetId(id)) {
        throw new Error(`Generated invalid asset ID: ${id}`);
      }

      const originalExt = ext === ".jpeg" ? ".jpg" : ext;
      const existingOrigExt = existing
        ? extname(existing.entry.original).toLowerCase()
        : "";
      const originalRel =
        existing && existingOrigExt === originalExt
          ? existing.entry.original
          : `${id}${originalExt}`;
      const originalAbs = join(config.originalsDir, ...originalRel.split("/"));
      await mkdir(dirname(originalAbs), { recursive: true });
      if (!sameLocalPath(absPath, originalAbs)) {
        await copyFile(absPath, originalAbs);
      }

      const kind = detectKind(ext, opts.kind);
      const { entry, outDir, sizesSummary } = await generateVariants({
        bytes,
        id,
        originalRel,
        kind,
        maxWidthOverride: opts.maxWidth,
        distDir: config.distDir,
      });

      console.error(
        `[img] ${id} (${entry.width}x${entry.height}, ${kind}): ${sizesSummary.join(", ")}`,
      );

      if (!opts.noUpload) {
        await uploadToVps(outDir, id, config);
      } else {
        console.error(`[img] --no-upload set; saved mirror to ${outDir}`);
      }

      if (!opts.noR2) {
        syncOriginalToR2(originalAbs, originalRel, config);
      }

      manifest[id] = entry;
      await saveManifest(manifest);

      const url = buildManagedImageUrl(id, entry.default);
      process.stdout.write(
        opts.markdown ? `![${formattedAlt}](${url})\n` : `${url}\n`,
      );
    }
  } finally {
    for (const tempFile of cleanupPaths) {
      await rm(tempFile, { force: true });
    }
  }
}

await main();
