import type { APIRoute } from "astro";
import { SITE } from "@/config";
import { DEFAULT_LOCALE } from "@/i18n/config";
import { getPostsByLocale } from "@/lib/content/blogRepository";
import { buildLlmsTxt } from "@/lib/seo/llms";

export const GET: APIRoute = async ({ site }) => {
  const base = site?.href ?? SITE.website;
  const sorted = await getPostsByLocale(DEFAULT_LOCALE);

  return new Response(buildLlmsTxt(sorted, base), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
