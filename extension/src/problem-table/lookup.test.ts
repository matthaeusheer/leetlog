import { describe, expect, it } from "vitest";
import { PROBLEM_TABLE } from "./lookup";

describe("the problem table", () => {
  it("has NeetCode's catalog", () => {
    expect(PROBLEM_TABLE.all.length).toBeGreaterThan(1000);
  });

  it("turns a NeetCode slug into the LeetCode problem's facts", () => {
    expect(PROBLEM_TABLE.byNeetcodeSlug("two-integer-sum")).toEqual({
      site: "neetcode",
      slug: "two-integer-sum",
      name: "Two Sum",
      number: 1,
      difficulty: "Easy",
      topic: "Arrays & Hashing",
      url: "https://leetcode.com/problems/two-sum/",
    });
  });

  it("turns a LeetCode slug into the same problem's facts", () => {
    expect(PROBLEM_TABLE.byLeetcodeSlug("two-sum")).toMatchObject({
      site: "leetcode",
      slug: "two-sum",
      name: "Two Sum",
      number: 1,
    });
  });

  it("uses LeetLog's Topic names", () => {
    expect(PROBLEM_TABLE.byLeetcodeSlug("climbing-stairs")?.topic).toBe("1-D DP");
    expect(PROBLEM_TABLE.byLeetcodeSlug("kth-largest-element-in-a-stream")?.topic).toBe(
      "Heap / Prio Queue",
    );
  });

  it("links a problem without a LeetCode number to NeetCode", () => {
    expect(PROBLEM_TABLE.byNeetcodeSlug("flip-game")).toMatchObject({
      number: null,
      url: "https://neetcode.io/problems/flip-game/question",
    });
  });

  it("knows nothing about other slugs", () => {
    expect(PROBLEM_TABLE.byNeetcodeSlug("two-sum")).toBeNull();
    expect(PROBLEM_TABLE.byLeetcodeSlug("not-a-problem")).toBeNull();
  });
});
