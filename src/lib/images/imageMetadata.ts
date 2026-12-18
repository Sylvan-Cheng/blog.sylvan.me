import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

export const MEDIA_ORIGIN = "https://img.sylvan.me";
export const BODY_WIDTHS = [700, 1400] as const;
export const LIGHTBOX_MAX_WIDTH = {
  photo: 2560,
  ui: 3840,
} as const;
export const MAX_IMAGE_DIMENSION = 16000;
export const METADATA_RELATIVE_PATH = "src/generated/image-metadata.json";

type ManagedImageKind = "photo" | "ui" | "svg" | "gif";
type ImageFormat = "avif" | "webp" | "svg" | "gif";

export interface ImageVariant {
  readonly file: string;
  readonly width: number;
  readonly height: number;
  readonly format: ImageFormat;
}

export interface ManagedImageEntry {
  readonly kind: ManagedImageKind;
  readonly width: number;
  readonly height: number;
  readonly default: string;
  readonly original: string;
  readonly variants: readonly ImageVariant[];
  readonly lightbox?: ImageVariant | undefined;
}

export interface ParsedManagedImageUrl {
  readonly id: string;
  readonly file: string;
}

const VALID_KINDS = new Set<string>(["photo", "ui", "svg", "gif"]);
const VALID_FORMATS = new Set<string>(["avif", "webp", "svg", "gif"]);
const ASSET_ID_RE =
  /^\d{4}\/(?:0[1-9]|1[0-2])\/[a-z0-9][a-z0-9-]*-[0-9a-f]{8}$/;
const ORIGINAL_PATH_RE =
  /^\d{4}\/(?:0[1-9]|1[0-2])\/[a-z0-9][a-z0-9-]*-[0-9a-f]{8}\.[a-z0-9]+$/;
const FILE_NAME_RE = /^[a-z0-9][a-z0-9._-]*\.(?:avif|webp|svg|gif)$/;
const MEDIA_BASE = `${MEDIA_ORIGIN}/`;

let cachedManifest: Record<string, ManagedImageEntry> | null = null;
let cachedStatKey = "";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPositiveInt(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value > 0 &&
    value <= 100_000
  );
}

export function isValidAssetId(id: string): boolean {
  return ASSET_ID_RE.test(id);
}

function parseVariant(value: unknown): ImageVariant | null {
  if (!isRecord(value)) return null;
  const { file, width, height, format } = value;
  if (
    typeof file !== "string" ||
    !FILE_NAME_RE.test(file) ||
    !isPositiveInt(width) ||
    !isPositiveInt(height) ||
    typeof format !== "string" ||
    !VALID_FORMATS.has(format) ||
    !file.endsWith(`.${format}`)
  ) {
    return null;
  }
  return {
    file,
    width,
    height,
    format: format as ImageFormat,
  };
}

function parseManagedImageEntry(value: unknown): ManagedImageEntry | null {
  if (!isRecord(value)) return null;
  const {
    kind,
    width,
    height,
    default: defaultFile,
    original,
    variants,
    lightbox,
  } = value;

  if (
    typeof kind !== "string" ||
    !VALID_KINDS.has(kind) ||
    !isPositiveInt(width) ||
    !isPositiveInt(height) ||
    typeof defaultFile !== "string" ||
    !FILE_NAME_RE.test(defaultFile) ||
    typeof original !== "string" ||
    !ORIGINAL_PATH_RE.test(original) ||
    !Array.isArray(variants)
  ) {
    return null;
  }

  const parsedVariants: ImageVariant[] = [];
  const seenFormatWidths = new Set<string>();
  for (const item of variants) {
    const parsed = parseVariant(item);
    if (!parsed) return null;
    if (
      (kind === "photo" || kind === "ui") &&
      parsed.format !== "avif" &&
      parsed.format !== "webp"
    ) {
      return null;
    }
    const fwKey = `${parsed.format}:${parsed.width}`;
    if (seenFormatWidths.has(fwKey)) return null;
    seenFormatWidths.add(fwKey);
    parsedVariants.push(parsed);
  }

  if (kind === "photo" || kind === "ui") {
    if (
      parsedVariants.length === 0 ||
      !parsedVariants.some((variant) => variant.file === defaultFile)
    ) {
      return null;
    }
  } else if (defaultFile !== `image.${kind}` || parsedVariants.length > 0) {
    return null;
  }

  let parsedLightbox: ImageVariant | undefined;
  if (lightbox !== undefined) {
    if (kind === "svg") return null;
    const parsed = parseVariant(lightbox);
    if (!parsed) return null;
    parsedLightbox = parsed;
  }

  return {
    kind: kind as ManagedImageKind,
    width,
    height,
    default: defaultFile,
    original,
    variants: parsedVariants,
    ...(parsedLightbox ? { lightbox: parsedLightbox } : {}),
  };
}

function createEmptyManifest(): Record<string, ManagedImageEntry> {
  return Object.create(null) as Record<string, ManagedImageEntry>;
}

export function loadImageMetadataStrict(rootDir = process.cwd()): {
  manifest: Record<string, ManagedImageEntry>;
  missing: boolean;
  errors: string[];
} {
  const metadataPath = resolve(rootDir, METADATA_RELATIVE_PATH);
  const manifest = createEmptyManifest();
  const errors: string[] = [];

  let text: string;
  try {
    text = readFileSync(metadataPath, "utf8");
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "ENOENT"
    ) {
      return { manifest, missing: true, errors };
    }
    errors.push(
      `Failed to read ${METADATA_RELATIVE_PATH}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { manifest, missing: false, errors };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (error: unknown) {
    errors.push(
      `Invalid JSON in ${METADATA_RELATIVE_PATH}: ${error instanceof Error ? error.message : String(error)}`,
    );
    return { manifest, missing: false, errors };
  }

  if (!isRecord(parsed)) {
    errors.push(`${METADATA_RELATIVE_PATH} must be a JSON object.`);
    return { manifest, missing: false, errors };
  }

  for (const [id, rawEntry] of Object.entries(parsed)) {
    if (!isValidAssetId(id)) {
      errors.push(`Invalid asset ID in manifest: "${id}"`);
      continue;
    }
    const entry = parseManagedImageEntry(rawEntry);
    if (!entry) {
      errors.push(`Malformed manifest entry for "${id}"`);
      continue;
    }
    manifest[id] = entry;
  }

  return { manifest, missing: false, errors };
}

/** Load manifest with stat-based invalidation so `astro dev` picks up newly uploaded images immediately. */
function loadImageMetadata(
  rootDir = process.cwd(),
): Record<string, ManagedImageEntry> {
  const metadataPath = resolve(rootDir, METADATA_RELATIVE_PATH);

  let statKey = "";
  try {
    const info = statSync(metadataPath, { bigint: true });
    statKey = `${metadataPath}:${info.ino}:${info.size}:${info.mtimeNs}`;
  } catch {
    cachedManifest = createEmptyManifest();
    cachedStatKey = "";
    return cachedManifest;
  }

  if (cachedManifest !== null && cachedStatKey === statKey) {
    return cachedManifest;
  }

  const { manifest } = loadImageMetadataStrict(rootDir);
  cachedManifest = manifest;
  cachedStatKey = statKey;
  return cachedManifest;
}

/** Parse a `https://img.sylvan.me/<YYYY>/<MM>/<slug>-<hash8>/<file>` URL without allowing traversal. */
export function parseManagedImageUrl(
  src: string,
): ParsedManagedImageUrl | null {
  const trimmed = src.trim();
  if (!trimmed.startsWith(MEDIA_BASE)) return null;

  const rawSuffix = trimmed.slice(MEDIA_BASE.length);
  const hashIndex = rawSuffix.indexOf("#");
  const withoutHash =
    hashIndex === -1 ? rawSuffix : rawSuffix.slice(0, hashIndex);
  const queryIndex = withoutHash.indexOf("?");
  const rawPath =
    queryIndex === -1 ? withoutHash : withoutHash.slice(0, queryIndex);

  if (!rawPath || rawPath.includes("\\")) return null;

  let decodedPath: string;
  try {
    decodedPath = rawPath
      .split("/")
      .map((segment) => decodeURIComponent(segment))
      .join("/");
  } catch {
    return null;
  }

  const segments = decodedPath.split("/");
  if (segments.length !== 4) return null;
  const [year, month, slugHash, file] = segments;
  if (!year || !month || !slugHash || !file) return null;

  const id = `${year}/${month}/${slugHash}`;
  if (!isValidAssetId(id) || !FILE_NAME_RE.test(file)) return null;

  return { id, file };
}

export function buildManagedImageUrl(id: string, file: string): string {
  return `${MEDIA_ORIGIN}/${id}/${file}`;
}

export function getManagedImage(
  src: string,
  rootDir = process.cwd(),
): { id: string; entry: ManagedImageEntry } | null {
  const parsed = parseManagedImageUrl(src);
  if (!parsed) return null;

  const manifest = loadImageMetadata(rootDir);
  if (!Object.hasOwn(manifest, parsed.id)) return null;
  const entry = manifest[parsed.id];
  return entry ? { id: parsed.id, entry } : null;
}

/** Fit dimensions inside maxWidth / maxHeight without upscaling. */
export function fitDimensions(
  width: number,
  height: number,
  maxWidth: number,
  maxHeight = MAX_IMAGE_DIMENSION,
): { width: number; height: number } {
  if (
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    !Number.isFinite(maxWidth) ||
    !Number.isFinite(maxHeight) ||
    width <= 0 ||
    height <= 0 ||
    maxWidth <= 0 ||
    maxHeight <= 0
  ) {
    throw new RangeError("Image dimensions and bounds must be positive.");
  }
  const scale = Math.min(1, maxWidth / width, maxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
