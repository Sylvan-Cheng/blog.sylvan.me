import {
  defineScheme,
  type SchemePalette,
  shikiThemeFromPalette,
} from "../tokens.ts";

const LIGHT_PALETTE: SchemePalette = {
  background: "#fdf6e3",
  surface: "#f3ecd8",
  "surface-muted": "#eae2cc",
  "surface-raised": "#fffaf0",
  foreground: "#2f3a3f",
  "text-secondary": "#4b565c",
  "text-muted": "#5c6761",
  border: "#dfd6bc",
  "border-soft": "#c5baa0",
  selection: "#e2ebd0",
  "selection-foreground": "#2f3a3f",
  accent: "#596d14",
  "accent-contrast": "#fdf6e3",
  link: "#2f7260",
  focus: "#596d14",
  important: "#8d5b7a",
  info: "#246b91",
  success: "#1d7555",
  warning: "#8f6200",
  danger: "#c4322f",
};

export default defineScheme({
  light: {
    palette: LIGHT_PALETTE,
  },
  dark: {
    palette: {
      background: "#272e33",
      surface: "#2e383c",
      "surface-muted": "#374145",
      "surface-raised": "#1e2326",
      foreground: "#dfd5be",
      "text-secondary": "#bfb59e",
      "text-muted": "#9da9a0",
      border: "#414b50",
      "border-soft": "#526067",
      selection: "#46564a",
      "selection-foreground": "#eee4cd",
      accent: "#a7c080",
      "accent-contrast": "#1e2326",
      link: "#83c092",
      focus: "#a7c080",
      important: "#d699b6",
      info: "#7fbbb3",
      success: "#a7c080",
      warning: "#dbbc7f",
      danger: "#e67e80",
    },
  },
  shiki: {
    light: shikiThemeFromPalette(
      "everforest-light-ink",
      "light",
      LIGHT_PALETTE,
    ),
    dark: "everforest-dark",
  },
  giscusFallback: {
    light: "light",
    dark: "dark_dimmed",
  },
});
