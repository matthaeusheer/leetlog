/**
 * Price feedback (ADR 0024): what a visitor would pay for Pro or Lifetime, sent from
 * the form below the pricing cards. This module turns the untrusted form data into a
 * row for `public.price_feedback`, or a rejection. Pure: no I/O.
 */

import type { CheckoutPlan } from "@/lib/billing/policy";

/** The Plans one can name a price for: the paid ones, Pro first. Each is a form field. */
export const FEEDBACK_PLANS: readonly CheckoutPlan[] = ["pro", "lifetime"];

/** Shown when sending fails for a reason the sender cannot fix (network, database). */
export const SEND_FAILED = "Couldn't send. Try again.";

/** The highest price anyone may name, in USD cents ($1,000). The table checks the same cap. */
export const MAX_PRICE_CENTS = 100_000;

/** The longest note kept, in characters. The table checks the same cap. */
export const MAX_NOTE_LENGTH = 500;

/** The hidden field only bots fill in. */
export const HONEYPOT_FIELD = "website";

/** Set once a visitor has sent Price feedback: the pricing section stops asking. */
export const PRICE_FEEDBACK_COOKIE = "ll_price_feedback";

export type PriceFeedbackRow = { plan: CheckoutPlan; price_cents: number; note: string | null };

/**
 * One row per Plan with a price (the note goes with each). `rows: []`: accepted but
 * not stored (a bot filled the honeypot; it is told nothing).
 */
export type ParsedPriceFeedback =
  | { ok: true; rows: PriceFeedbackRow[] }
  | { ok: false; error: string };

const PRICE_ERROR = "Enter a price from $0 to $1,000.";

export function parsePriceFeedback(data: FormData): ParsedPriceFeedback {
  const honeypot = data.get(HONEYPOT_FIELD);
  if (typeof honeypot === "string" && honeypot !== "") return { ok: true, rows: [] };
  const note = noteOf(data.get("note"));
  const rows: PriceFeedbackRow[] = [];
  for (const plan of FEEDBACK_PLANS) {
    const value = data.get(plan);
    if (typeof value !== "string" || value.trim() === "") continue;
    const price_cents = priceCents(value);
    if (price_cents === null) return { ok: false, error: PRICE_ERROR };
    rows.push({ plan, price_cents, note });
  }
  if (rows.length === 0) return { ok: false, error: PRICE_ERROR };
  return { ok: true, rows };
}

/** Dollars with up to two decimals ("5", "4.5", "4.99") as cents; null for anything else. */
function priceCents(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents <= MAX_PRICE_CENTS ? cents : null;
}

/** Trimmed and capped by characters (code points, like Postgres); blank or missing is none. */
function noteOf(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const note = Array.from(value.trim()).slice(0, MAX_NOTE_LENGTH).join("").trim();
  return note === "" ? null : note;
}
