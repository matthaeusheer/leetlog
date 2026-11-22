import { describe, expect, it } from "vitest";
import { closestTitle, editDistance, fuzzyFilter, fuzzyScoreFields } from "./fuzzy";

describe("fuzzyScoreFields", () => {
  it("matches everything for an empty query", () => {
    expect(fuzzyScoreFields("  ", "Sliding Window")).toBeGreaterThan(0);
  });

  it("finds a token in another field, below the same hit in the title", () => {
    expect(fuzzyScoreFields("graph", "BFS", ["Graphs"])).toBeGreaterThan(0);
    expect(fuzzyScoreFields("graph", "Graph search", ["x"])).toBeGreaterThan(
      fuzzyScoreFields("graph", "BFS", ["Graphs"]),
    );
  });

  it("needs every token to match somewhere", () => {
    expect(fuzzyScoreFields("bfs trees", "BFS", ["Graphs"])).toBe(0);
    expect(fuzzyScoreFields("bfs graph", "BFS", ["Graphs"])).toBeGreaterThan(0);
  });

  it("tolerates a typo in the title but not in the long fields", () => {
    expect(fuzzyScoreFields("slidnig", "Sliding Window")).toBeGreaterThan(0);
    expect(fuzzyScoreFields("slidnig", "Other", ["use a sliding window"])).toBe(0);
  });
});

const problems = [
  { title: "Two Sum", number: 1 },
  { title: "Two Sum II - Input Array Is Sorted", number: 167 },
  { title: "Contains Duplicate", number: 217 },
  { title: "Binary Tree Level Order Traversal", number: 102 },
  { title: "Maximum Depth of Binary Tree", number: 104 },
  { title: "Fibonacci Number", number: 509 },
  { title: "Path Sum", number: 112 },
];

describe("fuzzyFilter", () => {
  it("matches word prefixes across words in any position", () => {
    expect(fuzzyFilter("max dep", problems)[0].number).toBe(104);
    expect(fuzzyFilter("level order", problems)[0].number).toBe(102);
  });

  it("matches LeetCode numbers exactly first, then by prefix", () => {
    expect(fuzzyFilter("112", problems)[0].title).toBe("Path Sum");
    expect(fuzzyFilter("10", problems).map((item) => item.number)).toEqual([102, 104]);
  });

  it("prefers titles that start with the query", () => {
    expect(fuzzyFilter("two sum", problems).map((item) => item.number)).toEqual([1, 167]);
  });

  it("tolerates a typo and in-order letters", () => {
    expect(fuzzyFilter("fibonaci", problems)[0].number).toBe(509);
    expect(fuzzyFilter("cntdup", problems)[0].number).toBe(217);
  });

  it("returns nothing when a token doesn't match", () => {
    expect(fuzzyFilter("graph", problems)).toEqual([]);
  });
});

describe("closestTitle", () => {
  it("finds a typo'd name within two edits", () => {
    expect(closestTitle("Fibnoacci Number", problems)?.number).toBe(509);
    expect(closestTitle("Totally Different", problems)).toBeNull();
  });

  it("computes Damerau distance with transpositions", () => {
    expect(editDistance("fibnoacci", "fibonacci")).toBe(1);
    expect(editDistance("abc", "abc")).toBe(0);
  });
});
