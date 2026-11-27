"use client";

import { BookOpen } from "lucide-react";
import { KnowledgeList } from "@/features/knowledge/knowledge-list";
import type { Topic } from "@/lib/types";
import type { TemplateEntry } from "./queries";
import { TemplateCard } from "./template-card";
import { TemplateEditor } from "./template-editor";

const topicIdsOf = (template: TemplateEntry) => (template.topic_id ? [template.topic_id] : []);
const versionOf = (template: TemplateEntry) => template.updated_at;
const searchText = (template: TemplateEntry) => ({
  title: template.name,
  others: [
    template.signals ?? "",
    template.data_structures ?? "",
    template.pitfalls ?? "",
    ...template.links.map((link) => link.title),
  ],
});

export function TemplatesList({
  templates,
  topics,
  initialTopic,
  initialSections,
}: {
  templates: TemplateEntry[];
  topics: Topic[];
  initialTopic: string | null;
  initialSections: string | undefined;
}) {
  return (
    <KnowledgeList
      items={templates}
      topics={topics}
      initialTopic={initialTopic}
      initialSections={initialSections}
      kind="template"
      title="Templates"
      empty={{
        icon: BookOpen,
        description:
          "A template is a reusable code skeleton for a kind of problem, such as BFS or sliding window, with the signals that tell you when to reach for it.",
      }}
      topicIdsOf={topicIdsOf}
      versionOf={versionOf}
      searchText={searchText}
      renderCard={(template, onOpen) => (
        <TemplateCard
          template={template}
          topic={topics.find((topic) => topic.id === template.topic_id) ?? null}
          onOpen={onOpen}
        />
      )}
      renderEditor={(props) => <TemplateEditor {...props} topics={topics} />}
    />
  );
}
