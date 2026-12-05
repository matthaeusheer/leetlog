"use client";

import { Lightbulb } from "lucide-react";
import { KnowledgeList } from "@/features/knowledge/knowledge-list";
import type { Topic } from "@/lib/types";
import { PatternCard } from "./pattern-card";
import { PatternEditor } from "./pattern-editor";
import { type PatternEntry, patternTopicIds } from "./topics";

const versionOf = ({ pattern }: PatternEntry) => pattern.updated_at;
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

export function PatternsList({
  patterns,
  topics,
  initialTopic,
  initialSections,
}: {
  patterns: PatternEntry[];
  topics: Topic[];
  initialTopic: string | null;
  initialSections: string | undefined;
}) {
  return (
    <KnowledgeList
      items={patterns}
      topics={topics}
      initialTopic={initialTopic}
      initialSections={initialSections}
      kind="pattern"
      title="Patterns"
      empty={{
        icon: Lightbulb,
        description:
          "A pattern is a rule you learned the hard way, such as a language trap or an edge case, written down once so you stop repeating the mistake.",
      }}
      topicIdsOf={patternTopicIds}
      versionOf={versionOf}
      searchText={searchText}
      renderCard={({ pattern, links }, onOpen) => (
        <PatternCard pattern={pattern} links={links} onOpen={onOpen} />
      )}
      renderEditor={(props) => <PatternEditor {...props} topics={topics} />}
    />
  );
}
