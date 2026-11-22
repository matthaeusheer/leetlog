"use client";

import { KnowledgeList } from "@/features/knowledge/knowledge-list";
import type { Topic } from "@/lib/types";
import { PatternCard } from "./pattern-card";
import { type PatternEntry, patternTopicIds } from "./topics";

const searchText = ({ pattern, links }: PatternEntry) => ({
  title: pattern.title,
  others: [
    pattern.rule,
    pattern.why ?? "",
    pattern.example ?? "",
    pattern.trap ?? "",
    ...links.filter((link) => link.kind !== "topic").map((link) => link.title),
  ],
});
const keyOf = ({ pattern }: PatternEntry) => pattern.id;

export function PatternsList({
  patterns,
  topics,
  initialTopic,
}: {
  patterns: PatternEntry[];
  topics: Topic[];
  initialTopic: string | null;
}) {
  return (
    <KnowledgeList
      items={patterns}
      topics={topics}
      initialTopic={initialTopic}
      noun="patterns"
      topicIdsOf={patternTopicIds}
      searchText={searchText}
      keyOf={keyOf}
      renderCard={({ pattern, links }) => <PatternCard pattern={pattern} links={links} />}
    />
  );
}
