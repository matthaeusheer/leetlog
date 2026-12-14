import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageColumn, PageHeader } from "@/components/shell/page-header";
import { AssessmentCard } from "@/features/assessment/assessment-card";
import { GoalStatement } from "@/features/assessment/goal-statement";
import { loadAssessmentCard } from "@/features/assessment/queries";
import { loadTopics } from "@/features/tracker/queries";
import { requireUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Goal" };

export default async function GoalPage() {
  const { supabase } = await requireUser();
  const [assessment, topics] = await Promise.all([
    loadAssessmentCard(supabase),
    loadTopics(supabase),
  ]);
  if (!assessment) notFound();
  const hues = new Map(topics.map((topic) => [topic.name, topic.hue]));
  return (
    <PageColumn>
      <PageHeader title="Goal" />
      <div className="flex flex-col gap-4">
        <GoalStatement goal={assessment.goal} />
        <AssessmentCard data={assessment} hues={hues} />
      </div>
    </PageColumn>
  );
}
