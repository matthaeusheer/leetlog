# SEO (P-03): grill

Skeptic (S) and product owner/architect (A), played by one agent: no human was available.

1. **S:** `src/proxy.ts` redirects every signed-out request that is not in `PUBLIC_PATHS` to `/login`, and its matcher only skips `_next/static`, images and `favicon.ico`. Will crawlers even reach `/sitemap.xml` and `/robots.txt`?
   **A:** No: they would get a 307 to `/login`, and Google treats that as "robots.txt unavailable". Add both to `PUBLIC_PATHS` in `route-request.ts` (and test it). This is the most likely way for the package to silently not work.
2. **S:** `/opengraph-image`, `/icon`, `/manifest.webmanifest` (P-04) hit the same wall.
   **A:** True, but that is P-04's code. I add only the two files I own and flag the rest in the PR; the fix is one array entry each.
3. **S:** The origin is computed in `layout.tsx` (`siteUrl()`); the sitemap needs it too. Duplicate it?
   **A:** No. Move it to `src/lib/seo/site.ts` and import it in the layout (a 1-line import swap, the only layout change besides the Twitter card default). P-04 does not edit the layout, so conflicts stay tiny.
4. **S:** `VERCEL_URL` is a per-deployment hostname. A sitemap or canonical built from it points search engines at `xyz-abc.vercel.app`.
   **A:** Real risk on production if `NEXT_PUBLIC_SITE_URL` is unset. Keep the fallback chain (already used for OG) but document in the PR that `NEXT_PUBLIC_SITE_URL=https://leetlog.dev` must be set in Vercel Production. Preview deployments get `noindex` via the same chain being non-production? Out of scope; Vercel already sends `X-Robots-Tag: noindex` on preview URLs.
5. **S:** `/login` is in the package's robots "allow" list and also "noindex". Contradiction?
   **A:** Intentional and the correct pairing: crawlers must be allowed to fetch the page to see the `noindex`. A robots.txt block would let it be indexed by link alone. `/login` stays out of the sitemap.
6. **S:** Why allow-list in robots (`Disallow: /` plus `Allow` for four paths) instead of listing the app routes?
   **A:** New routes (including `/demo` from PR #32, `/checkout`, `/api`) are private by default; a Disallow list leaks whatever someone forgets. Google resolves by longest match, so `Allow: /home` wins over `Disallow: /`. Cost: `/` itself is disallowed; it redirects to `/home` for visitors anyway.
7. **S:** App pages need a `noindex` too, but they redirect signed-out visitors. Is it pointless?
   **A:** Cheap defence in depth (e.g. a signed-in crawler, shared links). Set `robots: {index:false, follow:false}` once in `(app)/layout.tsx` metadata. `/demo` (PR #32) lives under or beside it; I do not touch it, PR #32 already makes it noindex, and robots.txt disallows it.
8. **S:** Metadata merging: does a page-level `twitter` object keep the root `card`?
   **A:** No, merging is shallow per top-level key. So the root layout sets the default `twitter.card = summary_large_image` for privacy/terms/login, and `home/page.tsx` sets its own (it already has a `twitter` object, so it needs the card changed in place).
9. **S:** JSON-LD: what do we claim? Invented ratings or feature lists are a spam-policy risk.
   **A:** Only facts already on the page: name, URL, `applicationCategory: "EducationalApplication"`, `operatingSystem: "Web"`, description, and `offers` derived from `PLANS` (price strings, USD) so it cannot drift. No `aggregateRating`. Serialise with `<` escaped to the sequence `\u003c` so injected data cannot close the script tag. Rendered only on `/home`.
10. **S:** What is tested, given most of this is declarative metadata?
    **A:** Unit tests on pure outputs: sitemap entries (absolute URLs, only the three marketing pages, no `/login`/app/demo), robots rules (allow list, sitemap URL, host), JSON-LD builder (offers from PLANS, escaping), `routeRequest` public paths. Final check with `next build` + `curl` against a production server for `/robots.txt`, `/sitemap.xml` signed out and the rendered `<link rel=canonical>`/robots meta.
