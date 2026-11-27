import { describe, expect, it } from "vitest";
import { canonicalTopic, conceptHits, conceptVector, topicNode } from "./concepts";
import { CONCEPTS, TOPIC, TOPIC_ALIASES } from "./lexicon";

const top = (vector: Map<string, number>, n: number) =>
  [...vector.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([id]) => id);

describe("conceptHits", () => {
  it("folds hyphens, spaces and joined spellings", () => {
    for (const text of ["pre-order", "pre order", "preorder", "Preorder traversals"]) {
      expect(conceptHits(text).has("preorder")).toBe(true);
    }
  });

  it("does not read the phrase 'in order to' as in-order", () => {
    expect(conceptHits("sort in order to merge").has("inorder")).toBe(false);
    expect(conceptHits("an in-order walk").has("inorder")).toBe(true);
  });

  it("prefers the longest phrase: a binary search tree is not binary search", () => {
    const hits = conceptHits("validate a binary search tree");
    expect(hits.has("bst")).toBe(true);
    expect(hits.has("binary-search")).toBe(false);
  });

  it("weighs a weak alias lower than a real name", () => {
    const hits = conceptHits("tree and binary tree");
    expect(hits.get("binary-tree")).toBeGreaterThan(conceptHits("tree").get("binary-tree") ?? 0);
  });

  it("matches phrases with stop words inside", () => {
    expect(conceptHits("Use divide and conquer").has("divide-conquer")).toBe(true);
    expect(conceptHits("binary search on the answer").has("binary-search-answer")).toBe(true);
  });
});

describe("conceptVector", () => {
  it("spreads one hop: recursion order reaches DFS and the Trees Topic", () => {
    const vector = conceptVector([{ text: "Tree recursion order", weight: 2 }]);
    expect(vector.get("tree-traversal")).toBeGreaterThan(0);
    expect(vector.get("dfs")).toBeGreaterThan(0);
    expect(vector.get(topicNode(TOPIC.trees))).toBeGreaterThan(0);
    // Spread activation is weaker than a direct hit.
    expect(vector.get("dfs") ?? 0).toBeLessThan(vector.get("tree-traversal") ?? 0);
  });

  it("does not spread a second hop", () => {
    // kth largest → top-k → heap; heap → shortest-path would be a second hop.
    const vector = conceptVector([{ text: "kth largest", weight: 1 }]);
    expect(vector.get("heap")).toBeGreaterThan(0);
    expect(vector.has("shortest-path")).toBe(false);
  });

  it("puts the direct concepts on top", () => {
    const vector = conceptVector([{ text: "course schedule with indegree", weight: 1 }]);
    expect(top(vector, 1)).toEqual(["topological-sort"]);
  });

  it("adds the item's own Topics as nodes", () => {
    const vector = conceptVector([], [topicNode(TOPIC.graphs)]);
    expect(vector.get(topicNode(TOPIC.graphs))).toBe(1);
  });
});

describe("canonicalTopic", () => {
  it("maps NeetCode Topic names, renamed ones and custom ones", () => {
    expect(canonicalTopic("Heap / Prio Queue")).toBe(TOPIC.heap);
    expect(canonicalTopic("Heap / Priority Queue")).toBe(TOPIC.heap);
    expect(canonicalTopic("trees")).toBe(TOPIC.trees);
    expect(canonicalTopic("1D DP")).toBe(TOPIC.dp1);
    expect(canonicalTopic("Python")).toBeNull();
  });
});

describe("lexicon", () => {
  it("has unique ids, known related concepts and known Topics", () => {
    const ids = new Set(CONCEPTS.map((concept) => concept.id));
    expect(ids.size).toBe(CONCEPTS.length);
    const topics = new Set(Object.values(TOPIC));
    for (const concept of CONCEPTS) {
      for (const related of concept.related ?? []) expect(ids, related).toContain(related);
      for (const topic of concept.topics ?? []) expect(topics).toContain(topic);
    }
    expect(Object.keys(TOPIC_ALIASES).sort()).toEqual([...topics].sort());
    expect(CONCEPTS.length).toBeGreaterThanOrEqual(60);
  });
});
