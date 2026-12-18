import type { APIRoute } from "astro";
import { SITE } from "@/config";
import { DEFAULT_LOCALE } from "@/i18n/config";
import { getPostIndex } from "@/lib/content/blogRepository";
import { buildLlmsFullTxt } from "@/lib/seo/llms";

export const GET: APIRoute = async ({ site }) => {
  const base = site?.href ?? SITE.website;
  const { contentByLocale, postsByKey } = await getPostIndex();
  const sorted = contentByLocale[DEFAULT_LOCALE].posts;

  return new Response(buildLlmsFullTxt(sorted, base, postsByKey), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
