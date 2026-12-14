import { describe, expect, it } from "vitest";
import type { ProblemSite } from "@/lib/extension/problem-facts";
import type { ImportHistory } from "@/lib/import/history";
import { MAX_IMPORT_SUBMISSIONS, parseImportHistory } from "@/lib/import/history";
import type { StorageArea } from "../panel/drafts";
import { historyCache } from "./history-cache";
import {
  HEARTBEAT_MS,
  HISTORY_EVERY_MS,
  importer,
  type LeetcodeTab,
  mergeHistories,
  type NeetcodeTab,
  RESUME_MS,
} from "./importer";
import type { LeetcodePage } from "./leetcode-reader";
import type { NeetcodeAnswer, NeetcodeCall } from "./neetcode-reader";
import type { ImportNews } from "./page-bridge";

function area(): StorageArea {
  const items: Record<string, unknown> = {};
  return {
    get: async (key) => (key in items ? { [key]: structuredClone(items[key]) } : {}),
    set: async (values) => void Object.assign(items, structuredClone(values)),
    remove: async (key) => void delete items[key],
  };
}

const row = (id: number, slug = "two-sum") => ({
  id,
  title: "Two Sum",
  title_slug: slug,
  lang: "python3",
  timestamp: 1_796_572_804 - id,
  status: 10,
  runtime: "4 ms",
  memory: "17 MB",
  code: "pass",
});
const full = (from: number) => Array.from({ length: 20 }, (_, i) => row(from - i));
const ok = (rows: unknown[], hasNext: boolean): LeetcodePage => ({
  status: 200,
  body: { submissions_dump: rows, has_next: hasNext },
});

/** A NeetCode history: one active day, one problem, `count` submissions on it. */
function neetcodeHistory(count: number): Record<string, NeetcodeAnswer> {
  return {
    streak: { status: 200, body: { data: { activityByDate: { "2026-08-04": { count } } } } },
    "day 2026-08-04": {
      status: 200,
      body: { data: { submissions: [{ problemId: "duplicate-integer", problemName: "Dup" }] } },
    },
    "problem duplicate-integer": {
      status: 200,
      body: {
        data: {
          submissionHistory: Array.from({ length: count }, (_, i) => ({
            date: `2026-08-04T10:0${i}:00.000Z`,
            statusDescription: "Accepted",
            code: "pass",
          })),
        },
      },
    },
  };
}
const NO_NEETCODE: Record<string, NeetcodeAnswer> = {
  streak: { status: 200, body: { data: { activityByDate: {} } } },
};
const callKey = (call: NeetcodeCall) =>
  call.fn === "streak"
    ? "streak"
    : call.fn === "day"
      ? `day ${call.date}`
      : `problem ${call.problemId}`;

/**
 * A test rig: LeetCode answers from `leetcode` (in order), NeetCode by call (`null`: no tab).
 * Time only moves when slept.
 */
function rig(
  leetcode: LeetcodePage[],
  neetcode: Record<string, NeetcodeAnswer> | null = NO_NEETCODE,
) {
  let now = 0;
  const queue = [...leetcode];
  const tabs = { opened: 0, closed: 0 };
  let ids = 0;
  const storage = area();
  const calls: string[] = [];
  const caches = {
    leetcode: historyCache(storage, () => now, "leetcode"),
    neetcode: historyCache(storage, () => now, "neetcode"),
  };
  let neetcodeAnswers = neetcode;
  /** The heartbeat the importer keeps while a read runs: beat it by hand. */
  const heartbeat = { beat: null as (() => void) | null, every: 0, stopped: 0 };
  /** Holds the next LeetCode answer until released: a call that takes long. */
  let hold: Promise<void> | null = null;
  const run = importer({
    openLeetcode: async (): Promise<LeetcodeTab | null> => {
      tabs.opened++;
      return {
        fetchPage: async () => {
          if (hold) await hold;
          const next = queue.shift();
          if (!next) throw new Error("no answer");
          return next;
        },
        close: async () => {
          tabs.closed++;
        },
      };
    },
    openNeetcode: async (): Promise<NeetcodeTab | null> => {
      if (!neetcodeAnswers) return null;
      const answers = neetcodeAnswers;
      tabs.opened++;
      return {
        call: async (call) => {
          calls.push(callKey(call));
          const answer = answers[callKey(call)];
          if (!answer) throw new Error("no answer");
          return answer;
        },
        close: async () => {
          tabs.closed++;
        },
      };
    },
    caches,
    sleep: async (ms) => {
      now += ms;
    },
    now: () => now,
    newId: () => `00000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
    facts: () => null,
    every: (ms, beat) => {
      heartbeat.every = ms;
      heartbeat.beat = beat;
      return () => {
        heartbeat.stopped++;
        heartbeat.beat = null;
      };
    },
  });
  const listen = () => {
    const news: ImportNews[] = [];
    const at: number[] = [];
    return {
      news,
      at,
      send: (message: ImportNews) => {
        news.push(message);
        at.push(now);
      },
    };
  };
  return {
    run,
    tabs,
    calls,
    listen,
    advance: (ms: number) => (now += ms),
    heartbeat,
    holdLeetcode: () => {
      let release = () => {};
      hold = new Promise<void>((resolve) => {
        release = () => {
          hold = null;
          resolve();
        };
      });
      return release;
    },
    left: () => queue.length,
    setNeetcode: (answers: Record<string, NeetcodeAnswer> | null) => {
      neetcodeAnswers = answers;
    },
  };
}

type HistoryNews = ImportNews & { type: "history"; history: ImportHistory };
const lastHistory = (news: ImportNews[]) =>
  news.filter((n) => n.type === "history").at(-1) as HistoryNews | undefined;
const site = (news: ImportNews | undefined, name: ProblemSite) =>
  news?.sites.find((s) => s.site === name);

describe("importer: one read of LeetCode and NeetCode at a time, for every Import page", () => {
  it("reads both sites side by side into one history the page accepts, closing its tabs", async () => {
    const { run, tabs, listen } = rig(
      [ok(full(1000), true), ok([row(1)], false)],
      neetcodeHistory(3),
    );
    const page = listen();
    await run.start(page.send);

    expect(page.news[0]).toEqual({
      type: "progress",
      sites: [
        { site: "leetcode", state: "reading", read: 0 },
        { site: "neetcode", state: "reading", read: 0 },
      ],
    });
    const last = lastHistory(page.news);
    expect(last?.sites).toEqual([
      { site: "leetcode", state: "done", read: 21 },
      { site: "neetcode", state: "done", read: 3 },
    ]);
    expect(parseImportHistory(last?.history).ok).toBe(true);
    expect(last?.history.problems.map((p) => p.key).sort()).toEqual([
      "leetcode:two-sum",
      "neetcode:duplicate-integer",
    ]);
    expect(last?.history.submissions).toHaveLength(24);
    expect(page.news.at(-1)).toBe(last);
    expect(tabs).toEqual({ opened: 2, closed: 2 });
  });

  it("answers a second start from the cache for a day, without either site", async () => {
    const { run, tabs, listen, advance } = rig([ok([row(1)], false)], neetcodeHistory(2));
    await run.start(listen().send);
    advance(60_000);
    const again = listen();
    await run.start(again.send);
    expect(tabs.opened).toBe(2);
    expect(again.news).toHaveLength(1);
    expect(lastHistory(again.news)?.sites).toEqual([
      { site: "leetcode", state: "done", read: 1 },
      { site: "neetcode", state: "done", read: 2 },
    ]);
    expect(lastHistory(again.news)?.history.submissions).toHaveLength(3);
  });

  it("keeps reading LeetCode while NeetCode is signed out, then reads only NeetCode on retry", async () => {
    const signedOut = { streak: { status: 401, body: null } };
    const { run, calls, listen, setNeetcode } = rig([ok([row(1)], false)], signedOut);
    const page = listen();
    await run.start(page.send);
    expect(lastHistory(page.news)?.sites).toEqual([
      { site: "leetcode", state: "done", read: 1 },
      { site: "neetcode", state: "signed_out", read: 0 },
    ]);
    expect(calls).toEqual(["streak", "streak"]);

    // Signed in on NeetCode, back on the page: LeetCode from the cache, NeetCode read.
    setNeetcode(neetcodeHistory(2));
    const retry = listen();
    await run.start(retry.send);
    const done = lastHistory(retry.news);
    expect(done?.sites).toEqual([
      { site: "leetcode", state: "done", read: 1 },
      { site: "neetcode", state: "done", read: 2 },
    ]);
    expect(parseImportHistory(done?.history).ok).toBe(true);
  });

  it("restarts a stopped site at once on retry, while the other site still reads (#548)", async () => {
    // LeetCode is held mid-read; NeetCode stops signed out meanwhile.
    const { run, calls, listen, setNeetcode, holdLeetcode } = rig([ok([row(1)], false)], {
      streak: { status: 401, body: null },
    });
    const release = holdLeetcode();
    const page = listen();
    const reading = run.start(page.send);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(site(page.news.at(-1), "neetcode")?.state).toBe("signed_out");
    expect(site(page.news.at(-1), "leetcode")?.state).toBe("reading");

    // Retry while LeetCode still reads: NeetCode reads again now, not after LeetCode.
    setNeetcode(neetcodeHistory(2));
    const retry = run.start(page.send);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(calls.filter((c) => c === "streak")).toHaveLength(3);
    expect(site(page.news.at(-1), "neetcode")?.state).toBe("done");
    expect(site(page.news.at(-1), "leetcode")?.state).toBe("reading");

    release();
    await Promise.all([reading, retry]);
    expect(lastHistory(page.news)?.sites).toEqual([
      { site: "leetcode", state: "done", read: 1 },
      { site: "neetcode", state: "done", read: 2 },
    ]);
  });

  it("shows a retried site as reading at once, and never reads a site twice at a time", async () => {
    const { run, calls, listen, setNeetcode, holdLeetcode } = rig([ok([row(1)], false)], {
      streak: { status: 401, body: null },
    });
    const release = holdLeetcode();
    const page = listen();
    const reading = run.start(page.send);
    await new Promise((resolve) => setTimeout(resolve, 0));
    setNeetcode(neetcodeHistory(2));
    const before = page.news.length;
    const retry = run.start(page.send);
    // Synchronously told: the click is never dead.
    expect(page.news.length).toBeGreaterThan(before);
    expect(site(page.news[before], "neetcode")?.state).toBe("reading");
    // A second Retry while LeetCode reads and NeetCode is done starts nothing.
    await new Promise((resolve) => setTimeout(resolve, 0));
    const streaks = calls.filter((c) => c === "streak").length;
    const third = run.start(page.send);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(calls.filter((c) => c === "streak")).toHaveLength(streaks);
    release();
    await Promise.all([reading, retry, third]);
  });

  it("joins a read already under way instead of starting another", async () => {
    const { run, tabs, listen } = rig([ok(full(1000), true), ok([row(1)], false)]);
    const first = listen();
    const second = listen();
    const reading = run.start(first.send);
    const joined = run.start(second.send);
    await Promise.all([reading, joined]);
    expect(tabs.opened).toBe(2);
    expect(site(lastHistory(second.news), "leetcode")?.state).toBe("done");
  });

  it("resumes a slowed read where it stopped, with the same ids", async () => {
    const forbidden = { status: 403, body: null };
    const { run, listen } = rig([
      ok(full(1000), true),
      forbidden,
      forbidden,
      forbidden,
      forbidden,
      ok([row(1)], false),
    ]);
    const page = listen();
    await run.start(page.send);
    const slowed = lastHistory(page.news);
    expect(site(slowed, "leetcode")).toEqual({ site: "leetcode", state: "slowed", read: 20 });

    const retry = listen();
    await run.start(retry.send);
    const done = lastHistory(retry.news);
    expect(site(done, "leetcode")).toEqual({ site: "leetcode", state: "done", read: 21 });
    expect(done?.history.submissions.slice(0, 20)).toEqual(slowed?.history.submissions);
  });

  it("keeps the page posted while it waits, at least every 20 s", async () => {
    const { run, listen } = rig([ok(full(1000), true), { status: 403, body: null }, ok([], false)]);
    const page = listen();
    await run.start(page.send);
    const gaps = page.at.slice(1).map((t, i) => t - (page.at[i] as number));
    expect(Math.max(...gaps)).toBeLessThanOrEqual(HEARTBEAT_MS);
    expect(page.at.at(-1)).toBeGreaterThanOrEqual(60_000);
  });

  it("keeps the page posted while a slow call is under way, and stops when the read ends", async () => {
    const { run, listen, heartbeat, holdLeetcode } = rig([ok([row(1)], false)]);
    const release = holdLeetcode();
    const page = listen();
    const reading = run.start(page.send);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(heartbeat.every).toBe(HEARTBEAT_MS);
    const before = page.news.length;
    heartbeat.beat?.();
    expect(page.news.length).toBe(before + 1);
    expect(site(page.news.at(-1), "leetcode")?.state).toBe("reading");
    release();
    await reading;
    expect(heartbeat.stopped).toBe(1);
  });

  it("sends the growing history at most every few seconds, news after every page", async () => {
    const pages = [ok(full(1000), true), ok(full(980), true), ok(full(960), true), ok([], false)];
    const { run, listen } = rig(pages, null);
    const page = listen();
    await run.start(page.send);
    // NeetCode: no tab, failed at once. LeetCode: 4 pages 2 s apart, history every
    // HISTORY_EVERY_MS (> 4 s): NeetCode's end, LeetCode's first page, LeetCode's end.
    expect(HISTORY_EVERY_MS).toBeGreaterThan(4_000);
    expect(page.news.map((n) => [n.type, site(n, "leetcode")?.read])).toEqual([
      ["progress", 0],
      ["history", 0],
      ["progress", 20],
      ["progress", 40],
      ["progress", 60],
      ["history", 60],
    ]);
  });

  it("is signed out when LeetCode says so, and fails when no tab answers", async () => {
    const { run, listen } = rig([{ status: 401, body: null }]);
    const page = listen();
    await run.start(page.send);
    expect(site(lastHistory(page.news), "leetcode")?.state).toBe("signed_out");

    const none = importer({
      openLeetcode: async () => null,
      openNeetcode: async () => null,
      caches: {
        leetcode: historyCache(area(), () => 0, "leetcode"),
        neetcode: historyCache(area(), () => 0, "neetcode"),
      },
      sleep: async () => {},
      now: () => 0,
      newId: () => "x",
      facts: () => null,
    });
    const lonely: ImportNews[] = [];
    await none.start((news) => lonely.push(news));
    expect(lastHistory(lonely)?.sites).toEqual([
      { site: "leetcode", state: "failed", read: 0 },
      { site: "neetcode", state: "failed", read: 0 },
    ]);
  });

  it("stops reading and closes its tabs once every page left", async () => {
    const { run, tabs, listen, left, calls } = rig(
      [ok(full(1000), true), ok([row(1)], false)],
      neetcodeHistory(2),
    );
    const page = listen();
    const reading = run.start(page.send);
    run.leave(page.send);
    await reading;
    expect(page.news.length).toBeLessThanOrEqual(1);
    expect(left()).toBe(2);
    expect(calls).toEqual([]);
    expect(tabs.opened).toBe(tabs.closed);
  });

  it("reads LeetCode from the start again when a stopped read is old", async () => {
    const forbidden = { status: 403, body: null };
    const { run, listen, advance, left } = rig([
      ok(full(1000), true),
      forbidden,
      forbidden,
      forbidden,
      forbidden,
      ok([row(2000), ...full(1000).slice(0, 19)], true),
      ok([row(980), row(1)], false),
    ]);
    await run.start(listen().send);
    advance(RESUME_MS);
    const retry = listen();
    await run.start(retry.send);
    expect(left()).toBe(0);
    const done = lastHistory(retry.news);
    expect(site(done, "leetcode")).toEqual({ site: "leetcode", state: "done", read: 22 });
    expect(done?.history.submissions[0]?.external_id).toBe("2000");
  });
});

describe("mergeHistories: both sites as one history, within its limits", () => {
  const history = (site: ProblemSite, count: number): ImportHistory => ({
    problems: [
      {
        key: `${site}:p`,
        facts: {
          site,
          slug: "p",
          name: "P",
          number: null,
          difficulty: null,
          topic: null,
          url: "https://x.test/",
        },
      },
    ],
    submissions: Array.from(
      { length: count },
      (_, i) => ({ problem: `${site}:p`, external_id: `${site}${i}` }) as never,
    ),
  });
  const from = (merged: ImportHistory, name: ProblemSite) =>
    merged.submissions.filter((s) => s.problem.startsWith(name)).length;

  it("keeps everything under the limit", () => {
    const merged = mergeHistories([history("leetcode", 3), history("neetcode", 2)]);
    expect([from(merged, "leetcode"), from(merged, "neetcode")]).toEqual([3, 2]);
    expect(merged.problems).toHaveLength(2);
  });

  it("over the limit, gives each site an even share, so neither crowds the other out", () => {
    const even = mergeHistories([
      history("leetcode", MAX_IMPORT_SUBMISSIONS),
      history("neetcode", 15_000),
    ]);
    expect([from(even, "leetcode"), from(even, "neetcode")]).toEqual([10_000, 10_000]);
    const small = mergeHistories([
      history("leetcode", MAX_IMPORT_SUBMISSIONS),
      history("neetcode", 400),
    ]);
    expect([from(small, "leetcode"), from(small, "neetcode")]).toEqual([
      MAX_IMPORT_SUBMISSIONS - 400,
      400,
    ]);
  });
});
