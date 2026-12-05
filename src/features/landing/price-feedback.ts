/**
 * Price feedback (ADR 0022): what a visitor would pay for Pro or Lifetime, sent from
 * the form below the pricing cards. This module turns the untrusted form data into a
 * row for `public.price_feedback`, or a rejection. Pure: no I/O.
 */

export const FEEDBACK_PLANS = ["pro", "lifetime"] as const;
export type FeedbackPlan = (typeof FEEDBACK_PLANS)[number];

/** The highest price anyone may name, in USD cents ($1,000). The table checks the same cap. */
export const MAX_PRICE_CENTS = 100_000;

/** The longest note kept, in characters. The table checks the same cap. */
export const MAX_NOTE_LENGTH = 500;

/** The hidden field only bots fill in. */
export const HONEYPOT_FIELD = "website";

export type PriceFeedbackRow = { plan: FeedbackPlan; price_cents: number; note: string | null };

/** `row: null`: accepted but not stored (a bot filled the honeypot; it is told nothing). */
export type ParsedPriceFeedback =
  | { ok: true; row: PriceFeedbackRow | null }
  | { ok: false; error: string };

export function parsePriceFeedback(data: FormData): ParsedPriceFeedback {
  const honeypot = data.get(HONEYPOT_FIELD);
  if (typeof honeypot === "string" && honeypot !== "") return { ok: true, row: null };
  const plan = data.get("plan");
  if (!isFeedbackPlan(plan)) return { ok: false, error: "Pick Pro or Lifetime." };
  const price_cents = priceCents(data.get("price"));
  if (price_cents === null) return { ok: false, error: "Enter a price from $0 to $1,000." };
  return { ok: true, row: { plan, price_cents, note: noteOf(data.get("note")) } };
}

function isFeedbackPlan(value: unknown): value is FeedbackPlan {
  return FEEDBACK_PLANS.includes(value as FeedbackPlan);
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
