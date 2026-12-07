/**
 * The Import bridge's pure side (#512), for the content script on LeetLog's own origin: which
 * page messages it answers, and what of the background's news it hands the page
 * (`src/lib/import/bridge.ts`).
 */
import {
  type ExtensionMessage,
  FROM_EXTENSION,
  isUnderWay,
  type PageMessage,
  readExtensionMessage,
  readPageMessage,
  type SiteProgress,
  stalledSites,
} from "@/lib/import/bridge";
import type { ImportHistory } from "@/lib/import/history";
import { isObject } from "../is-object";

/** Background → content script, over the `import` port. */
export type ImportNews =
  | { type: "progress"; sites: SiteProgress[] }
  | { type: "history"; sites: SiteProgress[]; history: ImportHistory };

/** The port the LeetLog content script opens to the background. */
export const IMPORT_PORT = "import";

/** The page's ping or start: only from this very window and origin, never a frame or a tab. */
export function pageRequest(
  event: { source: unknown; origin: string; data: unknown },
  self: unknown,
  origin: string,
): PageMessage["type"] | null {
  if (event.source !== self || event.origin !== origin) return null;
  return readPageMessage(event.data)?.type ?? null;
}

/** The background's progress or history as a message to the page; null for anything else. */
export function toPage(news: unknown): ExtensionMessage | null {
  if (!isObject(news) || (news.type !== "progress" && news.type !== "history")) return null;
  return readExtensionMessage({ ...news, source: FROM_EXTENSION });
}

/**
 * The background went away during a read (its worker stopped, or the Extension was reloaded):
 * what was still under way failed, so the page offers Retry instead of waiting forever. `sites`:
 * the last news (empty when none came). Null once the read had ended.
 */
export function whenLost(sites: SiteProgress[]): (ExtensionMessage & { type: "progress" }) | null {
  if (sites.length > 0 && !sites.some((site) => isUnderWay(site.state))) return null;
  return { source: FROM_EXTENSION, type: "progress", sites: stalledSites(sites) };
}
