import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { ImportDialog } from "@/features/knowledge/import-dialog";
import { NewEntryButton } from "@/features/knowledge/new-entry-button";
import { TopicFilter } from "@/features/knowledge/topic-filter";
import { loadTemplates } from "@/features/templates/queries";
import { loadTopics } from "@/features/tracker/queries";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Templates" };

/** First bullet lines of a Markdown list, as plain text. */
function firstBullets(markdown: string | null, count = 2) {
  return (markdown ?? "")
    .split("\n")
    .map((line) =>
      line
        .replace(/^\s*[-*]\s+/, "")
        .replace(/[`*]/g, "")
        .trim(),
    )
    .filter(Boolean)
    .slice(0, count);
}

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const { topic } = await searchParams;
  const { supabase } = await requireUser();
  const [templates, topics] = await Promise.all([loadTemplates(supabase), loadTopics(supabase)]);
  const topicMap = new Map(topics.map((item) => [item.id, item]));
  const visible = topic ? templates.filter((template) => template.topic_id === topic) : templates;
  const usedTopics = topics.filter((item) =>
    templates.some((template) => template.topic_id === item.id),
  );

  return (
    <PageColumn>
      <PageHeader
        title="Templates"
        description="Reusable code for recurring patterns, with signals, complexity and pitfalls."
        actions={
          <>
            <ImportDialog kind="templates" />
            <NewEntryButton kind="template" />
          </>
        }
      />
      <div className="flex items-center gap-2 pb-4">
        <Suspense>
          <TopicFilter
            options={usedTopics.map((item) => ({
              value: item.id,
              label: item.name,
              hue: item.hue,
            }))}
          />
        </Suspense>
        <span className="text-12 text-gray-11 tabular-nums">
          {visible.length} of {templates.length}
        </span>
      </div>
      {visible.length ? (
        <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {visible.map((template) => {
            const templateTopic = template.topic_id ? topicMap.get(template.topic_id) : null;
            return (
              <li key={template.id}>
                <Link
                  href={`/templates/${template.slug}`}
                  className="flex h-full flex-col gap-2 rounded-card border border-gray-6 p-4 transition-colors duration-150 ease-out hover:border-gray-8 hover:bg-gray-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-medium text-14">{template.name}</h2>
                    {templateTopic ? (
                      <Chip hue={templateTopic.hue}>{templateTopic.name}</Chip>
                    ) : null}
                  </div>
                  <ul className="flex flex-col gap-1 text-13 text-gray-11">
                    {firstBullets(template.signals).map((line) => (
                      <li key={line} className="truncate">
                        {line}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-auto pt-2 text-12 text-gray-10 tabular-nums">
                    {template.exampleCount} example{template.exampleCount === 1 ? "" : "s"} ·{" "}
                    {template.problemCount} problem{template.problemCount === 1 ? "" : "s"}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          icon={BookOpen}
          title={templates.length ? "No templates for this topic" : "No templates yet"}
          description={
            templates.length
              ? "Pick another topic or clear the filter."
              : "Create one, or paste Markdown in the Appendix A format."
          }
        />
      )}
    </PageColumn>
  );
}
