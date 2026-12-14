import { describe, expect, it } from "vitest";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import type { ImportHistory, ImportSubmission } from "./history";
import type { ReviewAttempt, ReviewProblem } from "./plan";
import {
  batches,
  counts,
  dayLabel,
  importLabelParts,
  initialChoice,
  isFiltering,
  matchesFilters,
  mergeChoice,
  NO_FILTERS,
  toSelection,
  withoutCode,
} from "./review";

function facts(over: Partial<ProblemFacts> = {}): ProblemFacts {
  return {
    site: "leetcode",
    slug: "two-sum",
    name: "Two Sum",
    number: 1,
    difficulty: "Easy",
    topic: "Arrays & Hashing",
    url: "https://leetcode.com/problems/two-sum/",
    ...over,
  };
}

const attempt = (day: string, over: Partial<ReviewAttempt> = {}): ReviewAttempt => ({
  day,
  solved: "Yes",
  sites: ["leetcode"],
  newSubmissions: 1,
  state: "new",
  ...over,
});

const row = (
  key: string,
  attempts: ReviewAttempt[],
  over: Partial<ReviewProblem> = {},
): ReviewProblem => ({
  key,
  keys: [key],
  facts: facts({ slug: key }),
  problemId: null,
  state: attempts.every((a) => a.state === "existing")
    ? "existing"
    : attempts.some((a) => a.state === "existing")
      ? "partly"
      : "new",
  attempts,
  ...over,
});

let n = 0;
const sub = (problem: string, code = "x"): ImportSubmission => ({
  id: `id-${++n}`,
  submitted_at: "2026-11-11T20:25:06.000Z",
  site: "leetcode",
  external_id: `lc-${n}`,
  status: "accepted",
  language: "python3",
  code,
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
  problem,
});

describe("initialChoice", () => {
  it("chooses every day not in LeetLog yet, and nothing already there", () => {
    const rows = [
      row("a", [attempt("2026-11-02"), attempt("2026-11-01", { state: "existing" })]),
      row("b", [attempt("2026-10-01", { state: "existing" })]),
      row("c", [attempt("2026-09-01", { state: "partly" })], { problemId: "p-c" }),
    ];
    const chosen = initialChoice(rows);
    expect([...chosen.keys()]).toEqual(["a", "c"]);
    expect([...(chosen.get("a") ?? [])]).toEqual(["2026-11-02"]);
  });
});

describe("counts", () => {
  it("counts only new Problems and Attempts, and days that add to an Attempt apart", () => {
    const rows = [
      // Not in LeetLog: a new Problem with two new Attempts.
      row("a", [attempt("2026-11-02"), attempt("2026-11-01")]),
      // The user's Problem: one new day, one that adds to their Attempt, one already there.
      row(
        "b",
        [
          attempt("2026-12-06", { state: "partly" }),
          attempt("2026-12-05"),
          attempt("2026-08-04", { state: "existing" }),
        ],
        { problemId: "p-b" },
      ),
      // The user's Problem, only adding to an Attempt.
      row("c", [attempt("2026-09-01", { state: "partly" })], { problemId: "p-c" }),
    ];
    expect(counts(rows, initialChoice(rows))).toEqual({ problems: 1, attempts: 3, additions: 2 });
  });
});

describe("dayLabel", () => {
  it("counts the submissions of a new day, on wide screens only", () => {
    expect(dayLabel(attempt("2026-11-11", { newSubmissions: 3 }))).toEqual({
      full: "3 submissions",
      short: null,
    });
    expect(dayLabel(attempt("2026-11-11", { newSubmissions: 1 })).full).toBe("1 submission");
  });

  it("says a logged day gains submissions, shorter on a phone", () => {
    expect(dayLabel(attempt("2026-11-11", { state: "partly", newSubmissions: 2 }))).toEqual({
      full: "Adds 2 submissions to your Attempt",
      short: "Adds 2 submissions",
    });
    expect(dayLabel(attempt("2026-11-11", { state: "partly", newSubmissions: 1 })).short).toBe(
      "Adds 1 submission",
    );
  });

  it("says a logged day with nothing new is already logged", () => {
    expect(dayLabel(attempt("2026-11-11", { state: "existing", newSubmissions: 0 }))).toEqual({
      full: "Already logged",
      short: "Already logged",
    });
  });
});

describe("importLabelParts", () => {
  it("names new Problems and Attempts, and the logged ones gaining submissions", () => {
    expect(importLabelParts({ problems: 84, attempts: 131, additions: 3 })).toEqual({
      main: "Import 84 Problems · 131 Attempts",
      additions: "adds submissions to 3 logged",
    });
  });

  it("leaves out what is zero, and singular counts read singular", () => {
    expect(importLabelParts({ problems: 0, attempts: 1, additions: 0 })).toEqual({
      main: "Import 1 Attempt",
      additions: null,
    });
    expect(importLabelParts({ problems: 1, attempts: 1, additions: 1 }).main).toBe(
      "Import 1 Problem · 1 Attempt",
    );
  });

  it("only additions: says it adds submissions to logged Attempts", () => {
    expect(importLabelParts({ problems: 0, attempts: 0, additions: 4 })).toEqual({
      main: "Add submissions to 4 logged Attempts",
      additions: null,
    });
    expect(importLabelParts({ problems: 0, attempts: 0, additions: 1 }).main).toBe(
      "Add submissions to 1 logged Attempt",
    );
  });

  it("nothing chosen: Import 0 Attempts", () => {
    expect(importLabelParts({ problems: 0, attempts: 0, additions: 0 })).toEqual({
      main: "Import 0 Attempts",
      additions: null,
    });
  });
});

describe("mergeChoice", () => {
  it("keeps what the user deselected while new rows and days stream in", () => {
    const before = [
      row("a", [attempt("2026-11-02"), attempt("2026-11-01")]),
      row("b", [attempt("2026-10-01")]),
    ];
    const chosen = initialChoice(before);
    chosen.get("a")?.delete("2026-11-01");
    chosen.delete("b");
    const after = [
      row("a", [attempt("2026-11-03"), attempt("2026-11-02"), attempt("2026-11-01")]),
      row("b", [attempt("2026-10-01")]),
      row("c", [attempt("2026-09-01")]),
    ];
    const merged = mergeChoice(before, after, chosen);
    expect(toSelection(merged)).toEqual([
      { key: "a", days: ["2026-11-02", "2026-11-03"] },
      { key: "c", days: ["2026-09-01"] },
    ]);
  });
});

describe("toSelection", () => {
  it("leaves out Problems with no chosen day", () => {
    expect(toSelection(new Map([["a", new Set<string>()]]))).toEqual([]);
  });
});

describe("filters", () => {
  const twoSum = row("two-sum", [attempt("2026-11-01", { sites: ["neetcode"] })]);

  it("matches name, number, difficulty, Topic and site", () => {
    expect(isFiltering(NO_FILTERS)).toBe(false);
    expect(matchesFilters(twoSum, { ...NO_FILTERS, query: "two" })).toBe(true);
    expect(matchesFilters(twoSum, { ...NO_FILTERS, query: "1" })).toBe(true);
    expect(matchesFilters(twoSum, { ...NO_FILTERS, query: "three" })).toBe(false);
    expect(matchesFilters(twoSum, { ...NO_FILTERS, difficulties: ["Hard"] })).toBe(false);
    expect(matchesFilters(twoSum, { ...NO_FILTERS, topics: ["Arrays & Hashing"] })).toBe(true);
    expect(matchesFilters(twoSum, { ...NO_FILTERS, sites: ["leetcode"] })).toBe(false);
    expect(matchesFilters(twoSum, { ...NO_FILTERS, sites: ["neetcode"] })).toBe(true);
  });
});

describe("withoutCode", () => {
  it("drops code and keeps everything else", () => {
    const history: ImportHistory = { problems: [], submissions: [sub("a", "secret")] };
    expect(withoutCode(history).submissions[0]).toMatchObject({
      code: null,
      external_id: history.submissions[0].external_id,
    });
  });
});

describe("batches", () => {
  const history: ImportHistory = {
    problems: [
      { key: "a", facts: facts({ slug: "a" }) },
      { key: "a-nc", facts: facts({ slug: "a", site: "neetcode" }) },
      { key: "b", facts: facts({ slug: "b" }) },
      { key: "c", facts: facts({ slug: "c" }) },
    ],
    submissions: [sub("a", "x".repeat(500)), sub("a-nc"), sub("b", "x".repeat(500)), sub("c")],
  };
  const rows = [
    row("a", [attempt("d")], { keys: ["a", "a-nc"] }),
    row("b", [attempt("d")]),
    row("c", [attempt("d")]),
  ];

  it("sends every key of a Problem together, and only chosen Problems", () => {
    const [only] = batches(history, rows, [{ key: "a", days: ["d"] }]);
    expect(only.history.problems.map((p) => p.key)).toEqual(["a", "a-nc"]);
    expect(only.history.submissions.map((s) => s.problem)).toEqual(["a", "a-nc"]);
  });

  it("starts a new batch when the next Problem would pass the budget", () => {
    const selection = ["a", "b", "c"].map((key) => ({ key, days: ["d"] }));
    const out = batches(history, rows, selection, 1200);
    expect(out.length).toBeGreaterThan(1);
    expect(out.flatMap((b) => b.selection.map((s) => s.key))).toEqual(["a", "b", "c"]);
  });
});
