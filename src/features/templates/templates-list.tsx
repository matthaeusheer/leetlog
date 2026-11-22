"use client";

import { KnowledgeList } from "@/features/knowledge/knowledge-list";
import type { Topic } from "@/lib/types";
import type { TemplateCardData } from "./queries";
import { TemplateCard } from "./template-card";

const topicIdsOf = (template: TemplateCardData) => (template.topic_id ? [template.topic_id] : []);
const searchText = (template: TemplateCardData) => ({
  title: template.name,
  others: [
    template.signals ?? "",
    template.data_structures ?? "",
    template.pitfalls ?? "",
    ...template.problems.map((problem) => problem.name),
  ],
});
const keyOf = (template: TemplateCardData) => template.id;

export function TemplatesList({
  templates,
  topics,
  initialTopic,
}: {
  templates: TemplateCardData[];
  topics: Topic[];
  initialTopic: string | null;
}) {
  return (
    <KnowledgeList
      items={templates}
      topics={topics}
      initialTopic={initialTopic}
      noun="templates"
      topicIdsOf={topicIdsOf}
      searchText={searchText}
      keyOf={keyOf}
      renderCard={(template) => (
        <TemplateCard
          template={template}
          topic={topics.find((topic) => topic.id === template.topic_id) ?? null}
        />
      )}
    />
  );
}
