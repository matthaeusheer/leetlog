# SEO (P-03): tickets

1. **Crawlable robots.txt and sitemap.xml**: `src/lib/seo/site.ts` (origin, shared with the layout), `src/app/robots.ts`, `src/app/sitemap.ts`, both added to `PUBLIC_PATHS`; tests. Verifiable: curl signed out returns 200 with the right content.
2. **Canonical, noindex and Twitter card**: canonical on the three marketing pages, noindex on `(app)` layout and `/login`, `summary_large_image` default.
3. **JSON-LD on /home**: `src/lib/seo/json-ld.ts` builder + `<script>` on the home page; tests.
