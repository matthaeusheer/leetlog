import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The floating dev badge sits on top of bottom-left controls (graph replay).
  devIndicators: false,
  // 90 for the landing demo screenshot: small UI text blurs at the default 75.
  images: { qualities: [75, 90] },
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
