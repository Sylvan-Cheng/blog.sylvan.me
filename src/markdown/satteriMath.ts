import type { SatteriProcessorOptions } from "@astrojs/markdown-satteri";
import type { Element } from "hast";
import { fromHtml } from "hast-util-from-html";
import katex from "katex";
import { isElement, toClassList } from "./hastUtils.ts";

type SatteriHastPlugin = NonNullable<
  SatteriProcessorOptions["hastPlugins"]
>[number];

const KATEX_DISPLAY_OPTIONS = {
  displayMode: true,
  output: "htmlAndMathml",
  throwOnError: false,
  trust: false,
} as const;

const KATEX_INLINE_OPTIONS = {
  displayMode: false,
  output: "htmlAndMathml",
  throwOnError: false,
  trust: false,
} as const;

const KATEX_DISPLAY_ARRAYSTRETCH = "1.5";
const KATEX_PLUGIN_CACHE_KEY = `arraystretch-${KATEX_DISPLAY_ARRAYSTRETCH}`;
const MULTILINE_MATH_ENV_PATTERN =
  /\\begin\{(?:align\*?|aligned|alignedat|alignat\*?|gather\*?|gathered|split)\}/;

function isMathCode(node: Element, kind: "inline" | "display"): boolean {
  const classes = toClassList(node.properties?.className);
  if (!classes.includes("language-math")) return false;
  if (kind === "display") return true;
  return classes.includes("math-inline");
}

function renderMath(tex: string, display: boolean): string {
  const html = katex.renderToString(tex, {
    ...(display ? KATEX_DISPLAY_OPTIONS : KATEX_INLINE_OPTIONS),
    ...(display && MULTILINE_MATH_ENV_PATTERN.test(tex)
      ? { macros: { "\\arraystretch": KATEX_DISPLAY_ARRAYSTRETCH } }
      : {}),
  });
  if (html.includes('class="katex-error"')) {
    console.warn(`[katex] Failed to render formula: ${tex.slice(0, 120)}`);
  }
  return html;
}

function katexToElement(html: string): Element {
  const node = fromHtml(html, { fragment: true }).children.find(isElement);
  if (!node) {
    throw new Error("Expected KaTeX to render an HTML element.");
  }
  // Ignore both visual .katex-html and MathML/TeX annotations in Pagefind so
  // combining accents and stripped fraction tokens never pollute search snippets.
  node.properties = {
    ...node.properties,
    "data-pagefind-ignore": "",
  };
  return node;
}

function satteriKatex(): SatteriHastPlugin {
  return {
    name: `sylvan-katex-${KATEX_PLUGIN_CACHE_KEY}`,
    element: [
      {
        filter: ["pre"],
        visit(node, ctx) {
          const code = node.children?.find(
            (child): child is Element =>
              isElement(child) &&
              child.tagName === "code" &&
              isMathCode(child, "display"),
          );
          if (!code) return;

          const html = renderMath(ctx.textContent(code), true);
          ctx.replaceNode(node, katexToElement(html));
        },
      },
      {
        filter: ["code"],
        visit(node, ctx) {
          if (!isMathCode(node, "inline")) return;

          const html = renderMath(ctx.textContent(node), false);
          ctx.replaceNode(node, katexToElement(html));
        },
      },
    ],
  };
}

export const satteriMathHastPlugins: readonly SatteriHastPlugin[] = [
  satteriKatex(),
];
