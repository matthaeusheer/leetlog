/** Production LeetLog. */
export const PRODUCTION_ORIGIN = "https://leetlog.dev";

/** A LeetLog origin's host (`test.leetlog.dev`, `localhost:3000`), or null for Production. */
export function offProductionHost(origin: string): string | null {
  const url = new URL(origin);
  return url.origin === PRODUCTION_ORIGIN ? null : url.host;
}

/**
 * This deployment's origin: `NEXT_PUBLIC_SITE_URL`, else the preview hostname on
 * Vercel previews, else production. Production never falls back to `VERCEL_URL`
 * (a per-deployment hostname), or canonicals and the sitemap would point at it.
 */
export function siteUrl(): URL {
  if (process.env.NEXT_PUBLIC_SITE_URL) return new URL(process.env.NEXT_PUBLIC_SITE_URL);
  if (process.env.VERCEL_URL && process.env.VERCEL_ENV !== "production") {
    return new URL(`https://${process.env.VERCEL_URL}`);
  }
  return new URL(PRODUCTION_ORIGIN);
}

/** Public pages that belong in the sitemap. `/login` is crawlable but noindex, so not listed. */
export const INDEXABLE_PATHS = ["/home", "/privacy", "/terms"] as const;

/**
 * Every path a crawler may fetch: the indexable pages, `/login` (it carries noindex, which
 * crawlers must be able to see), the bare origin (it redirects to `/home`; `$` anchors it),
 * and the assets the pages render with (CSS/JS chunks, `next/image`, landing screenshots).
 */
export const CRAWLABLE_PATHS = [
  "/$",
  ...INDEXABLE_PATHS,
  "/login",
  "/_next/static/",
  "/_next/image",
  "/landing/",
] as const;
