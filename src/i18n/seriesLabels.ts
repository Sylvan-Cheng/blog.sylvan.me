import type { Locale } from "./config.ts";

type SeriesLabelDictionary = Readonly<
  Record<string, Partial<Record<Locale, string>>>
>;

const seriesLabels: SeriesLabelDictionary = {
  "annual-review": {
    zh: "年度回顾",
    en: "Annual Review",
    ja: "年の振り返り",
    ru: "Итоги года",
  },
  "astro-blog-rendering": {
    zh: "Astro 博客渲染",
    en: "Astro Blog Rendering",
    ja: "Astro ブログのレンダリング",
    ru: "Рендеринг блога на Astro",
  },
};

function formatSeriesLabel(key: string): string {
  return key
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function getSeriesLabel(key: string, locale: Locale): string {
  return seriesLabels[key]?.[locale] ?? formatSeriesLabel(key);
}
