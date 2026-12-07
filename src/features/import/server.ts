import "server-only";
import type { ExistingData, ImportWrites } from "@/lib/import/plan";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ServerClient } from "@/lib/supabase/server";

/** PostgREST answers at most 1000 rows; larger tables are read page by page. */
const PAGE = 1000;

async function all<T>(
  read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await read(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

/** What the import plan compares the history with: the user's own rows (RLS scopes them). */
export async function loadExisting(supabase: ServerClient): Promise<ExistingData> {
  const [problems, attempts, submissions, topics] = await Promise.all([
    all((from, to) =>
      supabase.from("problems").select("id, name, leetcode_number").order("id").range(from, to),
    ),
    all((from, to) =>
      supabase
        .from("attempts")
        .select("id, problem_id, attempted_on, solved")
        .order("id")
        .range(from, to),
    ),
    all((from, to) =>
      supabase
        .from("submissions")
        .select("attempt_id, site, external_id")
        .order("id")
        .range(from, to),
    ),
    all((from, to) => supabase.from("topics").select("id, name").order("id").range(from, to)),
  ]);
  return { problems, attempts, submissions, topics };
}

/**
 * Writes one Import for `userId`, in one transaction (`import_history`). The service role is
 * the only caller the database accepts; `userId` is the user the action verified.
 */
export async function writeImport(userId: string, writes: ImportWrites): Promise<void> {
  const { error } = await createAdminClient().rpc("import_history", {
    p_user: userId,
    p_problems: writes.problems,
    p_attempts: writes.attempts,
    p_submissions: writes.submissions,
    p_sites: writes.sites,
  });
  if (error) throw error;
}
