"use client";

import { Plus, Table2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDemo } from "@/components/shell/demo";
import { ListPageHeader } from "@/components/shell/page-header";
import { useFirstProblemSpotlight } from "@/components/shell/spotlight";
import { Button } from "@/components/ui/button";
import type { ChipOption } from "@/components/ui/chip-select";
import { EmptyState } from "@/components/ui/empty-state";
import { Spotlight } from "@/components/ui/spotlight";
import { LimitBar, LimitDialog } from "@/features/billing/limit-notice";
import type { LinkedEntity } from "@/features/links/queries";
import { canCreateProblem, limitState } from "@/lib/billing/limit";
import { cn } from "@/lib/cn";
import { DEMO_DISABLED_HINT } from "@/lib/demo/config";
import { type LeetcodeProblem, leetcodeProblemUrl } from "@/lib/knowledge/leetcode-catalog";
import { spotlightsLogAttempt } from "@/lib/spotlight";
import type { Attempt, Problem, Topic } from "@/lib/types";
import { type AttemptForm, attemptChanges } from "./attempt-form";
import { FilterBar, type FilterField, SEARCH_LABEL } from "./filter-bar";
import {
  activeFilterCount,
  EMPTY_FILTERS,
  groupAttempts,
  groupSummary,
  type ProblemGroup,
  type TrackerFilters,
  trackerGroups,
} from "./grouping";
import { highlightTarget } from "./highlight";
import { LogAttemptButton } from "./log-attempt-button";
import { LogSheet, type LogSheetState, type LogTarget } from "./log-sheet";
import { isPhone, type PhoneView, phoneViewClasses } from "./phone-view";
import { type ProblemLinks, rowLinks, sameLinks } from "./problem-links";
import { PhoneViewToggle, ProblemList } from "./problem-list";
import { ProblemSheet } from "./problem-sheet";
import { sheetStage } from "./sheet-stage";
import { formatSort, parseSort } from "./sort";
import { SortControl } from "./sort-control";
import { ownerOfProblem, unsavedRow } from "./tracker-state";
import type { ProblemFields } from "./tracker-store";
import { TrackerTable } from "./tracker-table";
import { UnsavedBar } from "./unsaved-bar";
import { useDraftRow } from "./use-draft-row";
import { useGoToRow } from "./use-go-to-row";
import { useSheetLinks } from "./use-sheet-links";
import { useTrackerStore } from "./use-tracker-store";
import { useUrlParam } from "./use-url-param";

export function TrackerView({
  topics,
  problems,
  attempts,
  links: initialLinks,
  plan,
  userId,
}: {
  plan: string;
  userId: string;
  topics: Topic[];
  problems: Problem[];
  attempts: Attempt[];
  links: ProblemLinks;
}) {
  const [limitOpen, setLimitOpen] = useState(false);
  // The Links column's, kept up to date by its popover and by Problem details.
  const [links, setLinks] = useState(initialLinks);
  const changeLinks = useCallback(
    (problemId: string, next: LinkedEntity[]) =>
      setLinks((current) => {
        const own = rowLinks(next);
        // Opening Problem details reports what is already known: no re-render of every row.
        return sameLinks(current[problemId] ?? [], own)
          ? current
          : { ...current, [problemId]: own };
      }),
    [],
  );
  const demo = useDemo();
  const store = useTrackerStore(
    { problems, attempts },
    { userId, onLimitReached: () => setLimitOpen(true), readOnly: demo },
  );
  const { draft, unsaved } = store;
  const sheetLinks = useSheetLinks(store, links, changeLinks);
  // What is not saved counts nowhere.
  const unsavedIds = useMemo(() => new Set(unsaved.map((row) => row.attempt.id)), [unsaved]);
  const newProblems = unsaved.filter((row) => row.newProblem).length;
  const savedProblems = store.problems.length - newProblems;
  const limit = limitState(plan, savedProblems);
  // Spotlights Log attempt until the first Problem is saved (gone at once, in the same visit).
  const spotlight = spotlightsLogAttempt({ problemCount: savedProblems, demo });
  useFirstProblemSpotlight(savedProblems, demo);
  const withValues = useMemo(
    () => new Set(unsaved.filter((row) => row.status !== "untouched").map((row) => row.attempt.id)),
    [unsaved],
  );
  const blocked = !canCreateProblem(limit);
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
  // `attempt` with `problem`: the Attempt view; with `highlight`: the row to highlight.
  const [attemptParam, setAttemptParam] = useUrlParam("attempt");
  const [highlightParam, setHighlightParam] = useUrlParam("highlight");
  const [logParam, setLogParam] = useUrlParam("log");
  // A link to a Problem or to a new attempt decides where the focus goes.
  const [focusSearch] = useState(() => !openProblemId && !logParam && !searchParams.get("add"));
  const scrollRef = useRef<HTMLDivElement>(null);
  // Phones only: the list of Problems, or the grid (phone-view.ts). Only the toggle changes it.
  const [phoneView, setPhoneView] = useState<PhoneView>("list");
  const viewClasses = phoneViewClasses(phoneView);
  // Phones log in the Log sheet (log-sheet.tsx), not in the grid.
  const [logSheet, setLogSheet] = useState<LogSheetState | null>(null);
  // The Problem just logged on a phone, marked in the list for a moment.
  const [marked, setMarked] = useState<string | null>(null);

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

  const stage = sheetStage(
    { problem: openProblemId, attempt: attemptParam, highlight: highlightParam },
    store,
  );
  const openProblem = stage.stage === "closed" ? null : stage.problem;
  const openAttempt = stage.stage === "attempt" ? stage.attempt : null;
  /** The Attempt view: from the problem sheet, the grid's date or a link. */
  const showAttempt = useCallback(
    (problemId: string, attemptId: string) => {
      setOpenProblemId(problemId);
      setAttemptParam(attemptId);
    },
    [setOpenProblemId, setAttemptParam],
  );
  const { goTo, scrollTo } = useGoToRow({
    groups,
    scrollRef,
    hold: openProblem !== null,
    onHidden: clearFilters,
  });

  // Every way to log an attempt ends up here: the sheet closes and the new row is gone to.
  const focusBefore = useRef<Element | null>(null);
  const goToNewRow = useCallback(
    (attemptId: string | null, returnTo: Element | null = document.activeElement) => {
      if (!attemptId) return;
      focusBefore.current = returnTo;
      setOpenProblemId(null);
      setAttemptParam(null);
      goTo({ attemptId, log: true });
    },
    [setOpenProblemId, setAttemptParam, goTo],
  );
  const { logAttempt, logNewProblem, finishDraft, leaveDraft } = store;
  const log = useCallback(
    (problemId: string, returnTo?: Element | null) =>
      goToNewRow(logAttempt(problemId), returnTo ?? document.activeElement),
    [goToNewRow, logAttempt],
  );

  /** Logs an attempt of a known Problem: in the Log sheet on phones, else in its new row. */
  const startLog = useCallback(
    (problemId: string) => {
      const problem = store.problems.find((item) => item.id === problemId);
      if (problem && isPhone())
        setLogSheet({ step: "form", target: { kind: "existing", problem }, back: false });
      else log(problemId);
    },
    [store.problems, log],
  );
  /** A row not saved yet is edited in the Log sheet on phones (saved ones in the Attempt view). */
  const editInSheet = (attempt: Attempt) => {
    const problem = store.problems.find((item) => item.id === attempt.problem_id);
    if (!problem) return;
    const unsaved = unsavedRow(store, attempt.id) !== undefined;
    setLogSheet({ step: "form", target: { kind: "edit", problem, attempt, unsaved }, back: false });
  };

  // A new Problem that is not saved yet has no details to open: its attempt opens in the form.
  const openFromList = (group: ProblemGroup) => {
    if (ownerOfProblem(store, group.problem.id)) editInSheet(groupSummary(group).last);
    else setOpenProblemId(group.problem.id);
  };

  /** Shows a Problem logged on a phone where the eye is: scrolled to and marked in the list. */
  const markTimer = useRef(0);
  const markInList = (problemId: string) => {
    setMarked(problemId);
    window.clearTimeout(markTimer.current);
    markTimer.current = window.setTimeout(() => setMarked(null), 2000);
    requestAnimationFrame(() =>
      document
        .querySelector(`[data-list-problem="${problemId}"]`)
        ?.scrollIntoView({ block: "nearest" }),
    );
  };
  useEffect(() => () => window.clearTimeout(markTimer.current), []);

  /**
   * Save in the Log sheet: the same calls as the grid (docs/adr/0008). A new attempt is a draft
   * that is inserted with everything entered at once; a failed insert stays, marked, for Retry.
   */
  const saveForm = (target: LogTarget, form: AttemptForm): string | null => {
    if (target.kind === "edit") {
      const { id } = target.attempt;
      const now = store.getState().attempts.find((attempt) => attempt.id === id);
      if (!now) return target.problem.id;
      const changes = attemptChanges(form, now);
      if (Object.keys(changes).length) store.patchAttempt(id, changes);
      else if (unsavedRow(store.getState(), id)) store.retryRow(id);
      markInList(target.problem.id);
      return target.problem.id;
    }
    if (target.kind === "new" && blocked) {
      setLimitOpen(true);
      return null;
    }
    const id =
      target.kind === "existing"
        ? logAttempt(target.problem.id)
        : logNewProblem(target.name, target.entry ? catalogFields(target.entry) : {});
    const row = id ? store.getState().attempts.find((attempt) => attempt.id === id) : undefined;
    if (!id || !row) return null;
    const changes = attemptChanges(form, row);
    if (Object.keys(changes).length) store.patchAttempt(id, changes);
    finishDraft(id);
    markInList(row.problem_id);
    return row.problem_id;
  };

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
    startLog(logParam);
  }, [logParam, setLogParam, startLog]);

  // An `attempt` that names no Attempt view (unknown, gone, not saved) leaves the URL.
  const staleAttempt = !highlightParam && attemptParam !== null && stage.stage !== "attempt";
  useEffect(() => {
    if (staleAttempt) setAttemptParam(null);
  }, [staleAttempt, setAttemptParam]);

  // `/tracker?problem=<problemId>` (`&attempt=<attemptId>`): the row is there when the sheet closes.
  const [linkedRow] = useState(() =>
    openAttempt
      ? openAttempt.id
      : groups.find((group) => group.problem.id === openProblemId)?.attempts[0].id,
  );
  useEffect(() => {
    if (linkedRow) scrollTo(linkedRow);
  }, [linkedRow, scrollTo]);

  // `/tracker?highlight=<problemId>&attempt=<attemptId>` (the Extension's "Open in Tracker"): that
  // Attempt's row (without `attempt`, the newest) is scrolled to and highlighted, no sheet. The
  // params go from the URL once applied, so a reload shows nothing; Esc, logging an attempt or
  // leaving the page clears the highlight.
  const [highlighted, setHighlighted] = useState(() =>
    highlightTarget(groups, highlightParam, attemptParam),
  );
  useEffect(() => {
    if (!highlightParam) return;
    const target = highlightTarget(groups, highlightParam, attemptParam);
    if (target) {
      setHighlighted(target);
      scrollTo(target.attemptId);
      document
        .querySelector(`[data-list-problem="${target.problemId}"]`)
        ?.scrollIntoView({ block: "center" });
    }
    // A frame later: on a fresh load the router writes its URL into history after this effect.
    const frame = requestAnimationFrame(() => {
      setHighlightParam(null);
      setAttemptParam(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [highlightParam, setHighlightParam, attemptParam, setAttemptParam, groups, scrollTo]);
  useEffect(() => {
    if (draft) setHighlighted(null);
  }, [draft]);
  useEffect(() => {
    if (!highlighted) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHighlighted(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [highlighted]);

  // "+ Log attempt" (web): its picker, and what it starts with.
  // `seq` counts the requests to open, so `/` focuses the field when it is open already.
  const [picker, setPicker] = useState({ open: false, query: "", seq: 0 });
  const openPicker = useCallback(
    // `/` while it is open keeps its text (a link's included).
    (query?: string) =>
      setPicker((current) => ({
        open: true,
        query: query ?? (current.open ? current.query : ""),
        seq: current.seq + 1,
      })),
    [],
  );
  // Esc on the untouched row it started goes back to it.
  const logButton = useRef<HTMLButtonElement>(null);

  // `/` opens it.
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
      // Phones log in the Log sheet; the demo is read-only.
      if (demo || isPhone()) return;
      event.preventDefault();
      openPicker();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [demo, openPicker]);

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

  const catalogFields = (entry: LeetcodeProblem): ProblemFields => ({
    leetcode_number: entry.number,
    difficulty: entry.difficulty,
    url: leetcodeProblemUrl(entry.slug),
    topic_id: entry.topic ? (topicByName.get(entry.topic) ?? null) : null,
  });
  /** A new Problem from the picker; false when the Problem limit stops it. */
  const pickNew = (name: string, fields: ProblemFields = {}) => {
    if (blocked) {
      setLimitOpen(true);
      return false;
    }
    goToNewRow(logNewProblem(name, fields), logButton.current);
    return true;
  };
  // Your problems, last attempted first: what the Log sheet offers before anything is typed.
  const recent = useMemo(
    () =>
      allGroups
        .map((group) => ({ problem: group.problem, last: groupSummary(group).last.attempted_on }))
        .sort((a, b) => b.last.localeCompare(a.last))
        .slice(0, 20)
        .map((entry) => entry.problem),
    [allGroups],
  );

  // `/tracker?add=<LeetCode number>` (from the Library) only opens the "Log attempt" picker with
  // the number filled in: nothing is written until the person picks the problem there (a link must
  // not change data, and the Problem limit applies to the pick as ever). On phones the Log sheet
  // opens with it.
  const [addParam, setAddParam] = useUrlParam("add");
  const prefill = addParam && /^\d{1,6}$/.test(addParam) ? addParam : null;
  useEffect(() => {
    if (!prefill || demo) return;
    if (isPhone()) setLogSheet({ step: "pick", query: prefill });
    else openPicker(prefill);
    setAddParam(null);
  }, [prefill, demo, setAddParam, openPicker]);
  const openLogSheet = () => setLogSheet({ step: "pick", query: "" });

  return (
    <div className="flex h-viewport flex-col">
      <ListPageHeader
        title="Tracker"
        actions={
          <>
            <Button
              variant="primary"
              className="sm:hidden"
              data-log-attempt-phone
              disabled={demo}
              title={demo ? DEMO_DISABLED_HINT : undefined}
              onClick={openLogSheet}
            >
              <Plus strokeWidth={1.5} />
              Log
              {spotlight ? <Spotlight /> : null}
            </Button>
            <div className="max-sm:hidden">
              <LogAttemptButton
                ref={logButton}
                open={picker.open}
                openSeq={picker.seq}
                onOpenChange={(open) =>
                  setPicker((current) => ({ ...current, open, query: open ? current.query : "" }))
                }
                initialQuery={picker.query}
                disabled={demo}
                spotlight={spotlight}
                problems={store.problems}
                attemptCounts={attemptCounts}
                onPickExisting={(problem) => {
                  log(problem.id, logButton.current);
                  return true;
                }}
                onPickCatalog={(entry) => pickNew(entry.title, catalogFields(entry))}
                onCreateCustom={(name) => pickNew(name)}
              />
            </div>
          </>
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
              <>
                <SortControl sort={sort} onSort={(next) => setSortParam(formatSort(next))} />
                <PhoneViewToggle view={phoneView} onChange={setPhoneView} />
              </>
            }
          />
        }
      />
      {/* Below the header, so its search stays where the other list pages have it. */}
      {demo ? null : <LimitBar state={limit} />}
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
      {groups.length ? (
        // `relative`: the rows' visually hidden text would otherwise stretch the page (as on the grid).
        <div className={cn("relative min-h-0 flex-1 overflow-auto", viewClasses.list)}>
          <ProblemList
            groups={groups}
            topics={topicMap}
            marked={marked}
            highlightedProblemId={highlighted?.problemId ?? null}
            onOpen={openFromList}
          />
        </div>
      ) : null}
      {/* The scroll padding keeps a focused cell clear of the sticky header and columns; `relative`
          keeps the cells' visually hidden labels from widening the page. */}
      <div
        ref={scrollRef}
        className={cn(
          "relative min-h-0 flex-1 scroll-pt-8 scroll-pr-col-xs scroll-pl-col-md overflow-auto sm:scroll-pl-col-name",
          groups.length ? viewClasses.table : null,
        )}
      >
        {groups.length ? (
          <TrackerTable
            groups={groups}
            topics={topics}
            store={store}
            sort={sort}
            highlighted={highlighted}
            onSort={(next) => setSortParam(formatSort(next))}
            onOpenProblem={setOpenProblemId}
            onOpenAttempt={showAttempt}
            onLog={log}
            onDone={finish}
            onDiscard={leaveByKey}
            scrollRef={scrollRef}
            links={links}
            onLinksChange={changeLinks}
          />
        ) : (
          <EmptyState
            icon={Table2}
            title={store.attempts.length ? "No matches" : "No attempts yet"}
            description={
              store.attempts.length || filtering || demo
                ? undefined
                : "Pick a problem from the LeetCode list or add your own with the button above."
            }
            action={
              filtering ? (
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
        attempt={openAttempt}
        attempts={store.attempts.filter(
          (attempt) => attempt.problem_id === openProblemId && !unsavedIds.has(attempt.id),
        )}
        topicOptions={topicOptions}
        store={store}
        onLog={startLog}
        onOpenAttempt={(attemptId) => openProblem && showAttempt(openProblem.id, attemptId)}
        onBack={() => setAttemptParam(null)}
        onLinksChange={changeLinks}
        onClose={() => {
          setOpenProblemId(null);
          setAttemptParam(null);
          // Nothing else takes the focus back when the sheet was opened by a link.
          const row =
            openAttempt ??
            groups.find((group) => group.problem.id === openProblemId)?.attempts.at(-1);
          if (row) goTo({ attemptId: row.id, log: false });
        }}
      />
      <LogSheet
        state={logSheet}
        onStateChange={setLogSheet}
        problems={store.problems}
        attempts={store.attempts}
        recent={recent}
        attemptCounts={attemptCounts}
        canCreate={() => {
          if (blocked) setLimitOpen(true);
          return !blocked;
        }}
        links={sheetLinks}
        onSave={saveForm}
      />
    </div>
  );
}
