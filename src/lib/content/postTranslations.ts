import type { Locale } from "@/i18n/config";
import type { BlogPost } from "./blogRepository.ts";
import { getPostTranslationKey, getPostUrl } from "./contentIdentity.ts";

export type PostsByTranslationKey = ReadonlyMap<string, BlogPost[]>;

export function groupPostsByTranslationKey(
  posts: BlogPost[],
): PostsByTranslationKey {
  const postsByKey = new Map<string, BlogPost[]>();

  for (const post of posts) {
    const key = getPostTranslationKey(post);
    if (!key) continue;
    const bucket = postsByKey.get(key) ?? [];
    bucket.push(post);
    postsByKey.set(key, bucket);
  }

  return postsByKey;
}

export function buildTranslationMap(
  post: BlogPost,
  postsByKey: PostsByTranslationKey,
): Partial<Record<Locale, string>> {
  const key = getPostTranslationKey(post);
  const translationMap: Partial<Record<Locale, string>> = {};

  for (const translation of postsByKey.get(key) ?? []) {
    translationMap[translation.data.locale] = getPostUrl(translation);
  }

  return translationMap;
}
