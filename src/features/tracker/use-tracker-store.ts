"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { LIMIT_ERROR } from "@/lib/billing/limit";
import { todayIso } from "@/lib/dates";
import { DEMO_READONLY_MESSAGE } from "@/lib/demo/config";
import { newId } from "@/lib/id";
import type { ActionResult, Attempt, Problem } from "@/lib/types";
import {
  createAttempt,
  createProblemWithAttempt,
  deleteAttempt,
  deleteProblem,
  updateAttempt,
  updateProblem,
} from "./actions";
import {
  blankAttempt,
  blankProblem,
  endDraft,
  markSaved,
  saveFailed,
  startDraft,
  type TrackerState,
} from "./tracker-state";

/** What a new Problem is known by when it is picked from the LeetCode list. */
type ProblemFields = Partial<Pick<Problem, "leetcode_number" | "difficulty" | "url" | "topic_id">>;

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

const OFFLINE = "Could not reach the server.";

/**
 * Tracker state with optimistic updates: every edit applies locally first,
 * then runs the server action, and rolls back (with a toast) on error.
 * A new attempt starts as a draft that only exists here until a value is
 * entered (docs/adr/0008).
 * `readOnly` (the demo) skips every mutation: nothing is applied or sent.
 */
export function useTrackerStore(
  initial: { problems: Problem[]; attempts: Attempt[] },
  options: { onLimitReached?: () => void; readOnly?: boolean } = {},
) {
  const { onLimitReached, readOnly = false } = options;
  const [state, setState] = useState<TrackerState>({ ...initial, draft: null });
  // The latest state, also between two edits in one event (type a value, press Done).
  const stateRef = useRef(state);
  const update = useCallback((apply: (state: TrackerState) => TrackerState) => {
    stateRef.current = apply(stateRef.current);
    setState(stateRef.current);
  }, []);
  const { notify } = useToast();

  // The client cache keeps other pages' data for a while (next.config staleTimes), so after
  // any saved edit it must be dropped. Not on every edit: the Tracker already shows its own
  // truth. When the user leaves, `refresh()` clears the cache and re-fetches the page they
  // land on, so the Dashboard they open next counts what they just logged.
  const router = useRouter();
  const dirty = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (dirty.current) router.refresh();
    };
  }, [router]);

  /** Runs a write and reports it: true when saved, otherwise the user has been told. */
  const send = useCallback(
    async (action: () => Promise<ActionResult<unknown>>): Promise<boolean> => {
      const result = await action().catch(
        (): ActionResult<unknown> => ({ ok: false, error: OFFLINE }),
      );
      if (!result.ok) {
        if (result.error === LIMIT_ERROR && onLimitReached) onLimitReached();
        else notify(`Not saved: ${result.error}`, "danger");
        return false;
      }
      // A save that lands after the user already left clears the cache itself.
      if (mounted.current) dirty.current = true;
      else router.refresh();
      return true;
    },
    [notify, onLimitReached, router],
  );

  const refuse = useCallback(() => {
    if (readOnly) notify(DEMO_READONLY_MESSAGE, "danger");
    return readOnly;
  }, [notify, readOnly]);

  /** Inserts under way, by the id of the Attempt and of its new Problem. */
  const inserts = useRef(new Map<string, Promise<boolean>>());

  /** Inserts the draft with everything entered so far; one that fails is a draft again. */
  const saveDraft = useCallback(async () => {
    const { draft, problems, attempts } = stateRef.current;
    if (!draft || draft.saved) return;
    const attempt = attempts.find((item) => item.id === draft.attempt.id) ?? draft.attempt;
    const problem = problems.find((item) => item.id === draft.problem.id) ?? draft.problem;
    update((current) => markSaved(current, attempt.id));
    const insert = send(() =>
      draft.newProblem ? createProblemWithAttempt(problem, attempt) : createAttempt(attempt),
    );
    const ids = draft.newProblem ? [attempt.id, problem.id] : [attempt.id];
    for (const id of ids) inserts.current.set(id, insert);
    const ok = await insert;
    for (const id of ids) inserts.current.delete(id);
    if (!ok) update((current) => saveFailed(current, draft));
  }, [send, update]);

  /**
   * Applies an edit of a saved row, sends it, and undoes just that edit when it is refused. While
   * the row's insert is under way the write waits for it; if that fails the row is a draft again,
   * which keeps the edit and sends it along the next time.
   */
  const run = useCallback(
    async (
      id: string,
      apply: (state: TrackerState) => TrackerState,
      action: () => Promise<ActionResult<unknown>>,
      undo: (state: TrackerState) => TrackerState,
    ) => {
      update(apply);
      const insert = inserts.current.get(id);
      if (insert && !(await insert)) return;
      if (!(await send(action))) update(undo);
    },
    [send, update],
  );

  const patchProblem = useCallback(
    (id: string, patch: Partial<Problem>) => {
      if (refuse()) return;
      const edit = (values: Partial<Problem>) => (current: TrackerState) => ({
        ...current,
        problems: patched(current.problems, id, values),
      });
      const { draft, problems } = stateRef.current;
      if (draft?.newProblem && !draft.saved && draft.problem.id === id) {
        update(edit(patch));
        void saveDraft();
      } else {
        const before = previous(problems, id, patch);
        void run(id, edit(patch), () => updateProblem(id, patch), edit(before));
      }
    },
    [refuse, run, saveDraft, update],
  );

  const patchAttempt = useCallback(
    (id: string, patch: Partial<Attempt>) => {
      if (refuse()) return;
      const edit = (values: Partial<Attempt>) => (current: TrackerState) => ({
        ...current,
        attempts: patched(current.attempts, id, values),
      });
      const { draft, attempts } = stateRef.current;
      if (draft && !draft.saved && draft.attempt.id === id) {
        update(edit(patch));
        void saveDraft();
      } else {
        const before = previous(attempts, id, patch);
        void run(id, edit(patch), () => updateAttempt(id, patch), edit(before));
      }
    },
    [refuse, run, saveDraft, update],
  );

  /** Starts logging an attempt of a known Problem; nothing is sent. Returns the row to log into. */
  const logAttempt = useCallback(
    (problemId: string): string | null => {
      if (refuse()) return null;
      const { draft, problems } = stateRef.current;
      // Asked again while the row is still untouched: it is the row wanted.
      if (draft && !draft.saved && draft.problem.id === problemId) return draft.attempt.id;
      const problem = problems.find((item) => item.id === problemId);
      if (!problem) return null;
      const now = new Date().toISOString();
      const attempt = blankAttempt({ id: newId(), problemId, date: todayIso(), now });
      update((current) => startDraft(current, { problem, attempt, newProblem: false }));
      return attempt.id;
    },
    [refuse, update],
  );

  /** Starts logging the first attempt of a new Problem; nothing is sent. Returns the row. */
  const logNewProblem = useCallback(
    (name: string, fields: ProblemFields = {}): string | null => {
      if (refuse()) return null;
      const now = new Date().toISOString();
      const problem = { ...blankProblem({ id: newId(), name: name.trim(), now }), ...fields };
      const attempt = blankAttempt({ id: newId(), problemId: problem.id, date: todayIso(), now });
      update((current) => startDraft(current, { problem, attempt, newProblem: true }));
      return attempt.id;
    },
    [refuse, update],
  );

  /** Done: an untouched draft is saved as it is (a date alone is a log). */
  const finishDraft = useCallback(() => {
    void saveDraft();
    update(endDraft);
  }, [saveDraft, update]);

  /** Esc, or leaving the row: an untouched draft is forgotten. */
  const leaveDraft = useCallback(() => update(endDraft), [update]);

  const removeAttempt = useCallback(
    (id: string) => {
      if (refuse()) return;
      if (stateRef.current.draft?.attempt.id === id) update(endDraft);
      const removed = stateRef.current.attempts.filter((attempt) => attempt.id === id);
      if (!removed.length) return;
      void run(
        id,
        (current) => ({
          ...current,
          attempts: current.attempts.filter((attempt) => attempt.id !== id),
        }),
        () => deleteAttempt(id),
        (current) => ({ ...current, attempts: [...current.attempts, ...removed] }),
      );
    },
    [refuse, run, update],
  );

  const removeProblem = useCallback(
    (id: string) => {
      if (refuse()) return;
      if (stateRef.current.draft?.problem.id === id) update(endDraft);
      const problems = stateRef.current.problems.filter((problem) => problem.id === id);
      const attempts = stateRef.current.attempts.filter((attempt) => attempt.problem_id === id);
      void run(
        id,
        (current) => ({
          ...current,
          problems: current.problems.filter((problem) => problem.id !== id),
          attempts: current.attempts.filter((attempt) => attempt.problem_id !== id),
        }),
        () => deleteProblem(id),
        (current) => ({
          ...current,
          problems: [...current.problems, ...problems],
          attempts: [...current.attempts, ...attempts],
        }),
      );
    },
    [refuse, run, update],
  );

  return {
    ...state,
    patchProblem,
    patchAttempt,
    logAttempt,
    logNewProblem,
    finishDraft,
    leaveDraft,
    removeAttempt,
    removeProblem,
  };
}

export type TrackerStore = ReturnType<typeof useTrackerStore>;
