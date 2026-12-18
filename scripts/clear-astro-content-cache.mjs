/**
 * Clear Astro's content-layer data-store cache before production builds.
 * Astro caches compiled Markdown ASTs in `data-store.json` keyed by file mtime;
 * changes to Satteri plugins, Shiki themes, or `src/generated/image-metadata.json`
 * do not invalidate that cache automatically.
 *
 * Scaling trigger: once full builds exceed ~60 s (typically 100+ posts), replace
 * this unconditional wipe with a pipeline-fingerprint check (hash of `src/markdown/**`,
 * `src/theme/**`, `src/generated/image-metadata.json`, and `astro.config.ts`) that
 * wipes `data-store.json` only when the fingerprint changes.
 */
import { rm } from "node:fs/promises";
import { join, resolve } from "node:path";

const rootDir = resolve(import.meta.dirname, "..");

await Promise.all([
  rm(join(rootDir, "node_modules", ".astro", "data-store.json"), {
    force: true,
  }),
  rm(join(rootDir, ".astro", "data-store.json"), { force: true }),
]);
