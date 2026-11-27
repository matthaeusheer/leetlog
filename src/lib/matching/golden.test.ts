import { describe, expect, it } from "vitest";
import { everything, topicRef } from "./golden-fixture";
import { TOPIC } from "./lexicon";
import { type MatchKind, type MatchQuery, rankMatches } from "./rank";

type Case = {
  name: string;
  query: MatchQuery;
  /** Ids that must be in the top 3 of their kind. */
  expect: Partial<Record<MatchKind, string[]>>;
  /** Ids that must be first of their kind. */
  first?: string[];
};

const topic = (name: string) => topicRef(name).id;

const CASES: Case[] = [
  {
    name: "a Pattern on tree recursion order",
    query: {
      title: "Tree recursion order",
      text: "Pre-order when the parent decides for its children, post-order when a node needs its children's results, in-order for a BST in sorted order.",
    },
    expect: { topic: [topic(TOPIC.trees)], template: ["tpl-tree-dfs"], pattern: ["pat-bottom-up"] },
    first: [topic(TOPIC.trees), "tpl-tree-dfs"],
  },
  {
    name: "only the title: recursion order",
    query: { title: "Recursion order" },
    expect: { topic: [topic(TOPIC.trees)], template: ["tpl-tree-dfs"] },
  },
  {
    name: "a typo: preorder travesal",
    query: { title: "preorder travesal" },
    expect: { topic: [topic(TOPIC.trees)], template: ["tpl-tree-dfs"] },
  },
  {
    name: "Two Sum complement",
    query: { title: "Two Sum complement", text: "Look up target - x before inserting x." },
    expect: { topic: [topic(TOPIC.arrays)], template: ["tpl-hash-lookup"], problem: ["p-1"] },
    first: ["tpl-hash-lookup", "p-1"],
  },
  {
    name: "kth largest",
    query: { title: "Kth largest element", text: "Keep only k elements around." },
    expect: { topic: [topic(TOPIC.heap)], template: ["tpl-heap-topk"], problem: ["p-215"] },
    first: [topic(TOPIC.heap), "tpl-heap-topk"],
  },
  {
    name: "longest substring without repeating",
    query: { title: "Longest substring without repeating characters" },
    expect: { topic: [topic(TOPIC.window)], template: ["tpl-window"], problem: ["p-3"] },
    first: [topic(TOPIC.window), "tpl-window", "p-3"],
  },
  {
    name: "course schedule",
    query: { title: "Course schedule", text: "Can all courses be finished given prerequisites?" },
    expect: { topic: [topic(TOPIC.graphs)], template: ["tpl-topo"], problem: ["p-207"] },
    first: ["tpl-topo"],
  },
  {
    name: "next greater element",
    query: {
      title: "Next greater element",
      text: "For each value find the first larger one to its right.",
    },
    expect: { topic: [topic(TOPIC.stack)], template: ["tpl-mono-stack"], problem: ["p-739"] },
    first: [topic(TOPIC.stack), "tpl-mono-stack"],
  },
  {
    name: "binary search on the answer",
    query: {
      title: "Minimize the maximum",
      text: "Binary search on the answer with a feasibility check.",
    },
    expect: { topic: [topic(TOPIC.binarySearch)], template: ["tpl-bs-answer"], problem: ["p-875"] },
    first: ["tpl-bs-answer"],
  },
  {
    name: "cycle in a linked list",
    query: { title: "Detect a cycle in a linked list", text: "Tortoise and hare." },
    expect: { topic: [topic(TOPIC.linkedList)], template: ["tpl-fast-slow"], problem: ["p-141"] },
    first: [topic(TOPIC.linkedList), "tpl-fast-slow"],
  },
  {
    name: "overlapping meetings",
    query: {
      title: "Merge overlapping meetings",
      text: "Meeting rooms: do any two meetings overlap?",
    },
    expect: {
      topic: [topic(TOPIC.intervals)],
      template: ["tpl-intervals"],
      pattern: ["pat-sort-intervals"],
    },
    first: [topic(TOPIC.intervals)],
  },
  {
    name: "generate all subsets",
    query: { title: "Generate all subsets", text: "Include or skip each element." },
    expect: {
      topic: [topic(TOPIC.backtracking)],
      template: ["tpl-backtracking"],
      problem: ["p-78"],
    },
    first: [topic(TOPIC.backtracking), "tpl-backtracking"],
  },
  {
    name: "climbing stairs with a memo",
    query: {
      title: "Cache the recursion",
      text: "Climbing stairs recomputes the same subproblems; memoize them.",
    },
    expect: { topic: [topic(TOPIC.dp1)], template: ["tpl-memo"], problem: ["p-70"] },
    first: ["tpl-memo"],
  },
  {
    name: "flood fill islands",
    query: { title: "Count islands", text: "Flood fill each unvisited land cell in a grid." },
    expect: { topic: [topic(TOPIC.graphs)], template: ["tpl-grid"], problem: ["p-200"] },
    first: [topic(TOPIC.graphs), "tpl-grid", "p-200"],
  },
  {
    name: "weighted shortest path",
    query: { title: "Shortest path in a weighted graph", text: "Non-negative edge weights." },
    expect: {
      topic: [topic(TOPIC.advancedGraphs)],
      template: ["tpl-dijkstra"],
      problem: ["p-743"],
    },
    first: ["tpl-dijkstra"],
  },
  {
    name: "redundant connection",
    query: { title: "The edge that closes a cycle", text: "Disjoint set union over the edges." },
    expect: { template: ["tpl-union-find"], problem: ["p-684"] },
    first: ["tpl-union-find"],
  },
  {
    name: "word prefixes",
    query: { title: "Autocomplete by prefix", text: "Many words, many startsWith queries." },
    expect: { topic: [topic(TOPIC.tries)], template: ["tpl-trie"], problem: ["p-208"] },
    first: [topic(TOPIC.tries), "tpl-trie"],
  },
  {
    name: "xor single number",
    query: { title: "XOR to find the single number" },
    expect: { topic: [topic(TOPIC.bits)], template: ["tpl-bits"], problem: ["p-136"] },
    first: [topic(TOPIC.bits), "tpl-bits", "p-136"],
  },
  {
    name: "a custom Topic: Python closures",
    query: { title: "Closures and nonlocal in Python", text: "Rebinding a captured variable." },
    expect: { topic: [topic("Python")], pattern: ["pat-nonlocal"] },
    first: [topic("Python")],
  },
  {
    name: "Problem details: Binary Tree Level Order Traversal",
    query: {
      title: "Binary Tree Level Order Traversal",
      number: 102,
      topics: [topicRef(TOPIC.trees)],
      text: "Reflection: forgot to snapshot len(queue) before the inner loop.",
    },
    expect: { template: ["tpl-tree-bfs"], pattern: ["pat-bfs-levels"] },
    first: ["tpl-tree-bfs", "pat-bfs-levels"],
  },
  {
    name: "Problem details: Top K Frequent Elements (its Topic is Arrays & Hashing)",
    query: { title: "Top K Frequent Elements", number: 347, topics: [topicRef(TOPIC.arrays)] },
    expect: { topic: [topic(TOPIC.heap)], template: ["tpl-heap-topk"] },
    first: [topic(TOPIC.heap)],
  },
  {
    name: "Problem details: a Problem with no Topic, known by its number",
    query: { title: "Course Schedule", number: 207 },
    expect: { topic: [topic(TOPIC.graphs)], template: ["tpl-topo"] },
  },
  {
    name: "a Template: Tree DFS finds its Problems and Patterns",
    query: {
      title: "Tree DFS (recursive)",
      topics: [topicRef(TOPIC.trees)],
      text: "Signals: answer per node from its subtrees; depth, diameter.",
      self: { kind: "template", id: "tpl-tree-dfs" },
    },
    expect: { pattern: ["pat-bottom-up"], problem: ["p-104", "p-543"] },
  },
];

describe("golden set", () => {
  const results = CASES.map((entry) => ({ entry, ranked: rankMatches(entry.query, everything) }));

  // The must-haves: what has to come first. The top-3 expectations are graded together below.
  it.each(results)("$entry.name", ({ entry, ranked }) => {
    for (const id of entry.first ?? []) {
      const kind = Object.entries(entry.expect).find(([, ids]) =>
        ids?.includes(id),
      )?.[0] as MatchKind;
      expect(ranked[kind][0]?.id, `first ${kind} of "${entry.query.title}"`).toBe(id);
    }
  });

  /**
   * Precision@3 per case and kind, against its expected (relevant) ids: relevant ones in the top 3
   * over min(3, relevant), averaged. Few relevant items per kind, so dividing by 3 would cap it.
   */
  it("has a mean precision@3 of at least 0.9", () => {
    const scores = results.flatMap(({ entry, ranked }) =>
      (Object.entries(entry.expect) as [MatchKind, string[]][]).map(([kind, ids]) => {
        const top = new Set(ranked[kind].slice(0, 3).map((match) => match.id));
        return ids.filter((id) => top.has(id)).length / Math.min(3, ids.length);
      }),
    );
    expect(CASES.length).toBeGreaterThanOrEqual(15);
    expect(scores.reduce((sum, score) => sum + score, 0) / scores.length).toBeGreaterThanOrEqual(
      0.9,
    );
  });

  it("is deterministic", () => {
    const { query } = CASES[0];
    expect(rankMatches(query, everything)).toEqual(rankMatches(query, [...everything].reverse()));
  });
});
