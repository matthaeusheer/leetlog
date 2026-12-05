"use client";

import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDownUp, MoreHorizontal, PanelRight, Plus, Trash2, X } from "lucide-react";
import { type RefObject, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useDemo } from "@/components/shell/demo";
import { Button } from "@/components/ui/button";
import { type ChipOption, ChipSelect } from "@/components/ui/chip-select";
import { DatePicker } from "@/components/ui/date-picker";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ProblemName } from "@/components/ui/problem-name";
import { Tooltip } from "@/components/ui/tooltip";
import type { LinkedEntity } from "@/features/links/queries";
import { cn } from "@/lib/cn";
import { formatDate, formatDateNarrow, isOtherYear } from "@/lib/dates";
import {
  DIFFICULTIES,
  type Difficulty,
  difficultyTint,
  SOLVE_STATUSES,
  type SolveStatus,
  solveTint,
} from "@/lib/enums";
import { type GutterDigits, gutterDigits } from "@/lib/number-gutter";
import type { Problem, Topic } from "@/lib/types";
import { cellTriggerClass, InlineInputCell, ReflectionCell } from "./cells";
import {
  ACTIONS_WIDTH,
  COLUMN_INDEX,
  COLUMNS,
  type ColumnDef,
  DIVIDER_AFTER,
  sortable,
} from "./columns";
import type { ProblemGroup } from "./grouping";
import type { HighlightTarget } from "./highlight";
import { LinksCell } from "./links-cell";
import type { ProblemLinks } from "./problem-links";
import { nextSort, type Sort } from "./sort";
import { SortArrow } from "./sort-control";
import { ownerOfProblem, unsavedRow } from "./tracker-state";
import type { TrackerStore } from "./use-tracker-store";
import { ASSUMED_VIEWPORT, blockTops, ROW_HEIGHT, visibleRange, withPinned } from "./windowing";

export const DIFFICULTY_OPTIONS: ChipOption<Difficulty>[] = DIFFICULTIES.map((value) => ({
  value,
  label: value,
  tint: difficultyTint[value],
}));
export const SOLVED_OPTIONS: ChipOption<SolveStatus>[] = SOLVE_STATUSES.map((value) => ({
  value,
  label: value,
  tint: solveTint[value],
}));
const SOLVED_BEFORE_OPTIONS: ChipOption<"Yes" | "No">[] = [
  { value: "Yes", label: "Yes", tint: null },
  { value: "No", label: "No", tint: null },
];

/** The control in an attempt's row for one column, when that row is rendered. */
export function attemptCell(attemptId: string, column: ColumnDef["id"]): HTMLElement | null {
  return document.querySelector(
    `tr[data-attempt="${attemptId}"] [data-cell$=":${COLUMN_INDEX[column]}"]`,
  );
}

const NO_LINKS: LinkedEntity[] = [];

/** The whole date, as a tooltip where the narrow Date and Redo cells leave its day out. */
const narrowDateTitle = (iso: string | null) =>
  iso && isOtherYear(iso) ? formatDate(iso) : undefined;

const rowButton =
  "inline-flex size-6 shrink-0 items-center justify-center rounded-control text-gray-11 hover:bg-gray-4 hover:text-gray-12";

const helper = createColumnHelper<ProblemGroup>();

type Props = {
  groups: ProblemGroup[];
  topics: Topic[];
  store: TrackerStore;
  sort: Sort;
  /** The Attempt a `?highlight=` link points at: its row in the Draft attempt's yellow. */
  highlighted?: HighlightTarget | null;
  onSort: (sort: Sort) => void;
  onOpenProblem: (problemId: string) => void;
  /** Starts logging an attempt of this Problem. */
  onLog: (problemId: string) => void;
  /** The row being logged: Done, and the X that forgets it while it is untouched. */
  onDone: (attemptId: string) => void;
  onDiscard: (attemptId: string) => void;
  /** The scrolling ancestor; only the blocks near its viewport are rendered. */
  scrollRef: RefObject<HTMLDivElement | null>;
  /** Each Problem's Templates and Patterns, for the Links column, and changing them. */
  links: ProblemLinks;
  onLinksChange: (problemId: string, links: LinkedEntity[]) => void;
};

export function TrackerTable({
  groups,
  topics,
  store,
  sort,
  highlighted = null,
  onSort,
  onOpenProblem,
  onLog,
  onDone,
  onDiscard,
  scrollRef,
  links,
  onLinksChange,
}: Props) {
  const demo = useDemo();
  const topicOptions = useMemo<ChipOption[]>(
    () => topics.map((topic) => ({ value: topic.id, label: topic.name, tint: topic.hue })),
    [topics],
  );

  // TanStack owns the column model. Sorting is ours: groups sort by their latest
  // attempt (grouping.ts) and the order lives in the URL (sort.ts).
  const columns = useMemo(
    () =>
      COLUMNS.map((column) =>
        helper.display({
          id: column.id,
          header: column.header,
        }),
      ),
    [],
  );
  const table = useReactTable({
    data: groups,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (group) => group.problem.id,
  });

  // The LeetCode number gutter: no wider than the widest number listed.
  const digits = useMemo(
    () => gutterDigits(groups.map((group) => group.problem.leetcode_number)),
    [groups],
  );

  // Row index → first row of its group, for arrow-key navigation over rowSpans.
  const { rowStarts, rowCount } = useMemo(() => {
    const starts: number[] = [];
    let index = 0;
    for (const group of groups) {
      for (let offset = 0; offset < group.attempts.length; offset++) starts.push(index);
      index += group.attempts.length;
    }
    return { rowStarts: starts, rowCount: index };
  }, [groups]);

  function onKeyDown(event: React.KeyboardEvent) {
    const target = event.target as HTMLElement;
    const cell = target.dataset.cell;
    if (!cell) return;
    const [row, col] = cell.split(":").map(Number);
    const isProblemCell = COLUMNS[col].scope === "problem";
    const cellAt = (r: number, c: number) =>
      document.querySelector<HTMLButtonElement>(
        `[data-cell="${COLUMNS[c].scope === "problem" ? (rowStarts[r] ?? r) : r}:${c}"]`,
      );
    // One step from (r, c); null at the table's edge.
    const step = (r: number, c: number): [number, number] | null => {
      if (event.key === "ArrowRight") return c + 1 < COLUMNS.length ? [r, c + 1] : null;
      if (event.key === "ArrowLeft") return c > 0 ? [r, c - 1] : null;
      if (event.key === "ArrowUp") return r > 0 ? [r - 1, c] : null;
      // Down from a problem cell jumps past its group's rows.
      let probe = r + 1;
      if (isProblemCell) while (probe < rowCount && rowStarts[probe] === r) probe++;
      return probe < rowCount ? [probe, c] : null;
    };
    if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    // Past cells that are off (Links of a Problem not saved yet, the demo's).
    for (let next = step(row, col); next; next = step(...next)) {
      const element = cellAt(...next);
      if (element && !element.disabled) return element.focus();
    }
  }

  // Windowing: a power user's table is 1000+ rows, so only the blocks near the viewport
  // are in the DOM; fixed-height spacers stand in for the rest (see windowing.ts).
  const tops = useMemo(() => blockTops(groups.map((group) => group.attempts.length)), [groups]);
  const [scroll, setScroll] = useState({ top: 0, height: ASSUMED_VIEWPORT });
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      setScroll((current) =>
        current.top === element.scrollTop && current.height === element.clientHeight
          ? current
          : { top: element.scrollTop, height: element.clientHeight },
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    element.addEventListener("scroll", schedule, { passive: true });
    // Also when the grid is shown after starting hidden (the phone list, phone-view.ts).
    const resize = new ResizeObserver(schedule);
    resize.observe(element);
    return () => {
      element.removeEventListener("scroll", schedule);
      resize.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, [scrollRef]);
  const range = visibleRange(tops, scroll.top, scroll.height);
  const draftProblemId = store.draft?.problem.id;
  const draftIndex = draftProblemId
    ? groups.findIndex((group) => group.problem.id === draftProblemId)
    : -1;
  const layout = withPinned(tops, range, draftIndex < 0 ? null : draftIndex);
  const spacer = (key: string, height: number) =>
    height > 0 ? (
      <tbody key={key} aria-hidden="true">
        <tr style={{ height }}>
          <td colSpan={COLUMNS.length + 1} className="p-0" />
        </tr>
      </tbody>
    ) : null;

  const rows = table.getRowModel().rows;
  const block = (index: number) => {
    const { problem, attempts, latest } = rows[index].original;
    const start = tops[index] / ROW_HEIGHT;
    const span = attempts.length;
    const { draft } = store;
    const logging = draft?.problem.id === problem.id;
    const linked = highlighted?.problemId === problem.id ? highlighted.attemptId : null;
    // A new Problem that is not saved yet has no details to open.
    const hasDetails = !ownerOfProblem(store, problem.id);
    // Named in the row while it is new: also once its first value saved it, until the draft ends,
    // so the name being typed is not swapped for another control under the cursor.
    const nameInRow = !hasDetails || (logging && draft.newProblem);
    const rowBackground = (highlighted: boolean) =>
      highlighted ? "bg-highlight" : "group-hover/problem:bg-gray-2";
    const problemCell = cn(
      "h-8 border-gray-6 border-b p-0 align-top",
      // The merged name cell only where the block is that one row, as for the Draft attempt.
      rowBackground(span === 1 && (logging || linked !== null)),
    );
    return (
      // One tbody per problem: the whole block (merged cells included) highlights on hover.
      <tbody key={problem.id} className="group/problem" onKeyDown={onKeyDown}>
        {attempts.map((attempt, offset) => {
          const r = start + offset;
          const last = offset === span - 1;
          const isDraft = logging && draft.attempt.id === attempt.id;
          const status = unsavedRow(store, attempt.id)?.status;
          const untouched = status === "untouched";
          const failed = status === "failed" || status === "unknown";
          const pinned = isDraft || failed;
          const cellClass = cn(
            "h-8 p-0",
            failed && !isDraft
              ? "bg-danger-subtle"
              : rowBackground(isDraft || linked === attempt.id),
            last ? "border-gray-6 border-b" : "border-gray-4 border-b",
          );
          return (
            <tr
              key={attempt.id}
              className="group/row"
              data-problem={problem.id}
              data-attempt={attempt.id}
            >
              {offset === 0 ? (
                <>
                  <td rowSpan={span} className={cn("sticky left-0 z-1 bg-gray-1", problemCell)}>
                    <div className="flex h-8 items-center">
                      {!nameInRow ? (
                        <NameButton
                          cell={`${r}:${COLUMN_INDEX.name}`}
                          problem={problem}
                          digits={digits}
                          onOpen={() => onOpenProblem(problem.id)}
                        />
                      ) : (
                        <InlineInputCell
                          cell={`${r}:${COLUMN_INDEX.name}`}
                          disabled={demo}
                          ariaLabel="Problem name"
                          value={problem.name}
                          display={
                            <ProblemName
                              name={problem.name}
                              number={problem.leetcode_number}
                              digits={digits}
                            />
                          }
                          onSave={(name) =>
                            name.trim() && store.patchProblem(problem.id, { name: name.trim() })
                          }
                          className="font-medium"
                        />
                      )}
                    </div>
                  </td>
                  <td rowSpan={span} className={problemCell}>
                    <div className="h-8">
                      <ChipSelect
                        variant="cell"
                        ariaLabel="Topic"
                        className={cellTriggerClass}
                        value={problem.topic_id}
                        options={topicOptions}
                        placeholder=""
                        onChange={(value) => store.patchProblem(problem.id, { topic_id: value })}
                        cell={`${r}:${COLUMN_INDEX.topic}`}
                        disabled={demo}
                      />
                    </div>
                  </td>
                  <td rowSpan={span} className={problemCell}>
                    <div className="h-8">
                      <ChipSelect
                        variant="cell"
                        ariaLabel="Difficulty"
                        className={cellTriggerClass}
                        value={problem.difficulty}
                        appearance="text"
                        options={DIFFICULTY_OPTIONS}
                        placeholder=""
                        onChange={(value) => store.patchProblem(problem.id, { difficulty: value })}
                        cell={`${r}:${COLUMN_INDEX.difficulty}`}
                        disabled={demo}
                      />
                    </div>
                  </td>
                  <td rowSpan={span} className={problemCell}>
                    <div className="h-8">
                      <ChipSelect
                        variant="cell"
                        ariaLabel="Solved before"
                        className={cellTriggerClass}
                        value={
                          problem.solved_before === null
                            ? null
                            : problem.solved_before
                              ? "Yes"
                              : "No"
                        }
                        options={SOLVED_BEFORE_OPTIONS}
                        appearance="text"
                        placeholder=""
                        onChange={(value) =>
                          store.patchProblem(problem.id, {
                            solved_before: value === null ? null : value === "Yes",
                          })
                        }
                        cell={`${r}:${COLUMN_INDEX.solvedBefore}`}
                        disabled={demo}
                      />
                    </div>
                  </td>
                  <td rowSpan={span} className={problemCell}>
                    <div className="h-8">
                      {/* The Problem's redo date: its latest attempt's (grouping.ts). */}
                      <DatePicker
                        variant="cell"
                        ariaLabel="Redo date"
                        dueHighlight
                        className={cellTriggerClass}
                        value={latest.redo_on}
                        format={formatDateNarrow}
                        title={narrowDateTitle(latest.redo_on)}
                        onChange={(value) => store.patchAttempt(latest.id, { redo_on: value })}
                        cell={`${r}:${COLUMN_INDEX.redo}`}
                        disabled={demo}
                      />
                    </div>
                  </td>
                  <td rowSpan={span} className={cn(problemCell, "border-r")}>
                    <div className="h-8">
                      <LinksCell
                        cell={`${r}:${COLUMN_INDEX.links}`}
                        problem={problem}
                        attempts={attempts}
                        links={links[problem.id] ?? NO_LINKS}
                        onChange={(next) => onLinksChange(problem.id, next)}
                        disabled={!hasDetails}
                      />
                    </div>
                  </td>
                </>
              ) : null}
              <td className={cellClass}>
                <DatePicker
                  variant="cell"
                  ariaLabel="Date"
                  className={cellTriggerClass}
                  value={attempt.attempted_on}
                  format={formatDateNarrow}
                  title={narrowDateTitle(attempt.attempted_on)}
                  onChange={(value) =>
                    value && store.patchAttempt(attempt.id, { attempted_on: value })
                  }
                  cell={`${r}:${COLUMN_INDEX.date}`}
                  disabled={demo}
                />
              </td>
              <td className={cellClass}>
                <InlineInputCell
                  cell={`${r}:${COLUMN_INDEX.time}`}
                  disabled={demo}
                  type="number"
                  ariaLabel="Time taken in minutes"
                  onEnter={isDraft ? () => attemptCell(attempt.id, "solved")?.focus() : undefined}
                  value={attempt.time_taken_min?.toString() ?? ""}
                  onSave={(value) => {
                    const minutes = value.trim() === "" ? null : Number.parseInt(value, 10);
                    if (minutes === null || (Number.isFinite(minutes) && minutes >= 0)) {
                      store.patchAttempt(attempt.id, { time_taken_min: minutes });
                    }
                  }}
                />
              </td>
              <td className={cellClass}>
                <ChipSelect
                  variant="cell"
                  ariaLabel="Solved"
                  className={cellTriggerClass}
                  value={attempt.solved}
                  appearance="dot"
                  options={SOLVED_OPTIONS}
                  placeholder=""
                  onChange={(value) => store.patchAttempt(attempt.id, { solved: value })}
                  cell={`${r}:${COLUMN_INDEX.solved}`}
                  disabled={demo}
                />
              </td>
              {/* Its ring ends where Done or Retry, floating over it, begin. */}
              <td className={cn(cellClass, pinned && "pr-row-done")}>
                <ReflectionCell
                  cell={`${r}:${COLUMN_INDEX.reflection}`}
                  readOnly={demo}
                  value={attempt.reflection}
                  onSave={(reflection) => store.patchAttempt(attempt.id, { reflection })}
                />
              </td>
              <td
                className={cn(
                  cellClass,
                  "px-1",
                  // Within reach however far the table is scrolled sideways.
                  pinned && "sticky right-0 z-1",
                )}
              >
                <div
                  className={cn(
                    "flex h-8 items-center justify-end gap-1",
                    // Done and Retry are wider than the column: they float over the reflection.
                    pinned
                      ? cn(
                          "absolute inset-y-0 right-1 pl-1",
                          isDraft ? "bg-highlight" : "bg-danger-subtle",
                        )
                      : "opacity-0 transition-opacity duration-150 focus-within:opacity-100 group-hover/row:opacity-100 has-[[data-state=open]]:opacity-100",
                  )}
                >
                  {untouched ? (
                    <button
                      type="button"
                      // Keeps a value being typed from being saved by the click.
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => onDiscard(attempt.id)}
                      title="Discard (Esc)"
                      aria-label="Discard attempt"
                      className={rowButton}
                    >
                      <X className="size-4" strokeWidth={1.5} />
                    </button>
                  ) : (
                    <DropdownMenu>
                      <DropdownMenuTrigger className={rowButton} aria-label="Attempt actions">
                        <MoreHorizontal className="size-4" strokeWidth={1.5} />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="end"
                        // "Log attempt" moves the focus to the new row.
                        onCloseAutoFocus={(event) => {
                          const started = store.draft?.attempt.id;
                          if (started && unsavedRow(store, started)) event.preventDefault();
                        }}
                      >
                        {hasDetails ? (
                          <DropdownMenuItem onSelect={() => onOpenProblem(problem.id)}>
                            <PanelRight strokeWidth={1.5} />
                            Problem details
                          </DropdownMenuItem>
                        ) : null}
                        {demo ? null : (
                          <>
                            {isDraft ? null : (
                              <DropdownMenuItem onSelect={() => onLog(problem.id)}>
                                <Plus strokeWidth={1.5} />
                                Log attempt
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem
                              className="text-danger"
                              onSelect={() => store.removeAttempt(attempt.id)}
                            >
                              <Trash2 strokeWidth={1.5} />
                              Delete attempt
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                  {isDraft ? (
                    <>
                      <Button
                        variant="primary"
                        size="sm"
                        aria-keyshortcuts="Meta+Enter Control+Enter"
                        onClick={() => onDone(attempt.id)}
                      >
                        Done
                      </Button>
                      <DoneShortcut />
                    </>
                  ) : failed ? (
                    <Button
                      size="sm"
                      title="Not saved"
                      data-keeps-draft
                      onClick={() => store.retryRow(attempt.id)}
                    >
                      Retry
                    </Button>
                  ) : null}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    );
  };

  return (
    <table className="w-full min-w-table-min table-fixed border-separate border-spacing-0 text-13">
      <colgroup>
        {COLUMNS.map((column) => (
          <col key={column.id} className={column.width ?? undefined} />
        ))}
        <col className={ACTIONS_WIDTH} />
      </colgroup>
      <thead className="sticky top-0 z-10 bg-gray-2">
        {table.getHeaderGroups().map((headerGroup) => (
          <tr key={headerGroup.id}>
            {headerGroup.headers.map((header) => {
              const { id, title } = column(header.column.id);
              const sorted = sort.key === id;
              return (
                <th
                  key={header.id}
                  scope="col"
                  aria-sort={sorted ? (sort.desc ? "descending" : "ascending") : undefined}
                  className={cn(
                    "h-8 border-gray-6 border-b bg-gray-2 px-cell text-left font-medium text-12 text-gray-11",
                    id === "name" && "sticky left-0 z-10",
                    id === DIVIDER_AFTER && "border-r",
                  )}
                >
                  {!sortable(id) ? (
                    flexRender(header.column.columnDef.header, header.getContext())
                  ) : (
                    <button
                      type="button"
                      title={title}
                      onClick={() => onSort(nextSort(sort, id))}
                      className={cn(
                        "group/sort relative -mx-1 inline-flex h-6 items-center gap-1 rounded-control px-1 hover:bg-gray-4 hover:text-gray-12",
                        sorted && "text-gray-12",
                      )}
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {sorted ? (
                        <SortArrow desc={sort.desc} />
                      ) : (
                        <ArrowDownUp
                          aria-hidden="true"
                          className="absolute left-full size-3 text-gray-9 opacity-0 group-hover/sort:opacity-100 group-focus-visible/sort:opacity-100"
                          strokeWidth={1.5}
                        />
                      )}
                    </button>
                  )}
                </th>
              );
            })}
            <th className="h-8 border-gray-6 border-b">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        ))}
      </thead>
      {/* One keyed list: the block being logged is never moved or taken out of it, which would
          lose its focus. */}
      {[
        spacer("top", layout.top),
        layout.before === null ? null : block(layout.before),
        spacer("gap-before", layout.gapBefore),
        ...rows.slice(range.start, range.end).map((_, offset) => block(range.start + offset)),
        spacer("gap-after", layout.gapAfter),
        layout.after === null ? null : block(layout.after),
        spacer("bottom", layout.bottom),
      ]}
    </table>
  );
}

const noSubscription = () => () => {};
const onMac = () => /mac|iphone|ipad/i.test(navigator.platform);

/** Done's shortcut, right of it: plain grey keys, no box. The server renders Ctrl↵. */
function DoneShortcut() {
  const mac = useSyncExternalStore(noSubscription, onMac, () => false);
  return (
    <span aria-hidden="true" className="font-sans text-12 text-gray-10">
      {mac ? "⌘↵" : "Ctrl↵"}
    </span>
  );
}

/**
 * A saved Problem's name: one click (or Enter) opens its details, where it is renamed. The full
 * name shows in a tooltip only when the cell cuts it off.
 */
function NameButton({
  cell,
  problem,
  digits,
  onOpen,
}: {
  cell: string;
  problem: Problem;
  digits: GutterDigits;
  onOpen: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  const [tooltip, setTooltip] = useState(false);
  const cutOff = () => {
    const name = ref.current?.querySelector<HTMLElement>("[data-name]");
    return name ? name.scrollWidth > name.clientWidth : false;
  };
  return (
    <Tooltip
      content={problem.name}
      open={tooltip}
      onOpenChange={(open) => setTooltip(open && cutOff())}
    >
      <button
        ref={ref}
        type="button"
        data-cell={cell}
        aria-haspopup="dialog"
        onClick={onOpen}
        className={cn(cellTriggerClass, "group/name cursor-pointer font-medium")}
      >
        <ProblemName
          name={problem.name}
          number={problem.leetcode_number}
          digits={digits}
          nameClassName="group-hover/name:underline"
        />
      </button>
    </Tooltip>
  );
}

function column(id: string): ColumnDef {
  return COLUMNS.find((entry) => entry.id === id) as ColumnDef;
}
