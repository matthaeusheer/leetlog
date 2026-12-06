"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { parsePriceFeedback, SEND_FAILED } from "./price-feedback";
import { sessionPlan } from "./session-plan";

export type SendPriceFeedbackResult = { ok: true } | { ok: false; error: string };

/**
 * Stores one Price feedback answer (ADR 0024): a row per Plan priced. `data` is untrusted
 * (server actions are public endpoints). Anyone may send; only the sender kind is kept,
 * never the user id.
 */
export async function sendPriceFeedback(data: FormData): Promise<SendPriceFeedbackResult> {
  const parsed = parsePriceFeedback(data);
  if (!parsed.ok) return parsed;
  if (parsed.rows.length > 0) {
    const viewer = (await sessionPlan()) ?? "visitor";
    const { error } = await createAdminClient()
      .from("price_feedback")
      .insert(parsed.rows.map((row) => ({ ...row, viewer })));
    if (error) {
      console.error(`price feedback insert failed: ${error.message}`);
      return { ok: false, error: SEND_FAILED };
    }
  }
  return { ok: true };
}
