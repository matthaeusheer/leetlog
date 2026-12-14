import { describe, expect, it } from "vitest";
import { linkSummary, problemSuggestInput, sameLinks } from "./problem-links";

describe("sameLinks", () => {
  const a = { kind: "template" as const, id: "1", title: "BFS" };
  const b = { kind: "pattern" as const, id: "2", title: "Two pointers" };

  it("holds for the same links, as new objects", () => {
    expect(sameLinks([a, b], [{ ...a }, { ...b }])).toBe(true);
  });

  it("fails when one was added, removed or is still being stored", () => {
    expect(sameLinks([a], [a, b])).toBe(false);
    expect(sameLinks([a, b], [b])).toBe(false);
    expect(sameLinks([a], [{ ...a, pending: true }])).toBe(false);
  });
});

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

describe("problemSuggestInput", () => {
  it("reads a new Problem, not saved yet, by its name and the reflection being typed", () => {
    const input = problemSuggestInput(
      { name: "Two Sum", leetcode_number: 1, topic_id: null },
      [{ reflection: "Hash map of complements" }, { reflection: null }],
      [link("template", "Hash map")],
    );
    expect(input).toEqual({
      kind: "problem",
      title: "Two Sum",
      text: "Hash map of complements",
      number: 1,
      topicIds: [],
      links: [{ kind: "template", id: "template-Hash map" }],
    });
  });
});
