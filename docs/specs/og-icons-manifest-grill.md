# Grill: OG image, icons, manifest (P-04)

Skeptic (S) vs product owner/architect (A). No human available, so decisions are made here.

1. S: `src/app/icon.svg` exists. Can `icon.svg` and a generated `icon.tsx` coexist, or do both claim `/icon`?
   A: Verify in a real build. Static `icon.svg` is served at `/icon.svg`; the code-generated one must live under a different route. If they collide, drop `icon.tsx` and generate the PNG sizes through `generateImageMetadata`, keeping `icon.svg` for the tab. Decision: try the coexistence first, record the outcome in the spec.
2. S: Why generate in code at all, instead of committing PNGs?
   A: No design tool on the VM, and the mark is 3 shapes. Generated routes are prerendered at build time and replaceable: dropping a designed `opengraph-image.png` into `src/app/` and deleting the `.tsx` swaps them with no other change.
3. S: Three copies of the "L" geometry (icon.svg, `Wordmark`, the new routes) will drift.
   A: Accept two: `Wordmark` uses theme tokens and a 16px grid. The generated routes share one module (`src/app/_brand/mark.tsx`) so OG, apple icon and PNG icons cannot drift from each other. It uses the same geometry as `icon.svg` (the tab icon).
4. S: Satori (ImageResponse) supports a subset of CSS. Will a flex layout with inline `<svg>` render?
   A: Yes, flex and inline svg `path`/`rect` are supported. Tests decode the PNG header (1200x630) and a screenshot is eyeballed once.
5. S: Fonts. Default satori font looks generic, and loading from `node_modules` can break on serverless.
   A: Read Geist Bold TTF from `node_modules/geist` at generation time. These routes are static (prerendered at build), so the file read happens in the build, not at runtime. Fall back to the built-in font if the read fails, so the build never breaks over a font.
6. S: `layout.tsx` already sets `metadataBase`. Does the OG image URL resolve to an absolute URL?
   A: Yes, file-convention images use `metadataBase`. Not touching `layout.tsx` (P-03 owns it). Check the rendered `<meta og:image>` in the built page.
7. S: Do nested pages that set their own `openGraph` (the `/home` page does) override the root image?
   A: Next merges per field; if a page sets `openGraph` without `images`, the file-convention image still applies from the nearest segment. Verify on `/home` HTML. If it is dropped, add `opengraph-image` colocated... decision: verify, and only then act.
8. S: Manifest colors: dark app, light theme possible. Which `theme_color`?
   A: The app is dark by default and the marketing surface is dark-only, so `#111111` (gray-1) for both `background_color` and `theme_color`.
9. S: Maskable icons? Android crops the full-bleed rectangle.
   A: Ship `any` icons (rounded tile on transparent) at 192/512 plus a `maskable` 512 with full-bleed background and the L inside the safe zone. Cheap, and avoids ugly white-backed icons.
10. S: Twitter card type: does `twitter-image` alone give a large card?
    A: Next emits `summary_large_image` when a twitter image exists. The twitter image is the same render, as a separate route (required by the convention).
11. S: Does middleware/proxy (`src/proxy.ts`) auth-redirect these routes for signed-out crawlers?
    A: Must check the matcher. Crawlers and the browser fetching `/manifest.webmanifest` and `/icon` need 200 signed out. Test against a running server.
12. S: Is there a favicon.ico? Old crawlers request `/favicon.ico`.
    A: Out of scope; `icon.svg` plus PNG icons cover modern browsers. Noted as a limitation.
