import "server-only";
import type { Difficulty } from "@/lib/enums";
import { type Hue, toHue } from "@/lib/hues";
import type { DailyCount } from "@/lib/stats";
import type { ServerClient } from "@/lib/supabase/server";

export type SolvedByDifficulty = {
  difficulty: Difficulty;
  clean: number;
  assisted: number;
  total: number;
};
export type TopicCoverage = {
  id: string;
  name: string;
  hue: Hue;
  position: number;
  clean: number;
  assisted: number;
  total: number;
};
export type DueItem = {
  kind: "problem" | "pattern";
  id: string;
  problemId: string | null;
  title: string;
  reason: "redo" | "review" | "recall";
  dueOn: string;
  difficulty: Difficulty | null;
};
export type RecentAttempt = {
  id: string;
  problemId: string;
  name: string;
  date: string;
  solved: string | null;
  minutes: number | null;
  difficulty: Difficulty | null;
};

export async function loadDashboard(supabase: ServerClient, today: string) {
  const [stats, due, recent, timings, rules] = await Promise.all([
    supabase.rpc("dashboard_stats"),
    supabase.rpc("due_items", { today }),
    supabase
      .from("attempts")
      .select(
        "id, problem_id, attempted_on, solved, time_taken_min, created_at, problems(name, difficulty)",
      )
      .order("attempted_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(10),
    supabase
      .from("attempts")
      .select("time_taken_min, problems(difficulty)")
      .not("time_taken_min", "is", null),
    supabase.from("patterns").select("id, title, rule, why"),
  ]);
  if (stats.error) throw stats.error;
  if (due.error) throw due.error;
  if (recent.error) throw recent.error;

  const raw = stats.data as {
    daily: DailyCount[];
    solved: SolvedByDifficulty[];
    topics: (Omit<TopicCoverage, "hue"> & { hue: string })[];
    total_attempts: number;
  };

  const minutesByDifficulty: Record<Difficulty, number[]> = { Easy: [], Medium: [], Hard: [] };
  for (const row of timings.data ?? []) {
    const difficulty = row.problems?.difficulty;
    if (difficulty && row.time_taken_min !== null)
      minutesByDifficulty[difficulty].push(row.time_taken_min);
  }

  return {
    daily: raw.daily,
    solved: raw.solved,
    topics: raw.topics.map((topic) => ({ ...topic, hue: toHue(topic.hue) })),
    totalAttempts: raw.total_attempts,
    due: due.data.map(
      (row): DueItem => ({
        kind: row.kind as DueItem["kind"],
        id: row.id,
        problemId: row.problem_id,
        title: row.title,
        reason: row.reason as DueItem["reason"],
        dueOn: row.due_on,
        difficulty: row.difficulty,
      }),
    ),
    patternBodies: Object.fromEntries((rules.data ?? []).map((row) => [row.id, row])),
    recent: recent.data.map(
      (row): RecentAttempt => ({
        id: row.id,
        problemId: row.problem_id,
        name: row.problems?.name ?? "",
        date: row.attempted_on,
        solved: row.solved,
        minutes: row.time_taken_min,
        difficulty: row.problems?.difficulty ?? null,
      }),
    ),
    minutesByDifficulty,
  };
}

export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
