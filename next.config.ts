import type { NextConfig } from "next";
import { LEGACY_REDIRECTS } from "./src/lib/links";
import { securityHeaders } from "./src/lib/security-headers";
import { ICON_CACHE_CONTROL, ICON_SOURCES, IMAGE_QUALITIES } from "./src/lib/static-assets";

/**
 * Set by `pnpm demo:serve` only: its own output and tsconfig, so it never touches `.next`. Its
 * build skips Next's type check (`pnpm check` runs tsc), so no other value is accepted.
 */
const demoDistDir = process.env.LEETLOG_DIST_DIR;
if (demoDistDir !== undefined && demoDistDir !== ".next-demo") {
  throw new Error("LEETLOG_DIST_DIR may only be .next-demo (set by pnpm demo:serve)");
}

const nextConfig: NextConfig = {
  ...(demoDistDir
    ? {
        distDir: demoDistDir,
        typescript: { tsconfigPath: "tsconfig.demo.json", ignoreBuildErrors: true },
      }
    : {}),
  // The floating dev badge sits on top of bottom-left controls (graph replay).
  devIndicators: false,
  // Extra hostnames that may open the dev server (HMR), e.g. the agent VM's Tailscale IP.
  allowedDevOrigins: (process.env.ALLOWED_DEV_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  // 90 for the landing screenshots: small UI text blurs at the default 75.
  images: { qualities: [...IMAGE_QUALITIES], formats: ["image/avif", "image/webp"] },
  async redirects() {
    return LEGACY_REDIRECTS;
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders({
          supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
          production: process.env.NODE_ENV === "production",
          enforce: process.env.CSP_MODE === "enforce",
        }),
      },
      // Next re-inserts the icon and manifest links on every navigation; without this the
      // browser asks for each of them again, every time.
      ...ICON_SOURCES.map((source) => ({
        source,
        headers: [{ key: "Cache-Control", value: ICON_CACHE_CONTROL }],
      })),
    ];
  },
  experimental: {
    // Keep a page's data in the browser for 30 s, so going back to a view is instant and
    // the sidebar's prefetched data is still there when clicked. Writes clear it again
    // (server actions that revalidate, and `router.refresh()` after Tracker edits).
    staleTimes: { dynamic: 30, static: 30 },
    // Experimental, production builds only: the CSS ships in a <style> tag instead of a <link>,
    // so no request blocks the first paint. Cost: every full page load carries it twice (tag and
    // RSC payload) and returning visitors no longer reuse a cached file. Measured once (#384):
    // /home HTML +11-14 KB brotli (what Vercel serves), +36 KB gzip. The CSP allows inline styles.
    inlineCss: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
