import type { Metadata } from "next";
import { loadTemplates } from "@/features/templates/queries";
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
  const [templates, topics] = await Promise.all([loadTemplates(supabase), loadTopics(supabase)]);
  return <TemplatesList templates={templates} topics={topics} initialTopic={topic ?? null} />;
}
