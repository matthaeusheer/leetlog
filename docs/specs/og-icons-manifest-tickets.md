# Tickets: OG image, icons, manifest (P-04)

1. **Shared brand module + OG and Twitter image** (`_brand/mark.tsx`, `opengraph-image.tsx`, `twitter-image.tsx`, tests: 1200x630 PNG).
2. **Apple icon and PNG icons incl. maskable** (`apple-icon.tsx`, `icon.tsx`, tests: sizes).
3. **Web manifest** (`manifest.ts`, test: shape and icon URLs match generated routes).
4. **Verify against a build** (head tags absolute, routes 200 signed out, screenshot). Fixes land in a follow-up commit if needed.
