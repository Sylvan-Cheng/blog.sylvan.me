import type { CollectionEntry } from "astro:content";
import type { APIRoute } from "astro";
import { SITE } from "@/config";
import { getPostIndex } from "@/lib/content/blogRepository";
import { getPostSlugPath } from "@/lib/content/contentIdentity";
import type { PostsByTranslationKey } from "@/lib/content/postTranslations";
import { formatPostMarkdown } from "@/lib/seo/llms";

export async function getStaticPaths() {
  const { posts, postsByKey } = await getPostIndex();
  return posts.map((post) => ({
    params: {
      locale: post.data.locale,
      slug: getPostSlugPath(post),
    },
    props: { post, postsByKey },
  }));
}

export const GET: APIRoute<{
  post: CollectionEntry<"blog">;
  postsByKey: PostsByTranslationKey;
}> = ({ props, site }) => {
  const base = site?.href ?? SITE.website;
  return new Response(formatPostMarkdown(props.post, base, props.postsByKey), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
