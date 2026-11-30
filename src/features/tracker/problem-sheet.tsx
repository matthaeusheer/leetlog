"use client";

import { ExternalLink, Trash2 } from "lucide-react";
import { useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { type ChipOption, ChipSelect } from "@/components/ui/chip-select";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { LazyMarkdown } from "@/components/ui/lazy-markdown";
import { SuggestedTopicChip } from "@/features/knowledge/topic-picker";
import { KindLinkRows, LinksSection, useStoredLinks } from "@/features/links/editable-links";
import type { LinkedEntity } from "@/features/links/queries";
import { chipIds, joinFields, useSuggestions } from "@/features/links/use-suggestions";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/dates";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { solveTint } from "@/lib/enums";
import { type Attempt, leetcodeUrl, type Problem } from "@/lib/types";
import { PROBLEM_LINK_ROWS } from "./problem-links";
import { DIFFICULTY_OPTIONS } from "./tracker-table";
import type { TrackerStore } from "./use-tracker-store";

/** Problem detail sheet: fields, attempt history, links and backlinks. */
export function ProblemSheet({
  problem,
  attempts,
  topicOptions,
  store,
  onLog,
  onEditAttempt,
  onClose,
  onLinksChange,
}: {
  problem: Problem | null;
  attempts: Attempt[];
  topicOptions: ChipOption[];
  store: TrackerStore;
  /** Starts logging an attempt (on phones in the Log sheet, over this one). */
  onLog: (problemId: string) => void;
  /** Phones: an attempt of the history opens in the Log sheet's form. */
  onEditAttempt: (attempt: Attempt) => void;
  onClose: () => void;
  /** Its links changed (or were loaded): the Tracker's Links column follows. */
  onLinksChange: (problemId: string, links: LinkedEntity[]) => void;
}) {
  return (
    <Dialog open={problem !== null} onOpenChange={(open) => !open && onClose()}>
      {problem ? (
        <DialogContent
          side="right"
          title={
            problem.leetcode_number ? `${problem.leetcode_number}. ${problem.name}` : problem.name
          }
          headerActions={
            <Button size="sm" asChild>
              <a href={leetcodeUrl(problem)} target="_blank" rel="noreferrer">
                <ExternalLink strokeWidth={1.5} />
                Open on LeetCode
              </a>
            </Button>
          }
        >
          <SheetBody
            key={problem.id}
            problem={problem}
            attempts={attempts}
            topicOptions={topicOptions}
            store={store}
            onLog={onLog}
            onEditAttempt={onEditAttempt}
            onClose={onClose}
            onLinksChange={onLinksChange}
          />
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
  onEditAttempt,
  onClose,
  onLinksChange,
}: {
  problem: Problem;
  attempts: Attempt[];
  topicOptions: ChipOption[];
  store: TrackerStore;
  onLog: (problemId: string) => void;
  onEditAttempt: (attempt: Attempt) => void;
  onClose: () => void;
  onLinksChange: (problemId: string, links: LinkedEntity[]) => void;
}) {
  const demo = useDemo();
  const links = useStoredLinks({ kind: "problem", id: problem.id }, undefined, (list) =>
    onLinksChange(problem.id, list),
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const history = [...attempts].sort((a, b) => b.attempted_on.localeCompare(a.attempted_on));
  const suggestions = useSuggestions({
    kind: "problem",
    id: problem.id,
    title: problem.name,
    text: joinFields(...history.map((attempt) => attempt.reflection)),
    number: problem.leetcode_number,
    topicIds: problem.topic_id ? [problem.topic_id] : [],
    links: links.links.map(({ kind, id }) => ({ kind, id })),
  });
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
          <ol className="flex flex-col divide-y divide-gray-6 rounded-card border border-gray-6">
            {history.map((attempt) => (
              <li key={attempt.id} className="flex flex-col gap-2 p-3">
                <div className={cn(summaryClass, !demo && "max-sm:hidden")}>
                  <AttemptSummary attempt={attempt} />
                </div>
                {demo ? null : (
                  // Phones edit an attempt in the Log sheet; the grid does it from `sm` up. Only
                  // this line is the button: links in the reflection stay links.
                  <button
                    type="button"
                    onClick={() => onEditAttempt(attempt)}
                    className={cn(
                      summaryClass,
                      "-mx-3 -mt-3 -mb-2 min-h-tap px-3 text-left hover:bg-gray-2 focus-visible:-outline-offset-2 active:bg-gray-3 sm:hidden",
                    )}
                  >
                    <span className="sr-only">Edit attempt of </span>
                    <AttemptSummary attempt={attempt} />
                  </button>
                )}
                {attempt.reflection ? (
                  <LazyMarkdown className="text-13">{attempt.reflection}</LazyMarkdown>
                ) : null}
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

const summaryClass = "flex items-center gap-2 text-13 tabular-nums";

function AttemptSummary({ attempt }: { attempt: Attempt }) {
  return (
    <>
      <span className="font-medium">{formatDate(attempt.attempted_on)}</span>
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
    </>
  );
}
