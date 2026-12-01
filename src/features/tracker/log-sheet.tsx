"use client";

import { ChevronLeft, Plus, Search, X } from "lucide-react";
import { Dialog as D } from "radix-ui";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { DatePicker } from "@/components/ui/date-picker";
import { fieldClass, Label } from "@/components/ui/input";
import { MarkdownEditor } from "@/components/ui/markdown-editor";
import { ProblemName } from "@/components/ui/problem-name";
import {
  draftLinksState,
  KindLinkRows,
  type LinksState,
  useStoredLinks,
} from "@/features/links/editable-links";
import type { LinkedEntity } from "@/features/links/queries";
import type { SuggestInput } from "@/features/links/suggest-input";
import { useSuggestions } from "@/features/links/use-suggestions";
import { cn } from "@/lib/cn";
import { todayIso } from "@/lib/dates";
import { difficultyTint, SOLVE_STATUSES, solveTint } from "@/lib/enums";
import {
  type LeetcodeProblem,
  loadedLeetcodeCatalog,
  loadLeetcodeCatalog,
} from "@/lib/knowledge/leetcode-catalog";
import type { Attempt, Problem } from "@/lib/types";
import { type AttemptForm, cleanMinutes, formChanged, formFromAttempt } from "./attempt-form";
import { type Hit, problemHits } from "./problem-hits";
import { PROBLEM_LINK_ROWS, problemSuggestInput, sameLinks } from "./problem-links";
import { blankAttempt } from "./tracker-state";
import { useListWindow } from "./use-list-window";
import type { SheetLinks } from "./use-sheet-links";

/** What the form logs or edits. */
export type LogTarget =
  | { kind: "existing"; problem: Problem }
  /** A new Problem: from the LeetCode list (`entry`) or a custom name. */
  | { kind: "new"; name: string; entry: LeetcodeProblem | null }
  /** `unsaved`: its insert failed, so Save sends it again even when nothing changed. */
  | { kind: "edit"; problem: Problem; attempt: Attempt; unsaved: boolean };

/**
 * The Log sheet on phones: picking a problem (`pick`), then the attempt form. `back` is whether
 * the form came from the pick step (it then goes back there instead of closing).
 */
export type LogSheetState =
  | { step: "pick"; query: string }
  | { step: "form"; target: LogTarget; back: boolean };

const blank = () => blankAttempt({ id: "", problemId: "", date: todayIso(), now: "" });

function targetKey(target: LogTarget) {
  if (target.kind === "edit") return `edit:${target.attempt.id}`;
  if (target.kind === "existing") return `log:${target.problem.id}`;
  return `new:${target.entry?.number ?? target.name}`;
}

/** The fields the form starts from, and what Save compares with. */
function baseOf(target: LogTarget, attempts: Attempt[]) {
  if (target.kind !== "edit") return blank();
  return attempts.find((attempt) => attempt.id === target.attempt.id) ?? target.attempt;
}

const sheetButton =
  "inline-flex size-tap shrink-0 items-center justify-center rounded-control text-gray-11 hover:bg-gray-4 hover:text-gray-12 focus-visible:-outline-offset-2";

/** What was typed in the form: the attempt, and links picked for a Problem not saved yet. */
type Typed = { form: AttemptForm; links: LinkedEntity[] };

/** Full screen, below `sm` only: the grid does all of this from `sm` up. */
export function LogSheet({
  state,
  onStateChange,
  problems,
  attempts,
  recent,
  attemptCounts,
  canCreate,
  links,
  onSave,
}: {
  state: LogSheetState | null;
  onStateChange: (state: LogSheetState | null) => void;
  problems: Problem[];
  attempts: Attempt[];
  /** Your problems, last attempted first: offered before anything is typed. */
  recent: Problem[];
  attemptCounts: Map<string, number>;
  /** Whether a new Problem may be added (else the limit is shown). */
  canCreate: () => boolean;
  /** The Problem's Templates and Patterns: rows in the form, as in the grid's Links column. */
  links: SheetLinks;
  /**
   * The Problem's id once logged; null when nothing could be logged (the limit was reached
   * meanwhile): the form stays.
   */
  onSave: (target: LogTarget, form: AttemptForm) => string | null;
}) {
  // Typed but neither saved nor cancelled (the sheet was closed): there again when it reopens.
  const kept = useRef(new Map<string, Typed>());
  const current = useRef<{ key: string; typed: Typed; changed: boolean } | null>(null);

  const keep = () => {
    const typed = current.current;
    if (typed?.changed) kept.current.set(typed.key, typed.typed);
    current.current = null;
  };
  const forget = (target: LogTarget) => {
    kept.current.delete(targetKey(target));
    current.current = null;
  };
  const close = () => {
    keep();
    onStateChange(null);
  };

  let title = "Log an attempt";
  let heading: React.ReactNode = title;
  if (state?.step === "form") {
    const { target } = state;
    const name = target.kind === "new" ? target.name : target.problem.name;
    const number = target.kind === "new" ? target.entry?.number : target.problem.leetcode_number;
    title = target.kind === "edit" ? `Edit attempt of ${name}` : `Log an attempt of ${name}`;
    heading = <ProblemName name={name} number={number} align={false} />;
  }

  return (
    <D.Root open={state !== null} onOpenChange={(open) => !open && close()}>
      <D.Portal>
        <D.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 flex animate-fade-in flex-col bg-gray-1 pt-safe pb-safe text-gray-12 outline-none sm:hidden"
        >
          <div className="flex h-12 shrink-0 items-center gap-1 border-gray-6 border-b px-1">
            {state?.step === "form" && state.back ? (
              <button
                type="button"
                className={sheetButton}
                onClick={() => {
                  keep();
                  onStateChange({ step: "pick", query: "" });
                }}
              >
                <ChevronLeft className="size-5" strokeWidth={1.5} />
                <span className="sr-only">Back</span>
              </button>
            ) : (
              <span className="w-2 shrink-0" />
            )}
            <D.Title className="min-w-0 flex-1 truncate font-medium text-14">
              <span className="sr-only">{title}</span>
              <span aria-hidden="true">{heading}</span>
            </D.Title>
            <D.Close className={sheetButton}>
              <X className="size-5" strokeWidth={1.5} />
              <span className="sr-only">Close</span>
            </D.Close>
          </div>
          {state?.step === "pick" ? (
            <PickStep
              query={state.query}
              onQuery={(query) => onStateChange({ step: "pick", query })}
              problems={problems}
              recent={recent}
              attemptCounts={attemptCounts}
              onPick={(target) => {
                if (target.kind === "new" && !canCreate()) return;
                onStateChange({ step: "form", target, back: true });
              }}
            />
          ) : state?.step === "form" ? (
            <FormStep
              key={targetKey(state.target)}
              target={state.target}
              base={baseOf(state.target, attempts)}
              initial={kept.current.get(targetKey(state.target))}
              attempts={attempts}
              links={links}
              onChange={(typed, changed) => {
                current.current = { key: targetKey(state.target), typed, changed };
              }}
              onCancel={() => {
                forget(state.target);
                onStateChange(state.back ? { step: "pick", query: "" } : null);
              }}
              onSave={(form, draftLinks) => {
                const problemId = onSave(state.target, form);
                if (!problemId) return;
                // Sent once the Problem is saved (its insert is the Tracker's).
                if (draftLinks) links.queue(problemId, draftLinks);
                forget(state.target);
                onStateChange(null);
              }}
            />
          ) : null}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

const rowClass =
  "flex min-h-tap w-full items-center gap-2 px-4 text-left text-14 hover:bg-gray-2 focus-visible:-outline-offset-2 active:bg-gray-3";

function PickStep({
  query,
  onQuery,
  problems,
  recent,
  attemptCounts,
  onPick,
}: {
  query: string;
  onQuery: (query: string) => void;
  problems: Problem[];
  recent: Problem[];
  attemptCounts: Map<string, number>;
  onPick: (target: LogTarget) => void;
}) {
  const [catalog, setCatalog] = useState<LeetcodeProblem[]>(loadedLeetcodeCatalog);
  useEffect(() => {
    loadLeetcodeCatalog().then(setCatalog);
  }, []);
  const hits = useMemo(() => problemHits(query, problems, catalog), [query, problems, catalog]);
  const page = useListWindow(hits.hits, hits.browsing);
  const mine = hits.browsing ? [] : hits.hits.filter((hit) => hit.kind === "mine");
  const fromCatalog = hits.browsing ? [] : hits.hits.filter((hit) => hit.kind === "catalog");

  const pickHit = (hit: Hit) =>
    onPick(
      hit.kind === "mine"
        ? { kind: "existing", problem: hit.problem }
        : { kind: "new", name: hit.entry.title, entry: hit.entry },
    );

  const problemRow = (problem: Problem) => {
    const count = attemptCounts.get(problem.id) ?? 0;
    return (
      <li key={problem.id}>
        <button
          type="button"
          className={rowClass}
          onClick={() => onPick({ kind: "existing", problem })}
        >
          <ProblemName name={problem.name} number={problem.leetcode_number} className="flex-1" />
          <Difficulty value={problem.difficulty} />
          <span className="w-8 shrink-0 text-right text-12 text-gray-10 tabular-nums">
            {count ? `${count}×` : ""}
          </span>
        </button>
      </li>
    );
  };

  const hitRow = (hit: Hit) => {
    if (hit.kind === "mine") return problemRow(hit.problem);
    return (
      <li key={hit.key}>
        <button type="button" className={rowClass} onClick={() => pickHit(hit)}>
          <ProblemName name={hit.title} number={hit.number} className="flex-1" />
          <Difficulty value={hit.entry.difficulty} />
          <span className="w-8 shrink-0" />
        </button>
      </li>
    );
  };

  // Enter picks the best match; with nothing typed it picks nothing.
  const first = hits.browsing ? undefined : hits.hits[0];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 p-4 pb-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-3 left-3 size-4 text-gray-9"
            strokeWidth={1.5}
          />
          {/* 16px: iOS zooms into smaller fields. */}
          <input
            type="text"
            inputMode="search"
            // biome-ignore lint/a11y/noAutofocus: the sheet was opened to type here
            autoFocus
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              if (first) pickHit(first);
              else if (hits.custom) onPick({ kind: "new", name: hits.custom, entry: null });
            }}
            enterKeyHint="go"
            autoComplete="off"
            spellCheck={false}
            placeholder="Problem name or number"
            aria-label="Problem"
            className={cn(fieldClass, "h-10 pl-10 text-16")}
          />
        </div>
      </div>
      <div ref={page.root} className="min-h-0 flex-1 overflow-y-auto pb-4">
        {hits.browsing && recent.length ? (
          <Group heading="Your problems">{recent.map(problemRow)}</Group>
        ) : null}
        {hits.browsing && page.shown.length ? (
          <Group heading={recent.length ? "All problems" : undefined}>
            {page.shown.map(hitRow)}
          </Group>
        ) : null}
        <div ref={page.sentinel} aria-hidden />
        {mine.length ? <Group heading="Your problems">{mine.map(hitRow)}</Group> : null}
        {fromCatalog.length ? <Group heading="LeetCode">{fromCatalog.map(hitRow)}</Group> : null}
        {hits.custom ? (
          <Group heading={hits.hits.length ? undefined : "No match"}>
            <li>
              <button
                type="button"
                className={rowClass}
                onClick={() =>
                  hits.custom && onPick({ kind: "new", name: hits.custom, entry: null })
                }
              >
                <Plus className="size-4 shrink-0 text-gray-10" strokeWidth={1.5} />
                <span className="truncate">Add “{hits.custom}” as a custom problem</span>
              </button>
            </li>
          </Group>
        ) : null}
      </div>
    </div>
  );
}

function Group({ heading, children }: { heading?: string; children: React.ReactNode }) {
  return (
    <section className="pt-2">
      {heading ? <h3 className="px-4 pt-2 pb-1 text-12 text-gray-10">{heading}</h3> : null}
      <ul>{children}</ul>
    </section>
  );
}

function Difficulty({ value }: { value: Problem["difficulty"] }) {
  return value ? (
    <Chip appearance="text" tint={difficultyTint[value]}>
      {value}
    </Chip>
  ) : null;
}

function FormStep({
  target,
  base,
  initial,
  attempts,
  links,
  onChange,
  onCancel,
  onSave,
}: {
  target: LogTarget;
  base: Attempt;
  initial: Typed | undefined;
  attempts: Attempt[];
  links: SheetLinks;
  onChange: (typed: Typed, changed: boolean) => void;
  onCancel: () => void;
  /** `draftLinks`: links picked for a Problem not saved yet (null: they were saved at once). */
  onSave: (form: AttemptForm, draftLinks: LinkedEntity[] | null) => void;
}) {
  const [form, setForm] = useState<AttemptForm>(() => initial?.form ?? formFromAttempt(base));
  const changed = formChanged(form, base);
  const set = (patch: Partial<AttemptForm>) => setForm((before) => ({ ...before, ...patch }));

  // A saved Problem's links are saved at once, as everywhere; a new one's wait for its insert.
  const problemId = target.kind === "new" ? null : target.problem.id;
  const [stored] = useState(() => problemId !== null && links.isSaved(problemId));
  const [queuedBefore] = useState(() => (problemId && !stored ? links.queued(problemId) : []));
  const [draftLinks, setDraftLinks] = useState<LinkedEntity[]>(
    () => initial?.links ?? queuedBefore,
  );
  const linksChanged = !stored && !sameLinks(draftLinks, queuedBefore);
  useEffect(
    () => onChange({ form, links: draftLinks }, changed || linksChanged),
    [form, draftLinks, changed, linksChanged, onChange],
  );
  // Nothing to send: an edit that changed nothing. A new attempt is a log with its date alone.
  const nothingToSend = target.kind === "edit" && !target.unsaved && !changed && !linksChanged;

  // The matcher reads the Problem with the reflection being typed in place of the stored one.
  const others = problemId
    ? attempts.filter(
        (attempt) =>
          attempt.problem_id === problemId &&
          (target.kind !== "edit" || attempt.id !== target.attempt.id),
      )
    : [];
  const suggestInput = (current: LinkedEntity[]) =>
    problemSuggestInput(
      target.kind === "new"
        ? { name: target.name, leetcode_number: target.entry?.number ?? null, topic_id: null }
        : stored
          ? target.problem
          : { ...target.problem, id: undefined },
      [...others, { reflection: form.reflection }],
      current,
    );

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(form, stored ? null : draftLinks);
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <Label>Date</Label>
            <DatePicker
              ariaLabel="Date"
              className="h-10 px-3 text-16"
              value={form.date}
              onChange={(value) => value && set({ date: value })}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="attempt-minutes">Minutes</Label>
            <input
              id="attempt-minutes"
              inputMode="numeric"
              enterKeyHint="next"
              autoComplete="off"
              value={form.minutes}
              onChange={(event) => set({ minutes: cleanMinutes(event.target.value) })}
              className={cn(fieldClass, "h-10 text-16 tabular-nums")}
            />
          </div>
        </div>
        <fieldset className="flex flex-col gap-1">
          <legend className="pb-1 font-medium text-12 text-gray-11">Solved?</legend>
          <div className="grid grid-cols-2 gap-2">
            {SOLVE_STATUSES.map((status) => {
              const selected = form.solved === status;
              return (
                <button
                  key={status}
                  type="button"
                  aria-pressed={selected}
                  // Tapping the chosen one again clears it.
                  onClick={() => set({ solved: selected ? null : status })}
                  className={cn(
                    "flex h-10 items-center rounded-control border px-3 transition-colors duration-150 ease-out",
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
          <Label>Redo</Label>
          <DatePicker
            ariaLabel="Redo date"
            className="h-10 px-3 text-16"
            value={form.redo}
            onChange={(value) => set({ redo: value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label
            id="attempt-reflection-label"
            onClick={() => document.getElementById("attempt-reflection")?.focus()}
          >
            Reflection
          </Label>
          <MarkdownEditor
            id="attempt-reflection"
            aria-labelledby="attempt-reflection-label"
            value={form.reflection}
            onChange={(reflection) => set({ reflection })}
            maxLength={20000}
            placeholder="What did you learn?"
            className="min-h-32"
          />
        </div>
        {stored && problemId ? (
          <StoredLinkRows
            problemId={problemId}
            initial={links.stored[problemId] ?? []}
            onChange={links.onChange}
            suggestInput={suggestInput}
          />
        ) : (
          <LinkRows
            state={draftLinksState(draftLinks, setDraftLinks)}
            suggestInput={suggestInput}
          />
        )}
      </div>
      <div className="flex shrink-0 gap-2 border-gray-6 border-t p-4">
        <Button type="button" className="h-tap flex-1 text-16" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={nothingToSend}
          className="h-tap flex-1 text-16"
        >
          Save
        </Button>
      </div>
    </form>
  );
}

/** A saved Problem's Templates and Patterns: saved as they change, the Links column follows. */
function StoredLinkRows({
  problemId,
  initial,
  onChange,
  suggestInput,
}: {
  problemId: string;
  initial: LinkedEntity[];
  onChange: (problemId: string, links: LinkedEntity[]) => void;
  suggestInput: (links: LinkedEntity[]) => SuggestInput;
}) {
  const report = useCallback(
    (list: LinkedEntity[]) => onChange(problemId, list),
    [onChange, problemId],
  );
  const state = useStoredLinks({ kind: "problem", id: problemId }, initial, report);
  return <LinkRows state={state} suggestInput={suggestInput} />;
}

/** The Problem's Templates and Patterns rows, sized for touch, with their Suggested links. */
function LinkRows({
  state,
  suggestInput,
}: {
  state: LinksState;
  suggestInput: (links: LinkedEntity[]) => SuggestInput;
}) {
  const input = suggestInput(state.links);
  const suggestions = useSuggestions(input);
  return (
    <KindLinkRows
      state={state}
      rows={PROBLEM_LINK_ROWS}
      topics={input.topicIds}
      suggestions={suggestions}
      touch
    />
  );
}
