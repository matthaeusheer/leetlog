"use client";

import { ChevronLeft, ChevronRight, ExternalLink, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { type ChipOption, ChipSelect } from "@/components/ui/chip-select";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { SuggestedTopicChip } from "@/features/knowledge/topic-picker";
import { KindLinkRows, LinksSection, useStoredLinks } from "@/features/links/editable-links";
import type { LinkedEntity } from "@/features/links/queries";
import { chipIds, useSuggestions } from "@/features/links/use-suggestions";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { solveTint } from "@/lib/enums";
import { stripMarkdown } from "@/lib/matching/text";
import { type Attempt, leetcodeUrl, type Problem } from "@/lib/types";
import { AttemptView, type KeptText } from "./attempt-view";
import { PROBLEM_LINK_ROWS, problemSuggestInput } from "./problem-links";
import { DIFFICULTY_OPTIONS } from "./tracker-table";
import type { TrackerStore } from "./use-tracker-store";

/**
 * Problem detail sheet: fields, attempt history, links and backlinks. Its second stage is the
 * Attempt view of one Attempt (`attempt`), wider; Back and Esc return to the Problem.
 */
export function ProblemSheet({
  problem,
  attempt,
  attempts,
  topicOptions,
  store,
  onLog,
  onOpenAttempt,
  onBack,
  onClose,
  onLinksChange,
}: {
  problem: Problem | null;
  /** The Attempt view's Attempt; null shows the Problem. */
  attempt: Attempt | null;
  attempts: Attempt[];
  topicOptions: ChipOption[];
  store: TrackerStore;
  /** Starts logging an attempt (on phones in the Log sheet, over this one). */
  onLog: (problemId: string) => void;
  onOpenAttempt: (attemptId: string) => void;
  /** From the Attempt view to its Problem. */
  onBack: () => void;
  onClose: () => void;
  /** Its links changed (or were loaded): the Tracker's Links column follows. */
  onLinksChange: (problemId: string, links: LinkedEntity[]) => void;
}) {
  // Refused text of Attempt views, there again when one is opened again in this page view.
  const [kept] = useState<KeptText>(() => new Map());
  const backRef = useRef<HTMLButtonElement>(null);
  const attemptId = attempt?.id ?? null;
  // The row that opened the Attempt view gets the focus back.
  const lastAttempt = useRef<string | null>(null);
  useEffect(() => {
    if (attemptId) {
      lastAttempt.current = attemptId;
      backRef.current?.focus();
      return;
    }
    if (!lastAttempt.current) return;
    // Its row, or (it was deleted) the newest one.
    const row =
      document.querySelector<HTMLElement>(`[data-attempt-row="${lastAttempt.current}"]`) ??
      document.querySelector<HTMLElement>("[data-attempt-row]");
    lastAttempt.current = null;
    if (!row) return;
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: "nearest" });
  }, [attemptId]);

  const name = problem
    ? problem.leetcode_number
      ? `${problem.leetcode_number}. ${problem.name}`
      : problem.name
    : "";
  const title = attempt ? `${name}, attempt of ${formatDate(attempt.attempted_on)}` : name;

  return (
    <Dialog open={problem !== null} onOpenChange={(open) => !open && onClose()}>
      {problem ? (
        <DialogContent
          side="right"
          wide={attempt !== null}
          title={title}
          // The Back button names the Problem; the dialog's name says which Attempt.
          heading={attempt ? <span className="sr-only">{title}</span> : undefined}
          leading={
            attempt ? (
              <button
                ref={backRef}
                type="button"
                onClick={onBack}
                className="-ml-2 inline-flex h-tap min-w-0 items-center gap-1 rounded-control px-2 font-medium text-14 text-gray-11 hover:bg-gray-4 hover:text-gray-12 sm:h-8"
              >
                <ChevronLeft className="size-4 shrink-0" strokeWidth={1.5} />
                <span className="sr-only">Back to </span>
                <span className="truncate">{name}</span>
              </button>
            ) : undefined
          }
          // Esc in the Attempt view goes back to the Problem; again closes.
          onEscapeKeyDown={(event) => {
            if (!attempt) return;
            event.preventDefault();
            onBack();
          }}
          headerActions={
            <Button size="sm" asChild>
              <a href={leetcodeUrl(problem)} target="_blank" rel="noreferrer">
                <ExternalLink strokeWidth={1.5} />
                {/* Phones: the icon alone beside Back, so the Problem's name has room. */}
                <span className={cn(attempt && "max-sm:sr-only")}>Open on LeetCode</span>
              </a>
            </Button>
          }
        >
          {/* The Problem stays mounted under the Attempt view: Back shows it as it was. */}
          <div className={cn("animate-fade-in", attempt && "hidden")}>
            <SheetBody
              key={problem.id}
              problem={problem}
              attempts={attempts}
              topicOptions={topicOptions}
              store={store}
              onLog={onLog}
              onOpenAttempt={onOpenAttempt}
              onClose={onClose}
              onLinksChange={onLinksChange}
            />
          </div>
          {attempt ? (
            <div className="animate-fade-in">
              <AttemptView
                key={attempt.id}
                attempt={attempt}
                store={store}
                kept={kept}
                onDeleted={onBack}
              />
            </div>
          ) : null}
        </DialogContent>
      ) : null}
    </Dialog>
  );
}

function SheetBody({
  problem,
  attempts,
  topicOptions,
  store,
  onLog,
  onOpenAttempt,
  onClose,
  onLinksChange,
}: {
  problem: Problem;
  attempts: Attempt[];
  topicOptions: ChipOption[];
  store: TrackerStore;
  onLog: (problemId: string) => void;
  onOpenAttempt: (attemptId: string) => void;
  onClose: () => void;
  onLinksChange: (problemId: string, links: LinkedEntity[]) => void;
}) {
  const demo = useDemo();
  const links = useStoredLinks({ kind: "problem", id: problem.id }, undefined, (list) =>
    onLinksChange(problem.id, list),
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const history = [...attempts].sort((a, b) => b.attempted_on.localeCompare(a.attempted_on));
  const suggestions = useSuggestions(problemSuggestInput(problem, history, links.links));
  // One Topic: proposed only while it has none.
  const suggestedTopics = problem.topic_id
    ? []
    : chipIds(suggestions.topic).flatMap(
        (id) => topicOptions.find((option) => option.value === id) ?? [],
      );

  const saveText = (field: "name" | "url" | "leetcode_number", raw: string) => {
    const value = raw.trim();
    if (field === "name") {
      if (value && value !== problem.name) store.patchProblem(problem.id, { name: value });
    } else if (field === "url") {
      if ((value || null) !== problem.url) store.patchProblem(problem.id, { url: value || null });
    } else {
      const number = value ? Number.parseInt(value, 10) : null;
      if (number === null || Number.isFinite(number)) {
        if (number !== problem.leetcode_number)
          store.patchProblem(problem.id, { leetcode_number: number });
      }
    }
  };

  return (
    <div className="flex flex-col gap-6 p-4">
      <section className="grid grid-cols-2 gap-3">
        <div className="col-span-2 flex flex-col gap-1">
          <Label htmlFor="problem-name">Name</Label>
          <Input
            id="problem-name"
            defaultValue={problem.name}
            readOnly={demo}
            aria-disabled={demo || undefined}
            title={demo ? DEMO_DISABLED_HINT : undefined}
            onBlur={(event) => saveText("name", event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="problem-number">LeetCode #</Label>
          <Input
            id="problem-number"
            inputMode="numeric"
            defaultValue={problem.leetcode_number ?? ""}
            readOnly={demo}
            aria-disabled={demo || undefined}
            title={demo ? DEMO_DISABLED_HINT : undefined}
            onBlur={(event) => saveText("leetcode_number", event.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label>Difficulty</Label>
          <ChipSelect
            ariaLabel="Difficulty"
            value={problem.difficulty}
            options={DIFFICULTY_OPTIONS}
            disabled={demo}
            onChange={(value) => store.patchProblem(problem.id, { difficulty: value })}
          />
        </div>
        <div className="col-span-2 flex flex-col gap-1">
          <Label>Topic</Label>
          <div className="flex flex-wrap items-center gap-1">
            <ChipSelect
              ariaLabel="Topic"
              value={problem.topic_id}
              options={topicOptions}
              disabled={demo}
              onChange={(value) => store.patchProblem(problem.id, { topic_id: value })}
            />
            {suggestedTopics.map((option) => (
              <SuggestedTopicChip
                key={option.value}
                option={option}
                onPick={() => store.patchProblem(problem.id, { topic_id: option.value })}
              />
            ))}
          </div>
        </div>
        <div className="col-span-2 flex flex-col gap-1">
          <Label htmlFor="problem-url">URL</Label>
          <Input
            id="problem-url"
            defaultValue={problem.url ?? ""}
            readOnly={demo}
            aria-disabled={demo || undefined}
            title={demo ? DEMO_DISABLED_HINT : undefined}
            placeholder={leetcodeUrl({ ...problem, url: null })}
            onBlur={(event) => saveText("url", event.target.value)}
          />
        </div>
      </section>

      <KindLinkRows
        state={links}
        rows={PROBLEM_LINK_ROWS}
        topics={problem.topic_id ? [problem.topic_id] : []}
        suggestions={suggestions}
      />

      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <h3 className="font-medium text-14">Attempts</h3>
          <Button
            size="sm"
            disabled={demo}
            title={demo ? DEMO_DISABLED_HINT : undefined}
            onClick={() => onLog(problem.id)}
          >
            Log attempt
          </Button>
        </div>
        {history.length ? (
          <ol className="flex flex-col divide-y divide-gray-6 overflow-hidden rounded-card border border-gray-6">
            {history.map((attempt) => (
              <li key={attempt.id}>
                {/* The date opens the Attempt view, the whole row its target. */}
                <button
                  type="button"
                  data-attempt-row={attempt.id}
                  aria-haspopup="dialog"
                  onClick={() => onOpenAttempt(attempt.id)}
                  className="group/attempt flex w-full flex-col gap-1 p-3 text-left hover:bg-gray-2 focus-visible:-outline-offset-2 active:bg-gray-3"
                >
                  <AttemptSummary attempt={attempt} />
                  {attempt.reflection ? (
                    <span className="line-clamp-2 text-13 text-gray-11">
                      {stripMarkdown(attempt.reflection)}
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-13 text-gray-11">No attempts yet.</p>
        )}
      </section>

      <LinksSection state={links} hide={PROBLEM_LINK_ROWS} />

      {demo ? null : (
        <section className="flex items-center justify-between border-gray-6 border-t pt-4">
          {confirmDelete ? (
            <>
              <span className="text-13 text-gray-11">Delete problem and all its attempts?</span>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    store.removeProblem(problem.id);
                    onClose();
                  }}
                >
                  Delete
                </Button>
              </div>
            </>
          ) : (
            <Button size="sm" variant="danger" onClick={() => setConfirmDelete(true)}>
              <Trash2 strokeWidth={1.5} />
              Delete problem
            </Button>
          )}
        </section>
      )}
    </div>
  );
}

function AttemptSummary({ attempt }: { attempt: Attempt }) {
  return (
    <span className="flex min-h-6 w-full items-center gap-2 text-13 tabular-nums">
      <span className="font-medium group-hover/attempt:underline">
        {formatDate(attempt.attempted_on)}
      </span>
      {attempt.solved ? (
        <Chip appearance="dot" tint={solveTint[attempt.solved]}>
          {attempt.solved}
        </Chip>
      ) : null}
      {attempt.time_taken_min !== null ? (
        <span className="text-gray-11">{attempt.time_taken_min} min</span>
      ) : null}
      {attempt.redo_on ? (
        <span className="ml-auto text-12 text-gray-10">Redo {formatDate(attempt.redo_on)}</span>
      ) : null}
      <ChevronRight
        className={cn("size-4 shrink-0 text-gray-9", !attempt.redo_on && "ml-auto")}
        strokeWidth={1.5}
      />
    </span>
  );
}
