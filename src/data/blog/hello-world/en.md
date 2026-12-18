---
locale: en
pubDatetime: 2026-12-18T00:00:00Z
title: Hello, World
description: A typography and rendering specimen for blog.sylvan.me covering headings, responsive images, alerts, code blocks, Merloom diagrams, KaTeX math, and footnotes.
math: true
license: cc-by-nc-sa-4.0
aiLabel: made-with-ai
tags:
  - test
series: astro-blog-rendering
---

This post serves as a live specimen for the `blog.sylvan.me` typography and rendering pipeline. The site is built with [Astro 7](https://astro.build/), Sätteri Markdown, native CSS cascade layers (`@layer`), and 9 switchable light/dark themes (`everforest` by default).

Every edition — Chinese, English, Japanese, and Russian — shares a single Giscus discussion thread keyed by a fixed `term`, and the comment frame stays synchronized when toggling between light and dark themes.

---

## Typography & Basics

The reading column is set to `43.75rem` (`700px` at a `16px` root), paired with a `14rem` sticky table of contents on desktop. Inline formatting supports **bold**, *italic*, ***bold italic***, ~~strikethrough~~, `inline code`, superscripts like X<sup>2</sup> (or $x^2$), and subscripts like H<sub>2</sub>O.

- **Unordered lists** group parallel ideas cleanly
  - Nested items preserve balanced indentation
    - Deeper levels remain calm and legible
- **Ordered lists** capture sequential steps

1. Write and verify locally on `dev` with `pnpm run ci`.
2. Pre-cut and upload responsive AVIF/WebP variants via `pnpm img`.
3. Merge into `main` with `--no-ff` to trigger GitHub Actions deployment.

### Task Lists & Tables

- [x] Astro 7 static MPA with 4-locale routing
- [x] Offline responsive image pipeline and PhotoSwipe lightbox
- [x] Build-time Merloom SVG diagrams with semantic tokens
- [ ] Publish the next technical note

| Language | Code | Body Font | Priority |
| :--- | :---: | :--- | ---: |
| 中文 | `zh` | Noto Sans SC | 1 |
| English | `en` | Noto Sans | 2 |
| 日本語 | `ja` | Noto Sans JP | 3 |
| Русский | `ru` | Noto Sans (Cyrillic subset) | 4 |

### Responsive Images & Lightbox

Authors write a standard Markdown image URL; at build time it expands into a `<picture>` element serving AVIF and WebP variants, with PhotoSwipe loaded lazily on click:

![Arknights: Endfield](https://img.sylvan.me/2026/05/endfield-b7d47cbc/w1400.webp)

### An Intentionally Long Section Heading to Verify TOC Truncation and Tooltip Display

When an `h2` or `h3` exceeds the `14rem` table-of-contents rail, the entry truncates with an ellipsis and reveals the full title on hover.

#### Fourth-Level Headings Stay Out of the TOC

`h4` and deeper headings organize prose without crowding the sidebar.

---

## Blockquotes & Alerts

> Good typography stays out of the way — it quietly holds its rhythm across theme switches, font-size changes, and printed pages.
>
> > Keep nested blockquotes to a single level for readability.

All five GitHub-style alerts map directly to semantic color tokens:

> [!NOTE]
> Third-party scripts always load with `async` so they never block page module scripts.

> [!TIP]
> Commits touching only metadata files such as `README.md` or `giscus.json` skip CI builds and deploys automatically.

> [!IMPORTANT]
> Reuse the exact same `img.sylvan.me` URL across all four translations and localize only the `alt` text.

> [!WARNING]
> Local previews use a non-production origin, so Giscus automatically falls back to its built-in light and dark themes.

> [!CAUTION]
> Never commit raw binary images or `.env.local` directly into Git.

---

## Code Blocks

Code blocks are highlighted at build time with Shiki and support line numbers, file labels (`file`), line-number hiding (`nolines`), diff/highlight notation, hanging-indent wrapping (`wrap`), and folding (`collapse`).

### Diff, Line & Word Highlighting

```ts file="config.ts"
// [!code word:everforest]
export const SITE = {
  website: "https://blog.sylvan.me/",
  themeScheme: "everforest", // [!code highlight]
  timezone: "Asia/Bangkok", // [!code --]
  timezone: "Asia/Shanghai", // [!code ++]
} as const;
```

### Compact Commands (`nolines`)

```bash nolines
pnpm run dev
pnpm img
pnpm run ci
```

### Soft Wrapping (`wrap`)

```ts wrap file="query.ts"
export const buildEndpoint = (base: string, params: Record<string, string>) => `${base}?${new URLSearchParams({ strict: "true", category: "Comments", ...params }).toString()}`;
```

### Collapsible with Horizontal Scroll (`collapse`)

```ts collapse file="release-summary.ts"
export interface ReleaseCommit {
  hash: string;
  scope: string;
  subject: string;
  author: string;
}

export function formatReleaseSummary(
  project: string,
  commits: readonly ReleaseCommit[],
  includeFooter = true,
): string {
  const lines = [`# ${project} Release Notes`, ""];

  for (const commit of commits) {
    lines.push(
      `- [${commit.scope}] ${commit.subject} (${commit.hash.slice(0, 7)}) — authored by ${commit.author} — verified with biome, stylelint, tsc, node:test, and astro build`,
    );
  }

  if (includeFooter) {
    lines.push("", `Total commits: ${commits.length}`);
  }

  return lines.join("\n");
}
```

---

## Diagrams (Merloom)

Fenced `mermaid` blocks are compiled at build time by [Merloom](https://github.com/Sylvan-Cheng/merloom) into clean SVGs without inline `<style>` tags. Semantic colors bind to `--diagram-*` CSS variables and adapt across all 9 themes.

### Release Flow (Semantic Palette)

```mermaid
graph LR
    Dev[Develop on dev] --> CI[Run pnpm run ci]
    CI --> Merge[Merge to main]
    Merge --> Verify{Actions verify}
    Verify -->|Pass| Deploy[rsync to VPS]
    Verify -->|Fail| Fix[Fix and retry]
    Fix --> Dev

    classDef ok fill:var(--diagram-success),color:var(--diagram-bg)
    classDef info fill:var(--diagram-info),color:var(--diagram-bg)
    classDef warn fill:var(--diagram-warning),color:var(--diagram-bg)
    class Deploy ok
    class Dev,CI,Merge,Verify info
    class Fix warn
```

### Sequence Diagram

```mermaid
sequenceDiagram
    participant Browser
    participant Caddy as Caddy VPS
    participant Giscus as giscus.app
    participant GitHub as GitHub API
    Browser->>Caddy: Request post HTML and assets
    Caddy-->>Browser: Serve static page and cached fonts
    Browser->>Giscus: Preconnect and idle-mount widget
    Giscus->>GitHub: Fetch matching discussion
    GitHub-->>Giscus: Return comment thread
    Giscus-->>Browser: Render comments iframe
```

### State Diagram

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Ready: iframe loaded
    Loading --> Error: script or network error
    Error --> [*]
    Ready --> [*]
```

---

## Math (KaTeX)

KaTeX CSS and core `.woff2` fonts load only on posts that contain math or set `math: true`. Inline examples: mass-energy equivalence $E = mc^2$ and Euler's identity $e^{i\pi} + 1 = 0$.

Gaussian integral:

$$
\int_{0}^{\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$

Aligned multi-line equations (Maxwell's equations in differential form):

$$
\begin{aligned}
\nabla \times \mathbf{B} - \frac{1}{c}\frac{\partial \mathbf{E}}{\partial t} &= \frac{4\pi}{c}\mathbf{J} \\
\nabla \cdot \mathbf{E} &= 4\pi\rho \\
\nabla \times \mathbf{E} + \frac{1}{c}\frac{\partial \mathbf{B}}{\partial t} &= \mathbf{0} \\
\nabla \cdot \mathbf{B} &= 0
\end{aligned}
$$

---

## Footnotes & Disclosure

Posts support GFM footnotes[^1] with inline preview popovers on hover or click, alongside anchor jumps to the bottom list.[^2]

<details>
<summary>View client scripts active on this page</summary>

- `heading-copy.ts`: copies heading anchor links with accessible feedback.
- `code-block.ts`: copy button, soft-wrap toggle, and collapse/expand control.
- `footnotes.ts`: inline footnote popover previews.
- `lightbox.ts`: PhotoSwipe lightbox (mounted only when a post has images).
- `giscus.ts`: preconnect, idle/scroll preloading, and loading/error states.

</details>

[^1]: Footnote markers and back-reference `aria-label` strings are localized automatically per locale.
[^2]: This specimen is also long enough to verify vertical rhythm across `PostEndMeta`, previous/next navigation, and Giscus comments.
