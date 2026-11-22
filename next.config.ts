import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The floating dev badge sits on top of bottom-left controls (graph replay).
  devIndicators: false,
  // Allow the dev server (HMR) to be opened via the agent-vm Tailscale IP.
  allowedDevOrigins: ["100.92.170.15"],
  // 90 for the landing demo screenshot: small UI text blurs at the default 75.
  images: { qualities: [75, 90], formats: ["image/avif", "image/webp"] },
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
