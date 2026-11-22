"use client";

import { useId, useRef, useState, useTransition } from "react";
import { CardBody } from "@/components/ui/card";
import {
  GOAL_DESCRIPTION,
  GOAL_LABEL,
  PROGRESS_GOALS,
  type ProgressGoal,
} from "@/lib/settings/goal";
import { updateProgressGoal } from "./actions";

/** Choosing a goal saves it: the choice shows at once and is put back, with the error, if saving fails.
 *  `readOnly` (the demo viewer) shows the options without letting them flip and revert. */
export function GoalCard({ goal, readOnly = false }: { goal: ProgressGoal; readOnly?: boolean }) {
  const [value, setValue] = useState(goal);
  const [error, setError] = useState<string | null>(null);
  // What the database holds as far as we know (updated by every success), the newest request,
  // how many are in flight, and the newest request's error, if it failed.
  const saved = useRef(goal);
  const latest = useRef(0);
  const inFlight = useRef(0);
  const failure = useRef<string | null>(null);
  const [, start] = useTransition();
  const errorId = useId();

  const choose = (option: ProgressGoal) => {
    if (option === value) return;
    const request = ++latest.current;
    failure.current = null;
    inFlight.current++;
    setValue(option);
    setError(null);
    start(async () => {
      // A dropped connection rejects instead of returning an error result.
      const result = await updateProgressGoal(option).catch(() => ({
        ok: false as const,
        error: "Could not save. Check your connection and try again.",
      }));
      inFlight.current--;
      if (result.ok) saved.current = option;
      else if (request === latest.current) failure.current = result.error;
      // Settle the screen once nothing is in flight, so a slow earlier save that succeeds is not
      // shown as unsaved and a failed later one never leaves the screen ahead of the database.
      if (inFlight.current > 0) return;
      setValue(saved.current);
      setError(failure.current);
    });
  };

  return (
    <CardBody title="Progress Goal">
      <fieldset
        disabled={readOnly}
        aria-describedby={error ? errorId : undefined}
        className="flex flex-col gap-1 disabled:opacity-60"
      >
        <legend className="sr-only">Progress Goal</legend>
        {PROGRESS_GOALS.map((option) => (
          <label
            key={option}
            className="flex cursor-pointer items-start gap-3 rounded-control px-2 py-2 hover:bg-gray-3 has-checked:bg-gray-3"
          >
            <input
              type="radio"
              name="progress-goal"
              value={option}
              checked={value === option}
              onChange={() => choose(option)}
              className="mt-1 size-4 accent-accent"
            />
            <span className="flex flex-col">
              <span className="font-medium text-15 text-gray-12">{GOAL_LABEL[option]}</span>
              <span className="text-13 text-gray-11">{GOAL_DESCRIPTION[option]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {error ? (
        <p id={errorId} role="alert" className="text-13 text-danger">
          {error}
        </p>
      ) : null}
    </CardBody>
  );
}
