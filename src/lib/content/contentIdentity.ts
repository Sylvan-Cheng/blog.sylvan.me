import { isLocale, type Locale } from "../../i18n/config.ts";
import type { BlogPost } from "./blogRepository.ts";
import { slugifyStr } from "./slugify.ts";

export const BLOG_PATH = "src/data/blog";

function toRelativeBlogPath(filePath: string): string {
  const normalizedPath = filePath.replaceAll("\\", "/");
  const normalizedBlogPath = BLOG_PATH.replaceAll("\\", "/");
  const blogPathIndex = normalizedPath.indexOf(normalizedBlogPath);
  return blogPathIndex === -1
    ? normalizedPath
    : normalizedPath.slice(blogPathIndex + normalizedBlogPath.length);
}

/**
 * Derive a blog post's URL slug path (e.g. `"hello-world"` or `"guides/setup"`)
 * from either an Astro entry `id` + `filePath` or a blog-root-relative path.
 */
export function derivePostSlugPath(
  idOrRelPath: string,
  filePath?: string,
): string {
  const sourcePath = filePath
    ? toRelativeBlogPath(filePath)
    : idOrRelPath.replaceAll("\\", "/");
  const rawSegments = sourcePath
    .replace(/\.md$/i, "")
    .split("/")
    .filter(Boolean);

  const privateSegment = rawSegments
    .slice(0, -1)
    .find((segment) => segment.startsWith("_"));
  if (privateSegment) {
    throw new Error(
      `Private blog directory is not publishable: ${filePath ?? idOrRelPath}`,
    );
  }

  const lastSegment = rawSegments[rawSegments.length - 1];
  const cleanSegments = isLocale(lastSegment)
    ? rawSegments.slice(0, -1)
    : rawSegments;

  const slugSegments = cleanSegments.map((segment) => slugifyStr(segment));
  if (slugSegments.length === 0) {
    throw new Error(
      `Cannot derive empty post slug: ${filePath ?? idOrRelPath}`,
    );
  }

  // Dedupe when a post lives inside its own directory named after the slug.
  if (
    slugSegments.length >= 2 &&
    slugSegments[slugSegments.length - 1] ===
      slugSegments[slugSegments.length - 2]
  ) {
    slugSegments.pop();
  }

  return slugSegments.join("/");
}

export function buildPostPathname(slugPath: string, locale: Locale): string {
  return `/${locale}/posts/${slugPath}/`;
}

export function getPostTranslationKey(postOrId: BlogPost | string): string {
  const id = typeof postOrId === "string" ? postOrId : postOrId.id;
  return id.split("/").slice(0, -1).join("/");
}

export function getPostSlugPath(post: BlogPost): string {
  return derivePostSlugPath(post.id, post.filePath);
}

export function getPostUrl(post: BlogPost, locale = post.data.locale): string {
  return buildPostPathname(getPostSlugPath(post), locale);
}

export function getPostMarkdownUrl(post: BlogPost, base: string): string {
  return new URL(`${getPostUrl(post)}index.md`, base).href;
}

export function getTagSlug(tagName: string): string {
  return slugifyStr(tagName);
}
