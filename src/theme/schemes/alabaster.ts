import { defineScheme, shikiThemeFromPalette } from "../tokens.ts";

const lightPalette = {
  background: "#f7f7f7",
  surface: "#eeeeee",
  "surface-muted": "#e3e3e3",
  "surface-raised": "#ffffff",
  foreground: "#000000",
  "text-secondary": "#434343",
  "text-muted": "#666666",
  border: "#dcdcdc",
  "border-soft": "#c2c2c2",
  selection: "#bfdbfe",
  "selection-foreground": "#000000",
  accent: "#325cc0",
  "accent-contrast": "#ffffff",
  link: "#325cc0",
  focus: "#325cc0",
  important: "#7a3e9d",
  info: "#325cc0",
  success: "#448c27",
  warning: "#9c5e08",
  danger: "#aa3731",
} as const;

const darkPalette = {
  background: "#0e1415",
  surface: "#161f21",
  "surface-muted": "#1f2a2d",
  "surface-raised": "#090d0e",
  foreground: "#cecece",
  "text-secondary": "#a8b2b4",
  "text-muted": "#7e8a8d",
  border: "#2a373a",
  "border-soft": "#3b4c50",
  selection: "#293b60",
  "selection-foreground": "#ffffff",
  accent: "#71ade7",
  "accent-contrast": "#0e1415",
  link: "#71ade7",
  focus: "#71ade7",
  important: "#cc8bc9",
  info: "#71ade7",
  success: "#95cb82",
  warning: "#dfdf8e",
  danger: "#f28b82",
} as const;

export default defineScheme({
  light: { palette: lightPalette },
  dark: { palette: darkPalette },
  shiki: {
    light: shikiThemeFromPalette("alabaster-light", "light", lightPalette),
    dark: shikiThemeFromPalette("alabaster-dark", "dark", darkPalette),
  },
  giscusFallback: {
    light: "light",
    dark: "dark",
  },
});
