import type { Metadata } from "next";
import { cookies } from "next/headers";
import { PatternsList } from "@/features/patterns/patterns-list";
import { loadPatterns } from "@/features/patterns/queries";
import { loadTopics } from "@/features/tracker/queries";
import { sectionCollapseCookieName } from "@/lib/section-collapse";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Patterns" };

export default async function PatternsPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const { topic } = await searchParams;
  const { supabase } = await requireUser();
  const sections = (await cookies()).get(sectionCollapseCookieName("patterns"))?.value;
  const [patterns, topics] = await Promise.all([loadPatterns(supabase), loadTopics(supabase)]);
  return (
    <PatternsList
      patterns={patterns}
      topics={topics}
      initialTopic={topic ?? null}
      initialSections={sections}
    />
  );
}
