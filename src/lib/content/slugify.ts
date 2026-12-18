const NON_SLUG_CHARS_RE = /[^\p{L}\p{N}]+/gu;
const EDGE_DASHES_RE = /^-+|-+$/g;

function fallbackSlug(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `item-${(hash >>> 0).toString(36)}`;
}

/**
 * Normalize ASCII, CJK, Japanese, Cyrillic, and mixed-script text into a
 * URL-safe and Windows-filename-safe slug without external dependencies.
 */
export function slugifyStr(str: string): string {
  const slug = str
    .normalize("NFKC")
    .toLowerCase()
    .replace(NON_SLUG_CHARS_RE, "-")
    .replace(EDGE_DASHES_RE, "");

  return slug || fallbackSlug(str);
}
