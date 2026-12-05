import { describe, expect, it } from "vitest";
import { topicOptions } from "./topic-options";

const topics = [
  { id: "t-arrays", name: "Arrays", hue: 1 },
  { id: "t-graphs", name: "Graphs", hue: 2 },
  { id: "t-python", name: "Python", hue: null },
] as const;

describe("topicOptions", () => {
  it("offers every topic in topic order, with its name and tint, used or not", () => {
    expect(topicOptions(topics)).toEqual([
      { value: "t-arrays", label: "Arrays", tint: 1 },
      { value: "t-graphs", label: "Graphs", tint: 2 },
      { value: "t-python", label: "Python", tint: null },
    ]);
  });

  it("offers nothing without topics", () => {
    expect(topicOptions([])).toEqual([]);
  });
});
