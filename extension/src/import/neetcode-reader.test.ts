import { describe, expect, it } from "vitest";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import { parseImportHistory } from "@/lib/import/history";
import {
  NEETCODE_GAP_MS,
  type NeetcodeAnswer,
  type NeetcodeCall,
  type NeetcodeRead,
  readNeetcode,
  SIGN_IN_WAIT_MS,
} from "./neetcode-reader";

const ok = (data: unknown): NeetcodeAnswer => ({ status: 200, body: { data } });
const status = (code: number): NeetcodeAnswer => ({ status: code, body: null });

/** `getUserStreakData`: submissions per UTC day. */
const streak = (days: Record<string, number>) =>
  ok({
    joined: "2026-08-01",
    activityByDate: Object.fromEntries(
      Object.entries(days).map(([day, count]) => [day, { count }]),
    ),
  });

/** `getUserDailyActivity`: one row per submission that day (no code, no id). */
const day = (...rows: [problemId: string, problemName: string, difficulty?: string][]) =>
  ok({
    submissions: rows.map(([problemId, problemName, difficulty = "Easy"]) => ({
      problemId,
      problemName,
      difficulty,
      timestamp: "2026-08-04T19:10:00.000Z",
      status: "Accepted",
      language: "python",
      time: "0.05",
      memory: 17000,
    })),
    totalSubmissions: rows.length,
    acceptedCount: rows.length,
  });

/** One entry of `getProblemMetadataFunctionHttp`'s `submissionHistory`. */
function entry(date: string, over: Record<string, unknown> = {}) {
  return {
    code: "class Solution:\n    pass\n",
    date,
    statusDescription: "Accepted",
    language: "python",
    time: "0.049",
    memory: 17200,
    ...over,
  };
}
const problem = (...entries: unknown[]) => ok({ submissionHistory: entries });

const CONTAINS_DUPLICATE: ProblemFacts = {
  site: "neetcode",
  slug: "duplicate-integer",
  name: "Contains Duplicate",
  number: 217,
  difficulty: "Easy",
  topic: "Arrays & Hashing",
  url: "https://leetcode.com/problems/contains-duplicate/",
};

const key = (call: NeetcodeCall) =>
  call.fn === "streak"
    ? "streak"
    : call.fn === "day"
      ? `day ${call.date}`
      : `problem ${call.problemId}`;

/** NeetCode answering each call from `answers` (a list: one answer per ask, the last repeats). */
function fakeNeetcode(answers: Record<string, NeetcodeAnswer | NeetcodeAnswer[]>) {
  const asked: string[] = [];
  const slept: number[] = [];
  let ids = 0;
  const queues = new Map(
    Object.entries(answers).map(([k, a]) => [k, Array.isArray(a) ? [...a] : [a]]),
  );
  return {
    asked,
    slept,
    deps: {
      call: async (call: NeetcodeCall) => {
        asked.push(key(call));
        const queue = queues.get(key(call));
        if (!queue?.length) throw new Error(`no answer to ${key(call)}`);
        return (queue.length > 1 ? queue.shift() : queue[0]) as NeetcodeAnswer;
      },
      sleep: async (ms: number) => {
        slept.push(ms);
      },
      newId: () => `00000000-0000-4000-8000-${String(++ids).padStart(12, "0")}`,
      facts: (slug: string) => (slug === "duplicate-integer" ? CONTAINS_DUPLICATE : null),
    },
  };
}

describe("readNeetcode: the user's NeetCode history, day by day, problem by problem", () => {
  it("reads active days, their problems, and each problem's submissions with code", async () => {
    const neetcode = fakeNeetcode({
      streak: streak({ "2026-08-04": 2, "2026-08-05": 0 }),
      "day 2026-08-04": day(
        ["duplicate-integer", "Contains Duplicate"],
        ["duplicate-integer", "Contains Duplicate"],
      ),
      "problem duplicate-integer": problem(
        entry("2026-08-04T19:10:00.000Z", {
          statusDescription: "Wrong Answer",
          time: null,
          memory: null,
        }),
        entry("2026-08-04T19:16:00.123Z"),
      ),
    });
    const read = await readNeetcode(neetcode.deps);

    expect(read.state).toBe("done");
    expect(neetcode.asked).toEqual(["streak", "day 2026-08-04", "problem duplicate-integer"]);
    expect(parseImportHistory(read.history).ok).toBe(true);
    expect(read.history.problems).toEqual([
      { key: "neetcode:duplicate-integer", facts: CONTAINS_DUPLICATE },
    ]);
    expect(read.history.submissions).toEqual([
      {
        id: "00000000-0000-4000-8000-000000000001",
        submitted_at: "2026-08-04T19:10:00.000Z",
        site: "neetcode",
        external_id: "duplicate-integer:2026-08-04T19:10:00.000Z",
        status: "wrong_answer",
        language: "python",
        code: "class Solution:\n    pass\n",
        runtime_ms: null,
        memory_kb: null,
        runtime_percentile: null,
        memory_percentile: null,
        passed_tests: null,
        total_tests: null,
        failed_input: null,
        actual_output: null,
        expected_output: null,
        error_message: null,
        problem: "neetcode:duplicate-integer",
      },
      expect.objectContaining({
        external_id: "duplicate-integer:2026-08-04T19:16:00.123Z",
        status: "accepted",
        runtime_ms: 49,
        memory_kb: 17200,
      }),
    ]);
  });

  it("paces every call", async () => {
    const neetcode = fakeNeetcode({
      streak: streak({ "2026-08-04": 1, "2026-08-06": 1 }),
      "day 2026-08-06": day(["duplicate-integer", "Contains Duplicate"]),
      "day 2026-08-04": day(["two-integer-sum", "Two Integer Sum"]),
      "problem duplicate-integer": problem(entry("2026-08-06T10:00:00.000Z")),
      "problem two-integer-sum": problem(entry("2026-08-04T10:00:00.000Z")),
    });
    await readNeetcode(neetcode.deps);
    // Newest day first.
    expect(neetcode.asked).toEqual([
      "streak",
      "day 2026-08-06",
      "day 2026-08-04",
      "problem duplicate-integer",
      "problem two-integer-sum",
    ]);
    expect(NEETCODE_GAP_MS).toBeGreaterThanOrEqual(250);
    expect(NEETCODE_GAP_MS).toBeLessThanOrEqual(500);
    expect(neetcode.slept).toEqual([1, 2, 3, 4].map(() => NEETCODE_GAP_MS));
  });

  it("names a problem outside the table by NeetCode's name, without a number", async () => {
    const neetcode = fakeNeetcode({
      streak: streak({ "2026-08-04": 1 }),
      "day 2026-08-04": day(["neetcode-only", "NeetCode Only Problem", "Medium"]),
      "problem neetcode-only": problem(entry("2026-08-04T10:00:00.000Z")),
    });
    const read = await readNeetcode(neetcode.deps);
    expect(read.history.problems).toEqual([
      {
        key: "neetcode:neetcode-only",
        facts: {
          site: "neetcode",
          slug: "neetcode-only",
          name: "NeetCode Only Problem",
          number: null,
          difficulty: "Medium",
          topic: null,
          url: "https://neetcode.io/problems/neetcode-only/question",
        },
      },
    ]);
  });

  it("reads Judge0's verdicts, and skips entries it can't read", async () => {
    const neetcode = fakeNeetcode({
      streak: streak({ "2026-08-04": 1 }),
      "day 2026-08-04": day(["duplicate-integer", "Contains Duplicate"]),
      "problem duplicate-integer": problem(
        entry("2026-08-04T10:00:00.000Z", { statusDescription: "Runtime Error (NZEC)" }),
        entry("2026-08-04T10:01:00.000Z", { statusDescription: "Compilation Error" }),
        entry("2026-08-04T10:02:00.000Z", { statusDescription: "Time Limit Exceeded" }),
        entry("2026-08-04T10:03:00.000Z", { statusDescription: "Something new" }),
        entry("2026-08-04T10:03:00.000Z"),
        entry("not a date"),
        entry(""),
        "garbage",
      ),
    });
    const read = await readNeetcode(neetcode.deps);
    expect(read.history.submissions.map((s) => s.status)).toEqual([
      "runtime_error",
      "compile_error",
      "time_limit_exceeded",
      "other",
    ]);
    expect(parseImportHistory(read.history).ok).toBe(true);
  });

  it("keeps the ids an earlier read gave the same submissions", async () => {
    const neetcode = fakeNeetcode({
      streak: streak({ "2026-08-04": 1 }),
      "day 2026-08-04": day(["duplicate-integer", "Contains Duplicate"]),
      "problem duplicate-integer": problem(entry("2026-08-04T10:00:00.000Z")),
    });
    const known = new Map([
      ["duplicate-integer:2026-08-04T10:00:00.000Z", "a0000000-0000-4000-8000-000000000006"],
    ]);
    const read = await readNeetcode({ ...neetcode.deps, knownIds: known });
    expect(read.history.submissions.map((s) => s.id)).toEqual([
      "a0000000-0000-4000-8000-000000000006",
    ]);
  });

  it("is done at once with no active days", async () => {
    const neetcode = fakeNeetcode({ streak: streak({}) });
    const read = await readNeetcode(neetcode.deps);
    expect(read.state).toBe("done");
    expect(read.history).toEqual({ problems: [], submissions: [] });
  });

  it("asks again once after a 401 (the tab finds a fresh token), signed out on the second", async () => {
    const refreshed = fakeNeetcode({ streak: [status(401), streak({})] });
    expect((await readNeetcode(refreshed.deps)).state).toBe("done");
    expect(refreshed.slept).toEqual([SIGN_IN_WAIT_MS]);

    const out = fakeNeetcode({ streak: status(401) });
    expect((await readNeetcode(out.deps)).state).toBe("signed_out");
    expect(out.asked).toEqual(["streak", "streak"]);
  });

  it("waits 60 s on 429, 403 or 5xx and asks again; slowed after three waits", async () => {
    const backOff = fakeNeetcode({
      streak: [status(429), status(503), status(403), streak({})],
    });
    const seen: string[] = [];
    const read = await readNeetcode({ ...backOff.deps, onStep: (r) => seen.push(r.state) });
    expect(read.state).toBe("done");
    expect(backOff.slept).toEqual([60_000, 60_000, 60_000]);
    // Each wait is shown, not a silent hang.
    expect(seen.slice(0, 3)).toEqual(["waiting", "waiting", "waiting"]);

    const slowed = fakeNeetcode({ streak: status(429) });
    expect((await readNeetcode(slowed.deps)).state).toBe("slowed");
    expect(slowed.asked).toHaveLength(4);
  });

  it("skips a problem NeetCode can't give, and ids that aren't slugs", async () => {
    const neetcode = fakeNeetcode({
      streak: streak({ "2026-08-04": 1 }),
      "day 2026-08-04": day(
        ["gone-problem", "Gone"],
        ["../markProblemComplete", "Not a slug"],
        ["odd-answer", "Odd"],
        ["duplicate-integer", "Contains Duplicate"],
      ),
      "problem gone-problem": status(404),
      "problem odd-answer": ok({ nothing: true }),
      "problem duplicate-integer": problem(entry("2026-08-04T10:00:00.000Z")),
    });
    const read = await readNeetcode(neetcode.deps);
    expect(read.state).toBe("done");
    expect(neetcode.asked).not.toContain("problem ../markProblemComplete");
    expect(read.history.problems.map((p) => p.key)).toEqual(["neetcode:duplicate-integer"]);
    expect(parseImportHistory(read.history).ok).toBe(true);
  });

  it("reads a time in Unix seconds or ms alike", async () => {
    const neetcode = fakeNeetcode({
      streak: streak({ "2026-08-04": 1 }),
      "day 2026-08-04": day(["duplicate-integer", "Contains Duplicate"]),
      "problem duplicate-integer": problem(
        entry("x", { date: 1_785_830_400 }),
        entry("x", { date: 1_785_834_000_000 }),
      ),
    });
    const read = await readNeetcode(neetcode.deps);
    expect(read.history.submissions.map((s) => s.submitted_at)).toEqual([
      "2026-08-04T08:00:00.000Z",
      "2026-08-04T09:00:00.000Z",
    ]);
  });

  it("fails when the days can't be read, or NeetCode can't be reached, keeping what was read", async () => {
    const neetcode = fakeNeetcode({
      streak: streak({ "2026-08-04": 1, "2026-08-05": 1 }),
      "day 2026-08-05": day(["duplicate-integer", "Contains Duplicate"]),
      "day 2026-08-04": status(400),
    });
    expect((await readNeetcode(neetcode.deps)).state).toBe("failed");

    const offline = fakeNeetcode({
      streak: streak({ "2026-08-04": 1 }),
      "day 2026-08-04": day(
        ["duplicate-integer", "Contains Duplicate"],
        ["two-integer-sum", "Two Sum"],
      ),
      "problem duplicate-integer": problem(entry("2026-08-04T10:00:00.000Z")),
    });
    const read = await readNeetcode(offline.deps);
    expect(read.state).toBe("failed");
    expect(read.history.submissions).toHaveLength(1);

    expect((await readNeetcode(fakeNeetcode({}).deps)).state).toBe("failed");
    expect((await readNeetcode(fakeNeetcode({ streak: ok("<html>") }).deps)).state).toBe("failed");
  });

  it("resumes a stopped read where it stopped, telling each step", async () => {
    const neetcode = fakeNeetcode({
      streak: streak({ "2026-08-04": 2 }),
      "day 2026-08-04": day(
        ["duplicate-integer", "Contains Duplicate"],
        ["two-integer-sum", "Two Sum"],
      ),
      "problem duplicate-integer": problem(entry("2026-08-04T10:00:00.000Z")),
      "problem two-integer-sum": [
        status(429),
        status(429),
        status(429),
        status(429),
        problem(entry("2026-08-04T11:00:00.000Z")),
      ],
    });
    const seen: NeetcodeRead[] = [];
    const slowed = await readNeetcode({ ...neetcode.deps, onStep: (read) => seen.push(read) });
    expect(slowed.state).toBe("slowed");
    expect(seen.map((read) => [read.state, read.history.submissions.length])).toEqual([
      ["reading", 0],
      ["reading", 0],
      ["reading", 1],
      ["waiting", 1],
      ["waiting", 1],
      ["waiting", 1],
      ["slowed", 1],
    ]);

    const resumed = await readNeetcode(neetcode.deps, slowed);
    expect(resumed.state).toBe("done");
    expect(resumed.history.submissions).toHaveLength(2);
    expect(neetcode.asked.filter((a) => a === "streak")).toHaveLength(1);
    expect(neetcode.asked.at(-1)).toBe("problem two-integer-sum");
  });
});
