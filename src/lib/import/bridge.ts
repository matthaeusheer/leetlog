/**
 * How the Import page and the Extension talk (#476): `window.postMessage` on the LeetLog page,
 * answered by the Extension's content script on LeetLog's origin. No new permissions; nothing
 * leaves the page but what the page itself sends to LeetLog.
 *
 *   page  → extension: ping · start
 *   extension → page: ready · progress (site states) · history (everything read so far)
 */
import type { ProblemSite } from "@/lib/extension/problem-facts";

export const FROM_PAGE = "leetlog-import-page";
export const FROM_EXTENSION = "leetlog-import-extension";

/** reading · done · signed_out (log in on the site) · slowed (the site asked to wait) · failed. */
export const SITE_STATES = ["reading", "done", "signed_out", "slowed", "failed"] as const;
export type SiteState = (typeof SITE_STATES)[number];

export type SiteProgress = {
  site: ProblemSite;
  state: SiteState;
  /** Submissions read so far. */
  read: number;
};

export type PageMessage = { source: typeof FROM_PAGE; type: "ping" | "start" };

export type ExtensionMessage =
  | { source: typeof FROM_EXTENSION; type: "ready" }
  | { source: typeof FROM_EXTENSION; type: "progress"; sites: SiteProgress[] }
  /** `history` is checked by the server (`parseImportHistory`), not here. */
  | { source: typeof FROM_EXTENSION; type: "history"; sites: SiteProgress[]; history: unknown };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function isSites(value: unknown): value is SiteProgress[] {
  return (
    Array.isArray(value) &&
    value.every(
      (site) =>
        isRecord(site) &&
        (site.site === "leetcode" || site.site === "neetcode") &&
        SITE_STATES.includes(site.state as SiteState) &&
        typeof site.read === "number",
    )
  );
}

/** A message the Extension sent to the page; anything else on the window is ignored. */
export function readExtensionMessage(data: unknown): ExtensionMessage | null {
  if (!isRecord(data) || data.source !== FROM_EXTENSION) return null;
  if (data.type === "ready") return { source: FROM_EXTENSION, type: "ready" };
  if (!isSites(data.sites)) return null;
  if (data.type === "progress")
    return { source: FROM_EXTENSION, type: "progress", sites: data.sites };
  if (data.type === "history") {
    return { source: FROM_EXTENSION, type: "history", sites: data.sites, history: data.history };
  }
  return null;
}

/** A message the page sent to the Extension (read by its content script). */
export function readPageMessage(data: unknown): PageMessage | null {
  if (!isRecord(data) || data.source !== FROM_PAGE) return null;
  return data.type === "ping" || data.type === "start"
    ? { source: FROM_PAGE, type: data.type }
    : null;
}

export const pageMessage = (type: PageMessage["type"]): PageMessage => ({
  source: FROM_PAGE,
  type,
});
