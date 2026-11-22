import { describe, expect, it } from "vitest";
import { groupByTopic, NO_TOPIC_KEY } from "./topic-groups";
import type { Topic } from "./types";

const topic = (id: string, name: string, position: number) =>
  ({ id, name, position, hue: null }) as unknown as Topic;
const topics = [
  topic("t1", "Arrays & Hashing", 1),
  topic("t2", "Trees", 7),
  topic("t3", "Graphs", 11),
];

type Item = { id: string; topicIds: string[] };
const item = (id: string, ...topicIds: string[]): Item => ({ id, topicIds });
const topicIdsOf = (entry: Item) => entry.topicIds;

describe("groupByTopic", () => {
  it("orders sections by topic order and skips empty topics", () => {
    const sections = groupByTopic([item("a", "t3"), item("b", "t1")], topics, topicIdsOf);
    expect(sections.map((section) => section.key)).toEqual(["t1", "t3"]);
  });

  it("puts an item with several topics in each of their sections", () => {
    const sections = groupByTopic([item("a", "t2", "t3")], topics, topicIdsOf);
    expect(sections.map((section) => section.items.map((entry) => entry.id))).toEqual([
      ["a"],
      ["a"],
    ]);
  });

  it("puts items without a known topic last", () => {
    const sections = groupByTopic(
      [item("a"), item("b", "gone"), item("c", "t1")],
      topics,
      topicIdsOf,
    );
    expect(sections.map((section) => section.key)).toEqual(["t1", NO_TOPIC_KEY]);
    expect(sections[1].items.map((entry) => entry.id)).toEqual(["a", "b"]);
  });

  it("gives every topic badge a section that holds the item", () => {
    const items = [item("a", "t1", "t3"), item("b", "t2"), item("c", "t3", "t2", "t1"), item("d")];
    const sections = groupByTopic(items, topics, topicIdsOf);
    for (const entry of items) {
      for (const id of entry.topicIds) {
        const section = sections.find((candidate) => candidate.key === id);
        expect(section?.items).toContain(entry);
      }
    }
  });
});
