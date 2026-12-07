import { describe, expect, it } from "vitest";
import type { ImportHistory } from "@/lib/import/history";
import { parseImportHistory } from "@/lib/import/history";
import type { StorageArea } from "../panel/drafts";
import { historyCache } from "./history-cache";
import { HEARTBEAT_MS, HISTORY_EVERY_MS, importer, type LeetcodeTab, RESUME_MS } from "./importer";
import type { LeetcodePage } from "./leetcode-reader";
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

/** A test rig: LeetCode answers from `answers` (in order), time only moves when slept. */
function rig(answers: LeetcodePage[]) {
  let now = 0;
  const queue = [...answers];
  const tabs = { opened: 0, closed: 0 };
  let ids = 0;
  const run = importer({
    openLeetcode: async (): Promise<LeetcodeTab | null> => {
      tabs.opened++;
      return {
        fetchPage: async () => {
          const next = queue.shift();
          if (!next) throw new Error("no answer");
          return next;
        },
        close: async () => {
          tabs.closed++;
        },
      };
    },
    cache: historyCache(area(), () => now),
    sleep: async (ms) => {
      now += ms;
    },
    now: () => now,
    newId: () => `00000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
    facts: () => null,
  });
  const listen = () => {
    const news: ImportNews[] = [];
    return { news, send: (message: ImportNews) => news.push(message) };
  };
  return { run, tabs, listen, advance: (ms: number) => (now += ms), left: () => queue.length };
}

const lastHistory = (news: ImportNews[]) =>
  news.filter((n) => n.type === "history").at(-1) as
    | (ImportNews & { type: "history"; history: ImportHistory })
    | undefined;

describe("importer: one read of LeetCode at a time, for every Import page listening", () => {
  it("reads, reports progress, ends with a history the page accepts, and closes its tab", async () => {
    const { run, tabs, listen } = rig([ok(full(1000), true), ok([row(1)], false)]);
    const page = listen();
    await run.start(page.send);

    expect(page.news[0]).toEqual({
      type: "progress",
      sites: [{ site: "leetcode", state: "reading", read: 0 }],
    });
    const last = lastHistory(page.news);
    expect(last?.sites).toEqual([{ site: "leetcode", state: "done", read: 21 }]);
    expect(parseImportHistory(last?.history).ok).toBe(true);
    expect(page.news.at(-1)).toBe(last);
    expect(tabs).toEqual({ opened: 1, closed: 1 });
  });

  it("answers a second start from the cache for a day, without LeetCode", async () => {
    const { run, tabs, listen, advance } = rig([ok([row(1)], false)]);
    await run.start(listen().send);
    advance(60_000);
    const again = listen();
    await run.start(again.send);
    expect(tabs.opened).toBe(1);
    expect(again.news).toHaveLength(1);
    expect(lastHistory(again.news)?.sites).toEqual([{ site: "leetcode", state: "done", read: 1 }]);
  });

  it("joins a read already under way instead of starting another", async () => {
    const { run, tabs, listen } = rig([ok(full(1000), true), ok([row(1)], false)]);
    const first = listen();
    const second = listen();
    const reading = run.start(first.send);
    const joined = run.start(second.send);
    await Promise.all([reading, joined]);
    expect(tabs.opened).toBe(1);
    expect(lastHistory(second.news)?.sites[0]?.state).toBe("done");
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
    expect(slowed?.sites).toEqual([{ site: "leetcode", state: "slowed", read: 20 }]);

    const retry = listen();
    await run.start(retry.send);
    const done = lastHistory(retry.news);
    expect(done?.sites).toEqual([{ site: "leetcode", state: "done", read: 21 }]);
    expect(done?.history.submissions.slice(0, 20)).toEqual(slowed?.history.submissions);
  });

  it("keeps the page posted while it waits, at least every 20 s", async () => {
    const { run, listen } = rig([ok(full(1000), true), { status: 403, body: null }, ok([], false)]);
    const page = listen();
    await run.start(page.send);
    // Start, the first page, twice during the 60 s wait (the third step ends in a page), the end.
    expect(page.news).toHaveLength(2 + (60_000 / HEARTBEAT_MS - 1) + 1);
  });

  it("sends the growing history at most every few seconds, news after every page", async () => {
    const pages = [ok(full(1000), true), ok(full(980), true), ok(full(960), true), ok([], false)];
    const { run, listen } = rig(pages);
    const page = listen();
    await run.start(page.send);
    const histories = page.news.filter((n) => n.type === "history");
    // 4 pages 2 s apart, history every HISTORY_EVERY_MS (> 4 s): the first page's, the last.
    expect(HISTORY_EVERY_MS).toBeGreaterThan(4_000);
    expect(histories.map((n) => n.sites[0]?.read)).toEqual([20, 60]);
    expect(page.news.map((n) => [n.type, n.sites[0]?.read])).toEqual([
      ["progress", 0],
      ["history", 20],
      ["progress", 40],
      ["progress", 60],
      ["history", 60],
    ]);
  });

  it("is signed out when LeetCode says so, and fails when no LeetCode tab answers", async () => {
    const { run, listen } = rig([{ status: 401, body: null }]);
    const page = listen();
    await run.start(page.send);
    expect(lastHistory(page.news)?.sites).toEqual([
      { site: "leetcode", state: "signed_out", read: 0 },
    ]);

    const none = importer({
      openLeetcode: async () => null,
      cache: historyCache(area(), () => 0),
      sleep: async () => {},
      now: () => 0,
      newId: () => "x",
      facts: () => null,
    });
    const lonely: ImportNews[] = [];
    await none.start((news) => lonely.push(news));
    expect(lastHistory(lonely)?.sites).toEqual([{ site: "leetcode", state: "failed", read: 0 }]);
  });

  it("stops reading and closes its tab once every page left", async () => {
    const { run, tabs, listen, left } = rig([ok(full(1000), true), ok([row(1)], false)]);
    const page = listen();
    const reading = run.start(page.send);
    run.leave(page.send);
    await reading;
    expect(page.news.length).toBeLessThanOrEqual(1);
    expect(left()).toBe(2);
    expect(tabs).toEqual({ opened: 1, closed: 1 });
  });

  it("reads from the start again when a stopped read is old", async () => {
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
    expect(done?.sites).toEqual([{ site: "leetcode", state: "done", read: 22 }]);
    expect(done?.history.submissions[0]?.external_id).toBe("2000");
  });
});
