import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import { toTint } from "@/lib/tints";
import {
  ATTEMPT_COLUMNS,
  type Attempt,
  PROBLEM_COLUMNS,
  type Problem,
  TOPIC_COLUMNS,
  type Topic,
} from "@/lib/types";

export async function loadTopics(supabase: ServerClient): Promise<Topic[]> {
  const { data, error } = await supabase.from("topics").select(TOPIC_COLUMNS).order("position");
  if (error) throw error;
  return data.map((topic) => ({ ...topic, hue: toTint(topic.hue) }));
}

export async function loadTrackerData(supabase: ServerClient) {
  const [topics, problems, attempts] = await Promise.all([
    loadTopics(supabase),
    supabase.from("problems").select(PROBLEM_COLUMNS).order("name"),
    supabase.from("attempts").select(ATTEMPT_COLUMNS).order("attempted_on"),
  ]);
  if (problems.error) throw problems.error;
  if (attempts.error) throw attempts.error;
  return {
    topics,
    problems: problems.data as Problem[],
    attempts: attempts.data as Attempt[],
  };
}
