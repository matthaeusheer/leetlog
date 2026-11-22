/** This deployment's origin: `NEXT_PUBLIC_SITE_URL`, else Vercel's, else production. */
export function siteUrl(): URL {
  if (process.env.NEXT_PUBLIC_SITE_URL) return new URL(process.env.NEXT_PUBLIC_SITE_URL);
  if (process.env.VERCEL_URL) return new URL(`https://${process.env.VERCEL_URL}`);
  return new URL("https://leetlog.io");
}

/** Public pages that belong in the sitemap. `/login` is crawlable but noindex, so not listed. */
export const INDEXABLE_PATHS = ["/home", "/privacy", "/terms"] as const;

/** Every path a crawler may fetch (indexable pages plus `/login`, which carries noindex). */
export const CRAWLABLE_PATHS = ["/home", "/login", "/privacy", "/terms"] as const;
