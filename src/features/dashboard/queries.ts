import "server-only";
import type { Difficulty } from "@/lib/enums";
import { type ProgressGoal, resolveGoal } from "@/lib/settings/goal";
import { applyGoalTotals, applyTopicTotals } from "@/lib/settings/goal-totals";
import { solveTimeTrend, trendStart } from "@/lib/solve-time";
import type { DailyCount } from "@/lib/stats";
import { readAllPages } from "@/lib/supabase/pages";
import type { ServerClient } from "@/lib/supabase/server";
import { type Tint, toTint } from "@/lib/tints";
import { foldImported } from "./with-help";

export type SolvedByDifficulty = {
  difficulty: Difficulty;
  clean: number;
  /** Solved with hints or a solution, or Imported (solved on the site, how is unknown). */
  assisted: number;
  total: number;
};
export type TopicCoverage = {
  id: string;
  name: string;
  hue: Tint;
  position: number;
  clean: number;
  /** Solved with help, or Imported. */
  assisted: number;
  total: number;
};
export type DueItem = {
  kind: "problem";
  id: string;
  problemId: string | null;
  title: string;
  reason: "redo";
  dueOn: string;
  difficulty: Difficulty | null;
  number: number | null;
};
export type RecentAttempt = {
  id: string;
  problemId: string;
  name: string;
  number: number | null;
  date: string;
  solved: string | null;
  minutes: number | null;
  difficulty: Difficulty | null;
};

export async function loadDashboard(supabase: ServerClient, today: string) {
  const [stats, due, recent, timings, problemCount] = await Promise.all([
    supabase.rpc("dashboard_stats"),
    // Every redo date, upcoming ones too: `due_items` lists those on or before `today`.
    supabase.rpc("due_items", { today: "infinity" }),
    supabase
      .from("attempts")
      .select(
        "id, problem_id, attempted_on, solved, time_taken_min, created_at, problems(name, difficulty, leetcode_number)",
      )
      .order("attempted_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(10),
    // Every timed Attempt of the trend's window, past PostgREST's 1000-row cap.
    readAllPages((from, to) =>
      supabase
        .from("attempts")
        .select("attempted_on, time_taken_min, solved, problems(difficulty)")
        .not("time_taken_min", "is", null)
        .gte("attempted_on", trendStart(today))
        .lte("attempted_on", today)
        .order("attempted_on", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    supabase.from("problems").select("id", { count: "exact", head: true }),
  ]);
  if (problemCount.error) throw problemCount.error;
  if (stats.error) throw stats.error;
  if (due.error) throw due.error;
  if (recent.error) throw recent.error;

  const raw = stats.data as {
    daily: DailyCount[];
    solved: (SolvedByDifficulty & { imported: number })[];
    topics: (Omit<TopicCoverage, "hue"> & { hue: number | null; imported: number })[];
    total_attempts: number;
    catalog: boolean;
    goal?: string;
  };
  const goal: ProgressGoal = resolveGoal(raw.goal);

  return {
    daily: raw.daily,
    solved: applyGoalTotals(raw.solved.map(foldImported), goal),
    goal,
    topics: applyTopicTotals(
      raw.topics.map((topic) => ({ ...foldImported(topic), hue: toTint(topic.hue) })),
      goal,
    ),
    totalAttempts: raw.total_attempts,
    catalog: raw.catalog,
    problemCount: problemCount.count ?? 0,
    due: due.data.map(
      (row): DueItem => ({
        kind: row.kind as DueItem["kind"],
        id: row.id,
        problemId: row.problem_id,
        title: row.title,
        reason: row.reason as DueItem["reason"],
        dueOn: row.due_on,
        difficulty: row.difficulty,
        number: row.leetcode_number,
      }),
    ),
    recent: recent.data.map(
      (row): RecentAttempt => ({
        id: row.id,
        problemId: row.problem_id,
        name: row.problems?.name ?? "",
        number: row.problems?.leetcode_number ?? null,
        date: row.attempted_on,
        solved: row.solved,
        minutes: row.time_taken_min,
        difficulty: row.problems?.difficulty ?? null,
      }),
    ),
    solveTimes: solveTimeTrend(
      timings.map((row) => ({
        date: row.attempted_on,
        minutes: row.time_taken_min,
        solved: row.solved,
        difficulty: row.problems?.difficulty ?? null,
      })),
      today,
    ),
  };
}

export type DashboardData = Awaited<ReturnType<typeof loadDashboard>>;
