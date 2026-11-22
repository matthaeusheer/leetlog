import type { MetadataRoute } from "next";
import { CRAWLABLE_PATHS, siteUrl } from "@/lib/seo/site";

/**
 * Private by default: everything is disallowed except the public pages, so new
 * routes (`/api`, `/checkout`, `/demo`, the app) never leak. The longest match wins,
 * so each `Allow` beats `Disallow: /`.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: [...CRAWLABLE_PATHS], disallow: "/" },
    sitemap: new URL("/sitemap.xml", siteUrl()).href,
  };
}
