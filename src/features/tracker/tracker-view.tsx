"use client";

import type { SortingState } from "@tanstack/react-table";
import { Table2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ChipOption } from "@/components/ui/chip-select";
import { EmptyState } from "@/components/ui/empty-state";
import type { Attempt, Problem, Topic } from "@/lib/types";
import { AddRow } from "./add-row";
import {
  EMPTY_FILTERS,
  filterGroups,
  groupAttempts,
  type SortKey,
  sortGroups,
  type TrackerFilters,
} from "./grouping";
import { ProblemSheet } from "./problem-sheet";
import { Toolbar } from "./toolbar";
import { TrackerTable } from "./tracker-table";
import { useTrackerStore } from "./use-tracker-store";

export function TrackerView({
  topics,
  problems,
  attempts,
}: {
  topics: Topic[];
  problems: Problem[];
  attempts: Attempt[];
}) {
  const store = useTrackerStore({ problems, attempts });
  const initialSearch = useSearchParams();
  const [filters, setFilters] = useState<TrackerFilters>(() => ({
    ...EMPTY_FILTERS,
    topicId: initialSearch.get("topic"),
  }));
  const [sorting, setSorting] = useState<SortingState>([{ id: "date", desc: true }]);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const openProblemId = searchParams.get("problem");
  const scrollRef = useRef<HTMLDivElement>(null);

  const topicMap = useMemo(() => new Map(topics.map((topic) => [topic.id, topic])), [topics]);
  const topicOptions = useMemo<ChipOption[]>(
    () => topics.map((topic) => ({ value: topic.id, label: topic.name, hue: topic.hue })),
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

  const reveal = useCallback((problemId: string) => {
    requestAnimationFrame(() => {
      const row = scrollRef.current?.querySelector(`[data-problem="${problemId}"]`);
      row?.scrollIntoView({ block: "nearest" });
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

  return (
    <div className="flex h-dvh flex-col">
      <div className="flex flex-col gap-3 border-gray-6 border-b px-4 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-semibold text-20 tracking-tight">Tracker</h1>
          <span className="text-12 text-gray-11 tabular-nums">
            {groups.length} problems ·{" "}
            {groups.reduce((sum, group) => sum + group.attempts.length, 0)} attempts
          </span>
        </div>
        <AddRow
          problems={store.problems}
          topics={topicMap}
          attemptCounts={attemptCounts}
          onPickExisting={(problem) => {
            store.addAttempt(problem.id).then(() => reveal(problem.id));
          }}
          onCreate={(name) => {
            store.addProblem(name).then((id) => id && reveal(id));
          }}
        />
        <Toolbar filters={filters} onChange={setFilters} topicOptions={topicOptions} />
      </div>
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto">
        {groups.length ? (
          <TrackerTable
            groups={groups}
            topics={topics}
            store={store}
            sorting={sorting}
            onSortingChange={setSorting}
            onOpenProblem={(id) => setParam("problem", id)}
          />
        ) : (
          <EmptyState
            icon={Table2}
            title={store.attempts.length ? "No attempts match these filters" : "No attempts yet"}
            description={
              store.attempts.length
                ? "Clear the filters to see everything."
                : "Type a problem name above to log your first attempt."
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
