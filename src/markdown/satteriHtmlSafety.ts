import type { Element, Properties, Root, RootContent } from "hast";
import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";
import { hasChildren, isElement, toClassList } from "./hastUtils.ts";
import {
  MERMAID_TRUST_ATTRIBUTE,
  MERMAID_TRUST_TOKEN,
} from "./mermaidMarkup.ts";

export const BLOCKED_HTML_TAGS = new Set([
  "animate",
  "animatemotion",
  "animatetransform",
  "applet",
  "base",
  "embed",
  "foreignobject",
  "frame",
  "frameset",
  "iframe",
  "link",
  "meta",
  "noembed",
  "noframes",
  "noscript",
  "object",
  "plaintext",
  "portal",
  "script",
  "set",
  "style",
  "template",
  "use",
  "xmp",
]);

const BLOCKED_HTML_ATTRIBUTES = new Set([
  MERMAID_TRUST_ATTRIBUTE,
  "datasylvanmermaidtoken",
  "data-code-fold-template",
  "data-code-header-template",
  "data-lightbox-labels",
  "datacodefoldtemplate",
  "datacodeheadertemplate",
  "datalightboxlabels",
  "formaction",
  "ping",
  "srcdoc",
  "xlink:href",
  "xlinkhref",
]);

const IMAGE_URL_PROPERTIES = new Set([
  "background",
  "dynsrc",
  "lowsrc",
  "poster",
  "src",
]);

const NON_IMAGE_URL_PROPERTIES = new Set([
  "action",
  "cite",
  "codebase",
  "data",
  "href",
]);

const SRCSET_PROPERTIES = new Set(["imagesrcset", "srcset"]);

const PARTIAL_RAW_HTML_CONTAINER_TAGS = new Set([
  "a",
  "abbr",
  "article",
  "aside",
  "b",
  "bdi",
  "bdo",
  "blockquote",
  "cite",
  "code",
  "data",
  "del",
  "details",
  "dfn",
  "div",
  "em",
  "figcaption",
  "figure",
  "i",
  "ins",
  "kbd",
  "mark",
  "nav",
  "picture",
  "q",
  "rp",
  "rt",
  "ruby",
  "s",
  "samp",
  "section",
  "small",
  "span",
  "strong",
  "sub",
  "summary",
  "sup",
  "time",
  "u",
  "var",
]);

const ONLY_CLOSING_TAGS_RE = /^(?:\s*<\/[a-z][a-z0-9-]*\s*>)+\s*$/i;
const CLOSING_TAG_TOKEN_RE = /<\/([a-z][a-z0-9-]*)\s*>/gi;
const CLOSING_TAG_END_RE = /<\/([a-z][a-z0-9-]*)\s*>\s*$/i;
const UNSAFE_STYLE_RE =
  /(?:@import|expression\s*\(|url\s*\(|(?:-webkit-)?image-set\s*\(|javascript\s*:|vbscript\s*:|behavior\s*:|-moz-binding|[<>])/i;
const STYLE_ESCAPE_OR_COMMENT_RE = /\\|\/\*|\*\//;
const SAFE_MERMAID_STYLE_DECL_RE =
  /^(?:--[a-z0-9_-]+\s*:\s*(?:var\(--[a-z0-9_-]+\)|[#a-z0-9.,%\s+-]+)|background\s*:\s*var\(--[a-z0-9_-]+\))$/i;
const ASCII_WS_OR_COMMA_RE = /[\t\n\f\r ,]/;
const ASCII_WS_RE = /[\t\n\f\r ]/;

const HTML_ENTITY_DECODE_MAP: Record<string, string> = {
  amp: "&",
  apos: "'",
  colon: ":",
  gt: ">",
  lt: "<",
  nbsp: "\u00a0",
  quot: '"',
};

function decodeHtmlAttribute(value: string): string {
  return value.replace(
    /&(?:#(\d+)|#x([0-9a-f]+)|([a-z][a-z0-9]+));?/gi,
    (
      match,
      decimal: string | undefined,
      hex: string | undefined,
      named: string | undefined,
    ) => {
      if (decimal) {
        const codePoint = Number.parseInt(decimal, 10);
        return Number.isFinite(codePoint) && codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : match;
      }

      if (hex) {
        const codePoint = Number.parseInt(hex, 16);
        return Number.isFinite(codePoint) && codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : match;
      }

      const key = named?.toLowerCase() ?? "";
      return Object.hasOwn(HTML_ENTITY_DECODE_MAP, key)
        ? (HTML_ENTITY_DECODE_MAP[key] ?? match)
        : match;
    },
  );
}

function stripControlChars(value: string): string {
  let result = "";
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code <= 0x1f || code === 0x7f) continue;
    result += char;
  }
  return result;
}

function isUnsafeStyleValue(value: string): boolean {
  const rawDecoded = decodeHtmlAttribute(value);
  if (
    STYLE_ESCAPE_OR_COMMENT_RE.test(value) ||
    STYLE_ESCAPE_OR_COMMENT_RE.test(rawDecoded)
  ) {
    return true;
  }
  return UNSAFE_STYLE_RE.test(stripControlChars(rawDecoded));
}

function isSafeMermaidSvgStyle(value: string): boolean {
  if (isUnsafeStyleValue(value)) return false;
  for (const part of value.split(";")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (!SAFE_MERMAID_STYLE_DECL_RE.test(trimmed)) return false;
  }
  return true;
}

function normalizeUrl(value: string): string {
  let normalized = "";
  for (const char of decodeHtmlAttribute(value)) {
    const code = char.charCodeAt(0);
    if (code <= 0x1f || code === 0x7f || /\s/u.test(char)) continue;
    normalized += char;
  }
  return normalized.toLowerCase();
}

function isSafeDataImage(value: string): boolean {
  return /^data:image\/(?:avif|gif|jpe?g|png|webp);base64,/i.test(value);
}

function isDangerousUrl(
  value: unknown,
  options: { allowSafeDataImage: boolean },
): boolean {
  if (typeof value !== "string") return false;
  const normalized = normalizeUrl(value);
  return (
    normalized.startsWith("javascript:") ||
    normalized.startsWith("vbscript:") ||
    (normalized.startsWith("data:") &&
      (!options.allowSafeDataImage || !isSafeDataImage(normalized)))
  );
}

function hasDangerousUrlValue(
  value: unknown,
  options: { allowSafeDataImage: boolean },
): boolean {
  return Array.isArray(value)
    ? value.some((item) => isDangerousUrl(item, options))
    : isDangerousUrl(value, options);
}

function extractSrcsetUrls(srcset: string): string[] {
  const urls: string[] = [];
  let index = 0;
  const len = srcset.length;

  while (index < len) {
    while (index < len && ASCII_WS_OR_COMMA_RE.test(srcset[index] ?? ""))
      index++;
    if (index >= len) break;

    const urlStart = index;
    while (index < len && !ASCII_WS_RE.test(srcset[index] ?? "")) index++;
    let url = srcset.slice(urlStart, index);

    if (url.endsWith(",")) {
      url = url.replace(/,+$/, "");
      if (url) urls.push(url);
      continue;
    }

    if (url) urls.push(url);

    let inParens = false;
    while (index < len) {
      const ch = srcset[index];
      index++;
      if (ch === "(") {
        inParens = true;
      } else if (ch === ")" && inParens) {
        inParens = false;
      } else if (ch === "," && !inParens) {
        break;
      }
    }
  }

  return urls;
}

function hasDangerousSrcsetValue(value: unknown): boolean {
  if (typeof value === "string") {
    return extractSrcsetUrls(value).some((url) =>
      isDangerousUrl(url, { allowSafeDataImage: true }),
    );
  }
  if (Array.isArray(value)) {
    return value.some(
      (item) =>
        typeof item === "string" &&
        extractSrcsetUrls(item).some((url) =>
          isDangerousUrl(url, { allowSafeDataImage: true }),
        ),
    );
  }
  return false;
}

function isTrustedRawHtmlContainer(node: Root | RootContent): boolean {
  if (node.type !== "element") return false;
  const classNames = toClassList(node.properties?.className);
  const token =
    node.properties?.[MERMAID_TRUST_ATTRIBUTE] ??
    node.properties?.dataSylvanMermaidToken;
  return (
    classNames.includes("mermaid-diagram") && token === MERMAID_TRUST_TOKEN
  );
}

export function sanitizeSatteriElementProperties(
  properties: Properties,
  options: { allowStyle?: boolean } = {},
): Properties {
  const sanitized: Properties = { ...properties };
  for (const key of Object.keys(sanitized)) {
    const normalizedKey = key.toLowerCase();
    const value = sanitized[key];
    if (
      BLOCKED_HTML_ATTRIBUTES.has(normalizedKey) ||
      normalizedKey.startsWith("on") ||
      (normalizedKey === "style" &&
        (!options.allowStyle ||
          typeof value !== "string" ||
          isUnsafeStyleValue(value))) ||
      (IMAGE_URL_PROPERTIES.has(normalizedKey) &&
        hasDangerousUrlValue(value, { allowSafeDataImage: true })) ||
      (NON_IMAGE_URL_PROPERTIES.has(normalizedKey) &&
        hasDangerousUrlValue(value, { allowSafeDataImage: false })) ||
      (SRCSET_PROPERTIES.has(normalizedKey) && hasDangerousSrcsetValue(value))
    ) {
      delete sanitized[key];
    }
  }
  return sanitized;
}

function sanitizeHtmlTree(
  node: Root | RootContent,
  context: { trustedMermaid: boolean } = { trustedMermaid: false },
): void {
  if (!hasChildren(node)) return;

  const nextChildren: RootContent[] = [];
  const trustedMermaid =
    context.trustedMermaid || isTrustedRawHtmlContainer(node);

  for (const child of node.children) {
    let childTrustedMermaid = trustedMermaid;

    if (isElement(child)) {
      const tagName = child.tagName.toLowerCase();
      childTrustedMermaid = trustedMermaid || isTrustedRawHtmlContainer(child);
      if (BLOCKED_HTML_TAGS.has(tagName)) continue;

      const allowMermaidSvgStyle = childTrustedMermaid && tagName === "svg";
      const sanitized = sanitizeSatteriElementProperties(
        child.properties ?? {},
        {
          allowStyle: allowMermaidSvgStyle,
        },
      );
      if (
        allowMermaidSvgStyle &&
        typeof sanitized.style === "string" &&
        !isSafeMermaidSvgStyle(sanitized.style)
      ) {
        delete sanitized.style;
      }
      child.properties = sanitized;
    }

    sanitizeHtmlTree(child, { trustedMermaid: childTrustedMermaid });
    nextChildren.push(child);
  }

  node.children = nextChildren;
}

function extractAllowedClosingTags(slice: string): string {
  let result = "";
  for (const match of slice.matchAll(CLOSING_TAG_TOKEN_RE)) {
    const tagName = match[1]?.toLowerCase();
    if (tagName && PARTIAL_RAW_HTML_CONTAINER_TAGS.has(tagName)) {
      result += `</${tagName}>`;
    }
  }
  return result;
}

function isElementExplicitlyClosed(element: Element, raw: string): boolean {
  const elStart = element.position?.start?.offset;
  const elEnd = element.position?.end?.offset;
  if (elStart === undefined || elEnd === undefined) return true;

  const lastChild = element.children.at(-1);
  const tailStart = lastChild?.position?.end?.offset ?? elStart;
  const closingSlice = raw.slice(tailStart, elEnd);
  const match = closingSlice.match(CLOSING_TAG_END_RE);
  return match?.[1]?.toLowerCase() === element.tagName.toLowerCase();
}

function collectTrailingUnclosedContainerTags(
  tree: Root,
  raw: string,
): string[] {
  const unclosedTags: string[] = [];
  let container: Root | Element = tree;

  while (container.children.length > 0) {
    const lastChild = container.children.at(-1);
    if (!lastChild || !isElement(lastChild)) break;

    const tagName = lastChild.tagName.toLowerCase();
    if (
      !PARTIAL_RAW_HTML_CONTAINER_TAGS.has(tagName) ||
      isElementExplicitlyClosed(lastChild, raw)
    ) {
      break;
    }

    unclosedTags.push(tagName);
    container = lastChild;
  }

  return unclosedTags;
}

export function transformRawHtmlFragment(
  raw: string,
  transformTree: (tree: Root) => boolean,
): string {
  if (ONLY_CLOSING_TAGS_RE.test(raw)) {
    return extractAllowedClosingTags(raw);
  }

  const tree = fromHtml(raw, { fragment: true });
  const firstStart = tree.children[0]?.position?.start?.offset;
  const lastEnd = tree.children.at(-1)?.position?.end?.offset;
  const leadingSlice =
    firstStart !== undefined && firstStart > 0 ? raw.slice(0, firstStart) : "";
  const trailingSlice =
    lastEnd !== undefined && lastEnd < raw.length ? raw.slice(lastEnd) : "";
  const leadingClosingTags = ONLY_CLOSING_TAGS_RE.test(leadingSlice)
    ? extractAllowedClosingTags(leadingSlice)
    : "";
  const trailingClosingTags = ONLY_CLOSING_TAGS_RE.test(trailingSlice)
    ? extractAllowedClosingTags(trailingSlice)
    : "";
  const unclosedTags = collectTrailingUnclosedContainerTags(tree, raw);

  if (!transformTree(tree)) {
    return raw;
  }

  let serialized = toHtml(tree);
  for (const tagName of unclosedTags.toReversed()) {
    const syntheticClose = `</${tagName}>`;
    if (serialized.endsWith(syntheticClose)) {
      serialized = serialized.slice(0, -syntheticClose.length);
    }
  }

  return `${leadingClosingTags}${serialized}${trailingClosingTags}`;
}

export function sanitizeRawHtml(raw: string): string {
  return transformRawHtmlFragment(raw, (tree) => {
    sanitizeHtmlTree(tree);
    return true;
  });
}
