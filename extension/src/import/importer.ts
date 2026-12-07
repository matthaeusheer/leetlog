/**
 * The background's import (#512): one LeetCode read at a time, shared by every Import page that
 * asks; paced here (hidden tabs throttle timers), fetched in a leetcode.com tab. A whole history
 * is cached for a day. A read stops once no page listens; a stopped one (slowed, failed, signed
 * out, left) resumes where it stopped if started again soon, while the worker lives.
 */
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import type { SiteProgress, SiteState } from "@/lib/import/bridge";
import type { ImportHistory } from "@/lib/import/history";
import type { HistoryCache } from "./history-cache";
import { type LeetcodePage, type LeetcodeRead, readLeetcode } from "./leetcode-reader";
import type { ImportNews } from "./page-bridge";

/** The service worker stops after 30 s without events: news at least this often while waiting. */
export const HEARTBEAT_MS = 20_000;
/** The growing history (with code) goes to the page this often; progress after every page. */
export const HISTORY_EVERY_MS = 10_000;
/**
 * A stopped read resumes at its offset only this soon: pages are by offset, newest first, so new
 * submissions since would shift them and be missed. Later, it reads from the start.
 */
export const RESUME_MS = 10 * 60_000;

/** A leetcode.com tab whose content script fetches for the import. */
export type LeetcodeTab = {
  fetchPage(offset: number): Promise<LeetcodePage>;
  /** Closes the tab if the import opened it. */
  close(): Promise<void>;
};

export type ImporterDeps = {
  /** A leetcode.com tab ready to fetch; null when none could be opened. */
  openLeetcode(): Promise<LeetcodeTab | null>;
  cache: HistoryCache;
  sleep(ms: number): Promise<void>;
  now(): number;
  newId(): string;
  facts(slug: string): ProblemFacts | null;
};

type Send = (news: ImportNews) => void;

const sites = (state: SiteState, read: number): SiteProgress[] => [
  { site: "leetcode", state, read },
];

const EMPTY: ImportHistory = { problems: [], submissions: [] };

/** Every page left: the read stops (and closes its tab) instead of running unseen. */
class NobodyListens extends Error {}

export function importer(deps: ImporterDeps) {
  /** The pages told about the read under way. */
  const listeners = new Set<Send>();
  let running: Promise<void> | null = null;
  let latest: ImportNews | null = null;
  /** A read that stopped early, and when: to resume. */
  let partial: { read: LeetcodeRead; at: number } | null = null;

  const broadcast = (news: ImportNews) => {
    latest = news;
    for (const send of listeners) send(news);
  };
  const failed = (history: ImportHistory) =>
    broadcast({ type: "history", sites: sites("failed", history.submissions.length), history });
  const listened = () => {
    if (listeners.size === 0) throw new NobodyListens();
  };

  async function run() {
    const cached = await deps.cache.fresh();
    if (cached) {
      broadcast({
        type: "history",
        sites: sites("done", cached.submissions.length),
        history: cached,
      });
      return;
    }
    const from = partial && deps.now() - partial.at < RESUME_MS ? partial.read : undefined;
    let progress: ImportNews = {
      type: "progress",
      sites: sites("reading", from?.history.submissions.length ?? 0),
    };
    broadcast(progress);
    const tab = await deps.openLeetcode();
    if (!tab) return failed(from?.history ?? EMPTY);
    let historySentAt = Number.NEGATIVE_INFINITY;
    try {
      const read = await readLeetcode(
        {
          fetchPage: (offset) => {
            listened();
            return tab.fetchPage(offset);
          },
          // In steps, telling the page between them: keeps the worker alive through a 60 s wait.
          sleep: async (ms) => {
            for (let left = ms; left > 0; left -= HEARTBEAT_MS) {
              // Nobody left: the next fetch ends the read (as failed, kept to resume).
              if (listeners.size === 0) return;
              await deps.sleep(Math.min(left, HEARTBEAT_MS));
              if (left > HEARTBEAT_MS) broadcast(progress);
            }
          },
          newId: deps.newId,
          facts: deps.facts,
          knownIds: await deps.cache.knownIds(),
          onPage: (read) => {
            const count = read.history.submissions.length;
            progress = { type: "progress", sites: sites(read.state, count) };
            const final = read.state !== "reading";
            if (final || deps.now() - historySentAt >= HISTORY_EVERY_MS) {
              historySentAt = deps.now();
              broadcast({ type: "history", sites: progress.sites, history: read.history });
            } else broadcast(progress);
          },
        },
        from,
      );
      partial = read.state === "done" ? null : { read, at: deps.now() };
      if (read.state === "done") await deps.cache.save(read.history);
    } finally {
      await tab.close().catch(() => {});
    }
  }

  return {
    /** Tells `send` about the read: the one under way, else a new one (or the cached history). */
    start(send: Send): Promise<void> {
      listeners.add(send);
      if (running) {
        if (latest) send(latest);
        return running;
      }
      latest = null;
      running = run()
        .catch(() => failed(partial?.read.history ?? EMPTY))
        .finally(() => {
          running = null;
          listeners.clear();
        });
      return running;
    },
    /** The page went away (its port closed). */
    leave(send: Send) {
      listeners.delete(send);
    },
  };
}
