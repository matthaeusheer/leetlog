import { describe, expect, it } from "vitest";
import type { LeetcodeProblem } from "@/lib/knowledge/leetcode-catalog";
import { problemHits } from "./problem-hits";
import { blankProblem } from "./tracker-state";

const mine = { ...blankProblem({ id: "p1", name: "Two Sum", now: "" }), leetcode_number: 1 };
const catalog: LeetcodeProblem[] = [
  { number: 1, title: "Two Sum", slug: "two-sum", difficulty: "Easy", topic: "Arrays & Hashing" },
  { number: 167, title: "Two Sum II", slug: "two-sum-ii", difficulty: "Medium", topic: null },
];

describe("problem hits", () => {
  it("lists nothing until something is typed", () => {
    expect(problemHits("  ", [mine], catalog)).toEqual({ mine: [], catalog: [], custom: null });
  });

  it("puts your problems first and leaves out LeetCode problems you have", () => {
    const hits = problemHits("two sum", [mine], catalog);
    expect(hits.mine.map((hit) => hit.title)).toEqual(["Two Sum"]);
    expect(hits.catalog.map((hit) => hit.title)).toEqual(["Two Sum II"]);
    expect(hits.custom).toBeNull();
  });

  it("finds by number", () => {
    expect(problemHits("167", [mine], catalog).catalog.map((hit) => hit.number)).toEqual([167]);
  });

  it("offers the typed name as a custom problem when nothing has exactly that name", () => {
    expect(problemHits(" Two Su ", [mine], catalog).custom).toBe("Two Su");
    expect(problemHits("Robot paths", [mine], catalog)).toMatchObject({
      mine: [],
      catalog: [],
      custom: "Robot paths",
    });
  });
});
