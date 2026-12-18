import type { SatteriProcessorOptions } from "@astrojs/markdown-satteri";
import type { Element, ElementContent, RootContent } from "hast";
import { MermaidError, renderMermaidSVG } from "merloom";
import {
  DEFAULT_LOCALE,
  isLocale,
  LOCALES,
  type Locale,
} from "../i18n/config.ts";
import { UI } from "../i18n/ui.ts";
import { t, tp } from "../i18n/utils.ts";
import { getTextContent, isElement, toClassList } from "./hastUtils.ts";
import { buildHeadingId } from "./headingIds.ts";
import {
  enhanceRawHtmlImages,
  enhanceSatteriImage,
} from "./imageEnhancement.ts";
import { wrapMermaidSvg } from "./mermaidMarkup.ts";
import {
  BLOCKED_HTML_TAGS,
  sanitizeRawHtml,
  sanitizeSatteriElementProperties,
} from "./satteriHtmlSafety.ts";
import { satteriMathHastPlugins } from "./satteriMath.ts";

type SatteriMdastPlugin = NonNullable<
  SatteriProcessorOptions["mdastPlugins"]
>[number];
type SatteriHastPlugin = NonNullable<
  SatteriProcessorOptions["hastPlugins"]
>[number];
type SatteriHastVisitor = Extract<SatteriHastPlugin, { raw?: unknown }>;
type SatteriHastContext = Parameters<NonNullable<SatteriHastVisitor["raw"]>>[1];
type SatteriHastNode = Parameters<SatteriHastContext["parent"]>[0];

const ALERTS = {
  note: {
    label: "NOTE",
    path: "M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-6.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.5 7.75A.75.75 0 0 1 7.25 7h1a.75.75 0 0 1 .75.75v2.75h.25a.75.75 0 0 1 0 1.5h-2a.75.75 0 0 1 0-1.5h.25v-2h-.25a.75.75 0 0 1-.75-.75ZM8 6a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z",
  },
  tip: {
    label: "TIP",
    path: "M8 1.5c-2.363 0-4 1.69-4 3.75 0 .984.424 1.625.984 2.304l.214.253c.223.264.47.556.673.848.284.411.537.896.621 1.49a.75.75 0 0 1-1.484.211c-.04-.282-.163-.547-.37-.847a8.456 8.456 0 0 0-.542-.68c-.084-.1-.173-.205-.268-.32C3.201 7.75 2.5 6.766 2.5 5.25 2.5 2.31 4.863 0 8 0s5.5 2.31 5.5 5.25c0 1.516-.701 2.5-1.328 3.259-.095.115-.184.22-.268.319-.207.245-.383.453-.541.681-.208.3-.33.565-.37.847a.751.751 0 0 1-1.485-.212c.084-.593.337-1.078.621-1.489.203-.292.45-.584.673-.848.075-.088.147-.173.213-.253.561-.679.985-1.32.985-2.304 0-2.06-1.637-3.75-4-3.75ZM5.75 12h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1 0-1.5ZM6 15.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 0 1.5h-2.5a.75.75 0 0 1-.75-.75Z",
  },
  important: {
    label: "IMPORTANT",
    path: "M0 1.75C0 .784.784 0 1.75 0h12.5C15.216 0 16 .784 16 1.75v9.5A1.75 1.75 0 0 1 14.25 13H8.06l-2.573 2.573A1.458 1.458 0 0 1 3 14.543V13H1.75A1.75 1.75 0 0 1 0 11.25Zm1.75-.25a.25.25 0 0 0-.25.25v9.5c0 .138.112.25.25.25h2a.75.75 0 0 1 .75.75v1.19l2.72-2.72a.749.749 0 0 1 .53-.22h6.5a.25.25 0 0 0 .25-.25v-9.5a.25.25 0 0 0-.25-.25Zm7 2.25v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 9a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z",
  },
  warning: {
    label: "WARNING",
    path: "M6.457 1.047c.659-1.234 2.427-1.234 3.086 0l6.082 11.378A1.75 1.75 0 0 1 14.082 15H1.918a1.75 1.75 0 0 1-1.543-2.575Zm1.763.707a.25.25 0 0 0-.44 0L1.698 13.132a.25.25 0 0 0 .22.368h12.164a.25.25 0 0 0 .22-.368Zm.53 3.996v2.5a.75.75 0 0 1-1.5 0v-2.5a.75.75 0 0 1 1.5 0ZM9 11a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z",
  },
  caution: {
    label: "CAUTION",
    path: "M4.47.22A.749.749 0 0 1 5 0h6c.199 0 .389.079.53.22l4.25 4.25c.141.14.22.331.22.53v6a.749.749 0 0 1-.22.53l-4.25 4.25A.749.749 0 0 1 11 16H5a.749.749 0 0 1-.53-.22L.22 11.53A.749.749 0 0 1 0 11V5c0-.199.079-.389.22-.53Zm.84 1.28L1.5 5.31v5.38l3.81 3.81h5.38l3.81-3.81V5.31L10.69 1.5ZM8 4a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 8 4Zm0 8a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z",
  },
} as const;

type AlertType = keyof typeof ALERTS;

function isAlertType(value: string): value is AlertType {
  return Object.hasOwn(ALERTS, value);
}

function text(value: string): ElementContent {
  return { type: "text", value };
}

function svgIcon(path: string): Element {
  return {
    type: "element",
    tagName: "svg",
    properties: {
      className: ["octicon"],
      viewBox: "0 0 16 16",
      width: 16,
      height: 16,
      ariaHidden: "true",
    },
    children: [
      {
        type: "element",
        tagName: "path",
        properties: { d: path },
        children: [],
      },
    ],
  };
}

function findAncestor(
  node: Readonly<SatteriHastNode>,
  ctx: SatteriHastContext,
  predicate: (ancestor: Element) => boolean,
): Element | undefined {
  let current = ctx.parent(node);
  while (current !== undefined) {
    if (isElement(current) && predicate(current)) return current;
    current = ctx.parent(current);
  }
  return undefined;
}

function getImageAncestorFlags(
  node: Readonly<SatteriHastNode>,
  ctx: SatteriHastContext,
): { insideAnchor: boolean; insidePicture: boolean } {
  let insideAnchor = false;
  let insidePicture = false;
  let current = ctx.parent(node);
  while (current !== undefined) {
    if (isElement(current)) {
      const tag = current.tagName.toLowerCase();
      if (tag === "a") insideAnchor = true;
      else if (tag === "picture") insidePicture = true;
      if (insideAnchor && insidePicture) break;
    }
    current = ctx.parent(current);
  }
  return { insideAnchor, insidePicture };
}

function isFootnotesSection(ancestor: Element): boolean {
  if (ancestor.tagName.toLowerCase() !== "section") return false;
  const props = ancestor.properties;
  if (!props) return false;
  const flag = props.dataFootnotes ?? props["data-footnotes"];
  return flag !== undefined && flag !== false && flag !== null;
}

function hasMathElement(
  node: Readonly<Element | ElementContent | RootContent>,
): boolean {
  if (node.type !== "element") return false;
  if (
    node.tagName === "code" &&
    toClassList(node.properties?.className).includes("language-math")
  ) {
    return true;
  }
  return node.children.some((child) => hasMathElement(child));
}

interface HeadingEntry {
  depth: number;
  slug: string;
  text: string;
}

function isHeadingEntry(value: unknown): value is HeadingEntry {
  return (
    typeof value === "object" &&
    value !== null &&
    "depth" in value &&
    typeof value.depth === "number" &&
    "slug" in value &&
    typeof value.slug === "string" &&
    "text" in value &&
    typeof value.text === "string"
  );
}

function attachCleanMathHeadings(
  data: Record<string, unknown> | undefined,
  cleanMathHeadingsBySlug: ReadonlyMap<string, string>,
): void {
  const astro = data?.astro;
  if (typeof astro !== "object" || astro === null) return;

  const astroObj = astro as Record<string, unknown>;
  let storedHeadings: unknown = astroObj.headings;

  Object.defineProperty(astroObj, "headings", {
    configurable: true,
    enumerable: true,
    get() {
      if (!Array.isArray(storedHeadings)) return storedHeadings;
      return storedHeadings.map((entry) => {
        if (!isHeadingEntry(entry)) return entry;
        const cleanText = cleanMathHeadingsBySlug.get(entry.slug);
        return cleanText !== undefined ? { ...entry, text: cleanText } : entry;
      });
    },
    set(next: unknown) {
      storedHeadings = next;
    },
  });
}

function satteriMermaid(): SatteriMdastPlugin {
  return {
    name: "sylvan-mermaid",
    code(node, ctx) {
      if (node.lang?.trim().toLowerCase() !== "mermaid") return;

      try {
        const svg = renderMermaidSVG(node.value || "", {
          bg: "var(--diagram-bg)",
          fg: "var(--diagram-fg)",
          line: "var(--diagram-line)",
          accent: "var(--diagram-accent)",
          muted: "var(--text-secondary)",
          surface: "var(--diagram-node-fill)",
          border: "var(--diagram-node-stroke)",
          groupFill: "var(--diagram-group-fill)",
          groupHeader: "var(--diagram-group-hdr)",
          innerStroke: "var(--diagram-inner-stroke)",
          keyBadge: "var(--diagram-inner-stroke)",
          palette: [
            "var(--diagram-accent)",
            "var(--diagram-info)",
            "var(--diagram-success)",
            "var(--diagram-warning)",
            "var(--diagram-danger)",
            "var(--important)",
          ],
          transparent: true,
          interactive: true,
          curve: "rounded",
          styleMode: "external",
        });
        ctx.replaceNode(node, {
          raw: wrapMermaidSvg(svg),
          mdxExpressions: false,
        });
      } catch (error: unknown) {
        if (error instanceof MermaidError) {
          const line = node.position?.start?.line;
          console.warn(
            `[mermaid] Skipping invalid diagram${line ? ` (line ${line})` : ""}: ${error.message}`,
          );
          return;
        }
        throw error;
      }
    },
  };
}

function satteriGithubAlerts(): SatteriHastPlugin {
  return {
    name: "sylvan-github-alerts",
    element: {
      filter: ["blockquote"],
      visit(node, ctx) {
        const firstChildIndex = node.children?.findIndex(isElement) ?? -1;
        const firstChild = node.children?.[firstChildIndex];
        if (!isElement(firstChild) || firstChild.tagName !== "p") return;

        const firstText = firstChild.children?.[0];
        if (firstText?.type !== "text") return;

        const match = firstText.value.match(
          /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/,
        );
        const rawType = match?.[1]?.toLowerCase();
        if (!match || !rawType || !isAlertType(rawType)) return;

        const alert = ALERTS[rawType];
        const remaining = firstText.value.slice(match[0].length);
        const restChildren = firstChild.children.slice(1);
        if (remaining.length === 0) {
          while (restChildren.length > 0) {
            const head = restChildren[0];
            if (isElement(head) && head.tagName === "br") {
              restChildren.shift();
              continue;
            }
            if (
              head?.type === "text" &&
              head.value.includes("\n") &&
              head.value.trim() === ""
            ) {
              restChildren.shift();
              continue;
            }
            break;
          }
        }
        const firstParagraphChildren: ElementContent[] =
          remaining.length > 0
            ? [{ ...firstText, value: remaining }, ...restChildren]
            : restChildren;

        const bodyChildren: ElementContent[] = [
          ...(firstParagraphChildren.length > 0
            ? [
                {
                  type: "element" as const,
                  tagName: "p",
                  properties: { ...(firstChild.properties ?? {}) },
                  children: firstParagraphChildren,
                },
              ]
            : []),
          ...node.children.slice(firstChildIndex + 1).filter((child) => {
            return !(child.type === "text" && child.value.trim() === "");
          }),
        ];

        ctx.replaceNode(node, {
          type: "element",
          tagName: "div",
          properties: {
            className: ["markdown-alert", `markdown-alert-${rawType}`],
            dir: "auto",
          },
          children: [
            {
              type: "element",
              tagName: "p",
              properties: {
                className: ["markdown-alert-title"],
                dir: "auto",
              },
              children: [svgIcon(alert.path), text(alert.label)],
            },
            ...bodyChildren,
          ],
        });
      },
    },
  };
}

function satteriSafeHtml(): SatteriHastPlugin {
  return {
    name: "sylvan-safe-html",
    raw(node, ctx) {
      const sanitized = sanitizeRawHtml(node.value);
      if (!sanitized) {
        ctx.removeNode(node);
        return;
      }

      if (sanitized !== node.value) {
        ctx.replaceNode(node, { type: "raw", value: sanitized });
      }
    },
    element: {
      filter: [],
      visit(node, ctx) {
        if (BLOCKED_HTML_TAGS.has(node.tagName.toLowerCase())) {
          ctx.removeNode(node);
          return;
        }

        const sanitized = sanitizeSatteriElementProperties(
          node.properties ?? {},
          { allowStyle: true },
        );
        for (const key of Object.keys(node.properties ?? {})) {
          if (!(key in sanitized)) ctx.setProperty(node, key, null);
        }
      },
    },
  };
}

const RAW_IMG_RE = /<img\b/i;
const RAW_MEDIA_CONTAINER_TAG_RE =
  /<!--[\s\S]*?-->|<(\/)?(a|picture)(?=[\s/>])(?:"[^"]*"|'[^']*'|[^>"'])*>/gi;

function satteriImages(): SatteriHastPlugin {
  return () => {
    let rawAnchorDepth = 0;
    let rawPictureDepth = 0;

    const updateRawDepths = (raw: string): void => {
      for (const match of raw.matchAll(RAW_MEDIA_CONTAINER_TAG_RE)) {
        const tag = match[2]?.toLowerCase();
        if (!tag || match[0].endsWith("/>")) continue;
        const isClosing = Boolean(match[1]);
        if (tag === "a") {
          rawAnchorDepth = isClosing
            ? Math.max(0, rawAnchorDepth - 1)
            : rawAnchorDepth + 1;
        } else if (tag === "picture") {
          rawPictureDepth = isClosing
            ? Math.max(0, rawPictureDepth - 1)
            : rawPictureDepth + 1;
        }
      }
    };

    return {
      name: "sylvan-images",
      raw(node, ctx) {
        const original = node.value;
        if (RAW_IMG_RE.test(original)) {
          const { insideAnchor, insidePicture } = getImageAncestorFlags(
            node,
            ctx,
          );
          const inAnchor = insideAnchor || rawAnchorDepth > 0;
          const inPicture = insidePicture || rawPictureDepth > 0;
          const enhanced = enhanceRawHtmlImages(original, {
            allowLightbox: !inAnchor && !inPicture,
            allowPicture: !inPicture,
          });
          if (enhanced !== original) {
            ctx.replaceNode(node, { type: "raw", value: enhanced });
          }
        }
        updateRawDepths(original);
      },
      element: {
        filter: ["img"],
        visit(node, ctx) {
          const { insideAnchor, insidePicture } = getImageAncestorFlags(
            node,
            ctx,
          );
          const inAnchor = insideAnchor || rawAnchorDepth > 0;
          const inPicture = insidePicture || rawPictureDepth > 0;
          const enhancement = enhanceSatteriImage(node.properties ?? {}, {
            allowLightbox: !inAnchor && !inPicture,
            allowPicture: !inPicture,
          });
          if (enhancement.kind === "element") {
            ctx.replaceNode(node, enhancement.element);
            return;
          }

          if (enhancement.kind === "none") return;

          for (const key of Object.keys(node.properties ?? {})) {
            if (!(key in enhancement.properties)) {
              ctx.setProperty(node, key, null);
            }
          }
          for (const [key, value] of Object.entries(enhancement.properties)) {
            if (node.properties?.[key] !== value) {
              ctx.setProperty(node, key, value);
            }
          }
        },
      },
    };
  };
}

function satteriTableScrollContainers(): SatteriHastPlugin {
  return {
    name: "sylvan-table-scroll-containers",
    element: {
      filter: ["table"],
      visit(node, ctx) {
        const parent = ctx.parent(node);
        if (
          isElement(parent) &&
          toClassList(parent.properties?.className).includes(
            "markdown-table-scroll",
          )
        ) {
          return;
        }

        ctx.wrapNode(node, {
          type: "element",
          tagName: "div",
          properties: {
            className: ["markdown-table-scroll"],
          },
          children: [],
        });
      },
    },
  };
}

const LOCALE_FILE_RE = new RegExp(
  `(?:^|[\\\\/])(${LOCALES.join("|")})\\.md$`,
  "i",
);

function resolveMarkdownLocale(
  fileURL: URL | undefined,
  data: Record<string, unknown> | undefined,
): Locale {
  const astro = data?.astro;
  if (typeof astro === "object" && astro !== null && "frontmatter" in astro) {
    const frontmatter = astro.frontmatter;
    if (
      typeof frontmatter === "object" &&
      frontmatter !== null &&
      "locale" in frontmatter &&
      isLocale(frontmatter.locale)
    ) {
      return frontmatter.locale;
    }
  }

  const pathname = fileURL?.pathname ?? "";
  const fromFile = pathname.match(LOCALE_FILE_RE)?.[1]?.toLowerCase();
  if (isLocale(fromFile)) {
    return fromFile;
  }

  return DEFAULT_LOCALE;
}

function satteriA11y(): SatteriHastPlugin {
  return (factoryCtx) => {
    const locale = resolveMarkdownLocale(factoryCtx.fileURL, factoryCtx.data);
    const usedIds = new Set<string>();
    const cleanMathHeadingsBySlug = new Map<string, string>();
    let mathHeadingsHookAttached = false;

    return {
      name: "sylvan-a11y",
      element: {
        filter: ["input", "a", "h1", "h2", "h3", "h4", "h5", "h6"],
        visit(node, ctx) {
          if (
            node.tagName === "input" &&
            node.properties &&
            node.properties.type === "checkbox" &&
            node.properties.disabled !== undefined
          ) {
            const checked =
              node.properties.checked !== undefined &&
              node.properties.checked !== false;
            ctx.setProperty(
              node,
              "aria-label",
              checked
                ? t(UI.post.taskDone, locale)
                : t(UI.post.taskTodo, locale),
            );
            return;
          }

          if (node.tagName === "a") {
            const props = node.properties ?? {};
            const isFootnoteBackref =
              "dataFootnoteBackref" in props ||
              "data-footnote-backref" in props ||
              toClassList(props.className).includes("data-footnote-backref");
            if (!isFootnoteBackref) return;

            const existing =
              typeof props.ariaLabel === "string"
                ? props.ariaLabel
                : typeof props["aria-label"] === "string"
                  ? props["aria-label"]
                  : "";
            const suffixMatch = existing.match(/(\d+(?:-\d+)?)\s*$/);
            const baseLabel = t(UI.post.backToRef, locale);
            const localized = suffixMatch?.[1]
              ? `${baseLabel} ${suffixMatch[1]}`
              : baseLabel;

            if ("ariaLabel" in props) {
              ctx.setProperty(node, "ariaLabel", localized);
            } else {
              ctx.setProperty(node, "aria-label", localized);
            }
            return;
          }

          if (!/^h[1-6]$/.test(node.tagName)) return;

          const existingId = node.properties?.id;
          const footnotesSection =
            existingId === "footnote-label"
              ? findAncestor(node, ctx, isFootnotesSection)
              : undefined;
          const isFootnoteHeading = footnotesSection !== undefined;
          let id = typeof existingId === "string" ? existingId : undefined;

          if (id) {
            if (usedIds.has(id)) {
              id = buildHeadingId(id, usedIds);
              ctx.setProperty(node, "id", id);
            } else {
              usedIds.add(id);
            }
          } else {
            id = buildHeadingId(getTextContent(node), usedIds);
            ctx.setProperty(node, "id", id);
          }

          if (isFootnoteHeading) {
            if (id !== existingId && footnotesSection) {
              const secProps = footnotesSection.properties ?? {};
              if ("ariaLabelledBy" in secProps) {
                ctx.setProperty(footnotesSection, "ariaLabelledBy", id);
              } else {
                ctx.setProperty(footnotesSection, "aria-labelledby", id);
              }
            }
            const remainingClasses = toClassList(
              node.properties?.className,
            ).filter((cls) => cls !== "sr-only");
            ctx.setProperty(
              node,
              "className",
              remainingClasses.length > 0 ? remainingClasses : null,
            );
            ctx.setField(node, "children", [
              text(t(UI.post.footnotes, locale)),
            ]);
            return;
          }

          const headingText = getTextContent(node).trim();
          if (hasMathElement(node)) {
            cleanMathHeadingsBySlug.set(id, headingText);
            if (!mathHeadingsHookAttached) {
              attachCleanMathHeadings(ctx.data, cleanMathHeadingsBySlug);
              mathHeadingsHookAttached = true;
            }
          }

          if (node.tagName === "h1") {
            return;
          }

          if (toClassList(node.properties?.className).includes("sr-only")) {
            return;
          }

          ctx.appendChild(node, {
            type: "element",
            tagName: "a",
            properties: {
              className: ["heading-link"],
              ariaLabel: tp(UI.post.copySectionLink, locale, headingText),
              href: `#${id}`,
            },
            children: [],
          });
        },
      },
    };
  };
}

const mdastContentTransforms: readonly SatteriMdastPlugin[] = [
  satteriMermaid(),
];

const hastContentTransforms: readonly SatteriHastPlugin[] = [
  satteriGithubAlerts(),
];
// Raw HTML is sanitized before image enhancement can add <picture>/lightbox markup.
const hastSanitizeStage: readonly SatteriHastPlugin[] = [satteriSafeHtml()];
const hastImageEnhancementStage: readonly SatteriHastPlugin[] = [
  satteriImages(),
];
// Heading IDs and TOC text must be extracted before KaTeX expands math into duplicated DOM text.
const hastA11yStage: readonly SatteriHastPlugin[] = [satteriA11y()];
const hastMathRenderStage: readonly SatteriHastPlugin[] = [
  ...satteriMathHastPlugins,
];
const hastTableStage: readonly SatteriHastPlugin[] = [
  satteriTableScrollContainers(),
];

export const satteriMdastPlugins: SatteriMdastPlugin[] = [
  ...mdastContentTransforms,
];

export const satteriHastPlugins: SatteriHastPlugin[] = [
  ...hastContentTransforms,
  ...hastSanitizeStage,
  ...hastImageEnhancementStage,
  ...hastA11yStage,
  ...hastMathRenderStage,
  ...hastTableStage,
];
