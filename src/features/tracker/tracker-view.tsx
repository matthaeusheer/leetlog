"use client";

import { Table2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import type { ChipOption } from "@/components/ui/chip-select";
import { EmptyState } from "@/components/ui/empty-state";
import { LimitBar, LimitDialog } from "@/features/billing/limit-notice";
import { limitState } from "@/lib/billing/limit";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { leetcodeProblemUrl } from "@/lib/knowledge/leetcode-catalog";
import type { Attempt, Problem, Topic } from "@/lib/types";
import { AddRow } from "./add-row";
import { FilterBar, type FilterField, SEARCH_LABEL } from "./filter-bar";
import {
  activeFilterCount,
  EMPTY_FILTERS,
  groupAttempts,
  type TrackerFilters,
  trackerGroups,
} from "./grouping";
import { ProblemSheet } from "./problem-sheet";
import { formatSort, parseSort } from "./sort";
import { SortControl } from "./sort-control";
import { attemptCell, TrackerTable } from "./tracker-table";
import { useDraftRow } from "./use-draft-row";
import { useTrackerStore } from "./use-tracker-store";
import { useUrlParam } from "./use-url-param";
import { attemptTop, HEADER_HEIGHT, ROW_HEIGHT } from "./windowing";

/** Frames to wait for a row to be rendered after scrolling to it (or clearing filters). */
const MAX_FRAMES = 60;

export function TrackerView({
  topics,
  problems,
  attempts,
  plan,
}: {
  plan: string;
  topics: Topic[];
  problems: Problem[];
  attempts: Attempt[];
}) {
  const [limitOpen, setLimitOpen] = useState(false);
  const demo = useDemo();
  const store = useTrackerStore(
    { problems, attempts },
    { onLimitReached: () => setLimitOpen(true), readOnly: demo },
  );
  const { draft } = store;
  // A Draft attempt's new Problem does not exist yet.
  const unsavedProblem = draft?.newProblem && !draft.saved ? 1 : 0;
  const limit = limitState(plan, store.problems.length - unsavedProblem);
  // Only creating a Problem is ever blocked; the database is the real gate.
  const blocked = limit.kind === "at-limit" || limit.kind === "lapsed-over-limit";
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState<TrackerFilters>(() => ({
    ...EMPTY_FILTERS,
    topics: searchParams.get("topic") ? [searchParams.get("topic") as string] : [],
  }));
  const [editingFilter, setEditingFilter] = useState<FilterField | null>(null);
  const [pendingFilters, setPendingFilters] = useState<FilterField[]>([]);
  const [sortParam, setSortParam] = useUrlParam("sort");
  const sort = useMemo(() => parseSort(sortParam), [sortParam]);
  const [openProblemId, setOpenProblemId] = useUrlParam("problem");
  const [logParam, setLogParam] = useUrlParam("log");
  // A link to a Problem or to a new attempt decides where the focus goes.
  const [focusSearch] = useState(() => !openProblemId && !logParam);
  const scrollRef = useRef<HTMLDivElement>(null);

  const topicMap = useMemo(() => new Map(topics.map((topic) => [topic.id, topic])), [topics]);
  const topicOptions = useMemo<ChipOption[]>(
    () => topics.map((topic) => ({ value: topic.id, label: topic.name, tint: topic.hue })),
    [topics],
  );
  const attemptCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const attempt of store.attempts) {
      counts.set(attempt.problem_id, (counts.get(attempt.problem_id) ?? 0) + 1);
    }
    return counts;
  }, [store.attempts]);

  const groups = useMemo(
    () =>
      trackerGroups({
        problems: store.problems,
        attempts: store.attempts,
        filters,
        sort,
        topics: topicMap,
        draft,
      }),
    [store.problems, store.attempts, filters, sort, topicMap, draft],
  );
  const clearFilters = useCallback(() => {
    setPendingFilters([]);
    setFilters(EMPTY_FILTERS);
  }, []);

  // The table renders only the rows near the viewport, so a row is scrolled to by its computed
  // offset; it is in the DOM a frame later.
  const groupsRef = useRef(groups);
  groupsRef.current = groups;
  const scrollToAttempt = useCallback((attemptId: string): boolean => {
    const scroller = scrollRef.current;
    const top = attemptTop(groupsRef.current, attemptId);
    if (!scroller || top === null) return false;
    const hiddenAbove = top < scroller.scrollTop + HEADER_HEIGHT;
    const hiddenBelow = top + ROW_HEIGHT > scroller.scrollTop + scroller.clientHeight;
    if (hiddenAbove || hiddenBelow)
      scroller.scrollTop = Math.max(0, top - Math.round(scroller.clientHeight / 2));
    return true;
  }, []);

  // A row to go to: the one to log into (its time field opens), or the one just finished.
  const [target, setTarget] = useState<{ attemptId: string; log: boolean } | null>(null);
  const sheetOpen = openProblemId !== null;
  useEffect(() => {
    // The sheet holds the focus until it is gone.
    if (!target || sheetOpen) return;
    let frame = 0;
    let frames = 0;
    const go = () => {
      const cell = attemptCell(target.attemptId, target.log ? "time" : "date");
      if (cell && scrollToAttempt(target.attemptId)) {
        if (target.log) cell.click();
        else cell.focus();
        setTarget(null);
      } else if (frames++ < MAX_FRAMES) {
        // Not listed: a search or filter hides it.
        if (!scrollToAttempt(target.attemptId) && target.log && frames === 2) clearFilters();
        frame = requestAnimationFrame(go);
      } else setTarget(null);
    };
    frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [target, sheetOpen, scrollToAttempt, clearFilters]);

  // Every way to log an attempt ends up here: the sheet closes and the new row is gone to.
  const focusBefore = useRef<Element | null>(null);
  const goToNewRow = useCallback(
    (attemptId: string | null) => {
      if (!attemptId) return;
      focusBefore.current = document.activeElement;
      setOpenProblemId(null);
      setTarget({ attemptId, log: true });
    },
    [setOpenProblemId],
  );
  const { logAttempt, logNewProblem, finishDraft, leaveDraft } = store;
  const log = useCallback(
    (problemId: string) => goToNewRow(logAttempt(problemId)),
    [goToNewRow, logAttempt],
  );

  const finish = () => {
    if (!draft) return;
    finishDraft();
    setTarget({ attemptId: draft.attempt.id, log: false });
  };
  const discard = () => {
    if (!draft) return;
    if (draft.saved) return finish();
    leaveDraft();
    setTarget(null);
    // Back to where logging was started, or at least to the Problem.
    const before = focusBefore.current;
    if (before instanceof HTMLElement && before.isConnected && before !== document.body)
      before.focus({ preventScroll: true });
    else {
      const known = store.attempts.find(
        (attempt) => attempt.problem_id === draft.problem.id && attempt.id !== draft.attempt.id,
      );
      if (known) setTarget({ attemptId: known.id, log: false });
    }
  };
  useDraftRow(draft, { onDone: finish, onEscape: discard, onLeave: leaveDraft });

  // `/tracker?log=<problemId>` logs a new attempt.
  const handledLog = useRef<string | null>(null);
  useEffect(() => {
    if (!logParam || handledLog.current === logParam) return;
    handledLog.current = logParam;
    setLogParam(null);
    log(logParam);
  }, [logParam, setLogParam, log]);

  // `/tracker?problem=<problemId>`: the row is there when the sheet closes.
  const [linkedProblem] = useState(openProblemId);
  useEffect(() => {
    const group = groupsRef.current.find((item) => item.problem.id === linkedProblem);
    if (group) scrollToAttempt(group.attempts[0].id);
  }, [linkedProblem, scrollToAttempt]);

  // `/` focuses the add-row input.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== "/") return;
      // The search has the focus when the page opens; while it is empty the key still works.
      const emptySearch =
        target instanceof HTMLInputElement &&
        target.getAttribute("aria-label") === SEARCH_LABEL &&
        target.value === "";
      if (!emptySearch && target.closest("input, textarea, [contenteditable]")) return;
      event.preventDefault();
      document.querySelector<HTMLInputElement>('input[aria-label="Log an attempt"]')?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openProblem = store.problems.find((problem) => problem.id === openProblemId) ?? null;

  const allGroups = useMemo(
    () => groupAttempts(store.problems, store.attempts),
    [store.problems, store.attempts],
  );
  const filtering = activeFilterCount(filters) > 0 || filters.query.trim() !== "";
  const topicByName = useMemo(
    () => new Map(topics.map((topic) => [topic.name, topic.id])),
    [topics],
  );

  return (
    <div className="flex h-viewport flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
        <h1 className="font-semibold text-20 tracking-tight">Tracker</h1>
        <div className="w-full sm:w-sheet">
          <AddRow
            disabled={demo}
            problems={store.problems}
            attemptCounts={attemptCounts}
            onPickExisting={(problem) => log(problem.id)}
            onPickCatalog={(entry) => {
              if (blocked) return setLimitOpen(true);
              goToNewRow(
                logNewProblem(entry.title, {
                  leetcode_number: entry.number,
                  difficulty: entry.difficulty,
                  url: leetcodeProblemUrl(entry.slug),
                  topic_id: entry.topic ? (topicByName.get(entry.topic) ?? null) : null,
                }),
              );
            }}
            onCreateCustom={(name) => {
              if (blocked) return setLimitOpen(true);
              goToNewRow(logNewProblem(name));
            }}
          />
        </div>
      </div>
      {demo ? null : <LimitBar state={limit} />}
      {demo ? null : <LimitDialog state={limit} open={limitOpen} onOpenChange={setLimitOpen} />}
      <div className="border-gray-6 border-t">
        <FilterBar
          filters={filters}
          onChange={setFilters}
          topicOptions={topicOptions}
          editing={editingFilter}
          onEditingChange={setEditingFilter}
          pending={pendingFilters}
          onPendingChange={setPendingFilters}
          summary={filtering ? `${groups.length} of ${allGroups.length}` : null}
          focusSearchOnOpen={focusSearch}
          sortControl={
            <SortControl sort={sort} onSort={(next) => setSortParam(formatSort(next))} />
          }
        />
      </div>
      <output className="sr-only">
        {draft
          ? `Logging an attempt of ${draft.problem.name}. Control Enter when done, Escape to leave.`
          : null}
      </output>
      {/* The scroll padding keeps a focused cell clear of the sticky header and columns; `relative`
          keeps the cells' visually hidden labels from widening the page. */}
      <div
        ref={scrollRef}
        className="relative min-h-0 flex-1 scroll-pt-8 scroll-pr-col-xs scroll-pl-col-md overflow-auto sm:scroll-pl-col-name"
      >
        {groups.length ? (
          <TrackerTable
            groups={groups}
            topics={topics}
            store={store}
            sort={sort}
            onSort={(next) => setSortParam(formatSort(next))}
            onOpenProblem={setOpenProblemId}
            onLog={log}
            onDone={finish}
            onDiscard={discard}
            scrollRef={scrollRef}
          />
        ) : (
          <EmptyState
            icon={Table2}
            title={store.attempts.length ? "No matches" : "No attempts yet"}
            description={
              store.attempts.length || filtering || demo
                ? undefined
                : "Type a problem name in the box above. Pick it from the LeetCode list or add your own, and each attempt is logged with its date, outcome and notes."
            }
            action={
              !store.attempts.length && !filtering ? (
                <Button
                  variant="primary"
                  disabled={demo}
                  title={demo ? DEMO_DISABLED_HINT : undefined}
                  onClick={() =>
                    document
                      .querySelector<HTMLInputElement>('input[aria-label="Log an attempt"]')
                      ?.focus()
                  }
                >
                  Log your first attempt
                </Button>
              ) : filtering ? (
                <button
                  type="button"
                  className="text-13 text-accent-text hover:underline"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              ) : undefined
            }
          />
        )}
      </div>
      <ProblemSheet
        problem={openProblem}
        attempts={store.attempts.filter(
          (attempt) =>
            attempt.problem_id === openProblemId &&
            (draft?.saved || attempt.id !== draft?.attempt.id),
        )}
        topicOptions={topicOptions}
        store={store}
        onLog={log}
        onClose={() => setOpenProblemId(null)}
      />
    </div>
  );
}
