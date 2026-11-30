import type { Metadata, Viewport } from "next";
import { APP_BACKGROUND, appBrand } from "@/lib/app-brand";
import { siteUrl } from "@/lib/seo/site";

/**
 * The root layout's metadata. The Apple web-app tags make Safari's Add to Home Screen open
 * standalone under the environment's name (ADR 0017); page titles stay "LeetLog".
 */
export function rootMetadata(env: Record<string, string | undefined> = process.env): Metadata {
  return {
    metadataBase: siteUrl(),
    twitter: { card: "summary_large_image" },
    title: { default: "LeetLog", template: "%s · LeetLog" },
    description: "Problems, templates and patterns for DSA interview prep, linked and searchable.",
    // "black", not "black-translucent": content stays below the status bar (no safe-area insets).
    appleWebApp: { capable: true, title: appBrand(env).name, statusBarStyle: "black" },
    // Next writes only `mobile-web-app-capable`; older iOS reads the Apple one.
    other: { "apple-mobile-web-app-capable": "yes" },
  };
}

export const rootViewport: Viewport = { themeColor: APP_BACKGROUND };
