"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { LIMIT_ERROR } from "@/lib/billing/limit";
import { todayIso } from "@/lib/dates";
import { DEMO_READONLY_MESSAGE } from "@/lib/demo/config";
import type { Difficulty } from "@/lib/enums";
import type { ActionResult, Attempt, Problem } from "@/lib/types";
import {
  createAttempt,
  createProblemWithAttempt,
  deleteAttempt,
  deleteProblem,
  updateAttempt,
  updateProblem,
} from "./actions";

type State = { problems: Problem[]; attempts: Attempt[] };

function blankAttempt(id: string, problemId: string, date: string): Attempt {
  const now = new Date().toISOString();
  return {
    id,
    problem_id: problemId,
    attempted_on: date,
    time_taken_min: null,
    redo_on: null,
    review_on: null,
    solved: null,
    reflection: null,
    created_at: now,
    updated_at: now,
  };
}

/**
 * Tracker state with optimistic updates: every edit applies locally first,
 * then runs the server action, and rolls back (with a toast) on error.
 * `readOnly` (the demo) skips every mutation: nothing is applied or sent.
 */
export function useTrackerStore(
  initial: State,
  options: { onLimitReached?: () => void; readOnly?: boolean } = {},
) {
  const { onLimitReached, readOnly = false } = options;
  const [state, setState] = useState<State>(initial);
  const stateRef = useRef(state);
  stateRef.current = state;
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

  const run = useCallback(
    async <T>(
      apply: (state: State) => State,
      action: () => Promise<ActionResult<T>>,
    ): Promise<ActionResult<T>> => {
      if (readOnly) {
        notify(DEMO_READONLY_MESSAGE, "danger");
        return { ok: false, error: DEMO_READONLY_MESSAGE };
      }
      const before = stateRef.current;
      setState(apply);
      const result = await action();
      if (result.ok) {
        // A save that lands after the user already left clears the cache itself.
        if (mounted.current) dirty.current = true;
        else router.refresh();
      }
      if (!result.ok) {
        setState(before);
        if (result.error === LIMIT_ERROR && onLimitReached) onLimitReached();
        else notify(`Not saved: ${result.error}`, "danger");
      }
      return result;
    },
    [notify, onLimitReached, readOnly, router],
  );

  const patchProblem = useCallback(
    (id: string, patch: Partial<Problem>) =>
      run(
        (current) => ({
          ...current,
          problems: current.problems.map((problem) =>
            problem.id === id ? { ...problem, ...patch } : problem,
          ),
        }),
        () => updateProblem(id, patch),
      ),
    [run],
  );

  const patchAttempt = useCallback(
    (id: string, patch: Partial<Attempt>) =>
      run(
        (current) => ({
          ...current,
          attempts: current.attempts.map((attempt) =>
            attempt.id === id ? { ...attempt, ...patch } : attempt,
          ),
        }),
        () => updateAttempt(id, patch),
      ),
    [run],
  );

  const addAttempt = useCallback(
    (problemId: string) => {
      const id = crypto.randomUUID();
      const date = todayIso();
      return run(
        (current) => ({
          ...current,
          attempts: [...current.attempts, blankAttempt(id, problemId, date)],
        }),
        () => createAttempt(problemId, date, id),
      ).then((result) => (result.ok ? id : null));
    },
    [run],
  );

  /** New problem + first attempt; `catalog` fills LeetCode fields (see createProblemWithAttempt). */
  const addProblem = useCallback(
    (
      name: string,
      catalog?: { number: number; difficulty: Difficulty; url: string; topic: string | null },
      topicId: string | null = null,
    ) => {
      const problemId = crypto.randomUUID();
      const attemptId = crypto.randomUUID();
      const date = todayIso();
      const now = new Date().toISOString();
      const problem: Problem = {
        id: problemId,
        name: name.trim(),
        leetcode_number: catalog?.number ?? null,
        url: catalog?.url ?? null,
        topic_id: topicId,
        difficulty: catalog?.difficulty ?? null,
        solved_before: null,
        catalog_position: null,
        created_at: now,
        updated_at: now,
      };
      return run(
        (current) => ({
          problems: [...current.problems, problem],
          attempts: [...current.attempts, blankAttempt(attemptId, problemId, date)],
        }),
        () => createProblemWithAttempt({ problemId, attemptId, name, attemptedOn: date, catalog }),
      ).then((result) => {
        if (result.ok) {
          setState((current) => ({
            ...current,
            problems: current.problems.map((item) =>
              item.id === problemId ? result.data.problem : item,
            ),
          }));
          return problemId;
        }
        return null;
      });
    },
    [run],
  );

  const removeAttempt = useCallback(
    (id: string) =>
      run(
        (current) => ({
          ...current,
          attempts: current.attempts.filter((attempt) => attempt.id !== id),
        }),
        () => deleteAttempt(id),
      ),
    [run],
  );

  const removeProblem = useCallback(
    (id: string) =>
      run(
        (current) => ({
          problems: current.problems.filter((problem) => problem.id !== id),
          attempts: current.attempts.filter((attempt) => attempt.problem_id !== id),
        }),
        () => deleteProblem(id),
      ),
    [run],
  );

  return {
    ...state,
    patchProblem,
    patchAttempt,
    addAttempt,
    addProblem,
    removeAttempt,
    removeProblem,
  };
}

export type TrackerStore = ReturnType<typeof useTrackerStore>;
