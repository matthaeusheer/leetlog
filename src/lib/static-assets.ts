/** Shared by `next.config.ts` and its tests. */

/** Every `quality` a `next/image` may ask for (others only warn, and serve the nearest). */
export const IMAGE_QUALITIES = [75, 90] as const;

/** The generated brand files every page links to: they change only with a deploy. */
export const ICON_SOURCES = [
  "/manifest.webmanifest",
  "/icon.svg",
  "/icon/:size",
  "/apple-icon",
  "/maskable-icon",
] as const;

/** A day without asking, then a week of showing the old one while asking. */
export const ICON_CACHE_CONTROL = "public, max-age=86400, stale-while-revalidate=604800";
