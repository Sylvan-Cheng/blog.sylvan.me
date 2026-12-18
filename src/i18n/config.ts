export const LOCALES = ["zh", "en", "ja", "ru"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "zh";

const LOCALE_SET: ReadonlySet<string> = new Set(LOCALES);

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && LOCALE_SET.has(value);
}

export interface LocaleMeta {
  readonly label: string;
  readonly short: string;
  readonly lang: string;
  readonly ogLocale: string;
  readonly giscusLang: string;
  readonly colon: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  zh: {
    label: "中文",
    short: "ZH",
    lang: "zh-CN",
    ogLocale: "zh_CN",
    giscusLang: "zh-CN",
    colon: "：",
  },
  en: {
    label: "English",
    short: "EN",
    lang: "en",
    ogLocale: "en_US",
    giscusLang: "en",
    colon: ": ",
  },
  ja: {
    label: "日本語",
    short: "JA",
    lang: "ja",
    ogLocale: "ja_JP",
    giscusLang: "ja",
    colon: "：",
  },
  ru: {
    label: "Русский",
    short: "RU",
    lang: "ru",
    ogLocale: "ru_RU",
    giscusLang: "ru",
    colon: ": ",
  },
};

export type Dict = Readonly<Record<Locale, string>>;
export type TemplateDict<T = string> = Readonly<
  Record<Locale, (arg: T) => string>
>;

/** Build a total Record keyed by every supported locale without repeating casts. */
export function fromLocales<T>(fn: (locale: Locale) => T): Record<Locale, T> {
  return Object.fromEntries(
    LOCALES.map((locale) => [locale, fn(locale)]),
  ) as Record<Locale, T>;
}

/** Shared Astro getStaticPaths helper for top-level /[locale]/ routes. */
export function localeStaticPaths() {
  return LOCALES.map((locale) => ({ params: { locale } }));
}
