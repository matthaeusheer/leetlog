/** What a user sees about the Problem limit. Pure: no database, no React. */

/** The most Problems a Free user may have (mirrors the database trigger). */
export const PROBLEM_LIMIT = 20;
/** A Free user with this many Problems or more (but under the limit) gets an upgrade prompt. */
export const NEARING_FROM = 15;
/** The stable error text the server action returns when the database rejects a new Problem. */
export const LIMIT_ERROR = "problem_limit_reached";

export type LimitState =
  | { kind: "hidden" }
  | { kind: "ok" | "nearing" | "at-limit" | "lapsed-over-limit"; used: number; limit: number };

/**
 * The database only knows Free, so a Free user over the limit is a lapsed user
 * (they were Pro when they created those Problems).
 */
export function limitState(plan: string, problemCount: number): LimitState {
  if (plan !== "free") return { kind: "hidden" };
  const base = { used: problemCount, limit: PROBLEM_LIMIT };
  if (problemCount > PROBLEM_LIMIT) return { kind: "lapsed-over-limit", ...base };
  if (problemCount === PROBLEM_LIMIT) return { kind: "at-limit", ...base };
  if (problemCount >= NEARING_FROM) return { kind: "nearing", ...base };
  return { kind: "ok", ...base };
}

/** Whether a new Problem may be created; only that is ever blocked, and the database is the real gate. */
export function canCreateProblem(state: LimitState): boolean {
  return state.kind !== "at-limit" && state.kind !== "lapsed-over-limit";
}

/**
 * The Problem limit line in the Tracker: only once it matters (nearing, at or over the limit).
 * A bare "9 of 20" well under it reads like paging.
 */
export function limitNotice(state: LimitState): string | null {
  if (state.kind === "hidden" || state.kind === "ok") return null;
  if (state.kind === "lapsed-over-limit") {
    return `${state.used} problems, Free allows ${state.limit}. Upgrade to add more`;
  }
  const left = state.limit - state.used;
  if (left === 0) return "No problems left on Free";
  return `${left} ${left === 1 ? "problem" : "problems"} left on Free`;
}

/** Whether a Supabase error is the database refusing a new Problem over the limit. */
export function isLimitError(error: { message?: string; hint?: string | null } | null): boolean {
  return error?.message === LIMIT_ERROR || error?.hint === LIMIT_ERROR;
}
