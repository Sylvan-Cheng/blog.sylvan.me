import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { DEFAULT_LOCALE, isLocale, type Locale } from "../../i18n/config.ts";
import {
  BLOG_PATH,
  buildPostPathname,
  derivePostSlugPath,
} from "../content/contentIdentity.ts";

const BLOG_ROOT = resolve(import.meta.dirname, "../../..", BLOG_PATH);

function parseFrontmatterDate(frontmatter: string, key: string): Date | null {
  const match = frontmatter.match(
    new RegExp(
      `^${key}:[ \\t]*(?:"([^"\\r\\n]*)"|'([^'\\r\\n]*)'|([^#\\r\\n]+))`,
      "m",
    ),
  );
  const raw = (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim();
  if (!raw || raw === "null" || raw === "~") return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseFrontmatterLocale(frontmatter: string, fallback: Locale): Locale {
  const match = frontmatter.match(/^locale:\s*['"]?([a-z]{2})['"]?\s*$/m);
  return isLocale(match?.[1]) ? match[1] : fallback;
}

function walkMarkdownFiles(dir: string, relDir = ""): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith("_")) continue;
    const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;
    const absPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkMarkdownFiles(absPath, relPath));
    } else if (entry.name.endsWith(".md")) {
      files.push(relPath);
    }
  }
  return files;
}

/**
 * Collects real `lastmod` ISO timestamps for blog posts and per-locale post
 * listings by reading `src/data/blog` frontmatter directly (safe inside
 * `astro.config.ts`, outside Astro's content layer). Static pages without a
 * real content timestamp are intentionally omitted.
 */
export function buildSitemapLastmodMap(
  blogRoot = BLOG_ROOT,
): Map<string, string> {
  const lastmodByPath = new Map<string, string>();
  const latestByLocale = new Map<Locale, number>();

  for (const relPath of walkMarkdownFiles(blogRoot)) {
    const raw = readFileSync(join(blogRoot, relPath), "utf8");
    const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!fmMatch?.[1]) continue;

    const frontmatter = fmMatch[1];
    const stem = relPath.replace(/\.md$/i, "").split("/").pop();
    const fallbackLocale = isLocale(stem) ? stem : DEFAULT_LOCALE;
    const locale = parseFrontmatterLocale(frontmatter, fallbackLocale);
    const updated =
      parseFrontmatterDate(frontmatter, "modDatetime") ??
      parseFrontmatterDate(frontmatter, "pubDatetime");
    if (!updated) continue;

    const iso = updated.toISOString();
    const postPath = buildPostPathname(derivePostSlugPath(relPath), locale);
    const encodedPath = new URL(postPath, "https://example.invalid").pathname;
    lastmodByPath.set(encodedPath, iso);

    const prevLatest = latestByLocale.get(locale) ?? 0;
    if (updated.getTime() > prevLatest) {
      latestByLocale.set(locale, updated.getTime());
    }
  }

  for (const [locale, timestamp] of latestByLocale.entries()) {
    const iso = new Date(timestamp).toISOString();
    lastmodByPath.set(`/${locale}/`, iso);
    lastmodByPath.set(`/${locale}/posts/`, iso);
    lastmodByPath.set(`/${locale}/archives/`, iso);
  }

  return lastmodByPath;
}
