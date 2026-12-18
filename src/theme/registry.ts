import alabaster from "./schemes/alabaster.ts";
import atom from "./schemes/atom.ts";
import ayu from "./schemes/ayu.ts";
import everforest from "./schemes/everforest.ts";
import gruvbox from "./schemes/gruvbox.ts";
import modusTinted from "./schemes/modus-tinted.ts";
import nord from "./schemes/nord.ts";
import solarized from "./schemes/solarized.ts";
import tomorrow from "./schemes/tomorrow.ts";
import type { ThemeSchemeDef } from "./tokens.ts";

export const SCHEMES = {
  everforest,
  gruvbox,
  solarized,
  "modus-tinted": modusTinted,
  alabaster,
  tomorrow,
  nord,
  atom,
  ayu,
} satisfies Record<string, ThemeSchemeDef>;

export type ThemeScheme = keyof typeof SCHEMES;
