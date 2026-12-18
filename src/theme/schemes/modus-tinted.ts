import { defineScheme, shikiThemeFromPalette } from "../tokens.ts";

const lightPalette = {
  background: "#fbf7f0",
  surface: "#efe9dd",
  "surface-muted": "#e4ddd0",
  "surface-raised": "#ffffff",
  foreground: "#000000",
  "text-secondary": "#3b3936",
  "text-muted": "#595959",
  border: "#d8d0c2",
  "border-soft": "#bdb4a4",
  selection: "#c2e0f4",
  "selection-foreground": "#000000",
  accent: "#005e8b",
  "accent-contrast": "#ffffff",
  link: "#005e8b",
  focus: "#005e8b",
  important: "#721045",
  info: "#005e8b",
  success: "#006800",
  warning: "#884900",
  danger: "#a60000",
} as const;

const darkPalette = {
  background: "#0d0e1c",
  surface: "#171928",
  "surface-muted": "#23263a",
  "surface-raised": "#070812",
  foreground: "#ffffff",
  "text-secondary": "#c6daff",
  "text-muted": "#9898a8",
  border: "#34374c",
  "border-soft": "#4a4e68",
  selection: "#2b3d63",
  "selection-foreground": "#ffffff",
  accent: "#00d3d0",
  "accent-contrast": "#0d0e1c",
  link: "#79a8ff",
  focus: "#00d3d0",
  important: "#feacd0",
  info: "#79a8ff",
  success: "#44bc44",
  warning: "#d0bc00",
  danger: "#ff5f59",
} as const;

export default defineScheme({
  light: { palette: lightPalette },
  dark: { palette: darkPalette },
  shiki: {
    light: shikiThemeFromPalette(
      "modus-operandi-tinted",
      "light",
      lightPalette,
    ),
    dark: shikiThemeFromPalette("modus-vivendi-tinted", "dark", darkPalette),
  },
  giscusFallback: {
    light: "light",
    dark: "dark_high_contrast",
  },
});
