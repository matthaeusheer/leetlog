"use client";

import { ChevronLeft, ChevronRight, ExternalLink, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { type ChipOption, ChipSelect } from "@/components/ui/chip-select";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { ListRow } from "@/components/ui/list-row";
import { MarkdownEditor, preloadMarkdownEditor } from "@/components/ui/markdown-editor";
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
import {
  AttemptView,
  type KeptText,
  NotSaved,
  REFLECTION_SAVE_DELAY,
  useKeptField,
} from "./attempt-view";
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
              <Button
                ref={backRef}
                variant="ghost"
                onClick={onBack}
                // Shrinks and truncates the Problem's name; a 44px target on phones.
                className="-ml-2 h-tap min-w-0 shrink justify-start gap-1 px-2 sm:h-8"
              >
                <ChevronLeft strokeWidth={1.5} />
                <span className="sr-only">Back to </span>
                <span className="truncate">{name}</span>
              </Button>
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
              kept={kept}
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
  kept,
}: {
  problem: Problem;
  attempts: Attempt[];
  topicOptions: ChipOption[];
  store: TrackerStore;
  onLog: (problemId: string) => void;
  onOpenAttempt: (attemptId: string) => void;
  onClose: () => void;
  onLinksChange: (problemId: string, links: LinkedEntity[]) => void;
  /** Shared with the Attempt view: a refused Reflection is there in both. */
  kept: KeptText;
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
          <ol className="flex flex-col divide-y divide-line overflow-hidden rounded-card border border-line">
            {history.map((attempt) => (
              <li key={attempt.id}>
                {/* The date opens the Attempt view; the Reflection is written right here. */}
                <ListRow
                  data-attempt-row={attempt.id}
                  aria-haspopup="dialog"
                  onClick={() => onOpenAttempt(attempt.id)}
                  className="group/attempt flex p-3 pb-1"
                >
                  <AttemptSummary attempt={attempt} />
                </ListRow>
                <AttemptReflection attempt={attempt} store={store} kept={kept} />
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-13 text-fg-muted">No attempts yet.</p>
        )}
      </section>

      <LinksSection state={links} hide={PROBLEM_LINK_ROWS} />

      {demo ? null : (
        <section className="flex items-center justify-between border-line border-t pt-4">
          {confirmDelete ? (
            <>
              <span className="text-13 text-fg-muted">Delete problem and all its attempts?</span>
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

/**
 * An Attempt's Reflection on its row, written in place: a click opens the editor on the text, a
 * click away or Ctrl/Cmd+Enter closes it. It saves after a pause and on close, as in the Attempt
 * view; a refused save keeps the editor open with the text and Retry.
 */
function AttemptReflection({
  attempt,
  store,
  kept,
}: {
  attempt: Attempt;
  store: TrackerStore;
  kept: KeptText;
}) {
  const demo = useDemo();
  const key = `${attempt.id}:reflection`;
  const [editing, setEditing] = useState(() => kept.has(key));
  const text = attempt.reflection ? stripMarkdown(attempt.reflection) : "";

  if (editing) {
    return (
      <ReflectionEditor
        attempt={attempt}
        store={store}
        kept={kept}
        onClose={() => setEditing(false)}
        onRefused={() => setEditing(true)}
      />
    );
  }
  if (demo) {
    return text ? <p className="line-clamp-2 px-3 pb-3 text-13 text-fg-muted">{text}</p> : null;
  }
  return (
    <button
      type="button"
      aria-label={text ? `Reflection: ${text}` : "Reflection"}
      className={cn(
        "mb-2 block w-full px-3 py-1 text-left text-13 transition-colors duration-150 ease-out hover:bg-surface focus-visible:-outline-offset-2",
        text ? "text-fg-muted" : "text-fg-faint",
      )}
      onPointerEnter={preloadMarkdownEditor}
      onFocus={preloadMarkdownEditor}
      onClick={() => setEditing(true)}
    >
      <span className="line-clamp-2">{text || "What did you learn?"}</span>
    </button>
  );
}

function ReflectionEditor({
  attempt,
  store,
  kept,
  onClose,
  onRefused,
}: {
  attempt: Attempt;
  store: TrackerStore;
  kept: KeptText;
  onClose: () => void;
  onRefused: () => void;
}) {
  const id = attempt.id;
  const reflection = useKeptField({
    key: `${id}:reflection`,
    stored: attempt.reflection ?? "",
    kept,
    delay: REFLECTION_SAVE_DELAY,
    save: (value) => store.patchAttempt(id, { reflection: value.trim() ? value : null }),
  });
  // Closed at once (the store shows the text); opened again with it if the server refuses.
  const close = () => {
    void reflection.commit().then((outcome) => {
      if (outcome === "refused") onRefused();
    });
    onClose();
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the editor's focusout, not a control of its own
    <div
      className="flex flex-col gap-1 px-3 pb-3"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <MarkdownEditor
        autoFocus={!reflection.failed}
        aria-label="Reflection"
        value={reflection.draft}
        onChange={reflection.change}
        maxLength={20000}
        placeholder="What did you learn?"
        className="min-h-16 max-h-reflection-room"
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) close();
        }}
      />
      {reflection.failed ? <NotSaved onRetry={() => void reflection.commit()} /> : null}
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
        <span className="text-fg-muted">{attempt.time_taken_min} min</span>
      ) : null}
      {attempt.redo_on ? (
        <span className="ml-auto text-12 text-fg-subtle">Redo {formatDate(attempt.redo_on)}</span>
      ) : null}
      <ChevronRight
        className={cn("size-4 shrink-0 text-fg-faint", !attempt.redo_on && "ml-auto")}
        strokeWidth={1.5}
      />
    </span>
  );
}
