import { describe, expect, it } from "vitest";
import type { Attempt, Problem } from "@/lib/types";
import type { ProblemGroup } from "./grouping";
import { highlightTarget } from "./highlight";

const problem = (id: string): Problem => ({
  id,
  name: id,
  leetcode_number: null,
  url: null,
  topic_id: null,
  difficulty: null,
  solved_before: null,
  catalog_position: null,
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
});
const attempt = (id: string, problemId: string): Attempt => ({
  id,
  problem_id: problemId,
  attempted_on: "2026-03-01",
  time_taken_min: null,
  redo_on: null,
  review_on: null,
  solved: null,
  reflection: null,
  created_at: "2026-03-01T10:00:00Z",
  updated_at: "2026-03-01T10:00:00Z",
});
const group = (id: string, attempts: Attempt[]): ProblemGroup => ({
  problem: problem(id),
  attempts,
  latest: attempts.at(-1) as Attempt,
});

describe("highlightTarget (/tracker?highlight=<problemId>)", () => {
  const groups = [
    group("p1", [attempt("a1", "p1")]),
    group("p2", [attempt("a2", "p2"), attempt("a3", "p2")]),
  ];

  it("names the Problem and its newest listed Attempt, to scroll to", () => {
    expect(highlightTarget(groups, "p2")).toEqual({ problemId: "p2", attemptId: "a3" });
    expect(highlightTarget(groups, "p1")).toEqual({ problemId: "p1", attemptId: "a1" });
  });

  it("does nothing for an unknown id, an empty one or none", () => {
    expect(highlightTarget(groups, "nope")).toBeNull();
    expect(highlightTarget(groups, "")).toBeNull();
    expect(highlightTarget(groups, null)).toBeNull();
  });
});
