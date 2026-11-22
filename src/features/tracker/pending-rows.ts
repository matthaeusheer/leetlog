import type { DraftStart } from "./tracker-state";

/**
 * Rows with values that the database has not confirmed, kept in this tab (sessionStorage) so that
 * leaving the Tracker or reloading does not lose them. Per user: the next one to sign in in the same
 * tab must not see them. Without storage there is simply nothing to come back to.
 */
export type PendingRows = {
  all: () => DraftStart[];
  put: (row: DraftStart) => void;
  remove: (attemptId: string) => void;
};

function isRow(value: unknown): value is DraftStart {
  const row = value as Partial<DraftStart> | null;
  return (
    typeof row?.attempt?.id === "string" &&
    typeof row.attempt.attempted_on === "string" &&
    typeof row.problem?.id === "string" &&
    typeof row.problem.name === "string" &&
    row.attempt.problem_id === row.problem.id &&
    typeof row.newProblem === "boolean"
  );
}

export function createPendingRows(storage: () => Storage, userId: string): PendingRows {
  const key = `leetlog-unsaved:${userId}`;
  const all = (): DraftStart[] => {
    try {
      const rows: unknown = JSON.parse(storage().getItem(key) ?? "[]");
      return Array.isArray(rows) ? rows.filter(isRow) : [];
    } catch {
      return [];
    }
  };
  // Read before every write: an earlier visit's save may still be waiting for its answer.
  const write = (rows: DraftStart[]) => {
    try {
      if (rows.length) storage().setItem(key, JSON.stringify(rows));
      else storage().removeItem(key);
    } catch {}
  };
  const without = (attemptId: string) => all().filter((row) => row.attempt.id !== attemptId);
  return {
    all,
    put: ({ attempt, problem, newProblem }) =>
      write([...without(attempt.id), { attempt, problem, newProblem }]),
    remove: (attemptId) => write(without(attemptId)),
  };
}
