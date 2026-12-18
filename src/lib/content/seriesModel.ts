import type { BlogPost } from "./blogRepository.ts";
import {
  comparePostsByDateDesc,
  comparePostsByPubAsc,
  getEffectiveDate,
} from "./postDateDisplay.ts";
import { slugifyStr } from "./slugify.ts";

export interface SeriesGroup {
  key: string;
  posts: BlogPost[];
  count: number;
  updatedAt: Date;
  updatedTimezone?: string | undefined;
}

export function buildSeriesGroups(posts: BlogPost[]): SeriesGroup[] {
  const groups = new Map<string, BlogPost[]>();

  for (const post of posts) {
    const series = post.data.series;
    if (!series) continue;
    const key = slugifyStr(series);
    const bucket = groups.get(key) ?? [];
    bucket.push(post);
    groups.set(key, bucket);
  }

  const result: SeriesGroup[] = [];
  for (const [key, groupPosts] of groups.entries()) {
    const sortedPosts = [...groupPosts].sort(comparePostsByPubAsc);
    let latestPost = sortedPosts[0];
    if (!latestPost) continue;
    for (let i = 1; i < sortedPosts.length; i++) {
      const candidate = sortedPosts[i];
      if (candidate && comparePostsByDateDesc(candidate, latestPost) < 0) {
        latestPost = candidate;
      }
    }

    result.push({
      key,
      posts: sortedPosts,
      count: sortedPosts.length,
      updatedAt: getEffectiveDate(latestPost),
      updatedTimezone: latestPost.data.timezone,
    });
  }

  return result.sort(
    (a, b) =>
      b.updatedAt.getTime() - a.updatedAt.getTime() ||
      (a.key < b.key ? -1 : a.key > b.key ? 1 : 0),
  );
}
