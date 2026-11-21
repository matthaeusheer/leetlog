import "server-only";
import type { ServerClient } from "@/lib/supabase/server";
import { toTint } from "@/lib/tints";
import { buildGraph } from "./build";

export async function loadGraph(supabase: ServerClient) {
  const [topics, problems, attempts, templates, patterns, links] = await Promise.all([
    supabase.from("topics").select("id, name, hue, created_at"),
    supabase.from("problems").select("id, name, topic_id, created_at"),
    supabase.from("attempts").select("problem_id, attempted_on, solved"),
    supabase.from("templates").select("id, name, slug, topic_id, created_at"),
    supabase.from("patterns").select("id, title, created_at"),
    supabase.from("links").select("a_kind, a_id, b_kind, b_id, created_at"),
  ]);
  for (const result of [topics, problems, attempts, templates, patterns, links]) {
    if (result.error) throw result.error;
  }
  const firstAttempt = new Map<string, string>();
  const solved = new Set<string>();
  for (const attempt of attempts.data ?? []) {
    const current = firstAttempt.get(attempt.problem_id);
    if (!current || attempt.attempted_on < current)
      firstAttempt.set(attempt.problem_id, attempt.attempted_on);
    if (attempt.solved && attempt.solved !== "No") solved.add(attempt.problem_id);
  }
  return buildGraph({
    topics: (topics.data ?? []).map((topic) => ({ ...topic, hue: toTint(topic.hue) })),
    problems: problems.data ?? [],
    firstAttempt,
    solved,
    templates: templates.data ?? [],
    patterns: patterns.data ?? [],
    links: links.data ?? [],
  });
}
