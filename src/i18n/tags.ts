import { slugifyStr } from "../lib/content/slugify.ts";
import type { Dict, Locale } from "./config.ts";

interface TagEntry {
  readonly slug: string;
  readonly labels: Dict;
}

const tagDictionary: readonly TagEntry[] = [
  {
    slug: "test",
    labels: { en: "Test", zh: "测试", ja: "テスト", ru: "тест" },
  },
  {
    slug: "life",
    labels: { en: "Life", zh: "生活", ja: "生活", ru: "жизнь" },
  },
  {
    slug: "python",
    labels: {
      en: "Python",
      zh: "Python",
      ja: "Python",
      ru: "Python",
    },
  },
  {
    slug: "numerical-methods",
    labels: {
      en: "Numerical Methods",
      zh: "数值方法",
      ja: "数値解析",
      ru: "численные методы",
    },
  },
  {
    slug: "engineering",
    labels: {
      en: "Engineering",
      zh: "工程",
      ja: "工学",
      ru: "инженерия",
    },
  },
  {
    slug: "others",
    labels: {
      en: "Other",
      zh: "其他",
      ja: "その他",
      ru: "другое",
    },
  },
];

export function translateTag(
  tag: string,
  from: Locale,
  to: Locale,
): string | null {
  const normalizedTag = tag.trim().toLowerCase();
  if (!normalizedTag) return null;
  const normalizedSlug = slugifyStr(normalizedTag);

  for (const entry of tagDictionary) {
    if (
      entry.slug === normalizedTag ||
      entry.slug === normalizedSlug ||
      entry.labels[from].toLowerCase() === normalizedTag ||
      slugifyStr(entry.labels[from]) === normalizedSlug
    ) {
      return entry.labels[to];
    }
  }

  return null;
}
