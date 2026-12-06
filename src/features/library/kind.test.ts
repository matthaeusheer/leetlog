import { describe, expect, it } from "vitest";
import { compareItems } from "./kind";

describe("compareItems", () => {
  it("lists Templates before Patterns, each by title", () => {
    const items = [
      { kind: "pattern" as const, title: "A contiguous range with a rule means a sliding window" },
      { kind: "template" as const, title: "Sliding Window" },
      { kind: "template" as const, title: "Monotonic Deque" },
    ];
    expect([...items].sort(compareItems).map((item) => item.title)).toEqual([
      "Monotonic Deque",
      "Sliding Window",
      "A contiguous range with a rule means a sliding window",
    ]);
  });
});
