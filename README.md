# blog.sylvan.me

Personal blog and project portfolio built with **Astro 7.5**, **TypeScript 7.1 RC** (`@astrojs/ts-content-mapper`), **Sätteri Markdown**, and **zero-framework native CSS** (`@layer`).

## Commands

| Command | Description |
| --- | --- |
| `pnpm run dev` | Start local Astro dev server |
| `pnpm run check` | Run Biome + Stylelint + `astro sync` + native `tsc --noEmit --runExternalCode` |
| `pnpm run test` | Run `node --test` suite (WCAG theme contrast, locale parity, Markdown/KaTeX/Mermaid/image enhancement, SEO/RSS safety) |
| `pnpm run build` | Offline, secret-free build: clear stale cache, validate image manifest, Astro SSG build, Pagefind indexing, and dist/SEO verification |
| `pnpm run verify` | Re-run post-build `dist/` safety, font-isolation, and SEO verification |
| `pnpm run ci` | Run full pre-push verification (`check` + `test` + `build`) |
| `pnpm run preview` | Full build followed by local Astro preview |
| `pnpm run img` | Process and upload image(s) (or Windows clipboard screenshot / copied image file(s)) to `img.sylvan.me` and update `src/generated/image-metadata.json` (see `.env.example`) |
| `pnpm run img:check` | Offline validation of `src/generated/image-metadata.json` coverage and unused media references |
| `pnpm run img:rebuild` | Regenerate all image variants from local `originals/` into `dist/`, sync to VPS, and update `src/generated/image-metadata.json` |
| `pnpm run generate:og` | Regenerate `public/og.png` using the active theme scheme |
| `pnpm run lint:fix` | Auto-fix Biome and Stylelint issues |

## Theme Switching (Single Field)

Edit `SITE.themeScheme` in `src/config.ts`:

```ts
themeScheme: "everforest" // everforest | gruvbox | solarized | modus-tinted | alabaster | tomorrow | nord | atom | ayu
```

At config/build time, `src/integrations/themeAssets.ts` emits only the active scheme's light/dark CSS tokens (`src/generated/theme.css`), theme-matched `public/favicon.svg`, and content-hashed self-hosted Giscus stylesheets (`public/giscus/*.css`). After changing `SITE.themeScheme`, re-run `pnpm run generate:og` to update `public/og.png` and restart dev or rebuild (`pnpm run build`) so all generated theme assets refresh. Local `dev` automatically falls back to built-in Giscus themes; production serves the self-hosted CSS (requires `Access-Control-Allow-Origin: https://giscus.app` on `/giscus/*`).
