import { describe, expect, it } from "vitest";
import { buildGraph, visibleAt } from "./build";

const t = (day: string) => `2026-11-${day}T08:00:00Z`;

describe("graph", () => {
  const graph = buildGraph({
    topics: [{ id: "t1", name: "Trees", hue: 150, created_at: t("01") }],
    problems: [
      { id: "p1", name: "Max Depth", topic_id: "t1", created_at: t("10") },
      { id: "p2", name: "Unattempted", topic_id: "t1", created_at: t("01") },
    ],
    firstAttempt: new Map([["p1", "2026-11-05"]]),
    templates: [
      { id: "tp1", name: "Tree DFS", slug: "tree-dfs", topic_id: "t1", created_at: t("03") },
    ],
    patterns: [{ id: "pt1", title: "Helper", created_at: t("08") }],
    links: [
      { a_kind: "pattern", a_id: "pt1", b_kind: "template", b_id: "tp1", created_at: t("09") },
    ],
  });

  it("skips unattempted, unlinked problems and adds implicit topic edges", () => {
    expect(graph.nodes.map((node) => node.key)).not.toContain("problem:p2");
    expect(graph.edges.filter((edge) => edge.implicit)).toHaveLength(2);
  });

  it("dates a problem by its first attempt", () => {
    const problem = graph.nodes.find((node) => node.key === "problem:p1");
    expect(new Date(problem?.time ?? 0).toISOString().slice(0, 10)).toBe("2026-11-05");
  });

  it("has topics from the start", () => {
    const topic = graph.nodes.find((node) => node.kind === "topic");
    expect(topic?.time).toBe(Math.min(...graph.nodes.map((node) => node.time)));
  });

  it("dates knowledge by the earliest linked attempt and skips unattempted problems", () => {
    const linkedGraph = buildGraph({
      topics: [{ id: "t1", name: "Trees", hue: 150, created_at: t("20") }],
      problems: [
        { id: "p1", name: "Max Depth", topic_id: "t1", created_at: t("20") },
        { id: "p2", name: "Unattempted", topic_id: "t1", created_at: t("20") },
      ],
      firstAttempt: new Map([["p1", "2026-11-05"]]),
      templates: [
        { id: "tp1", name: "Tree DFS", slug: "tree-dfs", topic_id: "t1", created_at: t("20") },
      ],
      patterns: [{ id: "pt1", title: "Helper", created_at: t("20") }],
      links: [
        { a_kind: "problem", a_id: "p1", b_kind: "template", b_id: "tp1", created_at: t("20") },
        { a_kind: "pattern", a_id: "pt1", b_kind: "template", b_id: "tp1", created_at: t("20") },
        { a_kind: "problem", a_id: "p2", b_kind: "template", b_id: "tp1", created_at: t("20") },
      ],
    });
    const day = (key: string) =>
      new Date(linkedGraph.nodes.find((node) => node.key === key)?.time ?? 0)
        .toISOString()
        .slice(0, 10);
    expect(day("template:tp1")).toBe("2026-11-05");
    expect(day("pattern:pt1")).toBe("2026-11-05");
    expect(linkedGraph.nodes.some((node) => node.key === "problem:p2")).toBe(false);
    expect(day("topic:t1")).toBe("2026-11-05");
  });

  it("replays growth: edges appear only once both ends exist", () => {
    const early = visibleAt(graph, new Date(t("04")).getTime());
    expect(early.nodes.has("topic:t1")).toBe(true);
    expect(early.nodes.has("problem:p1")).toBe(false);
    const later = visibleAt(graph, new Date(t("09")).getTime());
    expect(later.edges.length).toBeGreaterThan(0);
    expect(
      later.edges.every((edge) => later.nodes.has(edge.source) && later.nodes.has(edge.target)),
    ).toBe(true);
  });
});
