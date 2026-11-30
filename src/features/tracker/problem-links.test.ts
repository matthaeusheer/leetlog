import { describe, expect, it } from "vitest";
import { linkSummary } from "./problem-links";

const link = (kind: "template" | "pattern" | "problem" | "topic", title: string) => ({
  kind,
  id: `${kind}-${title}`,
  title,
});

describe("linkSummary", () => {
  it("is empty without Template or Pattern links", () => {
    expect(linkSummary([link("problem", "Two Sum"), link("topic", "Graphs")])).toEqual({
      first: null,
      more: 0,
    });
  });

  it("shows a Template before any Pattern, then counts the rest", () => {
    const summary = linkSummary([
      link("pattern", "Shrink when invalid"),
      link("template", "Sliding window"),
      link("template", "BFS"),
      link("topic", "Arrays"),
    ]);
    expect(summary.first?.title).toBe("BFS");
    expect(summary.more).toBe(2);
  });

  it("shows the first Pattern by title when there is no Template", () => {
    const summary = linkSummary([link("pattern", "Two pointers"), link("pattern", "Monotonic")]);
    expect(summary).toEqual({ first: link("pattern", "Monotonic"), more: 1 });
  });
});
