import "server-only";
import { loadTopics } from "@/features/tracker/queries";
import { rangeStart, type SkillRow, type SkillTopic, WIDEST_RANGE } from "@/lib/skills";
import { readAllPages } from "@/lib/supabase/pages";
import type { ServerClient } from "@/lib/supabase/server";

/** The user's Topics and every Attempt of the widest range; the page narrows it to the chosen one. */
export async function loadSkills(supabase: ServerClient, today: string) {
  const [topics, attempts] = await Promise.all([
    loadTopics(supabase),
    // Past PostgREST's 1000-row cap.
    readAllPages((from, to) =>
      supabase
        .from("attempts")
        .select("attempted_on, time_taken_min, solved, problems(topic_id, difficulty)")
        .gte("attempted_on", rangeStart(today, WIDEST_RANGE))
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
