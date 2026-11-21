import { describe, expect, it } from "vitest";
import type { Attempt, Problem } from "@/lib/types";
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filterGroups,
  groupAttempts,
  sortGroups,
} from "./grouping";

const problem = (id: string, name: string, extra: Partial<Problem> = {}): Problem => ({
  id,
  name,
  leetcode_number: null,
  url: null,
  topic_id: null,
  difficulty: null,
  solved_before: null,
  catalog_position: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  ...extra,
});

const attempt = (
  id: string,
  problemId: string,
  date: string,
  extra: Partial<Attempt> = {},
): Attempt => ({
  id,
  problem_id: problemId,
  attempted_on: date,
  time_taken_min: null,
  redo_on: null,
  review_on: null,
  solved: null,
  reflection: null,
  created_at: `${date}T10:00:00Z`,
  updated_at: `${date}T10:00:00Z`,
  ...extra,
});

describe("tracker grouping", () => {
  const problems = [
    problem("p1", "Contains Duplicate", { difficulty: "Easy" }),
    problem("p2", "Two Sum", { difficulty: "Medium" }),
    problem("p3", "Unattempted"),
  ];
  const attempts = [
    attempt("a2", "p1", "2026-03-02", { solved: "Yes" }),
    attempt("a1", "p1", "2026-03-01", { solved: "No" }),
    attempt("a3", "p2", "2026-02-01", { solved: "With hints" }),
  ];

  it("groups attempts under their problem, oldest first, skipping unattempted problems", () => {
    const groups = groupAttempts(problems, attempts);
    expect(groups.map((group) => group.problem.id)).toEqual(["p1", "p2"]);
    expect(groups[0].attempts.map((item) => item.id)).toEqual(["a1", "a2"]);
  });

  it("keeps only matching attempts for attempt-level filters", () => {
    const groups = filterGroups(groupAttempts(problems, attempts), {
      ...EMPTY_FILTERS,
      solved: ["No"],
    });
    expect(groups).toHaveLength(1);
    expect(groups[0].attempts.map((item) => item.id)).toEqual(["a1"]);
  });

  it("filters by problem fields and name query", () => {
    const groups = groupAttempts(problems, attempts);
    expect(filterGroups(groups, { ...EMPTY_FILTERS, difficulties: ["Medium"] })).toHaveLength(1);
    expect(
      filterGroups(groups, { ...EMPTY_FILTERS, difficulties: ["Easy", "Medium"] }),
    ).toHaveLength(2);
    expect(filterGroups(groups, { ...EMPTY_FILTERS, query: "dupl" })[0].problem.id).toBe("p1");
  });

  it("matches the LeetCode number in the query, with or without #", () => {
    const numbered = groupAttempts(
      [problem("p1", "Contains Duplicate", { leetcode_number: 217 }), problems[1]],
      attempts,
    );
    expect(filterGroups(numbered, { ...EMPTY_FILTERS, query: "#217" })[0].problem.id).toBe("p1");
    expect(filterGroups(numbered, { ...EMPTY_FILTERS, query: "21" })).toHaveLength(1);
  });

  it("combines fields with AND and values with OR, incl. unset values", () => {
    const groups = groupAttempts(problems, attempts);
    expect(filterGroups(groups, { ...EMPTY_FILTERS, solvedBefore: ["unset"] })).toHaveLength(2);
    expect(filterGroups(groups, { ...EMPTY_FILTERS, solvedBefore: ["yes"] })).toHaveLength(0);
    const both = filterGroups(groups, {
      ...EMPTY_FILTERS,
      difficulties: ["Easy"],
      solved: ["Yes", "No"],
    });
    expect(both[0].attempts).toHaveLength(2);
    expect(
      activeFilterCount({ ...EMPTY_FILTERS, difficulties: ["Easy"], from: "2026-01-01" }),
    ).toBe(2);
  });

  it("sorts by the latest attempt date", () => {
    const groups = groupAttempts(problems, attempts);
    const sorted = sortGroups(groups, { key: "date", desc: true }, new Map());
    expect(sorted.map((group) => group.problem.id)).toEqual(["p1", "p2"]);
    const asc = sortGroups(groups, { key: "date", desc: false }, new Map());
    expect(asc.map((group) => group.problem.id)).toEqual(["p2", "p1"]);
  });
});
