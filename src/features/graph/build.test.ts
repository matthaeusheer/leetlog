import { describe, expect, it } from "vitest";
import { buildGraph, visibleAt } from "./build";

const t = (day: string) => `2026-11-${day}T08:00:00Z`;

describe("graph", () => {
  const graph = buildGraph({
    topics: [{ id: "t1", name: "Trees", hue: "violet", created_at: t("01") }],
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

  it("replays growth: edges appear only once both ends exist", () => {
    expect(visibleAt(graph, new Date(t("04")).getTime()).nodes.size).toBe(2);
    const mid = visibleAt(graph, new Date(t("08")).getTime());
    expect(mid.nodes.size).toBe(4);
    expect(mid.edges.some((edge) => !edge.implicit)).toBe(false);
    expect(visibleAt(graph, new Date(t("09")).getTime()).edges).toHaveLength(3);
  });
});
