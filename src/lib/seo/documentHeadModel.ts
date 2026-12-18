import type { AstroGlobal } from "astro";
import { SITE } from "@/config";
import {
  DEFAULT_LOCALE,
  LOCALE_META,
  LOCALES,
  type Locale,
} from "@/i18n/config";
import { SCHEMES } from "@/theme/registry";
import {
  buildHreflangPath,
  buildStructuredData,
  getDefaultOgImage,
} from "./layoutSeo.ts";

export interface DocumentHeadProps {
  /** Page-specific title; Layout appends ` | ${SITE.title}` automatically unless omitted. */
  title?: string | undefined;
  author?: string | undefined;
  description?: string | undefined;
  pubDatetime?: Date | undefined;
  modDatetime?: Date | null | undefined;
  hreflangs?: Partial<Record<Locale, string>> | undefined;
  canonical?: boolean | undefined;
  alternateLinks?: boolean | undefined;
  robots?: string | undefined;
}

interface DocumentHeadModelInput {
  astro: Pick<AstroGlobal, "url" | "site" | "generator"> & {
    props: DocumentHeadProps;
  };
  locale: Locale;
}

export function buildDocumentHeadModel({
  astro,
  locale,
}: DocumentHeadModelInput) {
  const {
    title,
    author = SITE.author,
    description = SITE.desc,
    pubDatetime,
    modDatetime,
    hreflangs,
    canonical = true,
    alternateLinks = true,
    robots,
  } = astro.props;

  const trimmedTitle = title?.trim();
  const fullTitle =
    !trimmedTitle || trimmedTitle === SITE.title
      ? SITE.title
      : `${trimmedTitle} | ${SITE.title}`;
  const headline = trimmedTitle || SITE.title;

  const siteBase = astro.site ?? SITE.website;
  const currentPath = astro.url.pathname;
  const pageURL = new URL(currentPath, siteBase);
  const canonicalURL = canonical ? pageURL : null;
  const socialImageURL = new URL(getDefaultOgImage(), siteBase);
  const scheme = SCHEMES[SITE.themeScheme];
  const themeColors = {
    light: scheme.light.palette.background,
    dark: scheme.dark.palette.background,
  } as const;
  const hreflangUrl = (targetLocale: Locale) =>
    buildHreflangPath(currentPath, targetLocale, hreflangs);
  const alternateLocales = hreflangs
    ? LOCALES.filter((targetLocale) => Boolean(hreflangs[targetLocale]))
    : [...LOCALES];
  const xDefaultLocale = alternateLocales.includes(DEFAULT_LOCALE)
    ? DEFAULT_LOCALE
    : alternateLocales[0];

  return {
    title: fullTitle,
    author,
    description,
    pubDatetime,
    modDatetime,
    canonicalURL,
    robots,
    generator: astro.generator,
    ogLocale: LOCALE_META[locale].ogLocale,
    hreflangLinks: alternateLinks
      ? alternateLocales.map((targetLocale) => ({
          lang: LOCALE_META[targetLocale].lang,
          url: new URL(hreflangUrl(targetLocale), siteBase),
        }))
      : [],
    xDefaultUrl:
      alternateLinks && xDefaultLocale
        ? new URL(hreflangUrl(xDefaultLocale), siteBase)
        : null,
    socialImageURL,
    structuredData: buildStructuredData({
      title: headline,
      author,
      profile: SITE.website,
      description,
      socialImageURL,
      canonicalURL: canonicalURL ?? pageURL,
      locale: LOCALE_META[locale].lang,
      pubDatetime,
      modDatetime,
    }),
    themeColors,
    analyticsUrl: SITE.analytics.umami.url,
    umamiWebsiteId: SITE.analytics.umami.websiteId,
    isArticle: Boolean(pubDatetime),
  };
}
