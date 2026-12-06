import "server-only";
import type { GitHubApp } from "@/lib/feedback/github-app";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Feedback config and records (ADR 0024). Users have no grant on `feedback`, so
 * these use the service role, always for the caller's own user id.
 */

const DEFAULT_REPO = "matthaeusheer/leetlog";

/**
 * The GitHub App that files Feedback (ADR 0024). Null while `FEEDBACK_GITHUB_APP_ID` or
 * `FEEDBACK_GITHUB_APP_PRIVATE_KEY` is unset: the feature is off and the button hidden.
 */
export function feedbackConfig(
  env: Record<string, string | undefined> = process.env,
): GitHubApp | null {
  const appId = env.FEEDBACK_GITHUB_APP_ID?.trim();
  const privateKey = env.FEEDBACK_GITHUB_APP_PRIVATE_KEY?.trim();
  if (!appId || !privateKey) return null;
  return { appId, privateKey, repo: env.FEEDBACK_GITHUB_REPO?.trim() || DEFAULT_REPO };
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
