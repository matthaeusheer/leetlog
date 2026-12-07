import { describe, expect, it } from "vitest";
import type { ImportHistory } from "@/lib/import/history";
import type { StorageArea } from "../panel/drafts";
import { CACHE_MS, historyCache } from "./history-cache";

function fakeArea(): StorageArea & { items: Record<string, unknown>; full: boolean } {
  const items: Record<string, unknown> = {};
  const area = {
    items,
    full: false,
    async get(key: string) {
      return key in items ? { [key]: structuredClone(items[key]) } : {};
    },
    async set(values: Record<string, unknown>) {
      if (area.full) throw new Error("QUOTA_BYTES quota exceeded");
      Object.assign(items, structuredClone(values));
    },
    async remove(key: string) {
      delete items[key];
    },
  };
  return area;
}

const HISTORY: ImportHistory = {
  problems: [
    {
      key: "leetcode:two-sum",
      facts: {
        site: "leetcode",
        slug: "two-sum",
        name: "Two Sum",
        number: 1,
        difficulty: "Easy",
        topic: null,
        url: "https://leetcode.com/problems/two-sum/",
      },
    },
  ],
  submissions: [
    {
      id: "a0000000-0000-4000-8000-000000000001",
      submitted_at: "2026-12-06T16:00:04.000Z",
      site: "leetcode",
      external_id: "1401",
      status: "accepted",
      language: "python3",
      code: "pass",
      runtime_ms: 49,
      memory_kb: 19354,
      runtime_percentile: null,
      memory_percentile: null,
      passed_tests: null,
      total_tests: null,
      failed_input: null,
      actual_output: null,
      expected_output: null,
      error_message: null,
      problem: "leetcode:two-sum",
    },
  ],
};

describe("historyCache: a whole history per site, kept for a day", () => {
  it("gives back what was saved within 24 h, nothing after", async () => {
    let now = 1_000_000;
    const cache = historyCache(fakeArea(), () => now, "leetcode");
    expect(await cache.fresh()).toBeNull();
    await cache.save(HISTORY);
    now += CACHE_MS - 1;
    expect(await cache.fresh()).toEqual(HISTORY);
    now += 1;
    expect(await cache.fresh()).toBeNull();
  });

  it("keeps the Submissions' ids by LeetCode id, even once stale", async () => {
    let now = 0;
    const cache = historyCache(fakeArea(), () => now, "leetcode");
    await cache.save(HISTORY);
    now += 7 * CACHE_MS;
    expect(await cache.knownIds()).toEqual(
      new Map([["1401", "a0000000-0000-4000-8000-000000000001"]]),
    );
  });

  it("keeps each site's history apart", async () => {
    const area = fakeArea();
    await historyCache(area, () => 0, "leetcode").save(HISTORY);
    expect(await historyCache(area, () => 0, "neetcode").fresh()).toBeNull();
    expect(await historyCache(area, () => 0, "leetcode").fresh()).toEqual(HISTORY);
  });

  it("skips caching when storage is full, and reads nothing from a broken entry", async () => {
    const area = fakeArea();
    const cache = historyCache(area, () => 0, "leetcode");
    area.full = true;
    await expect(cache.save(HISTORY)).resolves.toBeUndefined();
    expect(await cache.fresh()).toBeNull();

    area.full = false;
    area.items["import:leetcode"] = { savedAt: 0, history: "garbled" };
    expect(await cache.fresh()).toBeNull();
    expect(await cache.knownIds()).toEqual(new Map());
  });
});
