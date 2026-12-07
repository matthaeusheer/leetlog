"use client";

import { Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { ChipSelect } from "@/components/ui/chip-select";
import { DatePicker } from "@/components/ui/date-picker";
import { Input, Label } from "@/components/ui/input";
import { MarkdownEditor } from "@/components/ui/markdown-editor";
import { cn } from "@/lib/cn";
import { formatDayFull } from "@/lib/dates";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import type { Attempt } from "@/lib/types";
import { cleanMinutes } from "./attempt-form";
import { AttemptSubmissions } from "./attempt-submissions";
import type { EditOutcome } from "./tracker-store";
import { SOLVED_OPTIONS } from "./tracker-table";
import type { TrackerStore } from "./use-tracker-store";

/** Text typed in an Attempt view that the server refused, by `<attemptId>:<field>`. */
export type KeptText = Map<string, string>;

/** Touch-sized on phones, as in the Log sheet (16px: iOS zooms into smaller fields). */
const fieldSize = "max-sm:h-10 max-sm:text-16";

/** How long typing in the Reflection pauses before it is saved. */
export const REFLECTION_SAVE_DELAY = 800;

/**
 * The Attempt view (GLOSSARY.md): the problem sheet's second stage, where an Attempt is edited.
 * Its fields save through the Tracker's store, as in the grid.
 */
export function AttemptView({
  attempt,
  store,
  kept,
  onDeleted,
}: {
  attempt: Attempt;
  store: TrackerStore;
  /** Owned by the sheet: refused text is there again when the view is opened again. */
  kept: KeptText;
  /** Delete attempt: back to the Problem. */
  onDeleted: () => void;
}) {
  const demo = useDemo();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { patchAttempt } = store;
  const id = attempt.id;

  const minutes = useKeptField({
    key: `${id}:minutes`,
    stored: attempt.time_taken_min?.toString() ?? "",
    kept,
    save: (value) =>
      patchAttempt(id, { time_taken_min: value ? Number.parseInt(value, 10) : null }),
  });
  const reflection = useKeptField({
    key: `${id}:reflection`,
    stored: attempt.reflection ?? "",
    kept,
    delay: REFLECTION_SAVE_DELAY,
    save: (value) => patchAttempt(id, { reflection: value.trim() ? value : null }),
  });

  return (
    <div className="flex flex-col gap-6 p-4">
      <h3 className="font-medium text-20 tabular-nums tracking-tight">
        {formatDayFull(attempt.attempted_on)}
      </h3>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="flex flex-col gap-1">
          <Label>Date</Label>
          <DatePicker
            ariaLabel="Date"
            className={fieldSize}
            value={attempt.attempted_on}
            disabled={demo}
            onChange={(value) => value && patchAttempt(id, { attempted_on: value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="attempt-minutes">Minutes</Label>
          <Input
            id="attempt-minutes"
            inputMode="numeric"
            autoComplete="off"
            className={cn(fieldSize, "px-2 tabular-nums sm:text-13")}
            value={minutes.draft}
            readOnly={demo}
            aria-disabled={demo || undefined}
            aria-invalid={minutes.failed || undefined}
            title={demo ? DEMO_DISABLED_HINT : undefined}
            onChange={(event) => minutes.change(cleanMinutes(event.target.value))}
            onBlur={() => minutes.commit()}
            onKeyDown={(event) => {
              if (event.key === "Enter") minutes.commit();
            }}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label>Solved?</Label>
          <ChipSelect
            ariaLabel="Solved"
            appearance="dot"
            className={fieldSize}
            value={attempt.solved}
            options={SOLVED_OPTIONS}
            placeholder=""
            disabled={demo}
            onChange={(value) => patchAttempt(id, { solved: value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label>Redo date</Label>
          <DatePicker
            ariaLabel="Redo date"
            dueHighlight
            className={fieldSize}
            value={attempt.redo_on}
            disabled={demo}
            onChange={(value) => patchAttempt(id, { redo_on: value })}
          />
        </div>
        {minutes.failed ? (
          <NotSaved className="col-span-2 sm:col-span-4" onRetry={() => minutes.commit()} />
        ) : null}
      </section>

      {/* biome-ignore lint/a11y/noStaticElementInteractions: the editor's focusout, not a control of its own */}
      <section
        className="flex flex-col gap-1"
        // A blur saves at once what the pause would save a moment later.
        onBlur={() => reflection.commit()}
      >
        <Label
          id="attempt-reflection-label"
          onClick={() => document.getElementById("attempt-reflection")?.focus()}
        >
          Reflection
        </Label>
        <MarkdownEditor
          id="attempt-reflection"
          aria-labelledby="attempt-reflection-label"
          value={reflection.draft}
          onChange={reflection.change}
          readOnly={demo}
          maxLength={20000}
          placeholder={demo ? undefined : "What did you learn?"}
          className="min-h-32"
        />
        {reflection.failed ? <NotSaved onRetry={() => reflection.commit()} /> : null}
      </section>

      <AttemptSubmissions attemptId={id} />

      {demo ? null : (
        <section className="flex items-center justify-between border-line border-t pt-4">
          {confirmDelete ? (
            <>
              <span className="text-13 text-fg-muted">Delete this attempt?</span>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    // Nothing typed is sent for an Attempt that is gone.
                    minutes.discard();
                    reflection.discard();
                    void store.removeAttempt(id);
                    onDeleted();
                  }}
                >
                  Delete
                </Button>
              </div>
            </>
          ) : (
            <Button size="sm" variant="danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 strokeWidth={1.5} />
              Delete attempt
            </Button>
          )}
        </section>
      )}
    </div>
  );
}

/** A refused save: the text stays where it was typed (docs/ui-rules.md, never lose typed work). */
export function NotSaved({ onRetry, className }: { onRetry: () => void; className?: string }) {
  return (
    <div className={className}>
      <span className="inline-flex items-center gap-2 text-12 text-danger">
        Not saved
        <Button size="sm" onClick={onRetry}>
          Retry
        </Button>
      </span>
    </div>
  );
}

/**
 * A typed field of the Attempt view. What is typed stays shown whatever the server says: a refused
 * save keeps it (also in `kept`, for when the view is opened again) and offers Retry. `delay`:
 * saved after a pause in typing too, not only by `commit`. Unsent text is sent when the view goes.
 */
export function useKeptField({
  key,
  stored,
  kept,
  save,
  delay,
}: {
  key: string;
  stored: string;
  kept: KeptText;
  save: (value: string) => Promise<EditOutcome>;
  delay?: number;
}) {
  const [draft, setDraft] = useState(() => kept.get(key) ?? stored);
  const [failed, setFailed] = useState(() => kept.has(key));
  const latest = useRef({ draft, stored, save });
  latest.current = { draft, stored, save };
  const seq = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const discarded = useRef(false);

  /** Resolves to what the server said, or `undefined` when nothing was sent or a later save decides. */
  const commit = useCallback((): Promise<EditOutcome | undefined> => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    const { draft: value, stored: saved, save: send } = latest.current;
    if (discarded.current || (value === saved && !kept.has(key))) return Promise.resolve(undefined);
    const ticket = ++seq.current;
    // Sent: closing the field right after does not send it a second time.
    latest.current.stored = value;
    return send(value).then((outcome) => {
      // A later save of the field decides.
      if (seq.current !== ticket || discarded.current) return undefined;
      if (outcome === "refused") kept.set(key, value);
      else kept.delete(key);
      setFailed(outcome === "refused");
      return outcome;
    });
  }, [key, kept]);

  const change = useCallback(
    (value: string) => {
      setDraft(value);
      latest.current.draft = value;
      if (delay === undefined) return;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void commit(), delay);
    },
    [commit, delay],
  );

  // Back, Close or another Attempt: what was typed is not left behind.
  useEffect(
    () => () => {
      if (timer.current !== undefined || latest.current.draft !== latest.current.stored)
        void commit();
    },
    [commit],
  );

  /** The Attempt is deleted: nothing more is sent or kept. */
  const discard = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    discarded.current = true;
    kept.delete(key);
  }, [key, kept]);

  return { draft, failed, change, commit, discard };
}
