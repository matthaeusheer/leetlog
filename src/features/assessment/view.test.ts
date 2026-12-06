import { describe, expect, it } from "vitest";
import type { Standing } from "@/lib/assessment/report";
import type { AssessmentState } from "./state";
import { nextProblemUrl, topicGroups, updateStatus } from "./view";

const NOW = new Date("2026-12-06T12:00:00Z");
const minutesAgo = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000).toISOString();

const state = (patch: Partial<AssessmentState>): AssessmentState => ({
  allowed: true,
  latest: null,
  open: null,
  lastFailure: null,
  ...patch,
});

describe("updateStatus", () => {
  it("is idle on the first visit", () => {
    expect(updateStatus(state({}), NOW)).toEqual({ pending: null, notice: null });
  });

  it("is pending while a request waits or runs, with its request time", () => {
    const requested = state({
      open: { status: "requested", requestedAt: minutesAgo(2), startedAt: null },
    });
    expect(updateStatus(requested, NOW)).toEqual({
      pending: { requestedAt: minutesAgo(2) },
      notice: null,
    });
    const running = state({
      open: { status: "running", requestedAt: minutesAgo(14), startedAt: minutesAgo(13) },
    });
    expect(updateStatus(running, NOW).pending).toEqual({ requestedAt: minutesAgo(14) });
  });

  it("says the analyser did not answer when a request waited over 15 minutes", () => {
    const due = state({
      open: { status: "requested", requestedAt: minutesAgo(15), startedAt: null },
    });
    expect(updateStatus(due, NOW).pending).not.toBeNull();
    const stale = state({
      open: { status: "requested", requestedAt: minutesAgo(15.1), startedAt: null },
    });
    expect(updateStatus(stale, NOW)).toEqual({
      pending: null,
      notice: "The analyser did not answer.",
    });
  });

  it("says the update failed when a run took over 15 minutes", () => {
    const stuck = state({
      open: { status: "running", requestedAt: minutesAgo(20), startedAt: minutesAgo(16) },
    });
    expect(updateStatus(stuck, NOW)).toEqual({ pending: null, notice: "The last update failed." });
  });

  it("tells a timeout the worker never started from a failed run", () => {
    const neverStarted = state({
      lastFailure: { error: "timeout", startedAt: null, finishedAt: minutesAgo(1) },
    });
    expect(updateStatus(neverStarted, NOW).notice).toBe("The analyser did not answer.");
    const failedRun = state({
      lastFailure: { error: "timeout", startedAt: minutesAgo(16), finishedAt: minutesAgo(1) },
    });
    expect(updateStatus(failedRun, NOW).notice).toBe("The last update failed.");
    const invalid = state({
      lastFailure: { error: "invalid output", startedAt: null, finishedAt: minutesAgo(1) },
    });
    expect(updateStatus(invalid, NOW).notice).toBe("The last update failed.");
  });
});

describe("topicGroups", () => {
  const topic = (name: string, standing: Standing) => ({ topic: name, standing, note: "n" });

  it("groups Topics by standing, strongest first, keeping their order and skipping empty ones", () => {
    const groups = topicGroups([
      topic("Graphs", "weak"),
      topic("Arrays & Hashing", "strong"),
      topic("Tries", "weak"),
      topic("Stack", "strong"),
    ]);
    expect(groups.map((group) => [group.label, group.topics.map((t) => t.topic)])).toEqual([
      ["Strong", ["Arrays & Hashing", "Stack"]],
      ["Weak", ["Graphs", "Tries"]],
    ]);
  });
});

describe("nextProblemUrl", () => {
  const slugs = new Map([[146, "lru-cache"]]);

  it("links a catalog problem by its LeetCode slug", () => {
    expect(nextProblemUrl({ number: 146, name: "LRU Cache" }, slugs)).toBe(
      "https://leetcode.com/problems/lru-cache/",
    );
  });

  it("falls back to a slug from the name", () => {
    expect(nextProblemUrl({ number: 99999, name: "Word Search II" }, slugs)).toBe(
      "https://leetcode.com/problems/word-search-ii/",
    );
  });
});
