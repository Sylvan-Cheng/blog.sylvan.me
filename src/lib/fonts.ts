import notoSansCyrillic400 from "@fontsource/noto-sans/files/noto-sans-cyrillic-400-normal.woff2?url";
import notoSansCyrillic700 from "@fontsource/noto-sans/files/noto-sans-cyrillic-700-normal.woff2?url";
import notoSansLatin400 from "@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff2?url";
import notoSansLatin700 from "@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff2?url";
import type { Locale } from "@/i18n/config";
import fontsJaCss from "@/styles/vendor/fonts-ja.css?url";
import fontsZhCss from "@/styles/vendor/fonts-zh.css?url";

const CJK_STYLESHEETS_BY_LOCALE: Partial<Record<Locale, readonly string[]>> = {
  zh: [fontsZhCss],
  ja: [fontsJaCss],
};

const SCRIPT_PRELOADS_BY_LOCALE: Partial<Record<Locale, readonly string[]>> = {
  ru: [notoSansCyrillic400, notoSansCyrillic700],
};

interface LocaleFontConfig {
  readonly preloadUrls: readonly string[];
  readonly stylesheetUrls: readonly string[];
}

export function getLocaleFontConfig(locale: Locale): LocaleFontConfig {
  const scriptPreloads = SCRIPT_PRELOADS_BY_LOCALE[locale] ?? [];
  const preloadUrls = [notoSansLatin400, notoSansLatin700, ...scriptPreloads];
  const stylesheetUrls = CJK_STYLESHEETS_BY_LOCALE[locale] ?? [];

  return { preloadUrls, stylesheetUrls };
}
