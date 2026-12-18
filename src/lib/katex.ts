import katexMainBold from "katex/dist/fonts/KaTeX_Main-Bold.woff2?url";
import katexMainRegular from "katex/dist/fonts/KaTeX_Main-Regular.woff2?url";
import katexMathItalic from "katex/dist/fonts/KaTeX_Math-Italic.woff2?url";
import katexSize1Regular from "katex/dist/fonts/KaTeX_Size1-Regular.woff2?url";
import katexThemeCssHref from "@/styles/vendor/katex.css?url";

export const KATEX_ASSETS = {
  stylesheets: [katexThemeCssHref],
  preloadFonts: [
    katexMainRegular,
    katexMainBold,
    katexMathItalic,
    katexSize1Regular,
  ],
} as const;
