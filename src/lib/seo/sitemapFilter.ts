export function shouldIncludeInSitemap(page: string): boolean {
  const pathname = new URL(page).pathname.replace(/\/+$/, "") || "/";

  if (pathname === "/" || /^\/404(?:\.html)?$/i.test(pathname)) return false;
  if (/^\/[a-z]{2}\/(?:404(?:\.html)?|search)$/i.test(pathname)) return false;

  return true;
}
