import { describe, expect, it } from "vitest";
import type { GraphNode } from "./build";
import { graphMatches } from "./filter";

const node = (kind: GraphNode["kind"], id: string, title: string, topics: string[]): GraphNode => ({
  key: `${kind}:${id}`,
  kind,
  id,
  title,
  href: `/${kind}/${id}`,
  hue: null,
  time: 0,
  topics,
});

const nodes = [
  node("topic", "trees", "Trees", ["trees"]),
  node("topic", "heap", "Heap", ["heap"]),
  node("problem", "p1", "Max Depth", ["trees"]),
  node("template", "t1", "Tree DFS", ["trees"]),
  node("pattern", "x1", "Top K", ["heap"]),
];

describe("graphMatches", () => {
  it("keeps only the chosen kinds inside the topic ring", () => {
    const matches = graphMatches(nodes, { query: "", topics: [], kinds: ["template", "pattern"] });
    expect([...matches]).toEqual(["topic:trees", "topic:heap", "template:t1", "pattern:x1"]);
  });

  it("keeps everything without a filter", () => {
    expect(graphMatches(nodes, { query: "", topics: [], kinds: [] }).size).toBe(5);
  });

  it("keeps the topic ring while searching", () => {
    const matches = graphMatches(nodes, { query: "depth", topics: [], kinds: [] });
    expect([...matches]).toEqual(["topic:trees", "topic:heap", "problem:p1"]);
  });

  it("keeps a chosen topic and its members, combined with Kind", () => {
    const matches = graphMatches(nodes, { query: "", topics: ["trees"], kinds: ["problem"] });
    expect([...matches]).toEqual(["topic:trees", "problem:p1"]);
  });
});
