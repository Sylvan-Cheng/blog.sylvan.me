import { render } from "astro:content";
import type { Locale } from "@/i18n/config";
import { getSeriesLabel } from "@/i18n/seriesLabels";
import type { BlogPost, PostIndex } from "./blogRepository.ts";
import { getPostUrl } from "./contentIdentity.ts";
import { buildTranslationMap } from "./postTranslations.ts";
import { slugifyStr } from "./slugify.ts";
import { countWords, estimateReadingMinutes } from "./wordCount.ts";

const CODE_BLOCK_HTML_RE = /<pre\b[^>]*\bclass="[^"]*\bastro-code\b/;
const FOOTNOTE_REF_HTML_RE = /<a\b[^>]*\bdata-footnote-ref\b/;
const KATEX_HTML_RE = /<span\b[^>]*\bclass="[^"]*\bkatex(?:\s|")/;
const LIGHTBOX_HTML_RE = /<a\b[^>]*\bdata-lightbox\b/;
const MATH_FENCE_RE = /^[ \t>]*(?:`{3,}|~{3,})[ \t]*math\b/m;
const MATH_BODY_RE =
  /\$\$[\s\S]+?\$\$|(?:^|[^\\$])\$(?!\s)[^$\n]+?(?<!\s)\$(?!\$)/m;

type PostLink = { title: string; url: string } | null;

interface PostDetailsModelInput {
  post: BlogPost;
  postIndex: PostIndex;
  locale: Locale;
}

function detectMath(markdown: string): boolean {
  if (MATH_FENCE_RE.test(markdown)) return true;
  const stripped = markdown
    .replace(/^(`{3,}|~{3,})[\s\S]*?^\1[ \t]*$/gm, "")
    .replace(/`[^`\n]+`/g, "");
  return MATH_BODY_RE.test(stripped);
}

function toPostLink(post: BlogPost | undefined, locale: Locale): PostLink {
  if (!post) return null;
  return {
    title: post.data.title,
    url: getPostUrl(post, locale),
  };
}

function getAdjacentPosts(
  posts: BlogPost[],
  post: BlogPost,
  locale: Locale,
): { prev: PostLink; next: PostLink } {
  const currentPostIndex = posts.findIndex((entry) => entry.id === post.id);
  if (currentPostIndex === -1) return { prev: null, next: null };

  return {
    prev: toPostLink(posts[currentPostIndex - 1], locale),
    next: toPostLink(posts[currentPostIndex + 1], locale),
  };
}

function buildLayoutProps(post: BlogPost, postIndex: PostIndex) {
  return {
    title: post.data.title,
    author: post.data.author,
    description: post.data.description,
    pubDatetime: post.data.pubDatetime,
    modDatetime: post.data.modDatetime,
    hreflangs: buildTranslationMap(post, postIndex.postsByKey),
  };
}

export async function buildPostDetailsModel({
  post,
  postIndex,
  locale,
}: PostDetailsModelInput) {
  const { Content, headings } = await render(post);
  const rawTocHeadings = headings
    .filter((heading) => heading.depth === 2 || heading.depth === 3)
    .map((heading) => ({
      ...heading,
      text: heading.text.replace(/\s+#+\s*$/, ""),
    }));
  const posts = postIndex.contentByLocale[locale].posts;
  const { prev, next } = getAdjacentPosts(posts, post, locale);
  const wordCount = countWords(post.body ?? "");
  const readingMinutes = estimateReadingMinutes(wordCount);
  const h2Headings = rawTocHeadings.filter((heading) => heading.depth === 2);
  const tocHeadings =
    rawTocHeadings.length > 12 && h2Headings.length > 0
      ? h2Headings
      : rawTocHeadings;
  const hasSideToc =
    tocHeadings.length > 0 &&
    (post.data.toc ?? (rawTocHeadings.length >= 4 && wordCount >= 400));
  const seriesLabel = post.data.series
    ? getSeriesLabel(slugifyStr(post.data.series), locale)
    : null;

  const renderedHtml = post.rendered?.html ?? "";
  const hasCode = CODE_BLOCK_HTML_RE.test(renderedHtml);
  const hasFootnotes = FOOTNOTE_REF_HTML_RE.test(renderedHtml);
  const hasLightbox = LIGHTBOX_HTML_RE.test(renderedHtml);
  const hasMath =
    post.data.math ??
    (renderedHtml
      ? KATEX_HTML_RE.test(renderedHtml)
      : detectMath(post.body ?? ""));

  return {
    Content,
    tocHeadings,
    hasSideToc,
    hasCode,
    hasFootnotes,
    hasLightbox,
    hasMath,
    layoutProps: buildLayoutProps(post, postIndex),
    prevPost: prev,
    nextPost: next,
    wordCount,
    readingMinutes,
    seriesLabel,
  };
}
