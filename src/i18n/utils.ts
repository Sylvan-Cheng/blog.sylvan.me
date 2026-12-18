import type { Dict, Locale, TemplateDict } from "./config.ts";
import { DEFAULT_LOCALE, isLocale } from "./config.ts";

export function t(dict: Dict, locale: Locale): string {
  return dict[locale];
}

export function tp<T>(dict: TemplateDict<T>, locale: Locale, arg: T): string {
  return dict[locale](arg);
}

export function resolveLocale(locale: string | undefined): Locale {
  if (isLocale(locale)) return locale;
  if (import.meta.env?.DEV && locale) {
    console.warn(
      `[i18n] Unrecognized locale "${locale}", falling back to "${DEFAULT_LOCALE}"`,
    );
  }
  return DEFAULT_LOCALE;
}
