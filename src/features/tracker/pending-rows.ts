import { DIFFICULTIES, SOLVE_STATUSES } from "@/lib/enums";
import type { Attempt, Problem } from "@/lib/types";
import type { DraftStart } from "./tracker-state";

/**
 * Rows with values that the database has not confirmed, kept in this tab (sessionStorage) so that
 * leaving the Tracker or reloading does not lose them. Per user, and cleared on sign-out: the next
 * one to use the browser must not see them. Without storage there is simply nothing to come back to.
 */
export type PendingRow = DraftStart & { savedAt: number };
export type PendingRows = {
  all: () => PendingRow[];
  put: (row: DraftStart) => void;
  remove: (attemptId: string) => void;
};

const PREFIX = "leetlog-unsaved:";
/** A copy older than this is not trusted any more. */
const MAX_AGE_MS = 7 * 86_400_000;

const isString = (value: unknown): value is string => typeof value === "string";
const isNullable =
  <T>(check: (value: unknown) => value is T) =>
  (value: unknown): value is T | null =>
    value === null || check(value);
const isNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);
const isDay = (value: unknown): value is string =>
  isString(value) && /^\d{4}-\d{2}-\d{2}$/.test(value);
const oneOf =
  (options: readonly string[]) =>
  (value: unknown): value is string =>
    isString(value) && options.includes(value);

function isAttempt(value: unknown): value is Attempt {
  const attempt = value as Record<string, unknown> | null;
  return (
    typeof attempt === "object" &&
    attempt !== null &&
    isString(attempt.id) &&
    isString(attempt.problem_id) &&
    isDay(attempt.attempted_on) &&
    isNullable(isNumber)(attempt.time_taken_min) &&
    isNullable(isDay)(attempt.redo_on) &&
    isNullable(isDay)(attempt.review_on) &&
    isNullable(oneOf(SOLVE_STATUSES))(attempt.solved) &&
    isNullable(isString)(attempt.reflection) &&
    isString(attempt.created_at) &&
    isString(attempt.updated_at)
  );
}

function isProblem(value: unknown): value is Problem {
  const problem = value as Record<string, unknown> | null;
  return (
    typeof problem === "object" &&
    problem !== null &&
    isString(problem.id) &&
    isString(problem.name) &&
    problem.name.trim() !== "" &&
    isNullable(isNumber)(problem.leetcode_number) &&
    isNullable(isString)(problem.url) &&
    isNullable(isString)(problem.topic_id) &&
    isNullable(oneOf(DIFFICULTIES))(problem.difficulty) &&
    isNullable((v): v is boolean => typeof v === "boolean")(problem.solved_before) &&
    isNullable(isNumber)(problem.catalog_position) &&
    isString(problem.created_at) &&
    isString(problem.updated_at)
  );
}

/** Everything is checked: an entry from an older version or edited by hand must not crash the page. */
function isRow(value: unknown): value is PendingRow {
  const row = value as Partial<PendingRow> | null;
  return (
    typeof row === "object" &&
    row !== null &&
    isAttempt(row.attempt) &&
    isProblem(row.problem) &&
    row.attempt.problem_id === row.problem.id &&
    typeof row.newProblem === "boolean" &&
    isNumber(row.savedAt)
  );
}

export function createPendingRows(
  storage: () => Storage,
  userId: string,
  options: { now?: () => number; onWriteFailed?: () => void } = {},
): PendingRows {
  const { now = Date.now, onWriteFailed } = options;
  const key = `${PREFIX}${userId}`;
  let warned = false;
  const all = (): PendingRow[] => {
    try {
      const rows: unknown = JSON.parse(storage().getItem(key) ?? "[]");
      return Array.isArray(rows) ? rows.filter(isRow) : [];
    } catch {
      return [];
    }
  };
  // Read before every write: an earlier visit's save may still be waiting for its answer.
  const write = (rows: PendingRow[]) => {
    try {
      if (rows.length) storage().setItem(key, JSON.stringify(rows));
      else storage().removeItem(key);
    } catch {
      if (!warned && rows.length) onWriteFailed?.();
      warned = true;
    }
  };
  const without = (attemptId: string) => all().filter((row) => row.attempt.id !== attemptId);
  return {
    all,
    put: ({ attempt, problem, newProblem }) =>
      write([...without(attempt.id), { attempt, problem, newProblem, savedAt: now() }]),
    remove: (attemptId) => write(without(attemptId)),
  };
}

/**
 * What to do with a copy on the next visit, given what the database has now (`fresh`):
 * - `replay`: it has the attempt exactly as inserted (the answer was lost): send the copy's values.
 * - `ask`: it does not have it: show it as not saved and let the user send or discard it. It may
 *   have been deleted elsewhere on purpose, so it is not sent unasked.
 * - `drop`: the copy is stale. The attempt was changed elsewhere since, its Problem is gone, or it
 *   is older than a week.
 */
export function restoreDecision(
  row: PendingRow,
  fresh: { problems: Problem[]; attempts: Attempt[] },
  now: number,
): "replay" | "ask" | "drop" {
  if (now - row.savedAt > MAX_AGE_MS) return "drop";
  const stored = fresh.attempts.find((attempt) => attempt.id === row.attempt.id);
  if (stored) return stored.updated_at === stored.created_at ? "replay" : "drop";
  const problemThere = fresh.problems.some((problem) => problem.id === row.problem.id);
  return problemThere || row.newProblem ? "ask" : "drop";
}

/** Removes the copies of every user but `keepUserId`. */
export function clearPendingRows(storage: Storage, keepUserId?: string) {
  const keep = keepUserId ? `${PREFIX}${keepUserId}` : null;
  for (let index = storage.length - 1; index >= 0; index--) {
    const key = storage.key(index);
    if (key?.startsWith(PREFIX) && key !== keep) storage.removeItem(key);
  }
}

/** Set by the sign-out and demo-exit routes; the page they land on clears the copies. */
export const CLEAR_UNSAVED_COOKIE = "ll_clear_unsaved";

/** Runs before the page's own scripts (root layout), on the full page load after a sign-out. */
export const clearUnsavedScript = `(function(){try{if(!/(^|; )${CLEAR_UNSAVED_COOKIE}=/.test(document.cookie))return;for(var i=sessionStorage.length-1;i>=0;i--){var k=sessionStorage.key(i);if(k&&k.indexOf("${PREFIX}")===0)sessionStorage.removeItem(k)}document.cookie="${CLEAR_UNSAVED_COOKIE}=; Max-Age=0; Path=/"}catch(e){}})();`;
