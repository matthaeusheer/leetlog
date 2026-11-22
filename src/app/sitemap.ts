import type { MetadataRoute } from "next";
import { INDEXABLE_PATHS, siteUrl } from "@/lib/seo/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return INDEXABLE_PATHS.map((path) => ({
    url: new URL(path, siteUrl()).href,
    changeFrequency: path === "/home" ? "weekly" : "yearly",
    priority: path === "/home" ? 1 : 0.3,
  }));
}
