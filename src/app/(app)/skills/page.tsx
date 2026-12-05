import type { Metadata } from "next";
import { loadSkills } from "@/features/skills/queries";
import { SkillsScreen } from "@/features/skills/skills-screen";
import { requireUser } from "@/lib/supabase/server";
import { viewerToday } from "@/lib/timezone";

export const metadata: Metadata = { title: "Skills" };

export default async function SkillsPage() {
  const { supabase } = await requireUser();
  const today = await viewerToday();
  return <SkillsScreen data={await loadSkills(supabase, today)} today={today} />;
}
