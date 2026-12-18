import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { SCHEMES, type ThemeScheme } from "../theme/registry.ts";
import {
  getFaviconAsset,
  getGiscusAssets,
  renderSchemeCss,
} from "../theme/render.ts";

/**
 * Generated public assets managed by this integration.
 * Keep `.gitignore` in sync whenever adding entries here.
 */
function writeIfChanged(filePath: string, content: string): void {
  try {
    if (readFileSync(filePath, "utf8") === content) return;
  } catch {}
  writeFileSync(filePath, content, "utf8");
}

function emitThemeAssets(rootDir: string, schemeId: ThemeScheme): void {
  const scheme = SCHEMES[schemeId];

  const generatedDir = join(rootDir, "src", "generated");
  mkdirSync(generatedDir, { recursive: true });
  writeIfChanged(join(generatedDir, "theme.css"), renderSchemeCss(scheme));

  const publicDir = join(rootDir, "public");
  const giscusDir = join(publicDir, "giscus");
  mkdirSync(giscusDir, { recursive: true });
  const giscus = getGiscusAssets(schemeId);
  const expectedGiscus = new Set([giscus.light.file, giscus.dark.file]);
  for (const file of readdirSync(giscusDir)) {
    if (file.endsWith(".css") && !expectedGiscus.has(file)) {
      rmSync(join(giscusDir, file), { force: true });
    }
  }

  writeIfChanged(join(giscusDir, giscus.light.file), giscus.light.css);
  writeIfChanged(join(giscusDir, giscus.dark.file), giscus.dark.css);

  const favicon = getFaviconAsset(schemeId);
  writeIfChanged(join(publicDir, favicon.file), favicon.svg);
}

export function themeAssetsIntegration(
  schemeId: ThemeScheme,
): AstroIntegration {
  return {
    name: "sylvan-theme-assets",
    hooks: {
      "astro:config:setup": ({ config }) => {
        emitThemeAssets(fileURLToPath(config.root), schemeId);
      },
    },
  };
}
