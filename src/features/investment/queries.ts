import "server-only";
import { loadTopics } from "@/features/tracker/queries";
import type { SkillRow, SkillTopic } from "@/lib/skills";
import { readAllPages } from "@/lib/supabase/pages";
import type { ServerClient } from "@/lib/supabase/server";

/** The user's Topics and every Attempt up to today (All time); the page narrows it to the chosen range. */
export async function loadSkills(supabase: ServerClient, today: string) {
  const [topics, attempts] = await Promise.all([
    loadTopics(supabase),
    // Past PostgREST's 1000-row cap.
    readAllPages((from, to) =>
      supabase
        .from("attempts")
        .select("attempted_on, time_taken_min, solved, problems(topic_id, difficulty)")
        .lte("attempted_on", today)
        .order("attempted_on")
        .order("id")
        .range(from, to),
    ),
  ]);
  return {
    topics: topics.map(({ id, name, hue }): SkillTopic => ({ id, name, hue })),
    rows: attempts.map(
      (row): SkillRow => ({
        date: row.attempted_on,
        topicId: row.problems?.topic_id ?? null,
        minutes: row.time_taken_min,
        solved: row.solved,
        difficulty: row.problems?.difficulty ?? null,
      }),
    ),
  };
}

export type SkillsData = Awaited<ReturnType<typeof loadSkills>>;
