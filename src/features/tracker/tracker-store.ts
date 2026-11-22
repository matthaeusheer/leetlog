import { LIMIT_ERROR } from "@/lib/billing/limit";
import { todayIso } from "@/lib/dates";
import { DEMO_READONLY_MESSAGE } from "@/lib/demo/config";
import { newId } from "@/lib/id";
import type { ActionResult, Attempt, Problem } from "@/lib/types";
import type { PendingRows } from "./pending-rows";
import {
  blankAttempt,
  blankProblem,
  type DraftStart,
  dropRow,
  endDraft,
  markSaved,
  ownerOfProblem,
  restoreRows,
  setStatus,
  startDraft,
  type TrackerState,
  unsavedRow,
} from "./tracker-state";

/** The Server Actions (actions.ts). Inserts can be repeated. */
export type TrackerApi = {
  createAttempt: (attempt: Attempt) => Promise<ActionResult<unknown>>;
  createProblemWithAttempt: (problem: Problem, attempt: Attempt) => Promise<ActionResult<unknown>>;
  updateAttempt: (id: string, patch: Partial<Attempt>) => Promise<ActionResult<unknown>>;
  updateProblem: (id: string, patch: Partial<Problem>) => Promise<ActionResult<unknown>>;
  deleteAttempt: (id: string) => Promise<ActionResult<unknown>>;
  deleteProblem: (id: string) => Promise<ActionResult<unknown>>;
};

/** What a new Problem is known by when it is picked from the LeetCode list. */
type ProblemFields = Partial<Pick<Problem, "leetcode_number" | "difficulty" | "url" | "topic_id">>;

/** How a write went: `unknown` when no answer came, so the database may have it. */
type Outcome = "ok" | "refused" | "unknown";

type Update = (state: TrackerState) => TrackerState;

const OFFLINE = "Could not reach the server.";

function patched<T extends { id: string }>(items: T[], id: string, patch: Partial<T>): T[] {
  return items.map((item) => (item.id === id ? { ...item, ...patch } : item));
}

/** The values `patch` is about to replace. */
function previous<T extends { id: string }>(items: T[], id: string, patch: Partial<T>): Partial<T> {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) return {};
  return Object.fromEntries(
    Object.keys(patch).map((key) => [key, item[key as keyof T]]),
  ) as Partial<T>;
}

/**
 * The Tracker's data with optimistic updates: an edit of a saved row applies at once, is sent, and
 * is undone (with a toast) when refused. A new row is a draft (docs/adr/0008) that is sent with its
 * first value; when that fails it stays, with its values, until it is saved or deleted.
 * `readOnly` (the demo) skips every mutation: nothing is applied or sent.
 */
export function createTrackerStore({
  initial,
  api,
  pending,
  readOnly,
  notify,
  onLimitReached,
  onSaved,
}: {
  initial: { problems: Problem[]; attempts: Attempt[] };
  api: TrackerApi;
  pending: PendingRows;
  readOnly: boolean;
  notify: (message: string) => void;
  onLimitReached: () => void;
  /** Something other pages show has changed. */
  onSaved: () => void;
}) {
  let state: TrackerState = { ...initial, draft: null, unsaved: [] };
  const listeners = new Set<() => void>();
  const update = (apply: Update) => {
    const next = apply(state);
    if (next === state) return;
    state = next;
    for (const listener of listeners) listener();
  };

  function refuse() {
    if (readOnly) notify(DEMO_READONLY_MESSAGE);
    return readOnly;
  }

  async function send(
    action: () => Promise<ActionResult<unknown>>,
    { silent = false } = {},
  ): Promise<Outcome> {
    let outcome: Outcome = "refused";
    let error = OFFLINE;
    try {
      const result = await action();
      if (result.ok) {
        onSaved();
        return "ok";
      }
      error = result.error;
    } catch {
      outcome = "unknown";
    }
    if (!silent) {
      if (error === LIMIT_ERROR) onLimitReached();
      else notify(`Not saved: ${error}`);
    }
    return outcome;
  }

  /** A row's values as they are now. */
  function live(row: DraftStart): DraftStart {
    return {
      attempt: state.attempts.find((item) => item.id === row.attempt.id) ?? row.attempt,
      problem: state.problems.find((item) => item.id === row.problem.id) ?? row.problem,
      newProblem: row.newProblem,
    };
  }

  /** Keeps the copy in the tab in step with what has been entered. */
  function keepCopies() {
    for (const row of state.unsaved) if (row.status !== "untouched") pending.put(live(row));
  }

  /** Inserts under way, by Attempt. */
  const inserts = new Map<string, Promise<Outcome>>();

  /** Inserts an unsaved row with everything entered so far. */
  function save(attemptId: string, options: { silent?: boolean } = {}): Promise<Outcome> {
    const underWay = inserts.get(attemptId);
    if (underWay) return underWay;
    if (!unsavedRow(state, attemptId)) return Promise.resolve("ok");
    // No answer yet to an earlier try: then a refusal of this one does not mean it is not there.
    const before = unsavedRow(state, attemptId)?.status;
    const insert = async (): Promise<Outcome> => {
      const row = unsavedRow(state, attemptId);
      if (!row) return "refused";
      const owner = row.newProblem ? undefined : ownerOfProblem(state, row.problem.id);
      // Its Problem first. If that fails the user has been told, and this row waits with it.
      if (owner && (await save(owner.attempt.id, options)) !== "ok") return "refused";
      const current = unsavedRow(state, attemptId);
      if (!current) return "refused";
      const { attempt, problem, newProblem } = live(current);
      return send(
        () =>
          newProblem ? api.createProblemWithAttempt(problem, attempt) : api.createAttempt(attempt),
        options,
      );
    };
    update((current) => setStatus(current, attemptId, "saving"));
    keepCopies();
    const result = insert().then((outcome) => {
      inserts.delete(attemptId);
      if (outcome === "ok") {
        pending.remove(attemptId);
        update((current) => markSaved(current, attemptId));
        return outcome;
      }
      const failed = outcome === "unknown" || before === "unknown" ? "unknown" : "failed";
      update((current) => setStatus(current, attemptId, failed));
      return failed === "unknown" ? "unknown" : "refused";
    });
    inserts.set(attemptId, result);
    return result;
  }

  /** The insert that has to be through before a Problem or an Attempt can be written to. */
  function insertOf(id: string) {
    return inserts.get(id) ?? inserts.get(ownerOfProblem(state, id)?.attempt.id ?? "");
  }

  /**
   * Edits a row. One that is not saved is inserted with the edit; one that is being inserted is
   * updated afterwards, or keeps the edit for the next try when the insert fails.
   */
  async function edit(
    id: string,
    unsavedId: string | undefined,
    apply: Update,
    undo: Update,
    action: () => Promise<ActionResult<unknown>>,
  ) {
    const insert = insertOf(id);
    update(apply);
    keepCopies();
    if (insert) {
      if ((await insert) !== "ok") return;
    } else if (unsavedId) {
      await save(unsavedId);
      return;
    }
    if ((await send(action)) !== "ok") update(undo);
  }

  function patchProblem(id: string, patch: Partial<Problem>) {
    if (refuse()) return;
    const set =
      (values: Partial<Problem>): Update =>
      (current) => ({ ...current, problems: patched(current.problems, id, values) });
    const before = previous(state.problems, id, patch);
    const owner = ownerOfProblem(state, id)?.attempt.id;
    void edit(id, owner, set(patch), set(before), () => api.updateProblem(id, patch));
  }

  function patchAttempt(id: string, patch: Partial<Attempt>) {
    if (refuse()) return;
    const set =
      (values: Partial<Attempt>): Update =>
      (current) => ({ ...current, attempts: patched(current.attempts, id, values) });
    const before = previous(state.attempts, id, patch);
    const unsaved = unsavedRow(state, id) ? id : undefined;
    void edit(id, unsaved, set(patch), set(before), () => api.updateAttempt(id, patch));
  }

  /** Starts logging an attempt of a known Problem; nothing is sent. Returns the row to log into. */
  function logAttempt(problemId: string): string | null {
    if (refuse()) return null;
    const { draft } = state;
    // Asked again while the row is still untouched: it is the row wanted.
    if (
      draft?.problem.id === problemId &&
      unsavedRow(state, draft.attempt.id)?.status === "untouched"
    )
      return draft.attempt.id;
    const problem = state.problems.find((item) => item.id === problemId);
    if (!problem) return null;
    const now = new Date().toISOString();
    const attempt = blankAttempt({ id: newId(), problemId, date: todayIso(), now });
    update((current) => startDraft(current, { problem, attempt, newProblem: false }));
    return attempt.id;
  }

  /** Starts logging the first attempt of a new Problem; nothing is sent. Returns the row. */
  function logNewProblem(name: string, fields: ProblemFields = {}): string | null {
    if (refuse()) return null;
    const now = new Date().toISOString();
    const problem = { ...blankProblem({ id: newId(), name: name.trim(), now }), ...fields };
    const attempt = blankAttempt({ id: newId(), problemId: problem.id, date: todayIso(), now });
    update((current) => startDraft(current, { problem, attempt, newProblem: true }));
    return attempt.id;
  }

  /** Done: the row is saved as it is (a date alone is a log). */
  function finishDraft() {
    if (state.draft) void save(state.draft.attempt.id);
    update(endDraft);
  }

  /** Esc, or moving on: an untouched row is forgotten, any other stays. */
  function leaveDraft() {
    update(endDraft);
  }

  /** Tries every unsaved row with values again. */
  function retry(options: { silent?: boolean } = {}) {
    if (readOnly) return;
    for (const row of state.unsaved)
      if (row.status !== "untouched") void save(row.attempt.id, options);
  }

  function retryRow(attemptId: string) {
    if (!refuse()) void save(attemptId);
  }

  /** Brings back what an earlier visit could not save, and tries again without nagging. */
  function restore() {
    if (readOnly) return;
    const rows = pending.all();
    if (!rows.length) return;
    update((current) => restoreRows(current, rows));
    retry({ silent: true });
  }

  async function removeAttempt(id: string) {
    if (refuse()) return;
    const before = state;
    const row = unsavedRow(state, id);
    const removed = state.attempts.filter((attempt) => attempt.id === id);
    const insert = inserts.get(id);
    update((current) => dropRow(current, id));
    pending.remove(id);
    // Handed to another row of the same new Problem: then the Problem is not this one's to delete.
    const problemToo =
      row?.newProblem && !state.problems.some((problem) => problem.id === row.problem.id);

    let mayExist = !row || row.status === "unknown";
    if (insert) {
      const outcome = await insert;
      mayExist = outcome !== "refused";
    }
    if (!removed.length || !mayExist) return;
    const outcome = await send(() =>
      row && problemToo ? api.deleteProblem(row.problem.id) : api.deleteAttempt(id),
    );
    if (outcome === "ok") return;
    if (!row) {
      update((current) => ({ ...current, attempts: [...current.attempts, ...removed] }));
      return;
    }
    const problem = before.problems.find((item) => item.id === row.problem.id) ?? row.problem;
    const back = { attempt: removed[0], problem, newProblem: Boolean(problemToo) };
    update((current) => restoreRows(current, [back]));
    keepCopies();
  }

  async function removeProblem(id: string) {
    if (refuse()) return;
    const problems = state.problems.filter((problem) => problem.id === id);
    const attempts = state.attempts.filter((attempt) => attempt.problem_id === id);
    const unsaved = state.unsaved.filter((row) => row.problem.id === id);
    const waitFor = unsaved.map((row) => inserts.get(row.attempt.id));
    const copies = unsaved.filter((row) => row.status !== "untouched").map(live);
    update((current) => ({
      problems: current.problems.filter((problem) => problem.id !== id),
      attempts: current.attempts.filter((attempt) => attempt.problem_id !== id),
      unsaved: current.unsaved.filter((row) => row.problem.id !== id),
      draft: current.draft?.problem.id === id ? null : current.draft,
    }));
    for (const row of unsaved) pending.remove(row.attempt.id);
    await Promise.all(waitFor);
    if ((await send(() => api.deleteProblem(id))) === "ok") return;
    const gone = new Set(unsaved.map((row) => row.attempt.id));
    update((current) =>
      restoreRows(
        {
          ...current,
          problems: [...current.problems, ...problems],
          attempts: [...current.attempts, ...attempts.filter((attempt) => !gone.has(attempt.id))],
        },
        copies,
      ),
    );
    keepCopies();
  }

  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    patchProblem,
    patchAttempt,
    logAttempt,
    logNewProblem,
    finishDraft,
    leaveDraft,
    retry,
    retryRow,
    restore,
    removeAttempt,
    removeProblem,
  };
}

export type TrackerEngine = ReturnType<typeof createTrackerStore>;
