"use client";

import { useRef, useState, useTransition } from "react";
import { CardBody } from "@/components/ui/card";
import {
  GOAL_DESCRIPTION,
  GOAL_LABEL,
  PROGRESS_GOALS,
  type ProgressGoal,
} from "@/lib/settings/goal";
import { updateProgressGoal } from "./actions";

/** Choosing a goal saves it: the choice shows at once and is put back, with the error, if saving fails. */
export function GoalCard({ goal }: { goal: ProgressGoal }) {
  const [value, setValue] = useState(goal);
  const [error, setError] = useState<string | null>(null);
  const saved = useRef(goal);
  const latest = useRef(0);
  const [, start] = useTransition();

  const choose = (option: ProgressGoal) => {
    if (option === value) return;
    const request = ++latest.current;
    setValue(option);
    setError(null);
    start(async () => {
      // A dropped connection rejects instead of returning an error result.
      const result = await updateProgressGoal(option).catch(() => ({
        ok: false as const,
        error: "Could not save. Check your connection and try again.",
      }));
      if (request !== latest.current) return;
      if (result.ok) {
        saved.current = option;
        return;
      }
      setValue(saved.current);
      setError(result.error);
    });
  };

  return (
    <CardBody title="Progress Goal">
      <fieldset className="flex flex-col gap-1">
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
        <p role="alert" className="text-13 text-danger">
          {error}
        </p>
      ) : null}
    </CardBody>
  );
}
