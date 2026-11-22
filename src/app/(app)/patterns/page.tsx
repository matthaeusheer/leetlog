import type { Metadata } from "next";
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
  return <PatternsList patterns={patterns} topics={topics} initialTopic={topic ?? null} />;
}
