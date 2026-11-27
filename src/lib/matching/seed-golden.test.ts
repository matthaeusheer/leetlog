/**
 * The golden set against the knowledge every persona is seeded with (scripts/lib/seed): real
 * Template, Pattern and Problem texts, not ones written for the matcher.
 */
import { describe, expect, it } from "vitest";
import { PATTERNS, TEMPLATES } from "../../../scripts/lib/seed/knowledge";
import { NEETCODE_150 } from "../knowledge/neetcode150";
import { TOPIC } from "./lexicon";
import { chipMatches, type MatchItem, type MatchKind, type MatchQuery, rankMatches } from "./rank";

const topicRef = (name: string) => ({ id: `topic:${name}`, name });
const items: MatchItem[] = [
  ...Object.values(TOPIC).map(
    (name): MatchItem => ({ kind: "topic", id: topicRef(name).id, title: name }),
  ),
  ...TEMPLATES.map(
    (template): MatchItem => ({
      kind: "template",
      id: template.name,
      title: template.name,
      text: [
        ...template.signals,
        ...template.dataStructures,
        template.time,
        template.space,
        ...template.variations,
        ...template.pitfalls,
        template.example.title,
        ...template.example.code,
      ].join("\n"),
      topics: [topicRef(template.topic)],
    }),
  ),
  ...PATTERNS.map(
    (pattern): MatchItem => ({
      kind: "pattern",
      id: pattern.title,
      title: pattern.title,
      text: [pattern.rule, pattern.why, pattern.example, pattern.trap].join("\n"),
      topics: [topicRef(pattern.topic)],
    }),
  ),
  ...NEETCODE_150.map(
    (problem): MatchItem => ({
      kind: "problem",
      id: `problem:${problem.number}`,
      title: problem.name,
      number: problem.number,
      topics: [topicRef(problem.topic)],
    }),
  ),
];

const problem = (number: number): MatchQuery => {
  const found = NEETCODE_150.find((entry) => entry.number === number);
  if (!found) throw new Error(`No NeetCode problem ${number}`);
  return {
    title: found.name,
    number,
    topics: [topicRef(found.topic)],
    self: { kind: "problem", id: `problem:${number}` },
  };
};

/** The first match of each kind, and what gets a chip. */
const run = (query: MatchQuery) => {
  const ranked = rankMatches(query, items, { limit: 5 });
  const first = (kind: MatchKind) => ranked[kind][0]?.id;
  const chips = (kind: MatchKind) => chipMatches(ranked[kind]).map((match) => match.id);
  return { first, chips };
};

describe("golden set on the seeded knowledge", () => {
  it("a Pattern on tree recursion order: Trees, then the DFS Template, no unrelated chips", () => {
    const { first, chips } = run({
      title: "Tree recursion order",
      text: "Pre-order when the parent decides something for its children, post-order when a node needs its children's results first, in-order to read a BST in sorted order.",
    });
    expect(chips("topic")[0]).toBe(topicRef(TOPIC.trees).id);
    expect(first("template")).toBe("DFS on a Tree or Grid");
    expect(chips("template")).not.toContain("Intervals (sort, then sweep)");
    expect(chips("pattern")).not.toContain("Overlap questions start with a sort by start time");
  });

  it.each([
    [102, "Tree BFS (level-order)"],
    [15, "Two Pointers (opposite ends)"],
    [215, "Top K with a Heap"],
    [3, "Sliding Window (variable size)"],
    [739, "Monotonic Stack"],
    [141, "Fast and Slow Pointers"],
    [78, "Backtracking (choose, explore, undo)"],
    [198, "1-D DP (two states)"],
    [200, "DFS on a Tree or Grid"],
    [56, "Intervals (sort, then sweep)"],
    [875, "Binary Search (on the answer)"],
    [124, "DFS on a Tree or Grid"],
    [543, "DFS on a Tree or Grid"],
    [104, "DFS on a Tree or Grid"],
    [1448, "DFS on a Tree or Grid"],
    [199, "Tree BFS (level-order)"],
  ])("Problem details of #%i: %s first", (number, template) => {
    expect(run(problem(number)).first("template")).toBe(template);
  });

  it("a Pattern on a monotonic stack: the Stack Topic and its Template and Problems", () => {
    const { first, chips } = run({
      title: "Monotonic stack",
      text: "Keep a decreasing stack; pop while the current value is greater.",
    });
    expect(first("topic")).toBe(topicRef(TOPIC.stack).id);
    expect(first("template")).toBe("Monotonic Stack");
    expect(chips("problem")).toContain("problem:739");
  });
});
