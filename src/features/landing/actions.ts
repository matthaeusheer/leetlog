"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { parsePriceFeedback } from "./price-feedback";
import { sessionPlan } from "./session-plan";

export type SendPriceFeedbackResult = { ok: true } | { ok: false; error: string };

/**
 * Stores one Price feedback answer (ADR 0022). `data` is untrusted (server actions are
 * public endpoints). Anyone may send; only the sender kind is kept, never the user id.
 */
export async function sendPriceFeedback(data: FormData): Promise<SendPriceFeedbackResult> {
  const parsed = parsePriceFeedback(data);
  if (!parsed.ok) return parsed;
  if (!parsed.row) return { ok: true };
  const viewer = (await sessionPlan()) ?? "visitor";
  const { error } = await createAdminClient()
    .from("price_feedback")
    .insert({ ...parsed.row, viewer });
  if (error) {
    console.error(`price feedback insert failed: ${error.message}`);
    return { ok: false, error: "Couldn't send. Try again." };
  }
  return { ok: true };
}
