import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { extname, relative, resolve } from "node:path";
import {
  loadImageMetadataStrict,
  MEDIA_ORIGIN,
  METADATA_RELATIVE_PATH,
  parseManagedImageUrl,
} from "../src/lib/images/imageMetadata.ts";

const DEFAULT_ROOT_DIR = resolve(import.meta.dirname, "..");
const CONTENT_DIRS = ["src/data/blog", "src/data/pages", "src/data/projects"];
const FORBIDDEN_IMAGE_EXTS = new Set([
  ".avif",
  ".gif",
  ".heic",
  ".heif",
  ".jpeg",
  ".jpg",
  ".png",
  ".webp",
]);

const MEDIA_HOST = new URL(MEDIA_ORIGIN).host.replaceAll(".", "\\.");
const URL_RE = new RegExp(
  `(?:https?:)?//${MEDIA_HOST}/[^\\s)"'<>\\\`[\\]{}，。；、！？（）【】《》]+`,
  "gi",
);
const TRAILING_PUNCT_RE = /[.,;:!?]+$/;
const MEDIA_ORIGIN_LOWER = `${MEDIA_ORIGIN.toLowerCase()}/`;

function stripInlineCodeSpans(line) {
  let out = "";
  let i = 0;
  while (i < line.length) {
    if (line[i] === "`") {
      let tickCount = 0;
      while (i + tickCount < line.length && line[i + tickCount] === "`") {
        tickCount++;
      }
      const closeIdx = line.indexOf("`".repeat(tickCount), i + tickCount);
      if (closeIdx !== -1) {
        out += " ";
        i = closeIdx + tickCount;
        continue;
      }
      out += "`".repeat(tickCount);
      i += tickCount;
      continue;
    }
    out += line[i];
    i++;
  }
  return out;
}

export function stripMarkdownCode(markdown) {
  const lines = markdown.split(/\r?\n/);
  const kept = [];
  let fenceChar = null;
  let fenceLength = 0;

  for (const line of lines) {
    if (fenceChar === null) {
      const open = line.match(/^[ \t>]*(?:[-*+][ \t]+)?(`{3,}|~{3,})(.*)$/);
      if (open) {
        const marker = open[1];
        const info = open[2];
        if (marker && (marker[0] === "~" || !info?.includes("`"))) {
          fenceChar = marker[0];
          fenceLength = marker.length;
          continue;
        }
      }
      kept.push(stripInlineCodeSpans(line));
    } else {
      const close = line.match(/^[ \t>]*(`{3,}|~{3,})[ \t]*$/);
      if (
        close?.[1] &&
        close[1][0] === fenceChar &&
        close[1].length >= fenceLength
      ) {
        fenceChar = null;
        fenceLength = 0;
      }
    }
  }
  return kept.join("\n");
}

function collectJsonStrings(value, out) {
  if (typeof value === "string") {
    out.push(value);
  } else if (Array.isArray(value)) {
    for (const item of value) collectJsonStrings(item, out);
  } else if (typeof value === "object" && value !== null) {
    for (const item of Object.values(value)) collectJsonStrings(item, out);
  }
}

async function walkFiles(dir, insideIgnored = false) {
  if (!existsSync(dir)) return [];
  const entries = await readdir(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const isIgnored = insideIgnored || entry.name.startsWith("_");
    const fullPath = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await walkFiles(fullPath, isIgnored)));
    } else if (entry.isFile()) {
      results.push({ path: fullPath, isIgnored });
    }
  }
  return results;
}

export async function checkImages(
  rootDir = DEFAULT_ROOT_DIR,
  { strictUnused = false } = {},
) {
  const loaded = loadImageMetadataStrict(rootDir);
  const errors = [...loaded.errors];
  const manifest = loaded.manifest;
  if (loaded.missing) {
    errors.push(`Missing manifest: ${METADATA_RELATIVE_PATH}`);
  }

  const referencedIds = new Set();
  const allFiles = (
    await Promise.all(
      CONTENT_DIRS.map((dir) => walkFiles(resolve(rootDir, dir))),
    )
  ).flat();

  for (const { path: filePath, isIgnored } of allFiles) {
    const rel = relative(rootDir, filePath).replaceAll("\\", "/");
    const ext = extname(filePath).toLowerCase();

    if (FORBIDDEN_IMAGE_EXTS.has(ext)) {
      errors.push(
        `Binary image file committed inside src/data/: ${rel} (upload via "pnpm img" instead).`,
      );
      continue;
    }

    if (ext !== ".md" && ext !== ".json") continue;

    const raw = await readFile(filePath, "utf8");
    const chunks = [];
    if (ext === ".md") {
      chunks.push(stripMarkdownCode(raw));
    } else {
      try {
        collectJsonStrings(JSON.parse(raw), chunks);
      } catch (error) {
        errors.push(
          `Invalid JSON in ${rel}: ${error instanceof Error ? error.message : String(error)}`,
        );
        continue;
      }
    }

    for (const chunk of chunks) {
      for (const match of chunk.matchAll(URL_RE)) {
        const url = match[0].replace(TRAILING_PUNCT_RE, "");
        if (!url) continue;
        const lower = url.toLowerCase();

        if (!lower.startsWith(MEDIA_ORIGIN_LOWER)) {
          if (!isIgnored) {
            errors.push(
              `Non-HTTPS or disallowed media URL in ${rel}: ${url} (expected ${MEDIA_ORIGIN}/)`,
            );
          }
          continue;
        }

        const normalizedOriginUrl = `${MEDIA_ORIGIN}${url.slice(MEDIA_ORIGIN.length)}`;
        const parsed = parseManagedImageUrl(normalizedOriginUrl);
        if (!parsed) {
          if (!isIgnored) {
            errors.push(
              `Unmanaged or malformed ${MEDIA_ORIGIN} URL in ${rel}: ${url}`,
            );
          }
          continue;
        }

        referencedIds.add(parsed.id);
        const entry = manifest[parsed.id];
        if (!entry) {
          if (!isIgnored) {
            errors.push(
              `Missing manifest entry for ${parsed.id} referenced in ${rel} (run "pnpm img" and commit ${METADATA_RELATIVE_PATH}).`,
            );
          }
          continue;
        }

        const knownFiles = new Set([
          entry.default,
          ...entry.variants.map((v) => v.file),
          ...(entry.lightbox ? [entry.lightbox.file] : []),
        ]);
        if (!knownFiles.has(parsed.file) && !isIgnored) {
          errors.push(
            `Unknown variant file "${parsed.file}" for ${parsed.id} in ${rel}.`,
          );
        }
      }
    }
  }

  const unusedIds = Object.keys(manifest)
    .filter((id) => !referencedIds.has(id))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  if (unusedIds.length > 0 && strictUnused) {
    errors.push(
      `[images] ${unusedIds.length} unused manifest entr${unusedIds.length === 1 ? "y" : "ies"}: ${unusedIds.join(", ")}`,
    );
  }

  return { errors, manifest, referencedIds, unusedIds };
}

const isMain =
  Boolean(process.argv[1]) && resolve(process.argv[1]) === import.meta.filename;

if (isMain) {
  let strictUnused = false;
  for (const arg of process.argv.slice(2)) {
    if (arg === "--strict-unused") {
      strictUnused = true;
    } else {
      console.error(`[images] Unknown option: ${arg}`);
      process.exit(1);
    }
  }

  const { errors, manifest, referencedIds, unusedIds } = await checkImages(
    DEFAULT_ROOT_DIR,
    { strictUnused },
  );

  if (unusedIds.length > 0 && !strictUnused) {
    console.warn(
      `[images] ${unusedIds.length} unused manifest entr${unusedIds.length === 1 ? "y" : "ies"} (not referenced in src/data/):`,
    );
    for (const id of unusedIds) console.warn(`  - ${id}`);
  }

  if (errors.length > 0) {
    console.error(`[images] ${errors.length} check(s) failed:`);
    for (const err of errors) console.error(`  - ${err}`);
    process.exitCode = 1;
  } else {
    console.log(
      `[images] OK — ${Object.keys(manifest).length} registered, ${referencedIds.size} referenced, ${unusedIds.length} unused.`,
    );
  }
}
