# Spec: OG image, icons, manifest (P-04)

Covers the LAUNCH.md items "Open Graph image" and "Favicon and app icons".

## Goal
Link previews show a branded 1200x630 card with the slogan "The right way to LeetCode"; browsers, iOS and Android show the "L" mark; a web manifest exists. All generated in code with the Next file conventions, so `layout.tsx` is untouched. A designed asset replaces a generated one by dropping the file next to it and deleting the `.tsx`.

## Files (all in `src/app/`)
- `_brand/mark.tsx`: shared brand constants (colors from tokens gray-1/gray-7/gray-12, `#202020` tile as in `icon.svg`) and `Mark` (the "L" tile as inline SVG for satori), `loadBrandFont()`.
- `opengraph-image.tsx`, `twitter-image.tsx`: 1200x630 PNG, dark, mark + wordmark top-left, slogan large, `leetlog.dev` bottom. `alt` exported.
- `apple-icon.tsx`: 180x180 PNG, full-bleed tile (iOS rounds it).
- `icon.tsx`: PNG icons 192 and 512 (`any`) and a 512 maskable via `generateImageMetadata`. `icon.svg` stays for the tab.
- `manifest.ts`: name LeetLog, short_name LeetLog, description, `start_url: "/"`, `display: "standalone"`, colors `#111111`, icons pointing at the generated PNG routes.

## Acceptance
- OG and Twitter routes return `image/png`, 1200x630. Apple icon 180x180. Icons 192 and 512.
- Manifest valid: has name, icons 192/512 with `type: image/png`, one `purpose: "maskable"`.
- Built page `/home` has `og:image` and `twitter:image` as absolute URLs and `twitter:card=summary_large_image`; `apple-touch-icon` and manifest links present.
- All routes return 200 signed out (proxy does not redirect them).
- `pnpm check` passes.

## Out of scope
`favicon.ico`, designed artwork, per-page OG images, edits to `layout.tsx` (P-03).

## Tests
Vitest: manifest shape; each image route's default export yields a PNG with the expected dimensions (decoded from the IHDR chunk).
