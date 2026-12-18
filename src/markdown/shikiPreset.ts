import {
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerNotationWordHighlight,
} from "@shikijs/transformers";
import type { Element } from "hast";
import { parseCodeMeta } from "./codeMetaParser.ts";
import { getTextContent, toClassList } from "./hastUtils.ts";

type ShikiTransformer = ReturnType<typeof transformerNotationDiff>;

const MAX_HANGING_INDENT_CH = 20;

function measureLeadingIndentCh(lineEl: Element): number {
  const raw = getTextContent(lineEl);
  let cols = 0;
  for (const ch of raw) {
    if (ch === " ") {
      cols += 1;
    } else if (ch === "\t") {
      cols += 2;
    } else {
      break;
    }
    if (cols >= MAX_HANGING_INDENT_CH) return MAX_HANGING_INDENT_CH;
  }
  return cols;
}

/**
 * Parse Markdown code fence meta attributes onto `<pre>`:
 * - `file="name"` -> `data-filename="name"`
 * - `collapse`    -> `data-collapse="true"`
 * - `nolines`     -> `data-nolines="true"`
 * - `wrap`        -> `data-wrap="true"`
 */
function transformerCodeMeta(): ShikiTransformer {
  return {
    name: "sylvan-code-meta",
    pre(node) {
      const meta = parseCodeMeta(this.options.meta?.__raw);

      if (meta.collapse) {
        node.properties["data-collapse"] = "true";
      }

      if (meta.nolines) {
        node.properties["data-nolines"] = "true";
      }

      if (meta.wrap) {
        node.properties["data-wrap"] = "true";
      }

      if (meta.file) {
        node.properties["data-filename"] = meta.file;
      }
    },
  };
}

/**
 * Count lines (`data-line-count`), annotate leading indent (`--code-indent`)
 * for hanging wrap continuation, prepend non-selectable line numbers unless
 * `nolines`, and move keyboard scroll focus (`tabindex="0"`) from `<pre>` to
 * the actual scrollable `<code>` element.
 */
function transformerLineNumbers(): ShikiTransformer {
  return {
    name: "sylvan-line-numbers",
    pre(node) {
      const code = node.children.find(
        (child): child is Element =>
          child.type === "element" && child.tagName === "code",
      );
      if (!code) return node;

      delete node.properties.tabindex;
      delete node.properties.tabIndex;

      const filename =
        typeof node.properties["data-filename"] === "string"
          ? node.properties["data-filename"]
          : "";
      const rawLang =
        typeof this.options.lang === "string"
          ? this.options.lang.trim().toLowerCase()
          : "";
      const language =
        rawLang &&
        rawLang !== "plaintext" &&
        rawLang !== "text" &&
        rawLang !== "txt"
          ? rawLang
          : "";
      code.properties = {
        ...code.properties,
        tabIndex: 0,
        role: "group",
        "aria-label": filename || language || "code",
      };

      const skipLineNumbers = node.properties["data-nolines"] !== undefined;
      let lineNumber = 0;
      const visit = (el: Element): void => {
        const classes = toClassList(
          el.properties?.class ?? el.properties?.className,
        );
        if (classes.includes("line")) {
          lineNumber += 1;
          const indentCh = measureLeadingIndentCh(el);
          if (indentCh > 0) {
            const existingStyle =
              typeof el.properties?.style === "string"
                ? el.properties.style.trim()
                : "";
            const nextStyle = existingStyle
              ? `${existingStyle.replace(/;$/, "")}; --code-indent: ${indentCh}ch;`
              : `--code-indent: ${indentCh}ch;`;
            el.properties = { ...el.properties, style: nextStyle };
          }
          if (!skipLineNumbers) {
            el.children.unshift({
              type: "element",
              tagName: "span",
              properties: {
                className: ["line-number"],
                ariaHidden: "true",
                "data-pagefind-ignore": "",
              },
              children: [{ type: "text", value: String(lineNumber) }],
            });
          }
          return;
        }
        for (const child of el.children) {
          if (child.type === "element") visit(child);
        }
      };

      visit(code);
      if (lineNumber > 0) {
        node.properties["data-line-count"] = String(lineNumber);
        if (!skipLineNumbers) {
          const digits = Math.min(3, Math.max(1, String(lineNumber).length));
          node.properties["data-ln-digits"] = String(digits);
        }
      }
      return node;
    },
  };
}

export function createSylvanShikiTransformers(): ShikiTransformer[] {
  return [
    // codeMeta sets data-nolines before lineNumbers decides whether to skip.
    transformerCodeMeta(),
    transformerLineNumbers(),
    transformerNotationHighlight(),
    transformerNotationWordHighlight(),
    transformerNotationDiff({ matchAlgorithm: "v3" }),
  ];
}
