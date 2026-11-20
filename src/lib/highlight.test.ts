import { describe, expect, it } from "vitest";
import { highlightSegments } from "./highlight";

describe("highlightSegments", () => {
  it("marks words starting with a query token, inside punctuation", () => {
    const segments = highlightSegments("node = queue.popleft()", "pople");
    expect(segments.filter((segment) => segment.match).map((segment) => segment.text)).toEqual([
      "popleft",
    ]);
  });

  it("strips the RPC's ⟦ ⟧ markers and matches case-insensitively", () => {
    const segments = highlightSegments("Use ⟦nonlocal⟧ for Nonlocal state", "nonloc");
    expect(segments.map((segment) => segment.text).join("")).toBe(
      "Use nonlocal for Nonlocal state",
    );
    expect(segments.filter((segment) => segment.match)).toHaveLength(2);
  });

  it("does not match in the middle of words", () => {
    expect(highlightSegments("unhashable hash", "hash").filter((s) => s.match)).toHaveLength(1);
  });
});
