"use server";

import { headers } from "next/headers";
import { createIssue } from "@/lib/feedback/github";
import {
  buildFeedbackIssue,
  checkFeedback,
  feedbackEnvironment,
  feedbackPath,
} from "@/lib/feedback/issue";
import { requireWritableUser } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { feedbackAllowed, feedbackConfig, recordFeedback } from "./server";

const FAILED = "Feedback couldn't be sent. Try again.";
const FEEDBACK_LIMIT_MESSAGE = "That's 5 today. Try again tomorrow.";

/**
 * Files the user's Feedback as a public GitHub issue (ADR 0024). Every argument is
 * untrusted. Order: limit (fail fast), issue, record; the record's trigger enforces
 * the limit again, so only a race can file one past it.
 */
export async function sendFeedback(input: unknown): Promise<ActionResult<{ url: string }>> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  const config = feedbackConfig();
  if (!config) return { ok: false, error: FAILED };
  const checked = checkFeedback(input);
  if (!checked.ok) return checked;
  const path = feedbackPath((input as { path?: unknown } | null)?.path) ?? "/";
  const userAgent = ((await headers()).get("user-agent") ?? "").slice(0, 512);
  const userId = writable.user.id;

  try {
    if (!(await feedbackAllowed(userId))) return { ok: false, error: FEEDBACK_LIMIT_MESSAGE };
  } catch (error) {
    console.error("feedback limit check failed", error);
    return { ok: false, error: FAILED };
  }

  let issue: { number: number; url: string };
  try {
    issue = await createIssue({
      ...config,
      ...buildFeedbackIssue({
        ...checked.value,
        context: { path, environment: feedbackEnvironment(), userAgent },
      }),
    });
  } catch (error) {
    console.error("feedback issue failed", error);
    return { ok: false, error: FAILED };
  }

  try {
    await recordFeedback(userId, issue.number);
  } catch (error) {
    // The issue exists: report success, so a retry does not file it twice.
    console.error("feedback record failed", error);
  }
  return { ok: true, data: { url: issue.url } };
}
