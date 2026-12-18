import type { CollectionEntry } from "astro:content";
import { getCollection } from "astro:content";
import { fromLocales, type Locale } from "@/i18n/config";
import {
  type ArchiveYearGroup,
  buildArchiveYearGroups,
} from "./archiveModel.ts";
import { getTagSlug } from "./contentIdentity.ts";
import { memoInBuild } from "./memoInBuild.ts";
import { comparePostsByDateDesc } from "./postDateDisplay.ts";
import {
  groupPostsByTranslationKey,
  type PostsByTranslationKey,
} from "./postTranslations.ts";
import { buildSeriesGroups, type SeriesGroup } from "./seriesModel.ts";

export type BlogPost = CollectionEntry<"blog">;

interface LocalizedTagGroup {
  tag: string;
  tagName: string;
  posts: BlogPost[];
}

interface LocalizedContent {
  locale: Locale;
  posts: BlogPost[];
  yearGroups: ArchiveYearGroup[];
  tags: LocalizedTagGroup[];
  seriesGroups: SeriesGroup[];
}

type LocalizedContentIndex = Record<Locale, LocalizedContent>;

export interface PostIndex {
  posts: BlogPost[];
  contentByLocale: LocalizedContentIndex;
  postsByKey: PostsByTranslationKey;
}

function buildLocalizedContent(
  locale: Locale,
  posts: BlogPost[],
): LocalizedContent {
  const localizedPosts = posts
    .filter((post) => post.data.locale === locale)
    .sort(comparePostsByDateDesc);
  const tagMap = new Map<string, LocalizedTagGroup>();
  for (const post of localizedPosts) {
    for (const tagName of post.data.tags) {
      const tag = getTagSlug(tagName);
      let group = tagMap.get(tag);
      if (!group) {
        group = { tag, tagName, posts: [] };
        tagMap.set(tag, group);
      }
      if (group.posts.at(-1) !== post) {
        group.posts.push(post);
      }
    }
  }
  const tags = [...tagMap.values()].sort(
    (a, b) =>
      a.tag.localeCompare(b.tag, "en", { sensitivity: "base" }) ||
      a.tag.localeCompare(b.tag, "en"),
  );

  return {
    locale,
    posts: localizedPosts,
    yearGroups: buildArchiveYearGroups(localizedPosts),
    tags,
    seriesGroups: buildSeriesGroups(localizedPosts),
  };
}

function buildLocalizedContentIndex(posts: BlogPost[]): LocalizedContentIndex {
  return fromLocales((locale) => buildLocalizedContent(locale, posts));
}

export const getPostIndex = memoInBuild(async (): Promise<PostIndex> => {
  const posts = await getCollection("blog");
  return {
    posts,
    contentByLocale: buildLocalizedContentIndex(posts),
    postsByKey: groupPostsByTranslationKey(posts),
  };
});

export async function getLocalizedContentIndex(): Promise<LocalizedContentIndex> {
  return (await getPostIndex()).contentByLocale;
}

export async function getLocalizedContent(
  locale: Locale,
): Promise<LocalizedContent> {
  return (await getPostIndex()).contentByLocale[locale];
}

export async function getPostsByLocale(locale: Locale): Promise<BlogPost[]> {
  return (await getLocalizedContent(locale)).posts;
}
