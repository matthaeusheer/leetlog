import { describe, expect, it } from "vitest";
import { buildGraph } from "./build";
import { isGraphEmpty } from "./empty";

const topics = [{ id: "t1", name: "Arrays", hue: null, created_at: "2026-01-01T00:00:00Z" }];
const base = {
  topics,
  problems: [],
  firstAttempt: new Map<string, string>(),
  solved: new Set<string>(),
  templates: [],
  patterns: [],
  links: [],
};

describe("isGraphEmpty", () => {
  it("ignores the seeded Topic nodes", () => {
    const graph = buildGraph(base);
    expect(graph.nodes.length).toBeGreaterThan(0);
    expect(isGraphEmpty(graph)).toBe(true);
  });

  it("stays empty for a Problem that was never attempted", () => {
    const graph = buildGraph({
      ...base,
      problems: [{ id: "p1", name: "Two Sum", topic_id: "t1", created_at: "2026-01-02T00:00:00Z" }],
    });
    expect(isGraphEmpty(graph)).toBe(true);
  });

  it("is false once a Problem has an Attempt", () => {
    const graph = buildGraph({
      ...base,
      firstAttempt: new Map([["p1", "2026-01-03"]]),
      problems: [{ id: "p1", name: "Two Sum", topic_id: "t1", created_at: "2026-01-02T00:00:00Z" }],
    });
    expect(isGraphEmpty(graph)).toBe(false);
  });

  it("is false once a Template exists", () => {
    const graph = buildGraph({
      ...base,
      templates: [
        { id: "x1", name: "BFS", slug: "bfs", topic_id: null, created_at: "2026-01-02T00:00:00Z" },
      ],
    });
    expect(isGraphEmpty(graph)).toBe(false);
  });
});
