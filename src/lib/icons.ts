const ICON_SEARCH =
  '<circle cx="10.5" cy="10.5" r="6.75" /><path d="M15.4 15.4 20.25 20.25" />';
const ICON_LANGUAGES =
  '<path d="M3.5 6.25h9.5M8.25 3.5v2.75M6 8.5l4.5 4.5M4.75 13.25l4.75-4.75 1.25-2.25M13 20l3.75-8 3.75 8M14.3 17.25h4.9" />';
const ICON_MOON =
  '<path d="M19.75 14.25A8 8 0 1 1 9.75 4.25a6.35 6.35 0 0 0 10 10Z" />';
const ICON_SUN =
  '<circle cx="12" cy="12" r="4" /><path d="M12 2.5v2.5M12 19v2.5M2.5 12h2.5M19 12h2.5M5.3 5.3l1.75 1.75M16.95 16.95l1.75 1.75M18.7 5.3l-1.75 1.75M7.05 16.95l-1.75 1.75" />';
const ICON_MENU = '<path d="M3.75 7h16.5M3.75 12h16.5M3.75 17h16.5" />';
export const ICON_CLOSE =
  '<path d="M5.75 5.75 18.25 18.25M18.25 5.75 5.75 18.25" />';
export const ICON_CHEVRON_LEFT = '<path d="M14.75 5.75 8.5 12l6.25 6.25" />';
export const ICON_CHEVRON_RIGHT = '<path d="M9.25 5.75 15.5 12l-6.25 6.25" />';
const ICON_CHEVRON_DOWN = '<path d="M5.75 9.25 12 15.5l6.25-6.25" />';
const ICON_LINK =
  '<path d="M10.25 13.75 13.75 10.25M9 17.25l-1.5 1.5a3.71 3.71 0 0 1-5.25-5.25l3-3a3.71 3.71 0 0 1 5.25 0M15 6.75l1.5-1.5a3.71 3.71 0 0 1 5.25 5.25l-3 3a3.71 3.71 0 0 1-5.25 0" />';
export const ICON_ZOOM =
  '<g class="pswp-zoom-in"><circle cx="10" cy="10" r="6.75" /><path d="M7 10h6M10 7v6M14.9 14.9 20.5 20.5" /></g><g class="pswp-zoom-out"><circle cx="10" cy="10" r="6.75" /><path d="M7 10h6M14.9 14.9 20.5 20.5" /></g>';

export const ICONS = {
  search: ICON_SEARCH,
  languages: ICON_LANGUAGES,
  moon: ICON_MOON,
  sun: ICON_SUN,
  menu: ICON_MENU,
  close: ICON_CLOSE,
  "chevron-left": ICON_CHEVRON_LEFT,
  "chevron-right": ICON_CHEVRON_RIGHT,
  "chevron-down": ICON_CHEVRON_DOWN,
  link: ICON_LINK,
  zoom: ICON_ZOOM,
} as const;

export type IconName = keyof typeof ICONS;

interface SvgIconOptions {
  size?: number;
  className?: string;
  strokeWidth?: number;
}

/**
 * Pure, tree-shakeable SVG icon renderer for client bundles: callers import
 * only the specific `ICON_*` constants they need instead of pulling `ICONS`.
 */
export function renderSvgMarkup(
  markup: string,
  options?: SvgIconOptions,
): string {
  const size = options?.size ?? 24;
  const strokeWidth = options?.strokeWidth ?? 1.65;
  const classAttr = options?.className ? ` class="${options.className}"` : "";
  return `<svg aria-hidden="true"${classAttr} viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="butt" stroke-linejoin="miter" stroke-miterlimit="2.5">${markup}</svg>`;
}
