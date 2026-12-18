import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import satori from "satori";
import sharp from "sharp";
import { SITE } from "../src/config.ts";
import { SCHEMES } from "../src/theme/registry.ts";

const rootDir = resolve(import.meta.dirname, "..");
const outputPath = resolve(rootDir, "public/og.png");
const nodeModules = resolve(rootDir, "node_modules/@fontsource");

const palette = SCHEMES[SITE.themeScheme].light.palette;

const og = {
  bg: palette.background,
  border: palette.border,
  fg: palette.foreground,
  secondary: palette["text-secondary"],
  muted: palette["text-muted"],
  accent: palette.accent,
};

const ogImageOptions = {
  width: 1200,
  height: 630,
  embedFont: true,
};

async function loadLocalFont(pkg, fileName) {
  const filePath = resolve(nodeModules, pkg, "files", fileName);
  const buffer = await readFile(filePath);
  return buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength,
  );
}

async function loadLocalFonts() {
  return Promise.all([
    loadLocalFont("noto-sans", "noto-sans-latin-400-normal.woff").then(
      (data) => ({
        name: "Noto Sans",
        data,
        weight: 400,
        style: "normal",
      }),
    ),
    loadLocalFont("noto-sans", "noto-sans-latin-700-normal.woff").then(
      (data) => ({
        name: "Noto Sans",
        data,
        weight: 700,
        style: "normal",
      }),
    ),
    loadLocalFont("fira-code", "fira-code-latin-400-normal.woff").then(
      (data) => ({
        name: "Fira Code",
        data,
        weight: 400,
        style: "normal",
      }),
    ),
  ]);
}

function siteHostname() {
  try {
    return new URL(SITE.website).hostname;
  } catch {
    return SITE.website;
  }
}

async function siteOgImage() {
  return satori(
    {
      type: "div",
      props: {
        style: {
          background: og.bg,
          color: og.fg,
          width: "100%",
          height: "100%",
          padding: "64px 88px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          fontFamily: "Noto Sans",
        },
        children: [
          {
            type: "div",
            props: {
              style: {
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingBottom: "22px",
                borderBottom: `1px solid ${og.border}`,
                fontFamily: "Fira Code",
                fontSize: 18,
                letterSpacing: "0.12em",
                color: og.muted,
              },
              children: [
                {
                  type: "span",
                  props: { children: SITE.brand.toUpperCase() },
                },
                {
                  type: "span",
                  props: { children: "NOTES & PROJECTS" },
                },
              ],
            },
          },
          {
            type: "div",
            props: {
              style: {
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                justifyContent: "center",
                flex: 1,
              },
              children: [
                {
                  type: "div",
                  props: {
                    style: {
                      fontSize: 78,
                      fontWeight: 700,
                      letterSpacing: "-0.025em",
                      lineHeight: 1.1,
                      color: og.fg,
                    },
                    children: SITE.title,
                  },
                },
                {
                  type: "div",
                  props: {
                    style: {
                      width: "56px",
                      height: "3px",
                      background: og.accent,
                      marginTop: "28px",
                      marginBottom: "28px",
                    },
                  },
                },
                {
                  type: "div",
                  props: {
                    style: {
                      fontSize: 30,
                      fontWeight: 400,
                      lineHeight: 1.5,
                      color: og.secondary,
                      maxWidth: "860px",
                    },
                    children: SITE.desc,
                  },
                },
              ],
            },
          },
          {
            type: "div",
            props: {
              style: {
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-start",
                paddingTop: "22px",
                borderTop: `1px solid ${og.border}`,
                fontFamily: "Fira Code",
                fontSize: 22,
                color: og.fg,
              },
              children: {
                type: "span",
                props: { children: siteHostname() },
              },
            },
          },
        ],
      },
    },
    {
      ...ogImageOptions,
      fonts: await loadLocalFonts(),
    },
  );
}

const svg = await siteOgImage();
const png = await sharp(Buffer.from(svg))
  .png({
    compressionLevel: 9,
    adaptiveFiltering: true,
  })
  .toBuffer();

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, png);

console.log(
  `Generated ${outputPath} (${ogImageOptions.width}x${ogImageOptions.height}, png, scheme=${SITE.themeScheme})`,
);
