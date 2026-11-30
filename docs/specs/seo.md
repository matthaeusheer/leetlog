# SEO (P-03): spec

## Goal
Search engines can find, crawl and index exactly the public marketing pages with correct titles, descriptions and canonical URLs; nothing private is indexed. Decisions: see `seo-grill.md`.

## Behaviour
- `GET /robots.txt` (signed out): `Allow` for `/$` (redirects to `/home`), `/home`, `/login`, `/privacy`, `/terms` and the render assets `/_next/static/`, `/_next/image`, `/landing/` (found in review: Googlebot needs them to render); `Disallow: /` (so app routes, `/api`, `/checkout`, `/demo` and future routes are private by default); `Sitemap: <origin>/sitemap.xml`; `Host` omitted (deprecated).
- `GET /sitemap.xml` (signed out): `/home`, `/privacy`, `/terms` as absolute URLs. Not `/login`.
- Both are reachable without a session (added to `PUBLIC_PATHS`).
- Origin comes from `src/lib/seo/site.ts` (`NEXT_PUBLIC_SITE_URL`, then `VERCEL_URL` on non-production only, then `https://leetlog.dev`), shared with `metadataBase`.
- `alternates.canonical` on `/home`, `/privacy`, `/terms` (relative, resolved by `metadataBase`).
- `robots: noindex, nofollow` on the `(app)` layout and `/login`.
- Root metadata default `twitter.card = summary_large_image`; `/home` too.
- `/home` carries JSON-LD `SoftwareApplication` (offers derived from `PLANS`).
- Titles/descriptions audited: every public page has a unique title and description (existing ones kept).

## Out of scope
OG/Twitter images, icons, manifest (P-04); `/demo` noindex (PR #32); making P-04's file-convention routes public to crawlers (flagged); Search Console verification (user).

## Tests
Unit: sitemap, robots, JSON-LD, `routeRequest`. Manual: production build, curl signed out.
