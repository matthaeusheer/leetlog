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
  it("lists every LeetCode problem from #1 up before anything is typed, yours in place", () => {
    const unordered: LeetcodeProblem[] = [
      catalog[1],
      catalog[0],
      { ...catalog[1], number: 3, title: "Longest Substring", slug: "lss" },
    ];
    const custom = blankProblem({ id: "p2", name: "Robot paths", now: "" });
    const result = problemHits("  ", [custom, mine], unordered);
    expect(result.browsing).toBe(true);
    expect(result.hits.map((hit) => [hit.kind, hit.number, hit.title])).toEqual([
      ["mine", 1, "Two Sum"],
      ["catalog", 3, "Longest Substring"],
      ["catalog", 167, "Two Sum II"],
      ["mine", null, "Robot paths"],
    ]);
    expect(result.custom).toBeNull();
  });

  it("puts your problems first and leaves out LeetCode problems you have", () => {
    const result = problemHits("two sum", [mine], catalog);
    expect(result.browsing).toBe(false);
    expect(result.hits.map((hit) => [hit.kind, hit.title])).toEqual([
      ["mine", "Two Sum"],
      ["catalog", "Two Sum II"],
    ]);
    expect(result.custom).toBeNull();
  });

  it("finds by number", () => {
    expect(problemHits("167", [mine], catalog).hits.map((hit) => hit.number)).toEqual([167]);
  });

  it("offers the typed name as a custom problem when nothing has exactly that name", () => {
    expect(problemHits(" Two Su ", [mine], catalog).custom).toBe("Two Su");
    expect(problemHits("Robot paths", [mine], catalog)).toMatchObject({
      hits: [],
      custom: "Robot paths",
    });
  });
});
