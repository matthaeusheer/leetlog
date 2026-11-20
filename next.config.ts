import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The floating dev badge sits on top of bottom-left controls (graph replay).
  devIndicators: false,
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
