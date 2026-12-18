import { existsSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { SITE } from "../src/config.ts";
import { LOCALES } from "../src/i18n/config.ts";
import { getFaviconAsset, getGiscusAssets } from "../src/theme/render.ts";

const root = resolve(process.argv[2] ?? "dist");
const CLIENT_SECRET_SYMBOL_PATTERN =
  /\b(?:MEDIA_SSH_KEY|MEDIA_SSH_HOST|MEDIA_SSH_USER|MEDIA_SSH_FALLBACK_HOST|MEDIA_SSH_PORT|MEDIA_RCLONE_REMOTE)\b/;
const CJK_FONT_LINK_PATTERN =
  /<link[^>]+(?:noto-sans-(?:sc|jp)|fonts-(?:zh|ja)\.)/i;

const failures = [];

function fail(message) {
  failures.push(message);
}

async function listFilesByExtension(directory, allowedExtensions) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listFilesByExtension(path, allowedExtensions)));
    } else if (
      entry.isFile() &&
      allowedExtensions.has(extname(entry.name).toLowerCase())
    ) {
      files.push(path);
    }
  }

  return files;
}

// 1. Ensure server-only deploy identifiers never enter client JS bundles
const astroAssetsDir = resolve(root, "_astro");
const clientJsFiles = existsSync(astroAssetsDir)
  ? await listFilesByExtension(astroAssetsDir, new Set([".js", ".mjs"]))
  : [];
for (const file of clientJsFiles) {
  const content = await readFile(file, "utf8");
  const leak = content.match(CLIENT_SECRET_SYMBOL_PATTERN);
  if (leak) {
    fail(`Client bundle leaks server-only symbol "${leak[0]}": ${file}`);
  }
}

// 2. Verify hashed Giscus CSS assets match the exact deterministic set from src/theme/render.ts
const giscusAssets = getGiscusAssets(SITE.themeScheme);
const giscusDir = resolve(root, "giscus");
const expectedGiscusFiles = new Set([
  giscusAssets.light.file,
  giscusAssets.dark.file,
]);
try {
  const entries = await readdir(giscusDir, { withFileTypes: true });
  const cssFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".css"))
    .map((entry) => entry.name);

  for (const file of cssFiles) {
    if (!expectedGiscusFiles.has(file)) {
      fail(`Unexpected stale Giscus CSS file in ${giscusDir}: ${file}`);
    }
  }

  for (const expectedAsset of [giscusAssets.light, giscusAssets.dark]) {
    const expectedPath = resolve(root, expectedAsset.href.replace(/^\/+/, ""));
    try {
      const info = await stat(expectedPath);
      if (!info.isFile() || info.size === 0) {
        fail(`Giscus CSS file is empty or invalid: ${expectedPath}`);
      }
    } catch {
      fail(`Expected Giscus CSS file missing: ${expectedPath}`);
    }
  }
} catch {
  fail(`Missing Giscus CSS output directory: ${giscusDir}`);
}

// 3. Verify generated favicon.svg exists and embeds the active theme scheme colors
const favicon = getFaviconAsset(SITE.themeScheme);
const faviconPath = resolve(root, favicon.file);
try {
  const faviconSvg = await readFile(faviconPath, "utf8");
  for (const expectedColor of [
    favicon.colors.lightBg,
    favicon.colors.lightFg,
    favicon.colors.darkBg,
    favicon.colors.darkFg,
  ]) {
    if (!faviconSvg.includes(expectedColor)) {
      fail(
        `Generated ${favicon.file} is missing expected ${SITE.themeScheme} color ${expectedColor}.`,
      );
    }
  }
} catch {
  fail(`Missing generated favicon file: ${faviconPath}`);
}

// 4. Verify CJK font slicing isolation and zero .woff/.ttf font bloat
const CJK_LOCALES = new Set(["zh", "ja"]);
const nonCjkLocales = LOCALES.filter((locale) => !CJK_LOCALES.has(locale));

if (existsSync(astroAssetsDir)) {
  const legacyFonts = await listFilesByExtension(
    astroAssetsDir,
    new Set([".woff", ".ttf"]),
  );
  if (legacyFonts.length > 0) {
    fail(
      `Found ${legacyFonts.length} legacy .woff/.ttf font asset(s) in _astro/ (expected woff2-only): ${legacyFonts.slice(0, 5).join(", ")}`,
    );
  }
}

for (const nonCjkLocale of nonCjkLocales) {
  const localeDir = resolve(root, nonCjkLocale);
  if (!existsSync(resolve(localeDir, "index.html"))) {
    fail(
      `Missing expected locale index HTML: ${resolve(localeDir, "index.html")}`,
    );
    continue;
  }
  const htmlFiles = await listFilesByExtension(localeDir, new Set([".html"]));
  for (const htmlFile of htmlFiles) {
    const html = await readFile(htmlFile, "utf8");
    if (CJK_FONT_LINK_PATTERN.test(html)) {
      fail(
        `Non-CJK page ${htmlFile} unexpectedly links CJK font stylesheet/assets.`,
      );
    }
  }
}

if (existsSync(astroAssetsDir)) {
  const cssAssets = await listFilesByExtension(
    astroAssetsDir,
    new Set([".css"]),
  );
  for (const cssFile of cssAssets) {
    const lowerName = cssFile.toLowerCase();
    if (/[/\\]fonts-(?:zh|ja)\.[^/\\]+\.css$/.test(lowerName)) {
      const cssContent = await readFile(cssFile, "utf8");
      if (cssContent.includes("data:font/woff2")) {
        fail(
          `CJK font stylesheet unexpectedly base64-inlines woff2 slices: ${cssFile}`,
        );
      }
      continue;
    }
    const cssContent = await readFile(cssFile, "utf8");
    if (/noto-sans-(?:sc|jp)/i.test(cssContent)) {
      fail(`Shared CSS asset leaks CJK font rules: ${cssFile}`);
    }
  }
}

if (failures.length > 0) {
  console.error(`[production-artifact] ${failures.length} check(s) failed:`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    `[production-artifact] Verified ${clientJsFiles.length} client JS bundle(s), favicon, font isolation, and hashed Giscus CSS assets.`,
  );
}
