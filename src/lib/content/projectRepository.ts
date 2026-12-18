import { type CollectionEntry, getCollection } from "astro:content";
import type { Locale } from "@/i18n/config";
import { memoInBuild } from "./memoInBuild.ts";

type ProjectData = CollectionEntry<"projects">["data"];
type ProjectStatus = ProjectData["status"];
type ProjectLink = ProjectData["links"][number];
export type ProjectPlateId = NonNullable<ProjectData["plate"]>;

export interface LocalizedProject {
  slug: string;
  year: number;
  status: ProjectStatus;
  stack: string[];
  plate?: ProjectPlateId;
  cover?: string;
  coverAlt?: string;
  title: string;
  subtitle: string;
  summary: string;
  links: ProjectLink[];
}

const getRawProjects = memoInBuild(() => getCollection("projects"));

export async function getProjectCount(): Promise<number> {
  return (await getRawProjects()).length;
}

export async function getProjects(locale: Locale): Promise<LocalizedProject[]> {
  const entries = await getRawProjects();

  return [...entries]
    .sort(
      (a, b) =>
        a.data.order - b.data.order ||
        b.data.year - a.data.year ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    )
    .map(({ id, data }) => ({
      slug: id,
      year: data.year,
      status: data.status,
      stack: data.stack,
      ...(data.plate !== undefined ? { plate: data.plate } : {}),
      ...(data.cover !== undefined ? { cover: data.cover } : {}),
      ...(data.coverAlt !== undefined
        ? { coverAlt: data.coverAlt[locale] }
        : {}),
      title: data.title[locale],
      subtitle: data.subtitle[locale],
      summary: data.summary[locale],
      links: data.links,
    }));
}

export async function getFeaturedProjects(
  locale: Locale,
  slugs: readonly string[],
): Promise<LocalizedProject[]> {
  const all = await getProjects(locale);
  if (slugs.length === 0) return all.slice(0, 2);

  const bySlug = new Map(all.map((project) => [project.slug, project]));
  const picked: LocalizedProject[] = [];
  for (const slug of slugs) {
    const found = bySlug.get(slug);
    if (!found) {
      throw new Error(
        `Unknown featured project slug in SITE.home.featuredProjectSlugs: "${slug}"`,
      );
    }
    picked.push(found);
  }
  return picked;
}
