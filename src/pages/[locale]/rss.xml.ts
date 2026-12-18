import type { APIRoute } from "astro";
import { localeStaticPaths } from "@/i18n/config";
import { resolveLocale } from "@/i18n/utils";
import { buildRssResponse } from "@/lib/seo/rssFeed";

export const getStaticPaths = localeStaticPaths;

export const GET: APIRoute = async ({ params, site }) => {
  const locale = resolveLocale(params.locale);
  return buildRssResponse({
    locale,
    selfPath: `/${locale}/rss.xml`,
    includeLocaleInTitle: true,
    site,
  });
};
