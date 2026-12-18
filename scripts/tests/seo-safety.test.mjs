import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve as resolvePath } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const target = specifier.endsWith(".ts")
        ? specifier.slice(2)
        : `${specifier.slice(2)}.ts`;
      return nextResolve(
        pathToFileURL(resolvePath(process.cwd(), "src", target)).href,
        context,
      );
    }
    return nextResolve(specifier, context);
  },
});

const { LOCALE_META } = await import("../../src/i18n/config.ts");
const { translateTag } = await import("../../src/i18n/tags.ts");
const { derivePostSlugPath } = await import(
  "../../src/lib/content/contentIdentity.ts"
);
const { slugifyStr } = await import("../../src/lib/content/slugify.ts");
const { countWords } = await import("../../src/lib/content/wordCount.ts");
const { buildStructuredData, serializeJsonLd } = await import(
  "../../src/lib/seo/layoutSeo.ts"
);
const { sanitizeRssHtml } = await import("../../src/lib/seo/rssHtml.ts");
const { shouldIncludeInSitemap } = await import(
  "../../src/lib/seo/sitemapFilter.ts"
);

test("sitemap filter excludes root/search/404 but keeps articles whose slug is search", () => {
  assert.equal(shouldIncludeInSitemap("https://blog.sylvan.me/"), false);
  assert.equal(
    shouldIncludeInSitemap("https://blog.sylvan.me/zh/search/"),
    false,
  );
  assert.equal(shouldIncludeInSitemap("https://blog.sylvan.me/zh/404/"), false);
  assert.equal(
    shouldIncludeInSitemap("https://blog.sylvan.me/404.html"),
    false,
  );
  assert.equal(
    shouldIncludeInSitemap("https://blog.sylvan.me/zh/404.html"),
    false,
  );
  assert.equal(
    shouldIncludeInSitemap("https://blog.sylvan.me/zh/posts/search/"),
    true,
  );
});

test("serializeJsonLd escapes closing script tags against XSS breakout", () => {
  const payload = serializeJsonLd(
    buildStructuredData({
      title: "</script><script>alert(1)</script>",
      author: "Author",
      description: "A sufficiently descriptive article.",
      socialImageURL: new URL("https://blog.sylvan.me/og.png"),
      canonicalURL: "https://blog.sylvan.me/zh/posts/example/",
      locale: "zh-CN",
      pubDatetime: new Date("2026-01-01T00:00:00Z"),
    }),
  );

  assert.doesNotMatch(payload, /<\/script>/i);
  assert.match(payload, /\\u003c\/script\\u003e/);
  const edge = serializeJsonLd({ s: "</SCRIPT>\u2028\u2029&" });
  assert.doesNotMatch(edge, /<\/script>/i);
  assert.equal(edge.includes("\\u2028\\u2029\\u0026"), true);
  assert.equal(serializeJsonLd(undefined), "null");
});

test("sanitizeRssHtml cleans SSR HTML, absolutizes URLs, downgrades Mermaid, and preserves literal ]]>", () => {
  const sanitized = sanitizeRssHtml(
    `<h2 id="hi">Hello<a class="heading-link" href="#hi"></a></h2>
<pre class="astro-code" style="color:red"><code><span class="line"><span class="line-number">1</span><span style="color:blue">const x = 1;</span></span></code></pre>
<span class="katex"><span class="katex-mathml"><math><mi>E</mi></math></span><span class="katex-html">E</span></span>
<figure class="mermaid-diagram"><svg><text>A</text></svg></figure>
<p><a href="/zh/about/">About</a><img src="/og.png" alt="x">CDATA end ]]&gt; test</p>`,
    "https://blog.sylvan.me/",
    "https://blog.sylvan.me/zh/posts/demo/",
  );

  assert.equal(sanitized.includes("heading-link"), false);
  assert.equal(sanitized.includes("line-number"), false);
  assert.equal(sanitized.includes("katex-html"), false);
  assert.equal(sanitized.includes("style="), false);
  assert.ok(sanitized.includes("<pre><code>const x = 1;</code></pre>"));
  assert.ok(sanitized.includes("<math><mi>E</mi></math>"));
  assert.ok(sanitized.includes('href="https://blog.sylvan.me/zh/about/"'));
  assert.ok(sanitized.includes('src="https://blog.sylvan.me/og.png"'));
  assert.ok(sanitized.includes("[Diagram — view on web]"));

  const localizedDiagram = sanitizeRssHtml(
    `<figure class="mermaid-diagram"><svg><text>A</text></svg></figure>`,
    "https://blog.sylvan.me/",
    "https://blog.sylvan.me/zh/posts/demo/",
    "[图表，请在网页版查看]",
  );
  assert.ok(localizedDiagram.includes("[图表，请在网页版查看]"));

  const literalClose = sanitizeRssHtml(
    `<p>literal ]]> sequence</p>`,
    "https://blog.sylvan.me/",
    "https://blog.sylvan.me/zh/posts/demo/",
  );
  assert.equal(literalClose.includes("]]]]><![CDATA[>"), false);
  assert.ok(literalClose.includes("]]>"));

  const unwrappedImg = sanitizeRssHtml(
    `<a data-lightbox="" href="https://img.sylvan.me/2026/05/demo-12345678/full.webp" data-pswp-width="1920" data-pswp-height="1200"><picture><source type="image/avif" srcset="https://img.sylvan.me/2026/05/demo-12345678/w1400.avif 1400w" sizes="700px"><img src="https://img.sylvan.me/2026/05/demo-12345678/w1400.webp" srcset="https://img.sylvan.me/2026/05/demo-12345678/w1400.webp 1400w" sizes="700px" alt="Demo" width="1920" height="1200" loading="lazy" decoding="async"></picture></a>`,
    "https://blog.sylvan.me/",
    "https://blog.sylvan.me/zh/posts/demo/",
  );
  assert.equal(
    unwrappedImg,
    '<img src="https://img.sylvan.me/2026/05/demo-12345678/w1400.webp" alt="Demo" width="1920" height="1200">',
    "RSS unwraps lightbox anchor and <picture> into a clean WebP fallback <img>",
  );

  const videoAndDisplayMath = sanitizeRssHtml(
    `<video controls><source src="/clip.mp4" type="video/mp4"></video><span class="katex-display"><span class="katex"><span class="katex-mathml"><math><mi>x</mi></math></span><span class="katex-html">x</span></span></span>`,
    "https://blog.sylvan.me/",
    "https://blog.sylvan.me/zh/posts/demo/",
  );
  assert.ok(
    videoAndDisplayMath.includes(
      '<video controls><source src="https://blog.sylvan.me/clip.mp4" type="video/mp4"></video>',
    ),
    "RSS preserves <source> inside <video>",
  );
  assert.equal(
    videoAndDisplayMath.includes("<span>"),
    false,
    "RSS unwraps katex-display without leaving an empty <span>",
  );
});

test("LOCALE_META provides Open Graph underscore og:locale codes for all locales", () => {
  assert.deepEqual(
    {
      zh: LOCALE_META.zh.ogLocale,
      en: LOCALE_META.en.ogLocale,
      ja: LOCALE_META.ja.ogLocale,
      ru: LOCALE_META.ru.ogLocale,
    },
    {
      zh: "zh_CN",
      en: "en_US",
      ja: "ja_JP",
      ru: "ru_RU",
    },
  );
});

test("countWords preserves prose between horizontal rules and strips fenced code blocks", () => {
  const withHorizontalRules = [
    "First paragraph words",
    "",
    "---",
    "",
    "Middle section text",
    "",
    "---",
    "",
    "Final paragraph",
  ].join("\n");
  assert.equal(countWords(withHorizontalRules), 8);

  const withFences = [
    "Hello <strong>world</strong>",
    "",
    "```ts",
    "const ignoredBacktick = 1;",
    "```",
    "",
    "~~~mermaid",
    "flowchart TD",
    "  A --> B",
    "~~~",
    "",
    "你好，世界！",
  ].join("\n");
  assert.equal(countWords(withFences), 6);
});

test("slugifyStr normalizes Latin punctuation, preserves Unicode letters, and handles punctuation-only input", () => {
  assert.equal(slugifyStr("Numerical Methods"), "numerical-methods");
  assert.equal(slugifyStr("Hello World!"), "hello-world");
  assert.equal(slugifyStr("数值方法"), "数值方法");
  assert.equal(slugifyStr("численные методы"), "численные-методы");
  assert.match(slugifyStr("!!!"), /^item-[a-z0-9]+$/);
});

test("translateTag resolves slugs and localized labels across locales", () => {
  assert.equal(translateTag("numerical-methods", "en", "zh"), "数值方法");
  assert.equal(translateTag("  numerical-methods  ", "en", "zh"), "数值方法");
  assert.equal(
    translateTag("Numerical Methods", "en", "ru"),
    "численные методы",
  );
  assert.equal(translateTag("test", "en", "ja"), "テスト");
  assert.equal(translateTag("数值方法", "zh", "en"), "Numerical Methods");
  assert.equal(translateTag("unknown-tag", "en", "zh"), null);
  assert.equal(translateTag("numerical_methods", "en", "zh"), "数值方法");
  assert.equal(translateTag("Numerical   Methods", "en", "zh"), "数值方法");
  assert.equal(translateTag("unknown-tag", "en", "en"), null);
});

test("derivePostSlugPath keeps intermediate locale directories and rejects empty slugs", () => {
  assert.equal(derivePostSlugPath("guides/en/intro/zh.md"), "guides/en/intro");
  assert.throws(() => derivePostSlugPath("zh.md"));
});
