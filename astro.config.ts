import { satteri } from "@astrojs/markdown-satteri";
import sitemap from "@astrojs/sitemap";
import { defineConfig, envField } from "astro/config";
import { SITE } from "./src/config.ts";
import { DEFAULT_LOCALE, LOCALE_META, LOCALES } from "./src/i18n/config.ts";
import { themeAssetsIntegration } from "./src/integrations/themeAssets.ts";
import { shouldIncludeInSitemap } from "./src/lib/seo/sitemapFilter.ts";
import { buildSitemapLastmodMap } from "./src/lib/seo/sitemapMetadata.ts";
import {
  satteriHastPlugins,
  satteriMdastPlugins,
} from "./src/markdown/satteriMarkdown.ts";
import { createSylvanShikiTransformers } from "./src/markdown/shikiPreset.ts";
import { SCHEMES } from "./src/theme/registry.ts";

const activeScheme = SCHEMES[SITE.themeScheme];
const sitemapLastmodByPath = buildSitemapLastmodMap();
const sitemapLocales = Object.fromEntries(
  LOCALES.map((locale) => [locale, LOCALE_META[locale].lang]),
);

const stripLegacyFontFormats = {
  postcssPlugin: "strip-legacy-font-formats",
  AtRule: {
    "font-face"(rule: {
      walkDecls: (prop: string, cb: (decl: { value: string }) => void) => void;
    }) {
      rule.walkDecls("src", (decl) => {
        if (!/format\(["']?woff2["']?\)/i.test(decl.value)) return;
        decl.value = decl.value
          .replace(
            /,\s*url\([^)]+\)\s*format\(["']?(?:woff|truetype)["']?\)/gi,
            "",
          )
          .replace(
            /url\([^)]+\)\s*format\(["']?(?:woff|truetype)["']?\)\s*,\s*/gi,
            "",
          );
      });
    },
  },
};

export default defineConfig({
  site: SITE.website,
  build: {
    inlineStylesheets: "auto",
  },
  i18n: {
    defaultLocale: DEFAULT_LOCALE,
    locales: [...LOCALES],
    routing: {
      prefixDefaultLocale: true,
      redirectToDefaultLocale: false,
    },
  },
  integrations: [
    themeAssetsIntegration(SITE.themeScheme),
    sitemap({
      filter: (page) => shouldIncludeInSitemap(page),
      i18n: {
        defaultLocale: DEFAULT_LOCALE,
        locales: sitemapLocales,
      },
      namespaces: {
        news: false,
        image: false,
        video: false,
        xhtml: true,
      },
      serialize(item) {
        const pathname = new URL(item.url).pathname.replace(/\/?$/, "/");
        const lastmod = sitemapLastmodByPath.get(pathname);
        return lastmod ? { ...item, lastmod } : item;
      },
    }),
  ],
  markdown: {
    syntaxHighlight: {
      type: "shiki",
      excludeLangs: ["math"],
    },
    processor: satteri({
      features: {
        math: true,
      },
      mdastPlugins: satteriMdastPlugins,
      hastPlugins: satteriHastPlugins,
    }),
    shikiConfig: {
      themes: {
        light: activeScheme.shiki.light,
        dark: activeScheme.shiki.dark,
      },
      defaultColor: false,
      wrap: false,
      transformers: createSylvanShikiTransformers(),
    },
  },
  vite: {
    build: {
      assetsInlineLimit: (filePath) =>
        filePath.endsWith(".woff2") ? false : undefined,
    },
    css: {
      postcss: {
        plugins: [stripLegacyFontFormats],
      },
    },
  },
  env: {
    schema: {
      PUBLIC_GOOGLE_SITE_VERIFICATION: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
    },
  },
});
