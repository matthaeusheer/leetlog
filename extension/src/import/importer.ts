/**
 * The background's import (#512, #513): one read of LeetCode and NeetCode side by side at a
 * time, shared by every Import page that asks; paced here (hidden tabs throttle timers), fetched
 * in each site's own tab. Each site's whole history is cached for a day. A read stops once no
 * page listens; a stopped one (slowed, failed, signed out, left) resumes where it stopped if
 * started again soon, while the worker lives. Started again while the other site still reads,
 * the stopped site reads again at once (#548).
 */
import type { ProblemFacts, ProblemSite } from "@/lib/extension/problem-facts";
import { isUnderWay, type SiteProgress, type SiteState } from "@/lib/import/bridge";
import {
  type ImportHistory,
  MAX_IMPORT_PROBLEMS,
  MAX_IMPORT_SUBMISSIONS,
} from "@/lib/import/history";
import type { HistoryCache } from "./history-cache";
import { type LeetcodePage, type LeetcodeRead, readLeetcode } from "./leetcode-reader";
import {
  type NeetcodeAnswer,
  type NeetcodeCall,
  type NeetcodeRead,
  readNeetcode,
} from "./neetcode-reader";
import type { ImportNews } from "./page-bridge";

/** The service worker stops after 30 s without events: news at least this often while waiting. */
export const HEARTBEAT_MS = 20_000;
/** The growing history (with code) goes to the page this often; progress after every step. */
export const HISTORY_EVERY_MS = 10_000;
/**
 * A stopped read resumes where it stopped only this soon: LeetCode's pages are by offset, newest
 * first, so new submissions since would shift them and be missed. Later, it reads from the start.
 */
export const RESUME_MS = 10 * 60_000;

/** A leetcode.com tab whose content script fetches for the import. */
export type LeetcodeTab = {
  fetchPage(offset: number): Promise<LeetcodePage>;
  /** Closes the tab if the import opened it. */
  close(): Promise<void>;
};

/** A neetcode.io tab whose content script makes NeetCode's read calls (with its token). */
export type NeetcodeTab = {
  call(call: NeetcodeCall): Promise<NeetcodeAnswer>;
  close(): Promise<void>;
};

export type ImporterDeps = {
  /** A site tab ready to fetch; null when none could be opened. */
  openLeetcode(): Promise<LeetcodeTab | null>;
  openNeetcode(): Promise<NeetcodeTab | null>;
  caches: Record<ProblemSite, HistoryCache>;
  sleep(ms: number): Promise<void>;
  now(): number;
  newId(): string;
  /** The problem table's facts for a site's slug. */
  facts(site: ProblemSite, slug: string): ProblemFacts | null;
  /** Runs `beat` every `ms` until the returned stop is called (a timer in the worker). */
  every?(ms: number, beat: () => void): () => void;
};

type Send = (news: ImportNews) => void;

const SITES: ProblemSite[] = ["leetcode", "neetcode"];
const EMPTY: ImportHistory = { problems: [], submissions: [] };

/**
 * Both sites' histories as one, within the Import history's limits. Over the Submission limit,
 * each site keeps an even share (a smaller history all of it), so neither crowds the other out.
 */
export function mergeHistories(histories: ImportHistory[]): ImportHistory {
  const shares = new Map<ImportHistory, number>();
  let budget = MAX_IMPORT_SUBMISSIONS;
  const bySize = [...histories].sort((a, b) => a.submissions.length - b.submissions.length);
  bySize.forEach((history, i) => {
    const share = Math.min(history.submissions.length, Math.floor(budget / (bySize.length - i)));
    shares.set(history, share);
    budget -= share;
  });
  const submissions = histories.flatMap((history) =>
    history.submissions.slice(0, shares.get(history)),
  );
  const used = new Set(submissions.map((submission) => submission.problem));
  const problems = histories
    .flatMap((history) => history.problems)
    .filter((problem) => used.has(problem.key))
    .slice(0, MAX_IMPORT_PROBLEMS);
  const kept = new Set(problems.map((problem) => problem.key));
  return {
    problems,
    submissions: submissions.filter((submission) => kept.has(submission.problem)),
  };
}

/** Every page left: the read stops (and closes its tabs) instead of running unseen. */
class NobodyListens extends Error {}

type Read = { state: SiteState; history: ImportHistory };
/** How a site's read reaches its tab and the page. */
type Hooks = {
  /** Throws once no page listens: the read ends as failed, kept to resume. */
  listened(): void;
  sleep(ms: number): Promise<void>;
  knownIds: ReadonlyMap<string, string>;
  onStep(read: Read): void;
};

export function importer(deps: ImporterDeps) {
  /** The pages told about the read under way. */
  const listeners = new Set<Send>();
  let running: Promise<void> | null = null;
  let latest: ImportNews | null = null;
  /** Per site, a read that stopped early, and when: to resume. */
  const partial: Partial<Record<ProblemSite, { read: Read; at: number }>> = {};
  /** Where each site is in the read under way. */
  const progress = new Map<ProblemSite, { state: SiteState; history: ImportHistory }>();
  let historySentAt = Number.NEGATIVE_INFINITY;

  const sites = (): SiteProgress[] =>
    SITES.map((site) => {
      const now = progress.get(site);
      return { site, state: now?.state ?? "reading", read: now?.history.submissions.length ?? 0 };
    });
  const broadcast = (news: ImportNews) => {
    latest = news;
    for (const send of listeners) send(news);
  };
  const sendProgress = () => broadcast({ type: "progress", sites: sites() });
  const sendHistory = () => {
    historySentAt = deps.now();
    const history = mergeHistories(SITES.map((site) => progress.get(site)?.history ?? EMPTY));
    broadcast({ type: "history", sites: sites(), history });
  };
  /** A site moved: the history when it stopped or every few seconds, else progress. */
  const update = (site: ProblemSite, read: Read) => {
    progress.set(site, { state: read.state, history: read.history });
    if (read.state !== "reading" || deps.now() - historySentAt >= HISTORY_EVERY_MS) sendHistory();
    else sendProgress();
  };

  const hooks = (knownIds: ReadonlyMap<string, string>, site: ProblemSite): Hooks => ({
    listened: () => {
      if (listeners.size === 0) throw new NobodyListens();
    },
    // In steps, telling the page between them: keeps the worker alive through a 60 s wait.
    sleep: async (ms) => {
      for (let left = ms; left > 0; left -= HEARTBEAT_MS) {
        // Nobody left: the next call ends the read (as failed, kept to resume).
        if (listeners.size === 0) return;
        await deps.sleep(Math.min(left, HEARTBEAT_MS));
        if (left > HEARTBEAT_MS) sendProgress();
      }
    },
    knownIds,
    onStep: (read) => update(site, read),
  });

  /** One site's read: open its tab, read (resuming a recent stop), cache a whole history. */
  async function readSite<R extends Read, T extends { close(): Promise<void> }>(
    site: ProblemSite,
    open: () => Promise<T | null>,
    read: (tab: T, hooks: Hooks, from?: R) => Promise<R>,
  ) {
    const stopped = partial[site];
    const from = stopped && deps.now() - stopped.at < RESUME_MS ? (stopped.read as R) : undefined;
    const failed = () => {
      const history = from?.history ?? EMPTY;
      update(site, { state: "failed", history });
    };
    if (listeners.size === 0) return failed();
    const tab = await open().catch(() => null);
    if (!tab) return failed();
    try {
      const knownIds = await deps.caches[site].knownIds();
      const result = await read(tab, hooks(knownIds, site), from);
      partial[site] = result.state === "done" ? undefined : { read: result, at: deps.now() };
      if (result.state === "done") await deps.caches[site].save(result.history);
    } catch {
      failed();
    } finally {
      await tab.close().catch(() => {});
    }
  }

  const leetcode = () =>
    readSite<LeetcodeRead, LeetcodeTab>("leetcode", deps.openLeetcode, (tab, hooks, from) =>
      readLeetcode(
        {
          fetchPage: (offset) => {
            hooks.listened();
            return tab.fetchPage(offset);
          },
          sleep: hooks.sleep,
          newId: deps.newId,
          facts: (slug) => deps.facts("leetcode", slug),
          knownIds: hooks.knownIds,
          onPage: hooks.onStep,
        },
        from,
      ),
    );

  const neetcode = () =>
    readSite<NeetcodeRead, NeetcodeTab>("neetcode", deps.openNeetcode, (tab, hooks, from) =>
      readNeetcode(
        {
          call: (call) => {
            hooks.listened();
            return tab.call(call);
          },
          sleep: hooks.sleep,
          newId: deps.newId,
          facts: (slug) => deps.facts("neetcode", slug),
          knownIds: hooks.knownIds,
          onStep: hooks.onStep,
        },
        from,
      ),
    );

  async function run() {
    progress.clear();
    historySentAt = Number.NEGATIVE_INFINITY;
    const cached = await Promise.all(SITES.map((site) => deps.caches[site].fresh()));
    const toRead: ProblemSite[] = [];
    SITES.forEach((site, i) => {
      const history = cached[i];
      if (history) progress.set(site, { state: "done", history });
      else toRead.push(site);
    });
    if (toRead.length === 0) return sendHistory();
    if (toRead.length < SITES.length) sendHistory();
    else sendProgress();
    for (const site of toRead) launch(site);
    // Until every site's read ended, retries started meanwhile included.
    while (pending.size > 0) await Promise.allSettled([...pending]);
  }

  /** Each site's latest read; a new one for a site starts only once its last one ended. */
  const siteRuns = new Map<ProblemSite, Promise<void>>();
  /** Every site read the current run still waits for. */
  const pending = new Set<Promise<void>>();
  function launch(site: ProblemSite) {
    const before = siteRuns.get(site) ?? Promise.resolve();
    const read = before.catch(() => {}).then(() => (site === "leetcode" ? leetcode() : neetcode()));
    siteRuns.set(site, read);
    pending.add(read);
    void read
      .finally(() => {
        pending.delete(read);
        if (siteRuns.get(site) === read) siteRuns.delete(site);
      })
      .catch(() => {});
  }

  /**
   * Retry during a read (#548): every site that stopped (failed, slowed, signed out) reads again
   * now, next to the one still reading, and the page sees it reading at once. True if any did.
   */
  function retryStopped(): boolean {
    let retried = false;
    for (const site of SITES) {
      const now = progress.get(site);
      if (!now || isUnderWay(now.state) || now.state === "done") continue;
      progress.set(site, { state: "reading", history: now.history });
      launch(site);
      retried = true;
    }
    if (retried) sendProgress();
    return retried;
  }

  return {
    /** Tells `send` about the read: the one under way, else a new one (or the cached history). */
    start(send: Send): Promise<void> {
      listeners.add(send);
      if (running) {
        // Retry while another site still reads: the stopped sites start again now.
        if (!retryStopped() && latest) send(latest);
        return running;
      }
      latest = null;
      // News at least every 20 s, even while one call takes long: keeps the worker alive, and
      // the page knows the read still runs (it offers Retry after a long silence).
      const stopBeating = deps.every?.(HEARTBEAT_MS, sendProgress);
      running = run()
        .catch(() => {
          for (const site of SITES)
            if ((progress.get(site)?.state ?? "reading") === "reading")
              progress.set(site, {
                state: "failed",
                history: progress.get(site)?.history ?? EMPTY,
              });
          sendHistory();
        })
        .finally(() => {
          stopBeating?.();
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
