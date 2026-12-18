import { access, readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { SITE } from "../src/config.ts";
import { LOCALES } from "../src/i18n/config.ts";

const root = resolve(process.argv[2] ?? "dist");
const siteTitle = SITE.title;
const failures = [];

function fail(message) {
  failures.push(message);
}

function tryParseUrl(raw) {
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

function getTagAttr(tag, attrName) {
  const match = tag.match(
    new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"),
  );
  return match?.[1] ?? match?.[2] ?? null;
}

function findTagWithAttr(html, tagName, attrName, expectedValue) {
  const target = expectedValue.toLowerCase();
  const re = new RegExp(`<${tagName}\\b[^>]*>`, "gi");
  for (const match of html.matchAll(re)) {
    const val = getTagAttr(match[0], attrName);
    if (val !== null && val.trim().toLowerCase() === target) {
      return match[0];
    }
  }
  return null;
}
async function fileExists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

// 1. Sitemap verification
const sitemapFiles = (await readdir(root, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && /^sitemap-\d+\.xml$/i.test(entry.name))
  .map((entry) => resolve(root, entry.name));

if (sitemapFiles.length === 0) {
  fail("No sitemap-*.xml file was generated.");
} else {
  let postLastmodCount = 0;
  let hreflangCount = 0;
  for (const file of sitemapFiles) {
    const xml = await readFile(file, "utf8");
    if (/xmlns:(?:news|image|video)=/i.test(xml)) {
      fail(
        `${file} declares unused sitemap XML namespaces (news/image/video).`,
      );
    }
    for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const url = tryParseUrl(match[1]);
      if (!url) {
        fail(`${file} contains invalid <loc> URL: ${match[1]}`);
        continue;
      }
      const path = url.pathname.replace(/\/+$/, "") || "/";
      if (path === "/") fail(`${file} contains the root URL.`);
      if (/^\/404(?:\.html)?$/i.test(path)) {
        fail(`${file} contains a 404 URL: ${path}`);
      }
      if (/^\/[a-z]{2}\/404(?:\.html)?$/i.test(path)) {
        fail(`${file} contains a 404 URL: ${path}`);
      }
      if (/^\/[a-z]{2}\/search$/i.test(path)) {
        fail(`${file} contains a search URL: ${path}`);
      }
    }
    for (const urlBlock of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
      const block = urlBlock[1];
      const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
      if (loc && /\/posts\/(?!\d+\/$).+\/$/.test(loc)) {
        if (!/<lastmod>[^<]+<\/lastmod>/.test(block)) {
          fail(`${file} post entry is missing <lastmod>: ${loc}`);
        } else {
          postLastmodCount++;
        }
      }
    }
    for (const alt of xml.matchAll(
      /<xhtml:link\s+[^>]*href="([^"]+)"[^>]*\/?>/g,
    )) {
      hreflangCount++;
      const altUrl = tryParseUrl(alt[1]);
      if (!altUrl) {
        fail(`${file} hreflang contains invalid URL: ${alt[1]}`);
        continue;
      }
      let altPath = altUrl.pathname.replace(/^\/+/, "");
      try {
        altPath = decodeURIComponent(altPath);
      } catch {
        fail(`${file} hreflang has malformed percent-encoding: ${alt[1]}`);
        continue;
      }
      const htmlFile = resolve(root, altPath, "index.html");
      if (!(await fileExists(htmlFile))) {
        fail(`${file} hreflang points to missing build output: ${alt[1]}`);
      }
    }
  }
  if (postLastmodCount === 0) {
    fail("No post <lastmod> entries were found in sitemap.");
  }
  if (hreflangCount === 0) {
    fail("No xhtml:link hreflang alternates were found in sitemap.");
  }
}

// 2. Baseline URL parity verification
const baselineRootFiles = [
  "index.html",
  "404.html",
  "robots.txt",
  "rss.xml",
  "llms.txt",
  "llms-full.txt",
  "sitemap-index.xml",
];

for (const relPath of baselineRootFiles) {
  if (!(await fileExists(resolve(root, relPath)))) {
    fail(`Missing root baseline route output: ${relPath}`);
  }
}

const baselineLocaleFiles = [
  "index.html",
  "posts/index.html",
  "archives/index.html",
  "series/index.html",
  "tags/index.html",
  "about/index.html",
  "license/index.html",
  "search/index.html",
  "projects/index.html",
  "rss.xml",
];

for (const locale of LOCALES) {
  for (const relPath of baselineLocaleFiles) {
    const fullPath = resolve(root, locale, relPath);
    if (!(await fileExists(fullPath))) {
      fail(`Missing localized baseline route output: ${locale}/${relPath}`);
    }
  }

  const localized404Dir = resolve(root, locale, "404", "index.html");
  const localized404Html = resolve(root, locale, "404.html");
  if (
    !(await fileExists(localized404Dir)) &&
    !(await fileExists(localized404Html))
  ) {
    fail(
      `Missing localized 404 route output: expected ${locale}/404/index.html or ${locale}/404.html`,
    );
  }
}

// 3. Search page robots noindex,follow check
for (const locale of LOCALES) {
  const searchPath = resolve(root, locale, "search", "index.html");
  try {
    const html = await readFile(searchPath, "utf8");
    const robotsTag = findTagWithAttr(html, "meta", "name", "robots");
    const robotsContent = robotsTag ? getTagAttr(robotsTag, "content") : null;
    if (robotsContent?.toLowerCase().replace(/\s+/g, "") !== "noindex,follow") {
      fail(`${searchPath} is missing robots=noindex,follow.`);
    }
  } catch {
    fail(`${searchPath} was not generated.`);
  }
}

// 4. BlogPosting JSON-LD verification on all article pages
async function listArticleHtml(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listArticleHtml(path)));
    } else if (
      entry.isFile() &&
      /^index\.html$/i.test(entry.name) &&
      /[\\/]posts[\\/].+[\\/]index\.html$/i.test(path) &&
      !/[\\/]posts[\\/]\d+[\\/]index\.html$/i.test(path)
    ) {
      files.push(path);
    }
  }
  return files;
}

const articleFiles = await listArticleHtml(root);
if (articleFiles.length === 0) {
  fail("No article HTML files were found under dist/[locale]/posts/.");
}

for (const file of articleFiles) {
  const html = await readFile(file, "utf8");
  const scripts = [
    ...html.matchAll(
      /<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi,
    ),
  ];
  let foundBlogPosting = false;
  for (const match of scripts) {
    try {
      const structuredData = JSON.parse(match[1]);
      if (structuredData?.["@type"] === "BlogPosting") {
        foundBlogPosting = true;
        if (typeof structuredData.headline !== "string") {
          fail(`${file} JSON-LD headline is not a string.`);
        } else if (structuredData.headline.includes(`| ${siteTitle}`)) {
          fail(`${file} JSON-LD headline includes the site title.`);
        }
      }
    } catch {
      fail(`${file} contains invalid JSON-LD.`);
    }
  }
  if (!foundBlogPosting) {
    fail(`${file} is missing BlogPosting JSON-LD.`);
  }
}

// 5. Root canonical, robots.txt RFC 9309, RSS feeds, and post index.md verification
try {
  const rootIndexHtml = await readFile(resolve(root, "index.html"), "utf8");
  const canonicalTag = findTagWithAttr(
    rootIndexHtml,
    "link",
    "rel",
    "canonical",
  );
  const rootCanonical = canonicalTag ? getTagAttr(canonicalTag, "href") : null;
  if (!rootCanonical || !/^https?:\/\//i.test(rootCanonical)) {
    fail(
      `Root index.html canonical must be an absolute URL, got: ${rootCanonical}`,
    );
  }
} catch {
  // Missing root index.html is already reported in section 2.
}

try {
  const robotsTxt = await readFile(resolve(root, "robots.txt"), "utf8");
  let hasSitemap = false;
  let inGroup = false;
  let seenSitemapSinceGroup = false;
  for (const rawLine of robotsTxt.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) {
      inGroup = false;
      continue;
    }
    const lower = line.toLowerCase();
    if (lower.startsWith("user-agent:")) {
      inGroup = true;
      seenSitemapSinceGroup = false;
    } else if (lower.startsWith("sitemap:")) {
      hasSitemap = true;
      seenSitemapSinceGroup = true;
    } else if (lower.startsWith("allow:") || lower.startsWith("disallow:")) {
      if (!inGroup || seenSitemapSinceGroup) {
        fail(
          `robots.txt contains orphaned ${line.split(":")[0]} directive outside a User-agent group (RFC 9309).`,
        );
      }
    }
  }
  if (!hasSitemap) {
    fail("robots.txt is missing Sitemap directive.");
  }
} catch {
  // Missing robots.txt is already reported in section 2.
}

const rssPaths = ["rss.xml", ...LOCALES.map((locale) => `${locale}/rss.xml`)];
for (const rssRel of rssPaths) {
  let xml;
  try {
    xml = await readFile(resolve(root, rssRel), "utf8");
  } catch {
    continue;
  }
  const expectedSelf = new URL(rssRel, SITE.website).href;
  if (!xml.includes('xmlns:atom="http://www.w3.org/2005/Atom"')) {
    fail(`${rssRel} is missing xmlns:atom declaration.`);
  }
  if (!xml.includes(`href="${expectedSelf}"`)) {
    fail(
      `${rssRel} is missing matching atom:link self href (${expectedSelf}).`,
    );
  }
  if (!xml.includes("<content:encoded>")) {
    fail(`${rssRel} is missing <content:encoded> full-text items.`);
  }
  if (
    /(?:^|[\s<])class=(?:&quot;|&apos;|["'])[^"&']*\b(?:katex-html|line-number)\b/i.test(
      xml,
    )
  ) {
    fail(`${rssRel} contains unsanitized KaTeX/Shiki HTML classes.`);
  }
}

for (const articleHtml of articleFiles) {
  const mdPath = articleHtml.replace(/index\.html$/i, "index.md");
  try {
    const mdSample = await readFile(mdPath, "utf8");
    if (!mdSample.startsWith("# ") || !mdSample.includes("- Canonical: http")) {
      fail(`${mdPath} is missing Markdown title/metadata header.`);
    }
  } catch {
    fail(`Missing paired Markdown mirror for article: ${mdPath}`);
  }
}

if (failures.length > 0) {
  console.error(`[seo-output] ${failures.length} assertion(s) failed:`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(
    `[seo-output] Sitemap, URL parity, search robots, and ${articleFiles.length} article JSON-LD checks across ${LOCALES.length} locale(s) passed.`,
  );
}
