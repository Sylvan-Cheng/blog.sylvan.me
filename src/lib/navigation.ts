import {
  LOCALE_META,
  LOCALES,
  type Locale,
  type LocaleMeta,
} from "@/i18n/config";
import { UI } from "@/i18n/ui";
import { t } from "@/i18n/utils";
import { getLocalizedContent } from "@/lib/content/blogRepository";
import { getProjectCount } from "@/lib/content/projectRepository";

interface NavItemDef {
  readonly key: string;
  readonly path: string;
  readonly labelDict: (typeof UI.nav)[keyof typeof UI.nav];
}

const NAV_ITEM_DEFS = [
  { key: "posts", path: "posts", labelDict: UI.nav.posts },
  { key: "projects", path: "projects", labelDict: UI.nav.projects },
  { key: "about", path: "about", labelDict: UI.nav.about },
] as const satisfies readonly NavItemDef[];

export type NavSection = (typeof NAV_ITEM_DEFS)[number]["key"];

interface NavCounts {
  readonly posts: number;
  readonly projects: number;
}

export interface NavItem {
  readonly key: NavSection;
  readonly href: string;
  readonly label: string;
  readonly meta?: { readonly text: string };
}

interface LanguageOption {
  readonly locale: Locale;
  readonly meta: LocaleMeta;
  readonly href: string;
  readonly isCurrent: boolean;
}

export function getNavItems(locale: Locale, counts: NavCounts): NavItem[] {
  const metaByKey: Partial<Record<NavSection, NavItem["meta"]>> = {
    posts: { text: String(counts.posts) },
    projects: { text: String(counts.projects) },
  };

  return NAV_ITEM_DEFS.map((def) => {
    const meta = metaByKey[def.key];
    return {
      key: def.key,
      href: `/${locale}/${def.path}/`,
      label: t(def.labelDict, locale),
      ...(meta !== undefined ? { meta } : {}),
    };
  });
}

export function getLanguageOptions(
  locale: Locale,
  localeUrls?: Partial<Record<Locale, string>>,
): LanguageOption[] {
  return LOCALES.map((itemLocale) => ({
    locale: itemLocale,
    meta: LOCALE_META[itemLocale],
    href: localeUrls?.[itemLocale] ?? `/${itemLocale}/`,
    isCurrent: itemLocale === locale,
  }));
}

export async function getNavCounts(locale: Locale): Promise<NavCounts> {
  const [content, projects] = await Promise.all([
    getLocalizedContent(locale),
    getProjectCount(),
  ]);
  return {
    posts: content.posts.length,
    projects,
  };
}
