import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  // The floating dev badge sits on top of bottom-left controls (graph replay).
  devIndicators: false,
  // Allow the dev server (HMR) to be opened via the agent-vm Tailscale IP.
  allowedDevOrigins: ["100.92.170.15"],
  // 90 for the landing demo screenshot: small UI text blurs at the default 75.
  images: { qualities: [75, 90], formats: ["image/avif", "image/webp"] },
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
    ];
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
