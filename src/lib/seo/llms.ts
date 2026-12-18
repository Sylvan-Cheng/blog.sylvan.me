import { SITE } from "@/config";
import {
  DEFAULT_LOCALE,
  LOCALE_META,
  LOCALES,
  type Locale,
} from "@/i18n/config";
import type { BlogPost } from "../content/blogRepository.ts";
import { getPostMarkdownUrl, getPostUrl } from "../content/contentIdentity.ts";
import { formatIsoDate } from "../content/postDateDisplay.ts";
import {
  buildTranslationMap,
  type PostsByTranslationKey,
} from "../content/postTranslations.ts";

function toSingleLine(value: string): string {
  return value.replace(/\s*\r?\n\s*/g, " ").trim();
}

function getTranslationMarkdownLinks(
  post: BlogPost,
  base: string,
  postsByKey?: PostsByTranslationKey,
): { locale: Locale; url: string }[] {
  if (!postsByKey) return [];
  const translationMap = buildTranslationMap(post, postsByKey);
  return LOCALES.flatMap((locale) => {
    if (locale === post.data.locale) return [];
    const path = translationMap[locale];
    return path ? [{ locale, url: new URL(`${path}index.md`, base).href }] : [];
  });
}

export function formatPostMarkdown(
  post: BlogPost,
  base: string,
  postsByKey?: PostsByTranslationKey,
): string {
  const canonicalUrl = new URL(getPostUrl(post), base).href;
  const meta = LOCALE_META[post.data.locale];
  const translations = getTranslationMarkdownLinks(post, base, postsByKey);

  const timeZone = post.data.timezone ?? SITE.timezone;
  const lines: string[] = [
    `# ${post.data.title}`,
    "",
    `> ${toSingleLine(post.data.description)}`,
    "",
    `- Author: ${post.data.author}`,
    `- Published: ${formatIsoDate(post.data.pubDatetime, timeZone)}`,
  ];

  if (post.data.modDatetime) {
    lines.push(`- Updated: ${formatIsoDate(post.data.modDatetime, timeZone)}`);
  }

  lines.push(`- Language: ${meta.lang}`);

  if (post.data.tags.length > 0) {
    lines.push(`- Tags: ${post.data.tags.join(", ")}`);
  }

  lines.push(`- Canonical: ${canonicalUrl}`);

  if (translations.length > 0) {
    const formatted = translations
      .map(({ locale, url }) => `[${locale}](${url})`)
      .join(", ");
    lines.push(`- Translations: ${formatted}`);
  }

  lines.push("");
  lines.push((post.body ?? "").trim());
  lines.push("");

  return lines.join("\n");
}

function buildLlmsIndexLines(
  posts: BlogPost[],
  base: string,
  includeFullCorpusLink = true,
): string[] {
  const lines: string[] = [];

  lines.push(`# ${SITE.title}`);
  lines.push("");
  lines.push(`> ${toSingleLine(SITE.desc)}`);
  lines.push("");

  lines.push(`## Blog Posts (${DEFAULT_LOCALE})`);
  lines.push("");
  for (const post of posts) {
    const url = getPostMarkdownUrl(post, base);
    lines.push(
      `- [${post.data.title}](${url}): ${toSingleLine(post.data.description)}`,
    );
  }
  lines.push("");

  lines.push("## Languages");
  lines.push("");
  for (const locale of LOCALES) {
    const meta = LOCALE_META[locale];
    const homeUrl = new URL(`${locale}/`, base).href;
    const rssUrl = new URL(`${locale}/rss.xml`, base).href;
    lines.push(
      `- [${meta.label} (${meta.lang})](${homeUrl}): Localized edition ([RSS](${rssUrl}))`,
    );
  }
  lines.push("");

  lines.push("## Pages");
  lines.push("");
  lines.push(
    `- [About](${new URL(`${DEFAULT_LOCALE}/about/`, base).href}): Author profile and site background`,
  );
  lines.push(
    `- [Projects](${new URL(`${DEFAULT_LOCALE}/projects/`, base).href}): Selected projects, experiments, and tools`,
  );
  lines.push(
    `- [Archive](${new URL(`${DEFAULT_LOCALE}/archives/`, base).href}): Chronological index of posts`,
  );
  lines.push(
    `- [License](${new URL(`${DEFAULT_LOCALE}/license/`, base).href}): Licensing terms for posts and code`,
  );
  lines.push("");

  lines.push("## Optional");
  lines.push("");
  if (includeFullCorpusLink) {
    lines.push(
      `- [Full Markdown Corpus](${new URL("llms-full.txt", base).href}): Complete text of default-locale posts`,
    );
  }
  lines.push(
    `- [RSS Feed](${new URL("rss.xml", base).href}): Default-locale RSS feed`,
  );
  lines.push(
    `- [Sitemap](${new URL("sitemap-index.xml", base).href}): Complete page index across all locales`,
  );
  lines.push("");

  return lines;
}

export function buildLlmsTxt(posts: BlogPost[], base: string): string {
  return buildLlmsIndexLines(posts, base).join("\n");
}

export function buildLlmsFullTxt(
  posts: BlogPost[],
  base: string,
  postsByKey?: PostsByTranslationKey,
): string {
  const lines = buildLlmsIndexLines(posts, base, false);

  for (const post of posts) {
    lines.push("---");
    lines.push("");
    lines.push(formatPostMarkdown(post, base, postsByKey).trimEnd());
    lines.push("");
  }

  return lines.join("\n");
}
