import { describe, expect, it } from "vitest";
import type { LinkedEntity } from "@/features/links/queries";
import { groupByTopic } from "@/lib/topic-groups";
import type { Pattern, Topic } from "@/lib/types";
import { type PatternEntry, patternTopicIds, topicLinks } from "./topics";

const topic = (id: string, name: string, position: number) =>
  ({ id, name, position, hue: null }) as unknown as Topic;
const topics = [topic("t1", "Recursion", 1), topic("t2", "Trees", 2), topic("t3", "Graphs", 3)];

const link = (kind: LinkedEntity["kind"], id: string): LinkedEntity => ({
  linkId: `l-${id}`,
  kind,
  id,
  title: id,
  createdAt: null,
});
const entry = (id: string, ...links: LinkedEntity[]): PatternEntry => ({
  id,
  pattern: { id, title: id } as unknown as Pattern,
  links,
});

describe("pattern topic badges and sections", () => {
  const entries = [
    entry("a", link("topic", "t3"), link("template", "x")),
    entry("b", link("topic", "t1"), link("topic", "t3")),
    entry("c", link("problem", "p")),
  ];
  const sections = groupByTopic(entries, topics, patternTopicIds);

  it("lists a pattern in a section for every Topic badge on its card", () => {
    for (const { pattern, links } of entries) {
      for (const badge of topicLinks(links)) {
        const section = sections.find((candidate) => candidate.key === badge.id);
        expect(section?.items.map((item) => item.pattern.id)).toContain(pattern.id);
      }
    }
  });

  it("never shows a Graphs badge without a Graphs section", () => {
    expect(sections.some((section) => section.topic?.name === "Graphs")).toBe(true);
  });

  it("puts a pattern without Topics in the last section", () => {
    expect(sections.at(-1)?.topic).toBeNull();
    expect(sections.at(-1)?.items.map((item) => item.pattern.id)).toEqual(["c"]);
  });
});
