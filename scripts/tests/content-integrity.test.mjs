import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { basename, extname, resolve } from "node:path";
import test from "node:test";
import { LOCALES } from "../../src/i18n/config.ts";

const localeSet = new Set(LOCALES);
const contentDirs = ["src/data/blog", "src/data/pages"];

async function listMarkdownFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name.startsWith("_")) continue;
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listMarkdownFiles(full)));
    } else if (extname(entry.name) === ".md") {
      files.push(full);
    }
  }
  return files;
}

function extractFrontmatterLocale(raw) {
  const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) return null;
  const line = fm[1].match(/^locale:\s*["']?([a-z-]+)["']?\s*$/m);
  return line ? line[1] : null;
}

test("all blog and page Markdown files match their filename locale", async () => {
  const failures = [];
  let checked = 0;

  for (const dir of contentDirs) {
    const files = await listMarkdownFiles(resolve(dir));
    for (const file of files) {
      checked += 1;
      const stem = basename(file, ".md");
      if (!localeSet.has(stem)) {
        failures.push(
          `${file}: filename "${stem}.md" is not a supported locale.`,
        );
        continue;
      }
      const raw = await readFile(file, "utf8");
      const fmLocale = extractFrontmatterLocale(raw);
      if (fmLocale !== stem) {
        failures.push(
          `${file}: frontmatter locale "${fmLocale ?? "(missing)"}" does not match filename "${stem}.md".`,
        );
      }
    }
  }

  assert.ok(checked > 0, "expected at least one Markdown content file");
  assert.deepEqual(
    failures,
    [],
    `Locale parity violations:\n${failures.join("\n")}`,
  );
});
