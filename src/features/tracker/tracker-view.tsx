"use client";

import type { SortingState } from "@tanstack/react-table";
import { Table2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { ListPageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import type { ChipOption } from "@/components/ui/chip-select";
import { EmptyState } from "@/components/ui/empty-state";
import { LimitBar, LimitDialog } from "@/features/billing/limit-notice";
import { limitState } from "@/lib/billing/limit";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { leetcodeProblemUrl } from "@/lib/knowledge/leetcode-catalog";
import type { Attempt, Problem, Topic } from "@/lib/types";
import { AddRow } from "./add-row";
import { FilterBar, type FilterField } from "./filter-bar";
import {
  activeFilterCount,
  EMPTY_FILTERS,
  filterGroups,
  groupAttempts,
  type SortKey,
  sortGroups,
  type TrackerFilters,
} from "./grouping";
import { ProblemSheet } from "./problem-sheet";
import { TrackerTable } from "./tracker-table";
import { useTrackerStore } from "./use-tracker-store";
import { blockTop, ROW_HEIGHT } from "./windowing";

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
  const limit = limitState(plan, store.problems.length);
  // Only creating a Problem is ever blocked; the database is the real gate.
  const blocked = limit.kind === "at-limit" || limit.kind === "lapsed-over-limit";
  const initialSearch = useSearchParams();
  const [filters, setFilters] = useState<TrackerFilters>(() => ({
    ...EMPTY_FILTERS,
    topics: initialSearch.get("topic") ? [initialSearch.get("topic") as string] : [],
  }));
  const [editingFilter, setEditingFilter] = useState<FilterField | null>(null);
  const [pendingFilters, setPendingFilters] = useState<FilterField[]>([]);
  const [sorting, setSorting] = useState<SortingState>([{ id: "date", desc: true }]);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const openProblemId = searchParams.get("problem");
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

  const groups = useMemo(() => {
    const sort = sorting[0] ?? { id: "date", desc: true };
    return sortGroups(
      filterGroups(groupAttempts(store.problems, store.attempts), filters),
      { key: sort.id as SortKey, desc: sort.desc },
      topicMap,
    );
  }, [store.problems, store.attempts, filters, sorting, topicMap]);

  const setParam = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) params.set(key, value);
      else params.delete(key);
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  // The table renders only the rows near the viewport, so scroll to the block by its
  // computed offset first, then let the browser nudge the real row into view.
  const groupsRef = useRef(groups);
  groupsRef.current = groups;
  const reveal = useCallback((problemId: string) => {
    requestAnimationFrame(() => {
      const scroller = scrollRef.current;
      if (!scroller) return;
      const top = blockTop(groupsRef.current, problemId);
      if (
        top !== null &&
        (top < scroller.scrollTop ||
          top > scroller.scrollTop + scroller.clientHeight - ROW_HEIGHT * 2)
      )
        scroller.scrollTop = Math.max(0, top - scroller.clientHeight / 2);
      requestAnimationFrame(() => {
        scroller
          .querySelector(`[data-problem="${problemId}"]`)
          ?.scrollIntoView({ block: "nearest" });
      });
    });
  }, []);

  // `/tracker?log=<problemId>` (from the dashboard's Due panel) logs a new attempt.
  const handledLog = useRef<string | null>(null);
  const logParam = searchParams.get("log");
  useEffect(() => {
    if (!logParam || handledLog.current === logParam) return;
    handledLog.current = logParam;
    setFilters(EMPTY_FILTERS);
    setSorting([{ id: "date", desc: true }]);
    store.addAttempt(logParam).then(() => reveal(logParam));
    setParam("log", null);
  }, [logParam, store, setParam, reveal]);

  // `/` focuses the add-row input.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== "/" || target.closest("input, textarea, [contenteditable]")) return;
      event.preventDefault();
      document.querySelector<HTMLInputElement>('input[aria-label="Log an attempt"]')?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const openProblem = store.problems.find((problem) => problem.id === openProblemId) ?? null;

  const allGroups = useMemo(() => groupAttempts(store.problems, store.attempts), [store]);
  const filtering = activeFilterCount(filters) > 0 || filters.query.trim() !== "";
  const topicByName = useMemo(
    () => new Map(topics.map((topic) => [topic.name, topic.id])),
    [topics],
  );

  return (
    <div className="flex h-viewport flex-col">
      <ListPageHeader
        title="Tracker"
        actions={
          <AddRow
            disabled={demo}
            problems={store.problems}
            attemptCounts={attemptCounts}
            onPickExisting={(problem) => {
              store.addAttempt(problem.id).then(() => reveal(problem.id));
            }}
            onPickCatalog={(entry) => {
              if (blocked) return setLimitOpen(true);
              store
                .addProblem(
                  entry.title,
                  {
                    number: entry.number,
                    difficulty: entry.difficulty,
                    url: leetcodeProblemUrl(entry.slug),
                    topic: entry.topic,
                  },
                  entry.topic ? (topicByName.get(entry.topic) ?? null) : null,
                )
                .then((id) => id && reveal(id));
            }}
            onCreateCustom={(name) => {
              if (blocked) return setLimitOpen(true);
              store.addProblem(name).then((id) => id && reveal(id));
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
            summary={filtering ? `${groups.length} of ${allGroups.length}` : null}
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
      <div ref={scrollRef} className="relative min-h-0 flex-1 overflow-auto">
        {groups.length ? (
          <TrackerTable
            groups={groups}
            topics={topics}
            store={store}
            sorting={sorting}
            onSortingChange={setSorting}
            onOpenProblem={(id) => setParam("problem", id)}
            scrollRef={scrollRef}
            onFilter={(field) => {
              setPendingFilters((list) => (list.includes(field) ? list : [...list, field]));
              setTimeout(() => setEditingFilter(field), 0);
            }}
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
                  onClick={() => {
                    setPendingFilters([]);
                    setFilters(EMPTY_FILTERS);
                  }}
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
        attempts={store.attempts.filter((attempt) => attempt.problem_id === openProblemId)}
        topicOptions={topicOptions}
        store={store}
        onClose={() => setParam("problem", null)}
      />
    </div>
  );
}
