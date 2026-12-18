import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { SITE } from "@/config";
import { DEFAULT_LOCALE, fromLocales, LOCALES } from "@/i18n/config";
import { AI_LABEL_IDS, LICENSE_IDS } from "@/i18n/legal";
import { BLOG_PATH } from "@/lib/content/contentIdentity";

const dateSchema = z
  .union([z.date(), z.string().trim().min(1)])
  .pipe(z.coerce.date());

const optionalDateSchema = z.preprocess(
  (value) =>
    value === null || (typeof value === "string" && value.trim() === "")
      ? undefined
      : value,
  dateSchema.optional(),
);

function localizedTextSchema() {
  return z.object(fromLocales(() => z.string().min(1)));
}

const blog = defineCollection({
  loader: glob({
    pattern: ["**/[^_]*.md", "!**/_*/**"],
    base: `./${BLOG_PATH}`,
  }),
  schema: z.object({
    locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
    title: z.string().min(1, "Title is required"),
    pubDatetime: dateSchema,
    description: z
      .string()
      .min(10, "Description must be at least 10 characters")
      .max(320, "Description too long for SEO"),
    author: z.string().default(SITE.author),
    modDatetime: optionalDateSchema,
    tags: z.array(z.string()).default(["others"]),
    series: z.string().optional(),
    toc: z.boolean().optional(),
    aiLabel: z.enum(AI_LABEL_IDS).default("assisted-by-ai"),
    math: z.boolean().optional(),
    timezone: z.string().optional(),
    license: z.enum(LICENSE_IDS).default("copyright"),
  }),
});

const pages = defineCollection({
  loader: glob({
    pattern: ["**/[^_]*.md", "!**/_*/**"],
    base: "./src/data/pages",
  }),
  schema: z.object({
    title: z.string(),
    locale: z.enum(LOCALES),
  }),
});

const projects = defineCollection({
  loader: glob({
    pattern: ["[^_]*.json"],
    base: "./src/data/projects",
  }),
  schema: z.object({
    year: z.number().int().min(2000).max(2100),
    order: z.number().int().default(0),
    status: z.enum(["active", "experiment", "maintained", "archived"]),
    stack: z.array(z.string().min(1)).min(1),
    plate: z.enum(["nuedc2025", "blog-sylvan-me"]).optional(),
    cover: z.string().optional(),
    coverAlt: localizedTextSchema().optional(),
    title: localizedTextSchema(),
    subtitle: localizedTextSchema(),
    summary: localizedTextSchema(),
    links: z
      .array(
        z.object({
          kind: z.enum(["demo", "github", "source", "article"]),
          href: z.string().min(1),
        }),
      )
      .min(1),
  }),
});

export const collections = { blog, pages, projects };
