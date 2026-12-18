import type { Element, ElementContent, Root, RootContent } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";

const REMOVED_TAGS = new Set(["script", "style", "button", "svg"]);
const STRIPPED_ATTRS = new Set([
  "className",
  "decoding",
  "loading",
  "sizes",
  "srcSet",
  "style",
  "tabIndex",
]);

function getClassList(node: Element): string[] {
  const raw: unknown = node.properties?.className;
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === "string") return raw.split(/\s+/).filter(Boolean);
  return [];
}

function hasClass(node: Element, name: string): boolean {
  return getClassList(node).includes(name);
}

function extractText(nodes: readonly RootContent[]): string {
  let out = "";
  for (const node of nodes) {
    if (node.type === "text") {
      out += node.value;
    } else if (node.type === "element") {
      if (hasClass(node, "line-number")) continue;
      out += extractText(node.children);
    }
  }
  return out;
}

function absolutizeUrl(value: unknown, siteBase: string): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return value;
  try {
    return new URL(trimmed, siteBase).href;
  } catch {
    return value;
  }
}

const DEFAULT_DIAGRAM_LABEL = "[Diagram — view on web]";

function cleanElement(
  node: Element,
  siteBase: string,
  postUrl: string,
  diagramLabel: string,
): ElementContent | ElementContent[] | null {
  if (REMOVED_TAGS.has(node.tagName)) return null;
  if (
    hasClass(node, "line-number") ||
    hasClass(node, "heading-link") ||
    hasClass(node, "katex-html")
  ) {
    return null;
  }

  // Replace Mermaid diagrams with a clean link back to the web article.
  if (hasClass(node, "mermaid-diagram")) {
    return {
      type: "element",
      tagName: "p",
      properties: {},
      children: [
        {
          type: "element",
          tagName: "a",
          properties: { href: postUrl },
          children: [{ type: "text", value: diagramLabel }],
        },
      ],
    };
  }

  // Flatten Shiki code blocks to clean <pre><code> text without line-number spans or inline styles.
  if (node.tagName === "pre" && hasClass(node, "astro-code")) {
    const codeText = extractText(node.children);
    return {
      type: "element",
      tagName: "pre",
      properties: {},
      children: [
        {
          type: "element",
          tagName: "code",
          properties: {},
          children: [{ type: "text", value: codeText }],
        },
      ],
    };
  }

  // Unwrap <picture> (dropping its <source> children only, preserving <video>/<audio> sources).
  if (node.tagName === "picture") {
    return cleanChildren(
      node.children.filter(
        (child) => !(child.type === "element" && child.tagName === "source"),
      ),
      siteBase,
      postUrl,
      diagramLabel,
    );
  }

  // Unwrap KaTeX wrappers and PhotoSwipe lightbox <a> wrappers so RSS gets clean markup.
  const props = node.properties;
  const isLightboxAnchor =
    node.tagName === "a" &&
    props !== undefined &&
    "dataLightbox" in props &&
    props.dataLightbox !== false &&
    props.dataLightbox !== null &&
    (typeof props.dataLightbox !== "string" ||
      props.dataLightbox.trim().toLowerCase() !== "false") &&
    "dataPswpWidth" in props &&
    "dataPswpHeight" in props;

  if (
    hasClass(node, "katex-display") ||
    hasClass(node, "katex") ||
    hasClass(node, "katex-mathml") ||
    isLightboxAnchor
  ) {
    return cleanChildren(node.children, siteBase, postUrl, diagramLabel);
  }

  const nextProps: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(node.properties ?? {})) {
    if (STRIPPED_ATTRS.has(key) || key.startsWith("data")) continue;
    if (key === "href" || key === "src") {
      nextProps[key] = absolutizeUrl(val, siteBase);
    } else {
      nextProps[key] = val;
    }
  }

  return {
    type: "element",
    tagName: node.tagName,
    properties: nextProps as Element["properties"],
    children: cleanChildren(node.children, siteBase, postUrl, diagramLabel),
  };
}

function cleanChildren(
  children: readonly RootContent[],
  siteBase: string,
  postUrl: string,
  diagramLabel: string,
): ElementContent[] {
  const result: ElementContent[] = [];
  for (const child of children) {
    if (child.type === "text") {
      result.push(child);
    } else if (child.type === "element") {
      const cleaned = cleanElement(child, siteBase, postUrl, diagramLabel);
      if (Array.isArray(cleaned)) {
        result.push(...cleaned);
      } else if (cleaned) {
        result.push(cleaned);
      }
    }
  }
  return result;
}

/**
 * Sanitizes Astro-rendered article HTML for RSS `<content:encoded>`:
 * removes interactive controls, Shiki line numbers/token styles, KaTeX visual
 * duplicate spans, Mermaid SVGs, and resolves root-relative URLs to absolute URLs.
 */
export function sanitizeRssHtml(
  rawHtml: string,
  siteBase: string,
  postUrl: string,
  diagramLabel = DEFAULT_DIAGRAM_LABEL,
): string {
  if (!rawHtml.trim()) return "";
  const tree = fromHtml(rawHtml, { fragment: true });
  const cleanedRoot: Root = {
    type: "root",
    children: cleanChildren(tree.children, siteBase, postUrl, diagramLabel),
  };
  return toHtml(cleanedRoot).trim();
}
