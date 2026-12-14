import { describe, expect, it } from "vitest";
import { matchProblem } from "./problem-facts";

const twoSum = { id: "p1", name: "Two Sum", leetcode_number: 1 };
const validParens = { id: "p2", name: "Valid Parentheses", leetcode_number: 20 };
const custom = { id: "p3", name: "  My Own Graph Puzzle ", leetcode_number: null };
const problems = [twoSum, validParens, custom];

describe("matchProblem", () => {
  it.each([
    ["the same LeetCode number", { name: "Two Integer Sum", number: 1 }, twoSum],
    [
      "the number before a name that fits another Problem",
      { name: "Valid Parentheses", number: 1 },
      twoSum,
    ],
    [
      "the name when no Problem has the number",
      { name: "Valid Parentheses", number: 9999 },
      validParens,
    ],
    [
      "the name, ignoring case and spaces",
      { name: " valid PARENTHESES", number: null },
      validParens,
    ],
    [
      "the name of a Problem without a number",
      { name: "my own graph puzzle", number: null },
      custom,
    ],
  ])("matches by %s", (_, facts, expected) => {
    expect(matchProblem(facts, problems)).toBe(expected);
  });

  it.each([
    ["an unknown number and name", { name: "Climbing Stairs", number: 70 }, problems],
    ["a name that is only a prefix", { name: "Two", number: null }, problems],
    ["no Problems at all", { name: "Two Sum", number: 1 }, []],
  ])("finds nothing for %s", (_, facts, list) => {
    expect(matchProblem(facts, list)).toBeNull();
  });
});
