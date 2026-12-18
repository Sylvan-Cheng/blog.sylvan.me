import type { ThemeScheme } from "./theme/registry.ts";

interface SiteConfig {
  readonly website: string;
  readonly author: string;
  readonly brand: string;
  readonly title: string;
  readonly desc: string;
  readonly themeScheme: ThemeScheme;
  readonly postPerIndex: number;
  readonly postPerPage: number;
  readonly timezone: string;
  readonly home: {
    readonly showFeaturedProjects: boolean;
    readonly featuredProjectSlugs: readonly string[];
  };
  readonly giscus: {
    readonly enabled: boolean;
    readonly repo: string;
    readonly repoId: string;
    readonly category: string;
    readonly categoryId: string;
    readonly mapping: string;
    readonly strict: boolean;
    readonly reactionsEnabled: string;
    readonly emitMetadata: boolean;
    readonly inputPosition: string;
  };
  readonly analytics: {
    readonly umami: {
      readonly url: string;
      readonly websiteId: string;
    };
  };
  readonly social: {
    readonly github: string;
    readonly email: string;
  };
}

export const THEME_STORAGE_KEY = "theme";
export const LOCALE_STORAGE_KEY = "locale";

export const SITE = {
  website: "https://blog.sylvan.me/",
  author: "Sylvan",
  brand: "Sylvan",
  title: "Sylvan's Blog",
  desc: "Notes on software, small projects, and occasional thoughts worth revisiting.",
  themeScheme: "everforest",
  postPerIndex: 5,
  postPerPage: 10,
  timezone: "Asia/Shanghai",
  home: {
    showFeaturedProjects: true,
    featuredProjectSlugs: ["nuedc2025-c-generator", "blog-sylvan-me"],
  },
  giscus: {
    enabled: true,
    repo: "Sylvan-Cheng/blog.sylvan.me",
    repoId: "R_kgDOWYMcrQ",
    category: "Comments",
    categoryId: "DIC_kwDOWYMcrc4DNxB1",
    mapping: "specific",
    strict: true,
    reactionsEnabled: "1",
    emitMetadata: false,
    inputPosition: "top",
  },
  analytics: {
    umami: {
      url: "https://umami.sylvan.me",
      websiteId: "636e674b-026b-4730-b2dc-cd79336f463c",
    },
  },
  social: {
    github: "https://github.com/Sylvan-Cheng",
    email: "mailto:hi@sylvan.me",
  },
} as const satisfies SiteConfig;
