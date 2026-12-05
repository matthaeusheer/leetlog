import { describe, expect, it } from "vitest";
import type { TableProblem } from "../problem-table/lookup";
import type { ContextProblem } from "../protocol";
import { searchProblems } from "./search";

const row = (number: number | null, name: string): TableProblem => ({
  neetcodeSlug: name.toLowerCase().replace(/ /g, "-"),
  leetcodeSlug: name.toLowerCase().replace(/ /g, "-"),
  name,
  number,
  difficulty: "Easy",
  topic: null,
});
const table = [
  row(1, "Two Sum"),
  row(167, "Two Sum II - Input Array Is Sorted"),
  row(15, "3Sum"),
  row(70, "Climbing Stairs"),
  row(null, "Flip Game"),
];
const problem = (id: string, name: string, number: number | null): ContextProblem => ({
  id,
  name,
  leetcode_number: number,
  difficulty: null,
  topic_id: null,
});
const mine = [
  problem("p167", "Two Sum II - Input Array Is Sorted", 167),
  problem("p-x", "Sum notes", null),
];

const names = (hits: ReturnType<typeof searchProblems>["hits"]) =>
  hits.map((hit) => `${hit.kind}:${hit.title}`);

describe("searching for a problem to log", () => {
  it("lists the user's Problems first, then the rest of the table from #1 up, when nothing is typed", () => {
    const found = searchProblems("", mine, table);
    expect(names(found.hits)).toEqual([
      "mine:Two Sum II - Input Array Is Sorted",
      "mine:Sum notes",
      "table:Two Sum",
      "table:3Sum",
      "table:Climbing Stairs",
      "table:Flip Game",
    ]);
    expect(found.custom).toBeNull();
  });

  it("ranks the user's matching Problems above the table's", () => {
    const found = searchProblems("two sum", mine, table);
    expect(names(found.hits)).toEqual(["mine:Two Sum II - Input Array Is Sorted", "table:Two Sum"]);
  });

  it("finds a problem by its LeetCode number", () => {
    expect(names(searchProblems("70", mine, table).hits)).toEqual(["table:Climbing Stairs"]);
  });

  it("offers the typed name as a custom Problem unless a hit has exactly that name", () => {
    expect(searchProblems("  Python decorators ", mine, table).custom).toBe("Python decorators");
    expect(searchProblems("python decorators", mine, table).hits).toEqual([]);
    expect(searchProblems("two sum", mine, table).custom).toBeNull();
  });
});
