"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { CardBody, CardFooter } from "@/components/ui/card";
import {
  GOAL_DESCRIPTION,
  GOAL_LABEL,
  PROGRESS_GOALS,
  type ProgressGoal,
} from "@/lib/settings/goal";
import { updateProgressGoal } from "./actions";

export function GoalCard({ goal }: { goal: ProgressGoal }) {
  const [saved, setSaved] = useState(goal);
  const [value, setValue] = useState(goal);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    start(async () => {
      const result = await updateProgressGoal(value);
      if (!result.ok) return setError(result.error);
      setSaved(value);
      setDone(true);
    });
  };

  return (
    <form onSubmit={submit}>
      <CardBody
        title="Progress goal"
        description="What your solved count on the dashboard is measured against."
      >
        <fieldset className="flex flex-col gap-1">
          <legend className="sr-only">Progress goal</legend>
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
                onChange={() => {
                  setValue(option);
                  setDone(false);
                }}
                className="mt-1 size-4 accent-accent"
              />
              <span className="flex flex-col">
                <span className="font-medium text-15 text-gray-12">{GOAL_LABEL[option]}</span>
                <span className="text-13 text-gray-11">{GOAL_DESCRIPTION[option]}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </CardBody>
      <CardFooter>
        {error ? (
          <p role="alert" className="text-danger">
            {error}
          </p>
        ) : (
          <output>{done ? "Saved." : "The dashboard names the goal it counts against."}</output>
        )}
        <Button type="submit" variant="primary" disabled={value === saved || pending}>
          {pending ? "Saving…" : "Save"}
        </Button>
      </CardFooter>
    </form>
  );
}
