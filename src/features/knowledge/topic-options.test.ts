import { describe, expect, it } from "vitest";
import { topicFilterOptions } from "./topic-options";

const topics = [
  { id: "t-arrays", name: "Arrays", hue: 1 },
  { id: "t-graphs", name: "Graphs", hue: 2 },
  { id: "t-heaps", name: "Heaps", hue: 3 },
] as const;
const items = [{ topics: ["t-arrays"] }, { topics: ["t-heaps", "t-arrays"] }];
const topicIdsOf = (item: { topics: readonly string[] }) => [...item.topics];

describe("topicFilterOptions", () => {
  it("offers the topics that have items, in topic order, with their names", () => {
    expect(topicFilterOptions(topics, items, topicIdsOf, [])).toEqual([
      { value: "t-arrays", label: "Arrays", tint: 1 },
      { value: "t-heaps", label: "Heaps", tint: 3 },
    ]);
  });

  it("keeps a selected topic without items, so its chip shows the name (a link from the graph)", () => {
    expect(
      topicFilterOptions(topics, items, topicIdsOf, ["t-graphs"]).map((option) => option.label),
    ).toEqual(["Arrays", "Graphs", "Heaps"]);
  });

  it("ignores a selected id that is no topic", () => {
    expect(topicFilterOptions(topics, [], topicIdsOf, ["gone"])).toEqual([]);
  });
});
