import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ImportDialog } from "@/features/knowledge/import-dialog";
import { NewEntryButton } from "@/features/knowledge/new-entry-button";
import { loadTemplateCards } from "@/features/templates/queries";
import { TemplatesList } from "@/features/templates/templates-list";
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
  return (
    <PageColumn className="max-w-none">
      <PageHeader
        title="Templates"
        actions={
          templates.length ? (
            <>
              <ImportDialog kind="templates" />
              <NewEntryButton kind="template" />
            </>
          ) : null
        }
      />
      {templates.length ? (
        <TemplatesList templates={templates} topics={topics} initialTopic={topic ?? null} />
      ) : (
        <EmptyState
          icon={BookOpen}
          title="No templates yet"
          description="A template is a reusable code skeleton for a kind of problem, such as BFS or sliding window, with the signals that tell you when to reach for it."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <NewEntryButton kind="template" />
              <ImportDialog kind="templates" />
            </div>
          }
        />
      )}
    </PageColumn>
  );
}
