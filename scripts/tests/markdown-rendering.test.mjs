import assert from "node:assert/strict";
import test from "node:test";
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";

const { SITE } = await import("../../src/config.ts");
const { SCHEMES } = await import("../../src/theme/registry.ts");
const { satteriHastPlugins, satteriMdastPlugins } = await import(
  "../../src/markdown/satteriMarkdown.ts"
);
const { satteriMathHastPlugins } = await import(
  "../../src/markdown/satteriMath.ts"
);
const { fitDimensions, parseManagedImageUrl } = await import(
  "../../src/lib/images/imageMetadata.ts"
);
const { createSylvanShikiTransformers } = await import(
  "../../src/markdown/shikiPreset.ts"
);
const { parseCodeMeta } = await import("../../src/markdown/codeMetaParser.ts");
const { enhanceSatteriImage } = await import(
  "../../src/markdown/imageEnhancement.ts"
);
const { sanitizeRawHtml, sanitizeSatteriElementProperties } = await import(
  "../../src/markdown/satteriHtmlSafety.ts"
);

const activeScheme = SCHEMES[SITE.themeScheme];

test("Satteri Markdown renders KaTeX, Mermaid, Shiki, HTML sanitization, and responsive static images", async () => {
  assert.ok(
    satteriMathHastPlugins.length > 0,
    "math hast plugins are registered",
  );

  const renderer = await createSatteriMarkdownProcessor({
    syntaxHighlight: {
      type: "shiki",
      excludeLangs: ["math"],
    },
    shikiConfig: {
      defaultColor: false,
      wrap: false,
      themes: {
        light: activeScheme.shiki.light,
        dark: activeScheme.shiki.dark,
      },
      transformers: createSylvanShikiTransformers(),
    },
    features: {
      math: true,
    },
    mdastPlugins: satteriMdastPlugins,
    hastPlugins: satteriHastPlugins,
  });

  const markdown = String.raw`
Inline math should render as KaTeX: $x^2 + y^2 = z^2$.

Block math should render as display KaTeX:

$$
E = mc^2
$$

Aligned display math should preserve nested KaTeX and MathML:

$$
\begin{aligned}
a &= b + c \\
d &= e + f
\end{aligned}
$$

Inline paired raw HTML: X<sup>2</sup>, H<sub>2</sub>O, and <kbd>Ctrl</kbd>[^fn1].

[^fn1]: Footnote regression check.

<details>
<summary>Click for details</summary>

Hidden **content** should stay inside the details element.

- first item
- second item

</details>

~~~mermaid
flowchart TD
  开始[开始] --> 判断{条件判断}
  判断 -->|是| 处理[处理]
  判断 -->|否| 结束[结束]
~~~

~~~ts file="example.ts"
const answer = 42;
~~~

~~~ts
const defaultCodeBlockShouldScroll = "without wrap meta ".repeat(20);
~~~

~~~ts collapse file="scroll-fold.ts"
const collapsedCodeBlockShouldScroll = "collapse keeps default horizontal scrolling ".repeat(20);
~~~

~~~ts wrap collapse file="wrapped-example.ts"
const wrappedCodeBlockShouldOptIn = "with wrap, collapse, and file metadata";
~~~

~~~ts nolines
const withoutLineNumbers = true;
~~~

<style>body { background: red; }</style>

<div style="position: fixed; inset: 0;" onclick="alert(1)">Unsafe style</div>

<pre class="astro-code" style="position: fixed; --shiki-light: #fff;"><code><span style="color: red; --shiki-light: #fff;">Fake generated code</span></code></pre>

![Managed image](https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp)

<img src="https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp" alt="Custom width" width="360" loading="eager" data-no-lightbox data-no-dim />
`;

  const result = await renderer.render(markdown, {
    fileURL: new URL("file:///markdown-rendering-regression.md"),
    frontmatter: {},
  });

  const html = result.code;
  const mathMlCount = html.match(/<math\b/g)?.length ?? 0;
  const displayMathCount =
    html.match(/<span class="katex-display"[^>]*>/g)?.length ?? 0;

  assert.match(
    html,
    /<span class="katex"[^>]*>/,
    "inline math renders with KaTeX",
  );
  assert.equal(
    displayMathCount,
    2,
    "block and aligned math render as display math",
  );
  assert.ok(mathMlCount >= 3, "inline, block, and aligned math include MathML");
  assert.doesNotMatch(
    html,
    /<pre[^>]*>\s*<code[^>]*language-math/,
    "display math is not left as a code block",
  );
  assert.doesNotMatch(
    html,
    /<span class="katex-display"[^>]*><\/span>/,
    "display math is not flattened into an empty KaTeX node",
  );
  assert.match(
    html,
    /<details>[\s\S]*<summary>Click for details<\/summary>[\s\S]*Hidden <strong>content<\/strong> should stay inside the details element\.[\s\S]*<ul>[\s\S]*first item[\s\S]*second item[\s\S]*<\/ul>[\s\S]*<\/details>/,
    "details preserve rendered Markdown content inside the collapsible element",
  );
  assert.doesNotMatch(
    html,
    /<\/details>\s*<p>Hidden/,
    "details content is not emitted after the closing details tag",
  );
  assert.doesNotMatch(
    html,
    /background:\s*red/i,
    "raw HTML style tag content is removed",
  );
  assert.match(
    html,
    /<figure class="mermaid-diagram"><svg\b(?=[^>]*\bclass="[^"]*\bmmd-svg\b)(?=[^>]*\bstyle="[^"]*--bg:var\(--diagram-bg\)[^"]*--surface:var\(--diagram-node-fill\))/i,
    "Merloom renders external-styled SVG with CSS variable bindings",
  );
  assert.doesNotMatch(
    html,
    /<figure class="mermaid-diagram">[\s\S]*?<style\b/i,
    "Merloom external styleMode emits no inline <style> tags inside rendered diagrams",
  );
  for (const label of ["开始", "条件判断", "处理", "结束"]) {
    assert.match(
      html,
      new RegExp(`>${label}<`),
      `Mermaid renders the CJK label: ${label}`,
    );
  }
  assert.doesNotMatch(
    html,
    /data-sylvan-mermaid-token/i,
    "internal Mermaid trust token is removed from rendered HTML",
  );
  assert.match(
    html,
    /<pre(?=[^>]*class="[^"]*\bastro-code\b)(?=[^>]*\sdata-filename="example\.ts")[^>]*>/i,
    "Shiki code block keeps filename metadata on data-filename",
  );
  assert.match(
    html,
    /<span class="line-number" aria-hidden="true" data-pagefind-ignore(?:="")?>1<\/span>/,
    "Shiki code blocks render non-selectable, pagefind-ignored line numbers by default",
  );
  assert.match(
    html,
    /<pre(?=[^>]*class="[^"]*\bastro-code\b)(?=[^>]*\sdata-nolines="true")[^>]*>(?:(?!<\/pre>)[\s\S])*withoutLineNumbers/i,
    "nolines code blocks preserve data-nolines attribute",
  );
  assert.doesNotMatch(
    html,
    /<pre(?=[^>]*class="[^"]*\bastro-code\b)(?=[^>]*>(?:(?!<\/pre>)[\s\S])*defaultCodeBlockShouldScroll)[^>]*\sdata-wrap=/i,
    "code blocks do not wrap unless wrap meta is present",
  );
  assert.match(
    html,
    /<pre(?=[^>]*class="[^"]*\bastro-code\b)(?=[^>]*\sdata-collapse="true")(?=[^>]*\sdata-filename="scroll-fold\.ts")(?=[^>]*>(?:(?!<\/pre>)[\s\S])*collapsedCodeBlockShouldScroll)[^>]*>/i,
    "collapse and filename metadata are preserved without requiring wrap",
  );
  assert.doesNotMatch(
    html,
    /<pre(?=[^>]*class="[^"]*\bastro-code\b)(?=[^>]*>(?:(?!<\/pre>)[\s\S])*collapsedCodeBlockShouldScroll)[^>]*\sdata-wrap=/i,
    "collapsed code blocks keep default scroll behavior unless wrap meta is present",
  );
  assert.match(
    html,
    /<pre(?=[^>]*class="[^"]*\bastro-code\b)(?=[^>]*\sdata-wrap="true")(?=[^>]*\sdata-collapse="true")(?=[^>]*\sdata-filename="wrapped-example\.ts")(?=[^>]*>(?:(?!<\/pre>)[\s\S])*wrappedCodeBlockShouldOptIn)[^>]*>/i,
    "wrap meta is preserved alongside collapse and filename metadata",
  );
  assert.match(
    html,
    /<span style="--shiki-light:[^"]*--shiki-dark:/i,
    "Shiki token spans keep renderer-owned color variables",
  );
  assert.doesNotMatch(
    html,
    /position:\s*fixed/i,
    "raw HTML style attributes are removed without rejecting renderer-owned styles",
  );
  assert.doesNotMatch(
    html,
    /color:\s*red/i,
    "raw HTML cannot smuggle non-whitelisted styles through generated code classes",
  );
  assert.doesNotMatch(
    html,
    /\sonclick=/i,
    "raw HTML event handler attributes are removed",
  );
  assert.match(
    html,
    /<a(?=[^>]*\bdata-lightbox(?:="")?)(?=[^>]*\bhref="https:\/\/img\.sylvan\.me\/2026\/05\/endfield-b7d47cbc\/full\.webp")(?=[^>]*\bdata-pswp-width="1920")(?=[^>]*\bdata-pswp-height="1200")[^>]*><picture><source(?=[^>]*\btype="image\/avif")(?=[^>]*w700\.avif 700w, https:\/\/img\.sylvan\.me\/2026\/05\/endfield-b7d47cbc\/w1400\.avif 1400w)[^>]*><img(?=[^>]*\bsrc="https:\/\/img\.sylvan\.me\/2026\/05\/endfield-b7d47cbc\/w1400\.webp")(?=[^>]*\bwidth="1920")(?=[^>]*\bheight="1200")(?=[^>]*\bloading="lazy")(?=[^>]*\bdecoding="async")[^>]*><\/picture><\/a>/i,
    "managed image expands into lightbox anchor + AVIF/WebP <picture> with exact dimensions and lazy loading",
  );
  assert.match(
    html,
    /<picture><source[^>]*sizes="\(max-width: 400px\) calc\(100vw - 2\.5rem\), 360px"[^>]*><img(?=[^>]*\balt="Custom width")(?=[^>]*\bwidth="360")(?=[^>]*\bheight="225")(?=[^>]*\bloading="eager")(?=[^>]*\bdata-no-dim(?:="")?)[^>]*><\/picture>/i,
    "explicit width scales proportional height/sizes, keeps loading=eager and data-no-dim, and respects data-no-lightbox",
  );
  assert.match(
    html,
    /X<sup>2<\/sup>.*H<sub>2<\/sub>O.*<kbd>Ctrl<\/kbd>/,
    "paired inline raw HTML tags (sup, sub, kbd) preserve their inner text",
  );
  assert.doesNotMatch(
    html,
    /<h2[^>]+id="footnote-label"[^>]*>[\s\S]*?heading-link[\s\S]*?<\/h2>/,
    "visible footnote heading does not receive a focusable heading-link anchor",
  );
  assert.match(
    html,
    /<span class="katex-display"[^>]*data-pagefind-ignore(?:="")?/i,
    "KaTeX display blocks are marked data-pagefind-ignore so MathML symbols do not garble search snippets",
  );
  assert.match(
    html,
    /<span class="katex"[^>]*data-pagefind-ignore(?:="")?/i,
    "KaTeX inline math is marked data-pagefind-ignore so MathML symbols do not garble search snippets",
  );
});

test("Satteri A11y plugin localizes heading anchors, task checkboxes, and GFM footnotes per locale", async () => {
  const renderer = await createSatteriMarkdownProcessor({
    syntaxHighlight: false,
    mdastPlugins: satteriMdastPlugins,
    hastPlugins: satteriHastPlugins,
  });

  const sample = [
    "## 章节标题",
    "",
    "- [x] Done",
    "- [ ] Todo",
    "",
    "Footnote ref[^a].",
    "",
    "[^a]: Note body.",
  ].join("\n");

  const zhOut = (
    await renderer.render(sample, {
      fileURL: new URL("file:///src/data/blog/sample/zh.md"),
      frontmatter: { locale: "zh" },
    })
  ).code;

  assert.match(
    zhOut,
    /class="heading-link"[^>]*aria-label="复制「章节标题」的链接"/,
    "zh heading link uses localized copy-link aria-label with heading text",
  );
  assert.match(
    zhOut,
    /aria-label="已完成任务"/,
    "zh completed task checkbox is localized",
  );
  assert.match(
    zhOut,
    /aria-label="未完成任务"/,
    "zh incomplete task checkbox is localized",
  );
  assert.match(
    zhOut,
    /<h2[^>]+id="footnote-label"[^>]*>脚注<\/h2>/,
    "zh GFM footnotes heading is localized",
  );
  assert.doesNotMatch(
    zhOut,
    /<h2[^>]+id="footnote-label"[^>]*sr-only/,
    "footnote heading is visibly rendered (sr-only removed)",
  );
  assert.match(
    zhOut,
    /data-footnote-backref[^>]*aria-label="返回正文 1"/,
    "zh footnote backref aria-label is localized",
  );

  const ruOut = (
    await renderer.render(sample.replace("章节标题", "Раздел"), {
      fileURL: new URL("file:///src/data/blog/sample/ru.md"),
      frontmatter: {},
    })
  ).code;

  assert.match(
    ruOut,
    /class="heading-link"[^>]*aria-label="Скопировать ссылку на «Раздел»"/,
    "ru heading link resolves locale from filename fallback",
  );
  assert.match(
    ruOut,
    /<h2[^>]+id="footnote-label"[^>]*>Сноски<\/h2>/,
    "ru GFM footnotes heading is localized",
  );
  assert.match(
    ruOut,
    /data-footnote-backref[^>]*aria-label="Вернуться к тексту 1"/,
    "ru footnote backref aria-label is localized",
  );
});

test("managed image URL parser validates paths and fitDimensions caps width without upscaling or crushing tall screenshots", () => {
  assert.deepEqual(
    parseManagedImageUrl(
      "https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp#section",
    ),
    { id: "2026/05/endfield-b7d47cbc", file: "w1400.webp" },
  );
  assert.equal(
    parseManagedImageUrl(
      "https://img.sylvan.me/2026/../secret-b7d47cbc/a.webp",
    ),
    null,
    "rejects traversal segments",
  );
  assert.equal(
    parseManagedImageUrl(
      "https://img.sylvan.me/2026/05/endfield-b7d47cbc/bad.png",
    ),
    null,
    "rejects unexpected extension",
  );
  assert.equal(
    parseManagedImageUrl(
      "https://example.com/2026/05/endfield-b7d47cbc/w700.webp",
    ),
    null,
    "rejects external origins",
  );

  // Camera photo capped to 2560w
  assert.deepEqual(fitDimensions(4000, 3000, 2560), {
    width: 2560,
    height: 1920,
  });
  // Small image is never upscaled
  assert.deepEqual(fitDimensions(520, 320, 1400), { width: 520, height: 320 });
  // Tall screenshot keeps full readable width without being crushed to a square box
  assert.deepEqual(fitDimensions(1200, 5000, 3840), {
    width: 1200,
    height: 5000,
  });
  // Extreme height beyond WebP format ceiling is scaled down proportionally
  assert.deepEqual(fitDimensions(1200, 32000, 3840), {
    width: 600,
    height: 16000,
  });
});

test("Markdown safety strips <template>/SMIL/dangerous attrs, keeps <figure><figcaption>, and fixes heading/lightbox edge cases", async () => {
  const renderer = await createSatteriMarkdownProcessor({
    syntaxHighlight: false,
    features: { math: true },
    mdastPlugins: satteriMdastPlugins,
    hastPlugins: satteriHastPlugins,
  });

  const sample = `
# Intro

## Intro

## Formula $x^2$

## Footnote Label

<template data-code-header-template><img src=x onerror=alert(1)></template>
<div><template data-code-header-template><img src="https://evil.example/x" onerror="alert(1)"></template></div>
<base href="https://evil.example/"><svg><animate attributeName="href" values="javascript:alert(1)" /></svg>
<a href="https://example.com" ping="https://evil.example/p">Safe link</a>

<figure>

![Fig](https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp)

<figcaption>

Caption with [link](https://example.com)

</figcaption>

</figure>

[**![Linked](https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp)**](https://example.com)
`;

  const result = await renderer.render(sample, {
    fileURL: new URL("file:///src/data/blog/sample/en.md"),
    frontmatter: { locale: "en" },
  });
  const html = result.code;

  assert.doesNotMatch(
    html,
    /<template|data-code-header-template|evil\.example\/x|onerror=|alert\(1\)|<base\b|<animate\b|\sping=/i,
    "blocks template XSS (including parse5 template.content), base, SVG SMIL animate, and ping attribute",
  );
  assert.match(
    html,
    /<h1[^>]+id="intro"/,
    "h1 receives deterministic deduplicated id",
  );
  assert.match(
    html,
    /<h2[^>]+id="intro-2"/,
    "h2 colliding with h1 is deduplicated cleanly",
  );
  assert.doesNotMatch(
    html,
    /formula-x2x2x2/i,
    "math heading ID is computed before KaTeX expansion",
  );
  const formulaHeading = result.metadata.headings.find(
    (h) => h.slug === "formula-x-2",
  );
  assert.ok(formulaHeading, "math heading slug is clean");
  assert.doesNotMatch(
    formulaHeading.text,
    /x2x2/i,
    "TOC heading text is not duplicated by KaTeX MathML/HTML",
  );
  assert.match(
    html,
    /<h2[^>]+id="footnote-label"[^>]*>Footnote Label<a class="heading-link"/,
    "prose heading named Footnote Label outside data-footnotes section is not hijacked",
  );
  assert.match(
    html,
    /<figure>[\s\S]*<figcaption>[\s\S]*Caption with <a href="https:\/\/example\.com">link<\/a>[\s\S]*<\/figcaption>[\s\S]*<\/figure>/,
    "nested figure/figcaption split across raw HTML blocks stays properly wrapped",
  );
  assert.doesNotMatch(
    html,
    /<a\b[^>]*>(?:(?!<\/a>)[\s\S])*?<a\b[^>]*data-lightbox/i,
    "linked bold image does not emit illegal nested anchors",
  );
  assert.match(
    html,
    /<a href="https:\/\/example\.com"><strong><picture>/i,
    "linked bold image still receives responsive <picture> without nested anchor",
  );
});

test("Sanitizer blocks CSS escape/comment & NBSP srcset bypasses, and preserves paired inline raw HTML safely", async () => {
  const escapedStyle = sanitizeSatteriElementProperties(
    {
      style: "color:\\2f*;background:url(https://evil.com)",
      "data-sylvan-mermaid-token": "forged",
      "data-lightbox-labels": "forged",
    },
    { allowStyle: true },
  );
  assert.equal("style" in escapedStyle, false);
  assert.equal("data-sylvan-mermaid-token" in escapedStyle, false);
  assert.equal("data-lightbox-labels" in escapedStyle, false);

  const commentStyle = sanitizeSatteriElementProperties(
    { style: "color:\\/*;background:url(https://evil.com)" },
    { allowStyle: true },
  );
  assert.equal("style" in commentStyle, false);

  const nbspSrcset = sanitizeRawHtml(
    '<img src="x" srcset="foo\u00a0(x, javascript:alert(1) 2x">',
  );
  assert.doesNotMatch(nbspSrcset, /javascript:/i);

  const protoEntity = sanitizeRawHtml('<a href="&constructor;">x</a>');
  assert.doesNotMatch(protoEntity, /function Object/i);

  const renderer = await createSatteriMarkdownProcessor({
    syntaxHighlight: false,
    features: { math: true },
    mdastPlugins: satteriMdastPlugins,
    hastPlugins: satteriHastPlugins,
  });

  const md = [
    '<a href="https://example.com">click</a> and <span>hello</span>',
    "",
    '<a href="https://example.com"><img src="https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp"></a>',
    "",
    '<a href="https://example.com">![md](https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp)</a>',
    "",
    '<picture><img src="https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp"></picture>',
    "",
    "<div data-gallery>",
    "",
    "![in gallery](https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp)",
    "",
    "</div>",
    "",
    '<img src="https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp" height="300" alt="Height only">',
    "",
    '<img src="https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp" data-no-lightbox="false" loading="" decoding="" alt="Keep lb">',
    "",
    "> [!NOTE]   ",
    "> clean body",
    "",
    '<figure class="mermaid-diagram"><style>body{display:none}</style><svg style="position:fixed"></svg></figure>',
    "",
    "```mermaid",
    "pie",
    '  "A" : 40',
    '  "B" : 60',
    "```",
    "",
    "```mermaid",
    "not-a-valid-diagram ???",
    "```",
    "",
    "$$",
    "\\begin{aligned} a &= b \\end{aligned}",
    "$$",
  ].join("\n");

  const warnings = [];
  const origWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(" "));
  let html;
  try {
    html = (
      await renderer.render(md, {
        fileURL: new URL("file:///src/data/blog/sample/en.md"),
        frontmatter: { locale: "en" },
      })
    ).code;
  } finally {
    console.warn = origWarn;
  }

  assert.match(html, /<a href="https:\/\/example\.com">click<\/a>/);
  assert.match(html, /<span>hello<\/span>/);
  assert.doesNotMatch(
    html,
    /<a\b[^>]*>(?:(?!<\/a>)[\s\S])*?<a\b[^>]*data-lightbox/i,
    "raw inline <a> does not emit nested lightbox anchor",
  );
  assert.doesNotMatch(
    html,
    /<picture\b[^>]*>(?:(?!<\/picture>)[\s\S])*?<picture\b/i,
    "raw inline <picture> does not emit nested <picture>",
  );
  assert.match(
    html,
    /<div data-gallery="">[\s\S]*in gallery[\s\S]*<\/div>/,
    "cross-blank-line div keeps its gallery children inside",
  );
  assert.match(
    html,
    /<img(?=[^>]*alt="Height only")(?=[^>]*width="480")(?=[^>]*height="300")(?=[^>]*sizes="\(max-width: 520px\) calc\(100vw - 2\.5rem\), 480px")[^>]*>/i,
    "height-only image computes proportional width and sizes",
  );
  assert.match(
    html,
    /<a[^>]*data-lightbox[^>]*>[\s\S]*<img(?=[^>]*alt="Keep lb")(?=[^>]*loading="lazy")(?=[^>]*decoding="async")[^>]*>/i,
    "data-no-lightbox=false keeps lightbox and empty loading/decoding fall back to defaults",
  );
  assert.doesNotMatch(html, /<p><br\s*\/?>\s*clean body/i);
  assert.doesNotMatch(html, /display:none|position:fixed/i);
  assert.match(html, /<svg[^>]*class="[^"]*\bmmd-svg\b/);
  assert.match(html, /<pre[^>]*>[\s\S]*not-a-valid-diagram/);
  assert.ok(
    warnings.some((w) => w.includes("[mermaid]")),
    "invalid Mermaid logs a warning before falling back",
  );
  const annotation = html.match(
    /<annotation encoding="application\/x-tex">([\s\S]*?)<\/annotation>/,
  )?.[1];
  assert.ok(annotation && !annotation.includes("\\def\\arraystretch"));

  const enhanced = enhanceSatteriImage(
    {
      src: "https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp",
      srcset: "legacy 1x",
    },
    { allowLightbox: false, allowPicture: false },
  );
  assert.equal(enhanced.kind, "properties");
  assert.equal("srcset" in enhanced.properties, false);
  assert.equal(typeof enhanced.properties.srcSet, "string");

  assert.deepEqual(parseCodeMeta('file="my file.ts"\tcollapse'), {
    collapse: true,
    file: "my file.ts",
    nolines: false,
    wrap: false,
  });
  assert.equal(parseCodeMeta('file="don\'t.ts"').file, "don't.ts");
});
