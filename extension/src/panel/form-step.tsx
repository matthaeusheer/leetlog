import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { ChipSelect } from "@/components/ui/chip-select";
import { fieldClass, Label } from "@/components/ui/input";
import { cleanMinutes } from "@/features/tracker/attempt-form";
import { PROBLEM_LIMIT } from "@/lib/billing/limit";
import { cn } from "@/lib/cn";
import { todayIso } from "@/lib/dates";
import { DIFFICULTIES, difficultyTint, LOGGED_SOLVE_STATUSES, solveTint } from "@/lib/enums";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import { newId } from "@/lib/id";
import { COLUMN_LIMITS } from "@/lib/limits";
import type { Prefill } from "../problem-state";
import type { Saved } from "../protocol";
import { ask, drafts, LEETLOG_URL, lastProblem, markSaved } from "./chrome";
import { DateCalendar, DateTrigger } from "./date-field";
import { attemptRequest, type Draft, draftKey, newDraft, type Target, targetOf } from "./log-form";
import { SCROLLS } from "./page-height";
import type { Account, PanelMode, SavedSummary } from "./panel";
import { DifficultyText, LoginButton, ProblemHeader } from "./shared";

const REFLECTION_MAX = COLUMN_LIMITS["attempts.reflection"];
/**
 * The popup has a fixed height, which Reflection fills. The in-page panel is as tall as its
 * content: Reflection is fixed there, about as tall as in the popup.
 */
const REFLECTION_HEIGHT: Record<PanelMode, { field: string; box: string }> = {
  popup: { field: "min-h-32 flex-1", box: "min-h-32 flex-1" },
  page: { field: "h-40", box: "" },
};

/** The attempt form, as the phone Log sheet's: Date, Minutes taken, Solved?, Redo date, Reflection. */
export function FormStep({
  facts,
  prefill,
  account,
  mode,
  onBack,
  onCancel,
  onSignedOut,
  onRetry,
  onSaved,
}: {
  facts: ProblemFacts;
  /** From the problem page: date, Active time, Solved? (a kept draft wins). */
  prefill: Prefill | null;
  account: Account;
  mode: PanelMode;
  onBack: (() => void) | null;
  onCancel: () => void;
  onSignedOut: () => void;
  /** Asks LeetLog for the context again (it failed). */
  onRetry: () => void;
  onSaved: (saved: Saved, summary: SavedSummary) => void;
}) {
  const context = account.status === "ready" ? account.context : null;
  const target: Target | null = useMemo(
    () => (context ? targetOf(facts, context.problems) : null),
    [context, facts],
  );
  const key = draftKey(facts);

  // The kept draft (undefined while session storage answers), else a new one once LeetLog has
  // said which Problem this is (its Topic is prefilled by name).
  const [stored, setStored] = useState<Draft | null | undefined>(undefined);
  const [draft, setDraft] = useState<Draft | null>(null);
  const typed = useRef(false);
  useEffect(() => {
    drafts.load(key).then(setStored);
  }, [key]);
  useEffect(() => {
    if (stored === undefined || typed.current) return;
    if (stored) {
      setDraft(stored);
      return;
    }
    if (account.status === "loading") return;
    setDraft((before) =>
      newDraft(
        target ?? { facts, problem: null },
        context?.topics ?? [],
        todayIso(),
        {
          problemId: before?.problemId ?? newId(),
          attemptId: before?.attemptId ?? newId(),
        },
        prefill,
      ),
    );
    // Again when the context arrives (after Log in), until something is typed.
  }, [stored, account.status, context, facts, target, prefill]);

  // One calendar open at a time, inline under its field.
  const [calendar, setCalendar] = useState<"date" | "redo" | null>(null);
  const toggle = (which: "date" | "redo") => setCalendar((open) => (open === which ? null : which));

  const [saving, setSaving] = useState(false);
  // Two quick Ctrl+Enter presses come before the re-render that disables Save.
  const sending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [limitHit, setLimitHit] = useState(false);

  const update = (patch: Partial<Draft>) => {
    if (!draft) return;
    const next = { ...draft, ...patch };
    typed.current = true;
    setDraft(next);
    drafts.save(key, next);
    lastProblem.save(facts);
  };
  const set = (patch: Partial<Draft["form"]>) =>
    draft && update({ form: { ...draft.form, ...patch } });

  const isNew = target !== null && target.problem === null;
  const limited = isNew && (limitHit || context?.canCreateProblem === false);
  const signedOut = account.status === "signed_out";

  const save = async () => {
    if (!draft || !target || sending.current || limited || signedOut) return;
    sending.current = true;
    setSaving(true);
    setError(null);
    const answer = await ask({ type: "save", body: attemptRequest(target, draft) });
    sending.current = false;
    setSaving(false);
    if (answer.kind === "ok") {
      await Promise.all([drafts.clear(key), lastProblem.clear(), markSaved(facts)]);
      onSaved(answer.value, {
        date: draft.form.date,
        minutes: cleanMinutes(draft.form.minutes),
        solved: draft.form.solved,
      });
    } else if (answer.kind === "signed_out" || answer.kind === "read_only") onSignedOut();
    else if (answer.kind === "limit") setLimitHit(true);
    else if (answer.kind === "network") setError("LeetLog can't be reached.");
    else setError(`Not saved: ${answer.error}`);
  };

  const topics = context?.topics ?? [];
  const problemTopic = target?.problem
    ? topics.find((topic) => topic.id === target.problem?.topic_id)
    : undefined;
  const ready = draft !== null;

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          save();
        }
      }}
    >
      <ProblemHeader facts={facts} onBack={onBack}>
        {target === null ? null : target.problem ? (
          <div className="flex animate-fade-in items-center gap-3">
            <DifficultyText value={target.problem.difficulty} />
            {problemTopic ? <Chip tint={problemTopic.hue}>{problemTopic.name}</Chip> : null}
          </div>
        ) : draft ? (
          <div className="grid flex-1 animate-fade-in grid-cols-2 gap-2">
            <ChipSelect
              ariaLabel="Topic"
              placeholder="Topic"
              value={draft.topicId}
              options={topics.map((topic) => ({
                value: topic.id,
                label: topic.name,
                tint: topic.hue,
              }))}
              onChange={(topicId) => update({ topicId })}
            />
            <ChipSelect
              ariaLabel="Difficulty"
              placeholder="Difficulty"
              appearance="text"
              value={draft.difficulty}
              options={DIFFICULTIES.map((value) => ({
                value,
                label: value,
                tint: difficultyTint[value],
              }))}
              onChange={(difficulty) => update({ difficulty })}
            />
          </div>
        ) : null}
      </ProblemHeader>

      <div
        {...SCROLLS}
        className={cn(
          "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4",
          ready ? "animate-fade-in" : "invisible",
        )}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <Label>Date</Label>
            <DateTrigger
              label="Date"
              value={draft?.form.date ?? todayIso()}
              open={calendar === "date"}
              onToggle={() => toggle("date")}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="attempt-minutes">Minutes taken</Label>
            <input
              id="attempt-minutes"
              inputMode="numeric"
              autoComplete="off"
              value={draft?.form.minutes ?? ""}
              onChange={(event) => set({ minutes: cleanMinutes(event.target.value) })}
              className={cn(fieldClass, "h-8 text-14 tabular-nums")}
            />
          </div>
        </div>
        {calendar === "date" ? (
          <DateCalendar
            value={draft?.form.date ?? todayIso()}
            onPick={(value) => value && set({ date: value })}
            onClose={() => setCalendar(null)}
          />
        ) : null}
        <fieldset className="flex flex-col gap-1">
          <legend className="pb-1 font-medium text-12 text-gray-11">Solved?</legend>
          <div className="grid grid-cols-2 gap-2">
            {LOGGED_SOLVE_STATUSES.map((status) => {
              const selected = draft?.form.solved === status;
              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={selected}
                  // Pressing the chosen one again clears it.
                  onClick={() => set({ solved: selected ? null : status })}
                  className={cn(
                    "flex h-8 items-center rounded-control border px-3 transition-colors duration-150 ease-out",
                    selected
                      ? "border-gray-8 bg-gray-4"
                      : "border-gray-6 bg-gray-1 hover:border-gray-7",
                  )}
                >
                  <Chip appearance="dot" tint={solveTint[status]}>
                    {status}
                  </Chip>
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="flex flex-col gap-1">
          <Label>Redo date</Label>
          <DateTrigger
            label="Redo date"
            placeholder="(Optional)"
            value={draft?.form.redo ?? null}
            open={calendar === "redo"}
            onToggle={() => toggle("redo")}
          />
        </div>
        {calendar === "redo" ? (
          <DateCalendar
            value={draft?.form.redo ?? null}
            onPick={(value) => set({ redo: value })}
            onClose={() => setCalendar(null)}
          />
        ) : null}
        <div className={cn("flex flex-col gap-1", REFLECTION_HEIGHT[mode].box)}>
          <Label htmlFor="attempt-reflection">Reflection</Label>
          {ready ? (
            <textarea
              id="attempt-reflection"
              // biome-ignore lint/a11y/noAutofocus: the panel opens to write what was learned
              autoFocus
              value={draft.form.reflection}
              onChange={(event) => set({ reflection: event.target.value })}
              maxLength={REFLECTION_MAX}
              placeholder="What did you learn?"
              className={cn(fieldClass, REFLECTION_HEIGHT[mode].field, "resize-none py-2 text-14")}
            />
          ) : (
            <div className={cn(fieldClass, REFLECTION_HEIGHT[mode].field)} />
          )}
        </div>
      </div>

      <footer className="flex shrink-0 flex-col gap-3 border-gray-6 border-t p-4">
        {error || account.status === "failed" ? (
          <p role="alert" className="text-12 text-danger">
            {error ?? (account.status === "failed" ? account.error : null)}
          </p>
        ) : null}
        {limited && !signedOut ? (
          <p className="text-13 text-gray-11">
            Free includes {PROBLEM_LIMIT} problems and you have used all {PROBLEM_LIMIT}.
          </p>
        ) : null}
        <div className="flex gap-2">
          <Button
            type="button"
            className="flex-1"
            onClick={() => {
              // Cancel forgets what was typed (Esc or closing keeps it).
              drafts.clear(key);
              lastProblem.clear();
              onCancel();
            }}
          >
            Cancel
          </Button>
          {signedOut ? (
            <LoginButton className="flex-1" />
          ) : account.status === "failed" ? (
            <Button variant="primary" className="flex-1" onClick={onRetry}>
              Retry
            </Button>
          ) : limited ? (
            <Button asChild variant="primary" className="flex-1">
              <a href={`${LEETLOG_URL}/account`} target="_blank" rel="noreferrer">
                Upgrade
              </a>
            </Button>
          ) : (
            <Button
              type="submit"
              variant="primary"
              disabled={!ready || !target || saving}
              className="flex-1"
            >
              {error ? "Retry" : "Save"}
            </Button>
          )}
        </div>
      </footer>
    </form>
  );
}
