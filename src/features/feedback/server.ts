import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Feedback config and records (ADR 0022). Users have no grant on `feedback`, so
 * these use the service role, always for the caller's own user id.
 */

const DEFAULT_REPO = "matthaeusheer/leetlog";

/** Null while `FEEDBACK_GITHUB_TOKEN` is unset: the feature is off and the button hidden. */
export function feedbackConfig(
  env: Record<string, string | undefined> = process.env,
): { token: string; repo: string } | null {
  const token = env.FEEDBACK_GITHUB_TOKEN?.trim();
  if (!token) return null;
  return { token, repo: env.FEEDBACK_GITHUB_REPO?.trim() || DEFAULT_REPO };
}

/** Fewer than 5 in the last 24 hours (the trigger on insert is the guarantee). */
export async function feedbackAllowed(userId: string): Promise<boolean> {
  const { data, error } = await createAdminClient().rpc("feedback_allowed", { p_user: userId });
  if (error) throw error;
  return data === true;
}

export async function recordFeedback(userId: string, issueNumber: number) {
  const { error } = await createAdminClient()
    .from("feedback")
    .insert({ user_id: userId, issue_number: issueNumber });
  if (error) throw error;
}
