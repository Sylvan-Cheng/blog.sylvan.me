import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { checkImages, stripMarkdownCode } from "../check-images.mjs";

const SAMPLE_ID = "2026/05/demo-a1b2c3d4";
const SAMPLE_MANIFEST = {
  [SAMPLE_ID]: {
    kind: "photo",
    width: 1400,
    height: 900,
    default: "w1400.webp",
    original: `${SAMPLE_ID}.jpg`,
    variants: [
      { file: "w700.avif", width: 700, height: 450, format: "avif" },
      { file: "w700.webp", width: 700, height: 450, format: "webp" },
      { file: "w1400.avif", width: 1400, height: 900, format: "avif" },
      { file: "w1400.webp", width: 1400, height: 900, format: "webp" },
    ],
    lightbox: { file: "w1400.webp", width: 1400, height: 900, format: "webp" },
  },
};

async function withTempRepo(files, fn) {
  const dir = mkdtempSync(join(tmpdir(), "sylvan-check-img-"));
  try {
    for (const [rel, content] of Object.entries(files)) {
      const full = join(dir, rel);
      mkdirSync(dirname(full), { recursive: true });
      writeFileSync(full, content, "utf8");
    }
    return await fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("stripMarkdownCode ignores inline code spans and quoted fenced blocks", () => {
  const md = [
    "Keep https://img.sylvan.me/2026/05/demo-a1b2c3d4/w1400.webp",
    "Skip `https://img.sylvan.me/2026/05/inline-11111111/w1400.webp` and ``https://img.sylvan.me/2026/05/double-22222222/w1400.webp``",
    "> ```",
    "> https://img.sylvan.me/2026/05/quoted-33333333/w1400.webp",
    "> ```",
  ].join("\n");
  const stripped = stripMarkdownCode(md);
  assert.ok(stripped.includes("demo-a1b2c3d4/w1400.webp"));
  assert.equal(stripped.includes("inline-11111111"), false);
  assert.equal(stripped.includes("double-22222222"), false);
  assert.equal(stripped.includes("quoted-33333333"), false);
});

test("checkImages validates case/protocol/JSON-escapes, punctuation, underscore paths, and malformed manifests", async () => {
  await withTempRepo(
    {
      "src/generated/image-metadata.json": JSON.stringify(SAMPLE_MANIFEST),
      "src/data/blog/ok/zh.md": [
        "看图：https://img.sylvan.me/2026/05/demo-a1b2c3d4/w1400.webp，很清晰。",
        "Also https://img.sylvan.me/2026/05/demo-a1b2c3d4/w1400.webp.",
        "Code: `https://img.sylvan.me/2026/05/ignored-44444444/w1400.webp`",
      ].join("\n"),
    },
    async (dir) => {
      const res = await checkImages(dir, { strictUnused: true });
      assert.deepEqual(res.errors, []);
      assert.deepEqual([...res.referencedIds], [SAMPLE_ID]);
    },
  );

  await withTempRepo(
    {
      "src/generated/image-metadata.json": JSON.stringify(SAMPLE_MANIFEST),
      "src/data/blog/bad/zh.md": [
        "HTTPS://IMG.SYLVAN.ME/unmanaged/a.png",
        "//img.sylvan.me/2026/05/demo-a1b2c3d4/w1400.webp",
        "http://img.sylvan.me/2026/05/demo-a1b2c3d4/w1400.webp",
      ].join("\n"),
      "src/data/projects/bad.json":
        '{"cover": "https:\\/\\/img.sylvan.me\\/2026\\/05\\/missing-00000000\\/w1400.webp"}',
    },
    async (dir) => {
      const res = await checkImages(dir);
      assert.equal(res.errors.length, 4);
    },
  );

  await withTempRepo(
    {
      "src/generated/image-metadata.json": JSON.stringify(SAMPLE_MANIFEST),
      "src/data/blog/_hidden/zh.md": [
        "https://img.sylvan.me/2026/05/demo-a1b2c3d4/w1400.webp",
        "https://img.sylvan.me/unmanaged/ignored.png",
      ].join("\n"),
    },
    async (dir) => {
      const res = await checkImages(dir, { strictUnused: true });
      assert.deepEqual(res.errors, []);
      assert.deepEqual(res.unusedIds, []);
    },
  );

  await withTempRepo(
    {
      "src/generated/image-metadata.json": "{not valid json",
    },
    async (dir) => {
      const res = await checkImages(dir);
      assert.ok(res.errors.some((e) => e.includes("Invalid JSON")));
    },
  );
});
