"use client";

import { Table2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { ListPageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import type { ChipOption } from "@/components/ui/chip-select";
import { EmptyState } from "@/components/ui/empty-state";
import { LimitBar, LimitDialog } from "@/features/billing/limit-notice";
import { limitState } from "@/lib/billing/limit";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import {
  type LeetcodeProblem,
  leetcodeProblemUrl,
  loadLeetcodeCatalog,
} from "@/lib/knowledge/leetcode-catalog";
import type { Attempt, Problem, Topic } from "@/lib/types";
import { AddRow } from "./add-row";
import { FilterBar, type FilterField, SEARCH_LABEL } from "./filter-bar";
import {
  activeFilterCount,
  EMPTY_FILTERS,
  groupAttempts,
  type ProblemGroup,
  type TrackerFilters,
  trackerGroups,
} from "./grouping";
import { ProblemSheet } from "./problem-sheet";
import { formatSort, parseSort } from "./sort";
import { SortControl } from "./sort-control";
import { TrackerTable } from "./tracker-table";
import { UnsavedBar } from "./unsaved-bar";
import { useDraftRow } from "./use-draft-row";
import { useGoToRow } from "./use-go-to-row";
import { useTrackerStore } from "./use-tracker-store";
import { useUrlParam } from "./use-url-param";

export function TrackerView({
  topics,
  problems,
  attempts,
  plan,
  userId,
}: {
  plan: string;
  userId: string;
  topics: Topic[];
  problems: Problem[];
  attempts: Attempt[];
}) {
  const [limitOpen, setLimitOpen] = useState(false);
  const demo = useDemo();
  const store = useTrackerStore(
    { problems, attempts },
    { userId, onLimitReached: () => setLimitOpen(true), readOnly: demo },
  );
  const { draft, unsaved } = store;
  // What is not saved counts nowhere.
  const unsavedIds = useMemo(() => new Set(unsaved.map((row) => row.attempt.id)), [unsaved]);
  const newProblems = unsaved.filter((row) => row.newProblem).length;
  const limit = limitState(plan, store.problems.length - newProblems);
  const withValues = useMemo(
    () => new Set(unsaved.filter((row) => row.status !== "untouched").map((row) => row.attempt.id)),
    [unsaved],
  );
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
  const [focusSearch] = useState(() => !openProblemId && !logParam && !searchParams.get("add"));
  const scrollRef = useRef<HTMLDivElement>(null);

  const topicMap = useMemo(() => new Map(topics.map((topic) => [topic.id, topic])), [topics]);
  const topicOptions = useMemo<ChipOption[]>(
    () => topics.map((topic) => ({ value: topic.id, label: topic.name, tint: topic.hue })),
    [topics],
  );
  const attemptCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const attempt of store.attempts) {
      if (unsavedIds.has(attempt.id)) continue;
      counts.set(attempt.problem_id, (counts.get(attempt.problem_id) ?? 0) + 1);
    }
    return counts;
  }, [store.attempts, unsavedIds]);

  const groups = useMemo(
    () =>
      trackerGroups({
        problems: store.problems,
        attempts: store.attempts,
        filters,
        sort,
        topics: topicMap,
        draft,
        alwaysList: withValues,
      }),
    [store.problems, store.attempts, filters, sort, topicMap, draft, withValues],
  );
  const clearFilters = useCallback(() => {
    setPendingFilters([]);
    setFilters(EMPTY_FILTERS);
  }, []);

  const openProblem = store.problems.find((problem) => problem.id === openProblemId) ?? null;
  const { goTo, scrollTo } = useGoToRow({
    groups,
    scrollRef,
    hold: openProblem !== null,
    onHidden: clearFilters,
  });

  // Every way to log an attempt ends up here: the sheet closes and the new row is gone to.
  const focusBefore = useRef<Element | null>(null);
  const goToNewRow = useCallback(
    (attemptId: string | null) => {
      if (!attemptId) return;
      focusBefore.current = document.activeElement;
      setOpenProblemId(null);
      goTo({ attemptId, log: true });
    },
    [setOpenProblemId, goTo],
  );
  const { logAttempt, logNewProblem, finishDraft, leaveDraft } = store;
  const log = useCallback(
    (problemId: string) => goToNewRow(logAttempt(problemId)),
    [goToNewRow, logAttempt],
  );

  const finish = (attemptId: string) => {
    if (draft?.attempt.id !== attemptId) return;
    finishDraft(attemptId);
    goTo({ attemptId, log: false });
  };
  const leaveByKey = (attemptId: string) => {
    if (!draft || draft.attempt.id !== attemptId) return;
    const untouched = unsavedIds.has(draft.attempt.id) && !withValues.has(draft.attempt.id);
    leaveDraft(attemptId);
    goTo(untouched ? null : { attemptId: draft.attempt.id, log: false });
    if (!untouched) return;
    // Back to where logging was started, or at least to the Problem.
    const before = focusBefore.current;
    if (before instanceof HTMLElement && before.isConnected && before !== document.body)
      before.focus({ preventScroll: true });
    else {
      const known = store.attempts.find(
        (attempt) => attempt.problem_id === draft.problem.id && attempt.id !== draft.attempt.id,
      );
      if (known) goTo({ attemptId: known.id, log: false });
    }
  };
  useDraftRow(draft, { onDone: finish, onEscape: leaveByKey, onLeave: leaveDraft });

  // `/tracker?log=<problemId>` logs a new attempt.
  const handledLog = useRef<string | null>(null);
  useEffect(() => {
    const handled = handledLog.current === logParam;
    handledLog.current = logParam;
    if (!logParam || handled) return;
    setLogParam(null);
    log(logParam);
  }, [logParam, setLogParam, log]);

  // `/tracker?problem=<problemId>`: the row is there when the sheet closes.
  const [linkedRow] = useState(
    () => groups.find((group) => group.problem.id === openProblemId)?.attempts[0].id,
  );
  useEffect(() => {
    if (linkedRow) scrollTo(linkedRow);
  }, [linkedRow, scrollTo]);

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

  const countSaved = (list: ProblemGroup[]) =>
    list.filter((group) => group.attempts.some((attempt) => !unsavedIds.has(attempt.id))).length;
  const allGroups = useMemo(
    () => groupAttempts(store.problems, store.attempts),
    [store.problems, store.attempts],
  );
  const filtering = activeFilterCount(filters) > 0 || filters.query.trim() !== "";
  const topicByName = useMemo(
    () => new Map(topics.map((topic) => [topic.name, topic.id])),
    [topics],
  );

  const pickCatalog = (entry: LeetcodeProblem) => {
    if (blocked) return setLimitOpen(true);
    goToNewRow(
      logNewProblem(entry.title, {
        leetcode_number: entry.number,
        difficulty: entry.difficulty,
        url: leetcodeProblemUrl(entry.slug),
        topic_id: entry.topic ? (topicByName.get(entry.topic) ?? null) : null,
      }),
    );
  };

  // `/tracker?add=<LeetCode number>` (from the Library) logs an attempt on that problem: yours
  // when it is in the log, else a new one from the catalog.
  const [addParam, setAddParam] = useUrlParam("add");
  const handledAdd = useRef<string | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per link
  useEffect(() => {
    if (!addParam || handledAdd.current === addParam) return;
    handledAdd.current = addParam;
    setAddParam(null);
    const number = Number(addParam);
    const mine = store.problems.find((problem) => problem.leetcode_number === number);
    if (mine) return log(mine.id);
    loadLeetcodeCatalog().then((catalog) => {
      const entry = catalog.find((candidate) => candidate.number === number);
      if (entry) pickCatalog(entry);
    });
  }, [addParam]);

  return (
    <div className="flex h-viewport flex-col">
      <ListPageHeader
        title="Tracker"
        actions={
          <AddRow
            disabled={demo}
            problems={store.problems}
            attemptCounts={attemptCounts}
            onPickExisting={(problem) => log(problem.id)}
            onPickCatalog={pickCatalog}
            onCreateCustom={(name) => {
              if (blocked) return setLimitOpen(true);
              goToNewRow(logNewProblem(name));
            }}
          />
        }
        filterBar={
          <FilterBar
            filters={filters}
            onChange={setFilters}
            topicOptions={topicOptions}
            editing={editingFilter}
            onEditingChange={setEditingFilter}
            pending={pendingFilters}
            onPendingChange={setPendingFilters}
            summary={filtering ? `${countSaved(groups)} of ${countSaved(allGroups)}` : null}
            focusSearchOnOpen={focusSearch}
            sortControl={
              <SortControl sort={sort} onSort={(next) => setSortParam(formatSort(next))} />
            }
          />
        }
      />
      {demo ? null : (
        // Below the header, so its search stays where the other list pages have it. The notice
        // has a top border; the header already ends with one.
        <div className="-mt-px">
          <LimitBar state={limit} />
        </div>
      )}
      {demo ? null : <LimitDialog state={limit} open={limitOpen} onOpenChange={setLimitOpen} />}
      <UnsavedBar
        count={unsaved.filter((row) => row.status === "failed" || row.status === "unknown").length}
        onRetry={() => store.retry()}
      />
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
            onDiscard={leaveByKey}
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
          (attempt) => attempt.problem_id === openProblemId && !unsavedIds.has(attempt.id),
        )}
        topicOptions={topicOptions}
        store={store}
        onLog={log}
        onClose={() => {
          setOpenProblemId(null);
          // Nothing else takes the focus back when the sheet was opened by a link.
          const row = groups.find((group) => group.problem.id === openProblemId)?.attempts.at(-1);
          if (row) goTo({ attemptId: row.id, log: false });
        }}
      />
    </div>
  );
}
