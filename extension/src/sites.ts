/** The problem sites the Extension works on (manifest `content_scripts`), by origin. */
import type { ProblemSite } from "@/lib/extension/problem-facts";

export const SITE_ORIGINS: Record<ProblemSite, string> = {
  leetcode: "https://leetcode.com",
  neetcode: "https://neetcode.io",
};

/** The problem site an origin belongs to, or null. */
export function siteOfOrigin(origin: string): ProblemSite | null {
  const sites = Object.keys(SITE_ORIGINS) as ProblemSite[];
  return sites.find((site) => SITE_ORIGINS[site] === origin) ?? null;
}

export const isProblemSite = (value: unknown): value is ProblemSite =>
  typeof value === "string" && value in SITE_ORIGINS;
