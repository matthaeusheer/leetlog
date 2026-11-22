import { Lightbulb } from "lucide-react";
import type { Metadata } from "next";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ImportDialog } from "@/features/knowledge/import-dialog";
import { NewEntryButton } from "@/features/knowledge/new-entry-button";
import { PatternsList } from "@/features/patterns/patterns-list";
import { loadPatterns } from "@/features/patterns/queries";
import { loadTopics } from "@/features/tracker/queries";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Patterns" };

export default async function PatternsPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const { topic } = await searchParams;
  const { supabase } = await requireUser();
  const [patterns, topics] = await Promise.all([loadPatterns(supabase), loadTopics(supabase)]);
  return (
    <PageColumn className="max-w-none">
      <PageHeader
        title="Patterns"
        actions={
          patterns.length ? (
            <>
              <ImportDialog kind="patterns" />
              <NewEntryButton kind="pattern" />
            </>
          ) : null
        }
      />
      {patterns.length ? (
        <PatternsList patterns={patterns} topics={topics} initialTopic={topic ?? null} />
      ) : (
        <EmptyState
          icon={Lightbulb}
          title="No patterns yet"
          description="A pattern is a rule you learned the hard way, such as a language trap or an edge case, written down once so you stop repeating the mistake."
          action={
            <div className="flex flex-wrap items-center gap-2">
              <NewEntryButton kind="pattern" />
              <ImportDialog kind="patterns" />
            </div>
          }
        />
      )}
    </PageColumn>
  );
}
