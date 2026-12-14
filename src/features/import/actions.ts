"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { Invalid, object, type Parsed, parse, text } from "@/lib/extension/fields";
import { parseImportHistory } from "@/lib/import/history";
import {
  type ImportSelection,
  type ImportWrites,
  importWrites,
  planImport,
  type ReviewProblem,
} from "@/lib/import/plan";
import { requireWritableUser } from "@/lib/supabase/server";
import { viewerTimeZone } from "@/lib/timezone";
import type { ActionResult } from "@/lib/types";
import { loadExisting, writeImport } from "./server";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function parseSelection(input: unknown): Parsed<ImportSelection> {
  return parse(() => {
    if (!Array.isArray(input)) throw new Invalid("selection must be a list");
    return input.map((item, i) => {
      const raw = object(item, `selection[${i}]`);
      if (!Array.isArray(raw.days)) throw new Invalid(`selection[${i}].days must be a list`);
      return {
        key: text(raw.key, `selection[${i}].key`, 300, { required: true }),
        days: raw.days.map((day, j) => {
          if (typeof day !== "string" || !DAY.test(day)) {
            throw new Invalid(`selection[${i}].days[${j}] must be a day`);
          }
          return day;
        }),
      };
    });
  });
}

function newestAttempt(attempts: ImportWrites["attempts"]): ImportResult["newest"] {
  const newest = attempts.reduce<ImportWrites["attempts"][number] | null>(
    (best, attempt) => (!best || attempt.attempted_on > best.attempted_on ? attempt : best),
    null,
  );
  return newest ? { problemId: newest.problem_id, attemptId: newest.id } : null;
}

/** The Import page's review rows for a read history (sent without code). */
export async function previewImport(history: unknown): Promise<ActionResult<ReviewProblem[]>> {
  const user = await requireWritableUser({ redirectIfSignedOut: false });
  if (!user.ok) return { ok: false, error: user.error };
  const parsed = parseImportHistory(history);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  try {
    const existing = await loadExisting(user.supabase);
    return { ok: true, data: planImport(parsed.value, existing, await viewerTimeZone()) };
  } catch (error) {
    console.error("[import] preview failed", error);
    return { ok: false, error: "Could not read your LeetLog data. Try again." };
  }
}

export type ImportResult = {
  problems: number;
  attempts: number;
  submissions: number;
  /** The newest Attempt written, for the Tracker's highlight; null when nothing new. */
  newest: { problemId: string; attemptId: string } | null;
};

/**
 * Imports the chosen part of a history (one batch of the Import page, with code). Recomputed
 * from fresh data, so a repeat or a second tab writes nothing twice.
 */
export async function runImport(
  history: unknown,
  selection: unknown,
): Promise<ActionResult<ImportResult>> {
  const user = await requireWritableUser({ redirectIfSignedOut: false });
  if (!user.ok) return { ok: false, error: user.error };
  const parsed = parseImportHistory(history);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const chosen = parseSelection(selection);
  if (!chosen.ok) return { ok: false, error: chosen.error };
  try {
    const existing = await loadExisting(user.supabase);
    const writes = importWrites(
      parsed.value,
      existing,
      await viewerTimeZone(),
      chosen.value,
      randomUUID,
    );
    await writeImport(user.user.id, writes);
    revalidatePath("/", "layout");
    return {
      ok: true,
      data: {
        problems: writes.problems.length,
        attempts: writes.attempts.length,
        submissions: writes.submissions.length,
        newest: newestAttempt(writes.attempts),
      },
    };
  } catch (error) {
    console.error("[import] import failed", error);
    return { ok: false, error: "The import did not finish. Try again.", uncertain: true };
  }
}
