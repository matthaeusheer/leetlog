/** The Extension's Manifest V3, built per LeetLog environment (`LEETLOG_URL`, ADR 0018). */

import { offProductionHost, PRODUCTION_ORIGIN, siteUrl } from "../src/lib/seo/site";

const ICON_SIZES = [16, 32, 48, 128] as const;

const SITES = ["https://leetcode.com/*", "https://neetcode.io/*"];

/** The one LeetLog origin a build talks to. */
export function leetlogOrigin(leetlogUrl: string | undefined): string {
  const url = new URL(leetlogUrl?.trim() || PRODUCTION_ORIGIN);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`LEETLOG_URL must be http(s): ${leetlogUrl}`);
  }
  return url.origin;
}

/**
 * The origin `pnpm ext:build` builds for: `LEETLOG_URL`, else this deployment's own, as for
 * canonicals (`siteUrl`: `NEXT_PUBLIC_SITE_URL`, a preview's host, else Production). So the zip
 * `pnpm build` serves under /extension/ talks to the LeetLog it came from.
 */
export function buildOrigin(): string {
  return leetlogOrigin(process.env.LEETLOG_URL?.trim() || siteUrl().href);
}

/** "leetlog.dev" for Production; any other site's copy names it, so Chrome tells them apart. */
function extensionName(leetlog: string): string {
  const host = offProductionHost(leetlog);
  return host ? `leetlog.dev (${host})` : "leetlog.dev";
}

export function manifest({ leetlogUrl, version }: { leetlogUrl: string; version: string }) {
  const leetlog = leetlogOrigin(leetlogUrl);
  const icons = Object.fromEntries(ICON_SIZES.map((size) => [size, `icons/${size}.png`]));
  return {
    manifest_version: 3,
    name: extensionName(leetlog),
    description: "Log LeetCode and NeetCode attempts in LeetLog.",
    version,
    icons,
    action: {
      default_popup: "panel.html?mode=popup",
      default_title: "Log an attempt",
      default_icon: icons,
    },
    background: { service_worker: "background.js", type: "module" },
    // scripting: the Import bridge in LeetLog tabs open at install or update (open-tabs.ts).
    permissions: ["storage", "scripting"],
    host_permissions: [`${leetlog}/*`, ...SITES],
    // On the whole site: both are single-page apps, so a problem is often reached from a list
    // without a page load. The scripts act on `/problems/<slug>` paths only.
    content_scripts: [
      // In the page's own world, from the start: wraps fetch/XHR to see submit answers.
      { matches: SITES, js: ["detector.js"], run_at: "document_start", world: "MAIN" },
      // Isolated: problem facts, Active time, the in-page Log panel.
      { matches: SITES, js: ["content.js"], run_at: "document_idle" },
      // LeetLog itself, whole site (Next navigates without loads): answers the Import page.
      { matches: [`${leetlog}/*`], js: ["import-bridge.js"], run_at: "document_idle" },
    ],
    // The in-page panel frames the panel; no other site can.
    web_accessible_resources: [
      { resources: ["panel.html", "panel.js", "panel.css", "fonts/*"], matches: SITES },
    ],
  };
}
