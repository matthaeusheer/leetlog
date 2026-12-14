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

/**
 * reading · waiting (the site asked to wait; reading again soon) · done · signed_out (log in on
 * the site) · slowed (asked to wait too often: Retry) · failed.
 */
export const SITE_STATES = [
  "reading",
  "waiting",
  "done",
  "signed_out",
  "slowed",
  "failed",
] as const;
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

/** Still under way: the read has not ended on this site. */
export const isUnderWay = (state: SiteState) => state === "reading" || state === "waiting";

/**
 * The sites once the read stopped answering (the Extension's worker stopped, or nothing came for
 * too long): what is still under way failed, so the page offers Retry; nothing heard yet → both.
 */
export function stalledSites(sites: SiteProgress[]): SiteProgress[] {
  if (sites.length === 0) {
    return [
      { site: "leetcode", state: "failed", read: 0 },
      { site: "neetcode", state: "failed", read: 0 },
    ];
  }
  return sites.map((site) => (isUnderWay(site.state) ? { ...site, state: "failed" } : site));
}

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
