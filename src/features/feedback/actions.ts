"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { createIssue, uploadScreenshot } from "@/lib/feedback/github";
import { installationToken } from "@/lib/feedback/github-app";
import {
  buildFeedbackIssue,
  checkFeedback,
  feedbackEnvironment,
  feedbackPath,
} from "@/lib/feedback/issue";
import {
  checkScreenshot,
  MAX_SCREENSHOT_BYTES,
  type ScreenshotExtension,
  screenshotPath,
} from "@/lib/feedback/screenshot";
import { requireWritableUser } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/types";
import { feedbackAllowed, feedbackConfig, recordFeedback } from "./server";

const FAILED = "Feedback couldn't be sent. Try again.";
const FEEDBACK_LIMIT_MESSAGE = "That's 5 today. Try again tomorrow.";

/**
 * Files the user's Feedback as a public GitHub issue (ADR 0024). The form carries `kind`, `text`,
 * `path` and an optional `screenshot`; every field is untrusted. Order: limit (fail fast),
 * screenshot, issue, record; the record's trigger enforces the limit again, so only a race can
 * file one past it.
 */
export async function sendFeedback(form: FormData): Promise<ActionResult<{ url: string }>> {
  const writable = await requireWritableUser({ redirectIfSignedOut: false });
  if (!writable.ok) return writable;
  const config = feedbackConfig();
  if (!config) return { ok: false, error: FAILED };
  const checked = checkFeedback({ kind: form.get("kind") || null, text: form.get("text") });
  if (!checked.ok) return checked;
  const path = feedbackPath(form.get("path")) ?? "/";

  let screenshot: { bytes: Uint8Array; extension: ScreenshotExtension } | null = null;
  const file = form.get("screenshot");
  if (file instanceof File && file.size > 0) {
    // Check the size before reading it all into memory.
    if (file.size > MAX_SCREENSHOT_BYTES)
      return { ok: false, error: "That image is too large. Try a smaller one." };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const image = checkScreenshot(bytes);
    if (!image.ok) return image;
    screenshot = { bytes, extension: image.extension };
  }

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
    const github = { token: await installationToken(config), repo: config.repo };
    const screenshotUrl = screenshot
      ? await uploadScreenshot({
          ...github,
          path: screenshotPath(randomUUID(), screenshot.extension, new Date()),
          bytes: screenshot.bytes,
        })
      : undefined;
    issue = await createIssue({
      ...github,
      assignees: config.assignee ? [config.assignee] : [],
      ...buildFeedbackIssue({
        ...checked.value,
        screenshotUrl,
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
