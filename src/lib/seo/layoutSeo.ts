import { isLocale } from "@/i18n/config";

type Hreflangs = Partial<Record<string, string>> | undefined;

export function buildHreflangPath(
  currentPath: string,
  targetLocale: string,
  hreflangs?: Hreflangs,
): string {
  const explicitPath = hreflangs?.[targetLocale];
  if (explicitPath) return explicitPath;

  const segments = currentPath.replace(/^\/+/, "").split("/");
  const firstSegment = segments[0];
  if (isLocale(firstSegment)) {
    segments[0] = targetLocale;
  } else {
    segments.unshift(targetLocale);
  }

  const path = `/${segments.join("/")}`;
  return path.endsWith("/") ? path : `${path}/`;
}

interface StructuredDataInput {
  title: string;
  author: string;
  profile?: string | undefined;
  description: string;
  socialImageURL: URL;
  canonicalURL: string | URL;
  locale: string;
  pubDatetime?: Date | undefined;
  modDatetime?: Date | null | undefined;
}

interface BlogPostingStructuredData {
  "@context": "https://schema.org";
  "@type": "BlogPosting";
  "@id": string;
  headline: string;
  description: string;
  image: string;
  inLanguage: string;
  datePublished: string;
  dateModified?: string;
  mainEntityOfPage: { "@id": string };
  author: Array<{
    "@type": "Person";
    name: string;
    url?: string;
  }>;
}

export function buildStructuredData({
  title,
  author,
  profile,
  description,
  socialImageURL,
  canonicalURL,
  locale,
  pubDatetime,
  modDatetime,
}: StructuredDataInput): BlogPostingStructuredData | null {
  if (!pubDatetime) return null;

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${canonicalURL}#article`,
    headline: title,
    description,
    image: `${socialImageURL}`,
    inLanguage: locale,
    datePublished: pubDatetime.toISOString(),
    ...(modDatetime && { dateModified: modDatetime.toISOString() }),
    mainEntityOfPage: { "@id": `${canonicalURL}` },
    author: [
      {
        "@type": "Person",
        name: author,
        ...(profile && { url: profile }),
      },
    ],
  };
}

export function getDefaultOgImage(): string {
  return "/og.png";
}

const JSON_LD_ESCAPE_MAP: Record<string, string> = {
  "&": "\\u0026",
  "<": "\\u003c",
  ">": "\\u003e",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

export function serializeJsonLd(data: unknown): string {
  const json = JSON.stringify(data) ?? "null";
  return json.replace(
    /[<>&\u2028\u2029]/g,
    (char) => JSON_LD_ESCAPE_MAP[char] ?? char,
  );
}
