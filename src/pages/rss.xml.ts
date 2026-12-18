import type { APIRoute } from "astro";
import { DEFAULT_LOCALE } from "@/i18n/config";
import { buildRssResponse } from "@/lib/seo/rssFeed";

export const GET: APIRoute = async ({ site }) =>
  buildRssResponse({
    locale: DEFAULT_LOCALE,
    selfPath: "/rss.xml",
    includeLocaleInTitle: false,
    site,
  });
