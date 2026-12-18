import type { Element, Properties, Root, RootContent } from "hast";
import {
  buildManagedImageUrl,
  getManagedImage,
  type ImageVariant,
} from "../lib/images/imageMetadata.ts";
import { hasChildren } from "./hastUtils.ts";
import { transformRawHtmlFragment } from "./satteriHtmlSafety.ts";

const RAW_IMG_TAG_RE = /<img\b/i;
const DEFAULT_MEASURE_PX = 700;
const GUTTER_TOTAL_PX = 40;
const POSITIVE_NUM_RE = /^\d+(?:\.\d+)?$/;

export type SatteriImageEnhancement =
  | { kind: "none"; properties: Properties }
  | { kind: "properties"; properties: Properties }
  | { kind: "element"; element: Element };

export interface EnhanceImageOptions {
  readonly allowLightbox: boolean;
  readonly allowPicture?: boolean | undefined;
}

function parsePositiveInt(value: unknown): number | null {
  let num: number;
  if (typeof value === "number") {
    num = value;
  } else if (typeof value === "string" && POSITIVE_NUM_RE.test(value.trim())) {
    num = Number(value.trim());
  } else {
    return null;
  }
  if (!Number.isFinite(num) || num <= 0) return null;
  const rounded = Math.round(num);
  return Number.isSafeInteger(rounded) && rounded > 0 ? rounded : null;
}

function hasBooleanAttr(
  properties: Properties,
  kebab: string,
  camel: string,
): boolean {
  const val = properties[kebab] ?? properties[camel];
  if (val === undefined || val === false || val === null) return false;
  if (typeof val === "string" && val.trim().toLowerCase() === "false") {
    return false;
  }
  return true;
}

function nonEmptyString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0
    ? value
    : fallback;
}

function buildSrcset(id: string, variants: readonly ImageVariant[]): string {
  return variants
    .map((v) => `${buildManagedImageUrl(id, v.file)} ${v.width}w`)
    .join(", ");
}

function buildSizes(maxDisplayWidthPx: number): string {
  const clamped = Math.min(maxDisplayWidthPx, DEFAULT_MEASURE_PX);
  return `(max-width: ${clamped + GUTTER_TOTAL_PX}px) calc(100vw - 2.5rem), ${clamped}px`;
}

export function enhanceSatteriImage(
  properties: Properties,
  options: EnhanceImageOptions,
): SatteriImageEnhancement {
  const src = properties.src;
  if (typeof src !== "string") return { kind: "none", properties };

  const managed = getManagedImage(src);
  if (!managed) return { kind: "none", properties };

  const { id, entry } = managed;
  const explicitW = parsePositiveInt(properties.width);
  const explicitH = parsePositiveInt(properties.height);
  const width =
    explicitW ??
    (explicitH !== null
      ? Math.max(1, Math.round((explicitH * entry.width) / entry.height))
      : entry.width);
  const height =
    explicitH ??
    (explicitW !== null
      ? Math.max(1, Math.round((explicitW * entry.height) / entry.width))
      : entry.height);

  const avifVariants = entry.variants.filter((v) => v.format === "avif");
  const webpVariants = entry.variants.filter((v) => v.format === "webp");
  const sizes = buildSizes(
    explicitW !== null || explicitH !== null ? width : DEFAULT_MEASURE_PX,
  );

  const imageProperties: Properties = {
    ...properties,
    src: buildManagedImageUrl(id, entry.default),
    width,
    height,
    loading: nonEmptyString(properties.loading, "lazy"),
    decoding: nonEmptyString(properties.decoding, "async"),
  };

  if (webpVariants.length > 0) {
    delete imageProperties.srcset;
    imageProperties.srcSet = buildSrcset(id, webpVariants);
    imageProperties.sizes = sizes;
  }

  const imgElement: Element = {
    type: "element",
    tagName: "img",
    properties: imageProperties,
    children: [],
  };

  const allowPicture = options.allowPicture ?? true;
  const mediaElement: Element =
    allowPicture && avifVariants.length > 0
      ? {
          type: "element",
          tagName: "picture",
          properties: {},
          children: [
            {
              type: "element",
              tagName: "source",
              properties: {
                type: "image/avif",
                srcSet: buildSrcset(id, avifVariants),
                sizes,
              },
              children: [],
            },
            imgElement,
          ],
        }
      : imgElement;

  const suppressLightbox = hasBooleanAttr(
    properties,
    "data-no-lightbox",
    "dataNoLightbox",
  );
  if (options.allowLightbox && !suppressLightbox && entry.lightbox) {
    return {
      kind: "element",
      element: {
        type: "element",
        tagName: "a",
        properties: {
          "data-lightbox": "",
          href: buildManagedImageUrl(id, entry.lightbox.file),
          "data-pswp-width": entry.lightbox.width,
          "data-pswp-height": entry.lightbox.height,
          target: "_blank",
          rel: ["noopener", "noreferrer"],
        },
        children: [mediaElement],
      },
    };
  }

  if (mediaElement !== imgElement) {
    return { kind: "element", element: mediaElement };
  }

  return { kind: "properties", properties: imageProperties };
}

function enhanceImageNodesInTree(
  node: Root | RootContent,
  insideAnchor: boolean,
  insidePicture: boolean,
): boolean {
  if (!hasChildren(node)) return false;

  let changed = false;
  const tag = node.type === "element" ? node.tagName.toLowerCase() : "";
  const nextInsideAnchor = insideAnchor || tag === "a";
  const nextInsidePicture = insidePicture || tag === "picture";

  for (let index = 0; index < node.children.length; index++) {
    const child = node.children[index];
    if (!child) continue;

    if (child.type === "element" && child.tagName.toLowerCase() === "img") {
      const enhancement = enhanceSatteriImage(child.properties ?? {}, {
        allowLightbox: !nextInsideAnchor && !nextInsidePicture,
        allowPicture: !nextInsidePicture,
      });
      if (enhancement.kind === "element") {
        // Replace with wrapped <picture>/<a> without re-scanning the newly created subtree.
        node.children[index] = enhancement.element;
        changed = true;
      } else if (enhancement.kind === "properties") {
        child.properties = enhancement.properties;
        changed = true;
      }
      continue;
    }

    if (enhanceImageNodesInTree(child, nextInsideAnchor, nextInsidePicture)) {
      changed = true;
    }
  }

  return changed;
}

export function enhanceRawHtmlImages(
  raw: string,
  options: EnhanceImageOptions,
): string {
  if (!RAW_IMG_TAG_RE.test(raw)) return raw;

  return transformRawHtmlFragment(raw, (tree) =>
    enhanceImageNodesInTree(
      tree,
      !options.allowLightbox,
      !(options.allowPicture ?? true),
    ),
  );
}
