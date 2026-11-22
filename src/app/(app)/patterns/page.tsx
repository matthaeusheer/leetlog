import { Lightbulb } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { ImportDialog } from "@/features/knowledge/import-dialog";
import { NewEntryButton } from "@/features/knowledge/new-entry-button";
import { TopicFilter } from "@/features/knowledge/topic-filter";
import { PatternCard } from "@/features/patterns/pattern-card";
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
  const hasTopic = (links: { kind: string; id: string }[], id: string) =>
    links.some((link) => link.kind === "topic" && link.id === id);
  const visible = topic ? patterns.filter(({ links }) => hasTopic(links, topic)) : patterns;
  const usedTopics = topics.filter((item) =>
    patterns.some(({ links }) => hasTopic(links, item.id)),
  );

  // Group by section, keeping first-seen order.
  const sections = new Map<string, typeof visible>();
  for (const entry of visible) {
    const key = entry.pattern.section ?? "Other";
    sections.set(key, [...(sections.get(key) ?? []), entry]);
  }

  return (
    <PageColumn className="max-w-none">
      <PageHeader
        title="Patterns"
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
            {patterns.length ? (
              <>
                <ImportDialog kind="patterns" />
                <NewEntryButton kind="pattern" />
              </>
            ) : null}
          </>
        }
      />
      {visible.length ? (
        <div className="flex flex-col gap-8">
          {[...sections.entries()].map(([section, entries]) => (
            <section key={section} className="flex flex-col gap-3">
              <h2 className="font-medium text-12 text-gray-11">{section}</h2>
              <div className="gap-4 lg:columns-2 2xl:columns-3">
                {entries.map(({ pattern, links }) => (
                  <PatternCard key={pattern.id} pattern={pattern} links={links} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Lightbulb}
          title={patterns.length ? "No patterns for this topic" : "No patterns yet"}
          description={
            patterns.length
              ? undefined
              : "A pattern is a rule you learned the hard way, such as a language trap or an edge case, written down once so you stop repeating the mistake."
          }
          action={
            patterns.length ? undefined : (
              <div className="flex flex-wrap items-center gap-2">
                <NewEntryButton kind="pattern" />
                <ImportDialog kind="patterns" />
              </div>
            )
          }
        />
      )}
    </PageColumn>
  );
}
