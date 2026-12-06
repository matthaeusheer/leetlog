"use client";

import { Pencil } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { GOAL_MAX } from "@/lib/assessment/goal";
import { updateInterviewGoal } from "./actions";

const PLACEHOLDER = "By the end of January I want to be ready for a Google-level tech interview.";

/**
 * The Interview goal in the user's own words. A click on it edits it in place: Enter or Save
 * saves, Esc or Cancel goes back. A failed save keeps the text and offers Save again.
 */
export function GoalStatement({ goal }: { goal: string | null }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(goal ?? "");
  const [shown, setShown] = useState(goal);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const field = useRef<HTMLTextAreaElement>(null);

  function edit() {
    setDraft(shown ?? "");
    setError(null);
    setEditing(true);
  }
  function cancel() {
    setEditing(false);
    setError(null);
  }
  function save() {
    setError(null);
    startSave(async () => {
      const result = await updateInterviewGoal(draft);
      if (!result.ok) {
        setError(result.error);
        field.current?.focus();
        return;
      }
      setShown(result.data.goal);
      setEditing(false);
    });
  }

  if (!editing) {
    return (
      <Card>
        <button
          type="button"
          onClick={edit}
          className="group flex w-full cursor-text items-start gap-3 rounded-card p-4 text-left sm:p-6"
        >
          {shown ? (
            <span className="flex-1 text-20 text-gray-12">{shown}</span>
          ) : (
            <span className="flex flex-1 flex-col gap-1">
              <span className="font-medium text-14 text-gray-12">Set your interview goal</span>
              <span className="text-20 text-gray-9">e.g. {PLACEHOLDER}</span>
            </span>
          )}
          <Pencil
            aria-hidden="true"
            className="mt-1 size-4 shrink-0 text-gray-9 group-hover:text-gray-11"
          />
          <span className="sr-only">Edit goal</span>
        </button>
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-3 p-4 sm:p-6">
      <textarea
        ref={field}
        // biome-ignore lint/a11y/noAutofocus: the user just asked to edit this field
        autoFocus
        value={draft}
        maxLength={GOAL_MAX}
        rows={2}
        aria-label="Interview goal"
        placeholder={PLACEHOLDER}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={(event) => event.currentTarget.select()}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            save();
          }
          if (event.key === "Escape") cancel();
        }}
        className="w-full resize-none bg-transparent text-20 text-gray-12 outline-none placeholder:text-gray-9"
      />
      <div className="flex items-center justify-end gap-2">
        {error ? (
          <p role="alert" className="mr-auto text-13 text-danger">
            {error}
          </p>
        ) : null}
        <Button size="sm" variant="ghost" onClick={cancel} disabled={saving}>
          Cancel
        </Button>
        <Button size="sm" variant="primary" onClick={save} disabled={saving} aria-busy={saving}>
          Save
        </Button>
      </div>
    </Card>
  );
}
