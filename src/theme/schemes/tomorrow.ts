import { defineScheme, shikiThemeFromPalette } from "../tokens.ts";

const lightPalette = {
  background: "#ffffff",
  surface: "#f5f5f5",
  "surface-muted": "#ebebeb",
  "surface-raised": "#ffffff",
  foreground: "#373b41",
  "text-secondary": "#555960",
  "text-muted": "#71757a",
  border: "#e0e0e0",
  "border-soft": "#c7c7c7",
  selection: "#d6d6d6",
  "selection-foreground": "#1d1f21",
  accent: "#3e6d9c",
  "accent-contrast": "#ffffff",
  link: "#3e6d9c",
  focus: "#3e6d9c",
  important: "#8959a8",
  info: "#34898f",
  success: "#597400",
  warning: "#b57600",
  danger: "#c82829",
} as const;

const darkPalette = {
  background: "#1d1f21",
  surface: "#25282c",
  "surface-muted": "#2e3237",
  "surface-raised": "#16181a",
  foreground: "#c5c8c6",
  "text-secondary": "#a9adab",
  "text-muted": "#8a8f8d",
  border: "#373b41",
  "border-soft": "#4c5159",
  selection: "#373b41",
  "selection-foreground": "#ffffff",
  accent: "#81a2be",
  "accent-contrast": "#1d1f21",
  link: "#8abeb7",
  focus: "#81a2be",
  important: "#b294bb",
  info: "#81a2be",
  success: "#b5bd68",
  warning: "#f0c674",
  danger: "#cc6666",
} as const;

export default defineScheme({
  light: { palette: lightPalette },
  dark: { palette: darkPalette },
  shiki: {
    light: shikiThemeFromPalette("tomorrow-light", "light", lightPalette),
    dark: shikiThemeFromPalette("tomorrow-night", "dark", darkPalette),
  },
  giscusFallback: {
    light: "light",
    dark: "dark_dimmed",
  },
});
