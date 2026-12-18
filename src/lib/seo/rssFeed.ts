import rss from "@astrojs/rss";
import { SITE } from "@/config";
import { LOCALE_META, type Locale } from "@/i18n/config";
import { UI } from "@/i18n/ui";
import { t } from "@/i18n/utils";
import { getPostsByLocale } from "@/lib/content/blogRepository";
import { getPostUrl } from "@/lib/content/contentIdentity";
import { comparePostsByPubDesc } from "@/lib/content/postDateDisplay";
import { sanitizeRssHtml } from "./rssHtml.ts";

const MAX_RSS_ITEMS = 20;

interface BuildRssOptions {
  locale: Locale;
  selfPath: string;
  includeLocaleInTitle?: boolean;
  site?: URL | undefined;
}

export async function buildRssResponse({
  locale,
  selfPath,
  includeLocaleInTitle = true,
  site,
}: BuildRssOptions): Promise<Response> {
  const baseSite = (site?.href ?? SITE.website).replace(/\/?$/, "/");
  const meta = LOCALE_META[locale];
  const sortedPosts = [...(await getPostsByLocale(locale))]
    .sort(comparePostsByPubDesc)
    .slice(0, MAX_RSS_ITEMS);
  const selfUrl = new URL(selfPath.replace(/^\//, ""), baseSite).href;
  const channelSite = new URL(`${locale}/`, baseSite);

  return rss({
    title: includeLocaleInTitle ? `${SITE.title} - ${meta.label}` : SITE.title,
    description: t(UI.home.desc, locale),
    site: channelSite,
    xmlns: {
      atom: "http://www.w3.org/2005/Atom",
    },
    customData: [
      `<language>${meta.lang}</language>`,
      `<atom:link href="${selfUrl}" rel="self" type="application/rss+xml" />`,
    ].join(""),
    items: sortedPosts.map((post) => {
      const relativeLink = getPostUrl(post, locale);
      const absoluteLink = new URL(relativeLink, baseSite).href;
      const renderedHtml = post.rendered?.html ?? "";
      const sanitizedContent = sanitizeRssHtml(
        renderedHtml,
        baseSite,
        absoluteLink,
        t(UI.post.rssDiagram, locale),
      );

      return {
        link: relativeLink,
        title: post.data.title,
        description: post.data.description,
        pubDate: post.data.pubDatetime,
        categories: [...post.data.tags],
        ...(sanitizedContent ? { content: sanitizedContent } : {}),
      };
    }),
  });
}
