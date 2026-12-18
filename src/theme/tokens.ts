import type { AstroUserConfig } from "astro";

type HexColor = `#${string}`;

export const SEMANTIC_TOKENS = [
  "background",
  "surface",
  "surface-muted",
  "surface-raised",
  "foreground",
  "text-secondary",
  "text-muted",
  "border",
  "border-soft",
  "selection",
  "selection-foreground",
  "accent",
  "accent-contrast",
  "link",
  "focus",
  "important",
  "info",
  "success",
  "warning",
  "danger",
] as const;

type SemanticToken = (typeof SEMANTIC_TOKENS)[number];
export type SchemePalette = Readonly<Record<SemanticToken, HexColor>>;

type AstroShikiThemes = NonNullable<
  NonNullable<AstroUserConfig["markdown"]>["shikiConfig"]
>["themes"];
type ShikiThemeSpec = NonNullable<AstroShikiThemes>[string];
type CustomShikiTheme = Exclude<ShikiThemeSpec, string>;

export interface SchemeModeSpec {
  readonly palette: SchemePalette;
}

export interface ThemeSchemeDef {
  readonly light: SchemeModeSpec;
  readonly dark: SchemeModeSpec;
  readonly shiki: {
    readonly light: ShikiThemeSpec;
    readonly dark: ShikiThemeSpec;
  };
  /**
   * Built-in Giscus theme names used only during local `astro dev`, because the
   * external giscus.app iframe cannot load self-hosted CSS from localhost.
   */
  readonly giscusFallback: {
    readonly light: string;
    readonly dark: string;
  };
}

export function defineScheme(scheme: ThemeSchemeDef): ThemeSchemeDef {
  return scheme;
}

export function shikiThemeFromPalette(
  name: string,
  type: "light" | "dark",
  p: SchemePalette,
): CustomShikiTheme {
  return {
    name,
    type,
    colors: {
      "editor.background": p.surface,
      "editor.foreground": p.foreground,
    },
    tokenColors: [
      {
        scope: ["comment", "punctuation.definition.comment"],
        settings: { foreground: p["text-muted"], fontStyle: "" },
      },
      {
        scope: ["string", "string.quoted", "string.template"],
        settings: { foreground: p.success },
      },
      {
        scope: ["string.unquoted.argument", "string.unquoted.shell"],
        settings: { foreground: p.foreground },
      },
      {
        scope: [
          "constant.numeric",
          "constant.language",
          "constant.character",
          "constant.other",
        ],
        settings: { foreground: p.important },
      },
      {
        scope: ["keyword", "storage.type", "storage.modifier"],
        settings: { foreground: p.danger },
      },
      {
        scope: [
          "entity.name.function",
          "support.function",
          "meta.function-call",
        ],
        settings: { foreground: p.accent },
      },
      {
        scope: [
          "entity.name.type",
          "entity.name.class",
          "support.type",
          "support.class",
          "entity.name.tag",
        ],
        settings: { foreground: p.info },
      },
      {
        scope: ["variable.parameter", "entity.other.attribute-name"],
        settings: { foreground: p.warning },
      },
      {
        scope: ["punctuation", "meta.brace", "keyword.operator"],
        settings: { foreground: p["text-secondary"] },
      },
    ],
  };
}
