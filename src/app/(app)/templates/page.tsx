import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ImportDialog } from "@/features/knowledge/import-dialog";
import { NewEntryButton } from "@/features/knowledge/new-entry-button";
import { TopicFilter } from "@/features/knowledge/topic-filter";
import { loadTemplateCards } from "@/features/templates/queries";
import { TemplateCard } from "@/features/templates/template-card";
import { loadTopics } from "@/features/tracker/queries";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Templates" };

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const { topic } = await searchParams;
  const { supabase } = await requireUser();
  const [templates, topics] = await Promise.all([
    loadTemplateCards(supabase),
    loadTopics(supabase),
  ]);
  const topicMap = new Map(topics.map((item) => [item.id, item]));
  const visible = topic ? templates.filter((template) => template.topic_id === topic) : templates;
  const usedTopics = topics.filter((item) =>
    templates.some((template) => template.topic_id === item.id),
  );
  // Group by topic order so related templates sit together.
  const ordered = [...visible].sort(
    (a, b) =>
      (topicMap.get(a.topic_id ?? "")?.position ?? 999) -
        (topicMap.get(b.topic_id ?? "")?.position ?? 999) || a.name.localeCompare(b.name),
  );

  return (
    <PageColumn className="max-w-none">
      <PageHeader
        title="Templates"
        actions={
          <>
            {usedTopics.length > 1 ? (
              <Suspense>
                <TopicFilter
                  options={usedTopics.map((item) => ({
                    value: item.id,
                    label: item.name,
                    tint: item.hue,
                  }))}
                />
              </Suspense>
            ) : null}
            {templates.length ? (
              <>
                <ImportDialog kind="templates" />
                <NewEntryButton kind="template" />
              </>
            ) : null}
          </>
        }
      />
      {ordered.length ? (
        <div className="gap-4 lg:columns-2 2xl:columns-3">
          {ordered.map((template) => (
            <TemplateCard
              key={template.id}
              template={template}
              topic={template.topic_id ? (topicMap.get(template.topic_id) ?? null) : null}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={BookOpen}
          title={templates.length ? "No templates for this topic" : "No templates yet"}
          description={
            templates.length
              ? undefined
              : "A template is a reusable code skeleton for a kind of problem, such as BFS or sliding window, with the signals that tell you when to reach for it."
          }
          action={
            templates.length ? undefined : (
              <div className="flex flex-wrap items-center gap-2">
                <NewEntryButton kind="template" />
                <ImportDialog kind="templates" />
              </div>
            )
          }
        />
      )}
    </PageColumn>
  );
}
