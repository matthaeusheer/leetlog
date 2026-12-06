import "server-only";
import type { GitHubApp } from "@/lib/feedback/github-app";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Feedback config and records (ADR 0022). Users have no grant on `feedback`, so
 * these use the service role, always for the caller's own user id.
 */

const DEFAULT_REPO = "matthaeusheer/leetlog";
/** Gets every Feedback issue assigned, so GitHub notifies them by email. */
const DEFAULT_ASSIGNEE = "matthaeusheer";
const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

export type FeedbackConfig = GitHubApp & { assignee: string | null };

/**
 * The GitHub App that files Feedback (ADR 0022). Null while `FEEDBACK_GITHUB_APP_ID` or
 * `FEEDBACK_GITHUB_APP_PRIVATE_KEY` is unset: the feature is off and the button hidden.
 */
export function feedbackConfig(
  env: Record<string, string | undefined> = process.env,
): FeedbackConfig | null {
  const appId = env.FEEDBACK_GITHUB_APP_ID?.trim();
  const privateKey = env.FEEDBACK_GITHUB_APP_PRIVATE_KEY?.trim();
  if (!appId || !privateKey) return null;
  // Unset: the owner. "none": nobody. An invalid login would make GitHub refuse the issue.
  const login = env.FEEDBACK_GITHUB_ASSIGNEE?.trim() || DEFAULT_ASSIGNEE;
  return {
    appId,
    privateKey,
    repo: env.FEEDBACK_GITHUB_REPO?.trim() || DEFAULT_REPO,
    assignee: login !== "none" && LOGIN.test(login) ? login : null,
  };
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
