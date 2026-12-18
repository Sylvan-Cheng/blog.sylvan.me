import { SITE } from "@/config";
import type { BlogPost } from "./blogRepository.ts";
import { comparePostsByPubDesc, getYearInTimeZone } from "./postDateDisplay.ts";

export interface ArchiveYearGroup {
  year: number;
  posts: BlogPost[];
}

export function buildArchiveYearGroups(posts: BlogPost[]): ArchiveYearGroup[] {
  const groups = new Map<number, BlogPost[]>();

  for (const post of posts) {
    const year = getYearInTimeZone(
      post.data.pubDatetime,
      post.data.timezone ?? SITE.timezone,
    );
    const bucket = groups.get(year) ?? [];
    bucket.push(post);
    groups.set(year, bucket);
  }

  return [...groups.entries()]
    .sort(([yearA], [yearB]) => yearB - yearA)
    .map(([year, yearPosts]) => ({
      year,
      posts: [...yearPosts].sort(comparePostsByPubDesc),
    }));
}
