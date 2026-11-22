/**
 * The Library's gates as pure functions (ADR 0005, docs/library-design.md). The database enforces
 * the same rules in `adopt_library_item` and `library_record_recall`; this module is what the
 * pages use to show them, and supabase/tests/library.test.ts holds both to the same numbers.
 */

/** Characters and words a recall answer needs. A nudge against "aaaa", not a grader. */
export const RECALL_MIN_CHARS = 20;
export const RECALL_MIN_WORDS = 3;
export const RECALL_MAX_CHARS = 2000;
export const WHY_MAX_CHARS = 280;
/** Adoptions allowed in any rolling window of `ADOPT_WINDOW_DAYS`, on every Plan. */
export const ADOPT_LIMIT = 3;
export const ADOPT_WINDOW_DAYS = 7;

export type UnlockVia = "attempt" | "recall";

/** What opens an item for adoption: an Attempt on a related Problem, else a recall answer. */
export function unlockVia(input: {
  related: number[];
  /** LeetCode numbers of the user's Problems that have at least one Attempt. */
  attempted: ReadonlySet<number>;
  recalled: boolean;
}): UnlockVia | null {
  if (input.related.some((number) => input.attempted.has(number))) return "attempt";
  return input.recalled ? "recall" : null;
}

export function recallProblem(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed.length < RECALL_MIN_CHARS || trimmed.split(/\s+/).length < RECALL_MIN_WORDS)
    return "Say a bit more: write at least a short sentence, from memory.";
  if (trimmed.length > RECALL_MAX_CHARS) return `Keep it under ${RECALL_MAX_CHARS} characters.`;
  return null;
}

export function whyProblem(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return "Say in a sentence why you are adding this.";
  if (trimmed.length > WHY_MAX_CHARS) return `Keep it under ${WHY_MAX_CHARS} characters.`;
  return null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * How many of the weekly adoptions are left, and when the next one frees up. `adoptedAt` holds the
 * time of every counted adoption (the default Hash Map items are not counted).
 */
export function adoptionsLeft(
  adoptedAt: readonly (string | Date)[],
  now: Date,
): { left: number; freeAt: Date | null } {
  const since = now.getTime() - ADOPT_WINDOW_DAYS * DAY_MS;
  const recent = adoptedAt
    .map((time) => new Date(time).getTime())
    .filter((time) => time > since)
    .sort((a, b) => a - b);
  const left = Math.max(0, ADOPT_LIMIT - recent.length);
  // The oldest of the counted ones leaves the window first; it frees a slot once the limit is hit.
  const freeAt =
    left === 0 ? new Date(recent[recent.length - ADOPT_LIMIT] + ADOPT_WINDOW_DAYS * DAY_MS) : null;
  return { left, freeAt };
}

/** The state a Library list shows for one item. */
export type ItemState = "added" | "newer" | "unlocked" | "locked";

export function itemState(input: {
  /** Version of the user's copy, null when there is none. */
  copyVersion: number | null;
  version: number;
  unlocked: boolean;
}): ItemState {
  if (input.copyVersion !== null) return input.copyVersion < input.version ? "newer" : "added";
  return input.unlocked ? "unlocked" : "locked";
}
