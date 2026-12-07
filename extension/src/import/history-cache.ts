/**
 * The last whole history read per site (#512, #513), in `chrome.storage.local` for 24 h: the
 * Import page opened again that day shows it at once. Its Submission ids outlive it, so a later
 * read names the same submissions the same way. Too big for the quota: not cached.
 */
import type { ProblemSite } from "@/lib/extension/problem-facts";
import type { ImportHistory } from "@/lib/import/history";
import { isObject } from "../is-object";
import type { StorageArea } from "../panel/drafts";

export const CACHE_MS = 24 * 60 * 60 * 1000;

type Entry = { savedAt: number; history: ImportHistory };

function isEntry(value: unknown): value is Entry {
  return (
    isObject(value) &&
    typeof value.savedAt === "number" &&
    isObject(value.history) &&
    Array.isArray(value.history.problems) &&
    Array.isArray(value.history.submissions)
  );
}

export function historyCache(area: StorageArea, now: () => number, site: ProblemSite) {
  const key = `import:${site}`;
  const load = async (): Promise<Entry | null> => {
    try {
      const value = (await area.get(key))[key];
      return isEntry(value) ? value : null;
    } catch {
      return null;
    }
  };
  return {
    /** The history saved less than 24 h ago, else null. */
    async fresh(): Promise<ImportHistory | null> {
      const entry = await load();
      return entry && now() - entry.savedAt < CACHE_MS ? entry.history : null;
    },
    /** Site id (`external_id`) → the Submission id the last saved history gave it. */
    async knownIds(): Promise<Map<string, string>> {
      const entry = await load();
      const ids = new Map<string, string>();
      for (const submission of entry?.history.submissions ?? []) {
        if (isObject(submission) && typeof submission.external_id === "string")
          if (typeof submission.id === "string") ids.set(submission.external_id, submission.id);
      }
      return ids;
    },
    async save(history: ImportHistory): Promise<void> {
      try {
        await area.set({ [key]: { savedAt: now(), history } satisfies Entry });
      } catch {
        // Over the quota: read again next time.
      }
    },
  };
}

export type HistoryCache = ReturnType<typeof historyCache>;
