"use client";

import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  ListFilter,
  MoreHorizontal,
  PanelRight,
  Plus,
  Trash2,
} from "lucide-react";
import { Fragment, useMemo } from "react";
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
import { cn } from "@/lib/cn";
import { formatDateCompact } from "@/lib/dates";
import {
  DIFFICULTIES,
  type Difficulty,
  difficultyTint,
  SOLVE_STATUSES,
  type SolveStatus,
  solveTint,
} from "@/lib/enums";
import { leetcodeUrl, type Topic } from "@/lib/types";
import { cellTriggerClass, InlineInputCell, ReflectionCell } from "./cells";
import type { FilterField } from "./filter-bar";
import type { ProblemGroup, SortKey } from "./grouping";
import type { TrackerStore } from "./use-tracker-store";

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

type ColumnDef = {
  id: SortKey | "reflection";
  header: string;
  /** Full label for the header tooltip/menu when the header is abbreviated. */
  title?: string;
  width: string | null;
  scope: "problem" | "attempt";
  filter?: FilterField;
};

/** Column order from the sheet: Name · Date · Topic · Difficulty · Time · Redo · Review · Solved before? · Solved? · Reflection */
export const COLUMNS: ColumnDef[] = [
  { id: "name", header: "Name", width: "w-col-name", scope: "problem" },
  { id: "date", header: "Date", width: "w-col-date", scope: "attempt", filter: "date" },
  { id: "topic", header: "Topic", width: "w-col-topic", scope: "problem", filter: "topics" },
  {
    id: "difficulty",
    header: "Difficulty",
    width: "w-col-difficulty",
    scope: "problem",
    filter: "difficulties",
  },
  { id: "time", header: "Min", title: "Time taken [min]", width: "w-col-time", scope: "attempt" },
  { id: "redo", header: "Redo", width: "w-col-date", scope: "attempt" },
  { id: "review", header: "Review", width: "w-col-date", scope: "attempt" },
  {
    id: "solvedBefore",
    header: "Before",
    title: "Solved before?",
    width: "w-col-before",
    scope: "problem",
    filter: "solvedBefore",
  },
  { id: "solved", header: "Solved?", width: "w-col-solved", scope: "attempt", filter: "solved" },
  // Takes the remaining width.
  { id: "reflection", header: "Reflection", width: null, scope: "attempt" },
];

const helper = createColumnHelper<ProblemGroup>();

type Props = {
  groups: ProblemGroup[];
  topics: Topic[];
  store: TrackerStore;
  sorting: SortingState;
  onSortingChange: (sorting: SortingState) => void;
  onOpenProblem: (problemId: string) => void;
  onFilter: (field: FilterField) => void;
};

export function TrackerTable({
  groups,
  topics,
  store,
  sorting,
  onSortingChange,
  onOpenProblem,
  onFilter,
}: Props) {
  const topicOptions = useMemo<ChipOption[]>(
    () => topics.map((topic) => ({ value: topic.id, label: topic.name, tint: topic.hue })),
    [topics],
  );

  // TanStack owns the column model and sort state; sorting itself is manual
  // because groups sort by their latest attempt (see grouping.ts).
  const columns = useMemo(
    () =>
      COLUMNS.map((column) =>
        helper.display({
          id: column.id,
          header: column.header,
          enableSorting: column.id !== "reflection",
        }),
      ),
    [],
  );
  const table = useReactTable({
    data: groups,
    columns,
    state: { sorting },
    manualSorting: true,
    enableMultiSort: false,
    onSortingChange: (updater) =>
      onSortingChange(typeof updater === "function" ? updater(sorting) : updater),
    getCoreRowModel: getCoreRowModel(),
    getRowId: (group) => group.problem.id,
  });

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
    let nextRow = row;
    let nextCol = col;
    if (event.key === "ArrowRight") nextCol = Math.min(col + 1, COLUMNS.length - 1);
    else if (event.key === "ArrowLeft") nextCol = Math.max(col - 1, 0);
    else if (event.key === "ArrowDown") {
      if (isProblemCell) {
        // Jump past this group's rows.
        let probe = row;
        while (probe < rowCount && rowStarts[probe] === row) probe++;
        nextRow = Math.min(probe, rowCount - 1);
      } else nextRow = Math.min(row + 1, rowCount - 1);
    } else if (event.key === "ArrowUp") nextRow = Math.max(row - 1, 0);
    else return;
    event.preventDefault();
    if (COLUMNS[nextCol].scope === "problem") nextRow = rowStarts[nextRow] ?? nextRow;
    const next = document.querySelector<HTMLElement>(`[data-cell="${nextRow}:${nextCol}"]`);
    next?.focus();
  }

  let rowIndex = 0;

  return (
    <table className="w-full min-w-table-min table-fixed border-separate border-spacing-0 text-13">
      <colgroup>
        {COLUMNS.map((column) => (
          <col key={column.id} className={column.width ?? undefined} />
        ))}
        <col className="w-col-actions" />
      </colgroup>
      <thead className="sticky top-0 z-10 bg-gray-2">
        {table.getHeaderGroups().map((headerGroup) => (
          <tr key={headerGroup.id}>
            {headerGroup.headers.map((header) => {
              const sorted = header.column.getIsSorted();
              const canSort = header.column.getCanSort();
              return (
                <th
                  key={header.id}
                  scope="col"
                  aria-sort={
                    sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined
                  }
                  className={cn(
                    "h-8 border-gray-6 border-b bg-gray-2 px-2 text-left font-medium text-12 text-gray-11",
                    header.column.id === "name" && "sticky left-0 z-10 border-r",
                  )}
                >
                  {canSort ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        title={column(header.column.id).title}
                        className="-mx-1 inline-flex h-6 items-center gap-1 rounded-control px-1 hover:bg-gray-4 hover:text-gray-12 data-[state=open]:bg-gray-4"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {sorted === "asc" ? (
                          <ArrowUp className="size-3" strokeWidth={1.5} />
                        ) : sorted === "desc" ? (
                          <ArrowDown className="size-3" strokeWidth={1.5} />
                        ) : null}
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        align="start"
                        onCloseAutoFocus={(event) => event.preventDefault()}
                      >
                        <DropdownMenuItem
                          onSelect={() => onSortingChange([{ id: header.column.id, desc: false }])}
                        >
                          <ArrowUp strokeWidth={1.5} />
                          Sort ascending
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => onSortingChange([{ id: header.column.id, desc: true }])}
                        >
                          <ArrowDown strokeWidth={1.5} />
                          Sort descending
                        </DropdownMenuItem>
                        {column(header.column.id).filter ? (
                          <DropdownMenuItem
                            onSelect={() =>
                              onFilter(column(header.column.id).filter as FilterField)
                            }
                          >
                            <ListFilter strokeWidth={1.5} />
                            Filter
                          </DropdownMenuItem>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    flexRender(header.column.columnDef.header, header.getContext())
                  )}
                </th>
              );
            })}
            <th className="h-8 border-gray-6 border-b" aria-label="Actions" />
          </tr>
        ))}
      </thead>
      <tbody onKeyDown={onKeyDown}>
        {table.getRowModel().rows.map((row) => {
          const { problem, attempts } = row.original;
          const start = rowIndex;
          rowIndex += attempts.length;
          const span = attempts.length;
          const problemCell = "border-gray-6 border-b align-top h-8 p-0";
          return (
            <Fragment key={problem.id}>
              {attempts.map((attempt, offset) => {
                const r = start + offset;
                const last = offset === span - 1;
                const attemptCell = cn(
                  "h-8 p-0 group-hover/row:bg-gray-2",
                  last ? "border-gray-6 border-b" : "border-gray-4 border-b",
                );
                return (
                  <tr key={attempt.id} className="group/row" data-problem={problem.id}>
                    {offset === 0 ? (
                      <td
                        rowSpan={span}
                        className={cn(problemCell, "sticky left-0 z-1 border-r bg-gray-1")}
                      >
                        <div className="group/name flex h-8 items-center">
                          <InlineInputCell
                            cell={`${r}:0`}
                            ariaLabel="Problem name"
                            value={problem.name}
                            display={
                              <ProblemName name={problem.name} number={problem.leetcode_number} />
                            }
                            onSave={(name) =>
                              name.trim() && store.patchProblem(problem.id, { name: name.trim() })
                            }
                            className="font-medium"
                          />
                          <div className="flex shrink-0 items-center pr-1 opacity-0 transition-opacity duration-150 group-hover/name:opacity-100 group-focus-within/name:opacity-100">
                            <Tooltip content="Open on LeetCode">
                              <a
                                href={leetcodeUrl(problem)}
                                target="_blank"
                                rel="noreferrer"
                                tabIndex={-1}
                                className="inline-flex size-6 items-center justify-center rounded-control text-gray-11 hover:bg-gray-4 hover:text-gray-12"
                                aria-label={`Open ${problem.name} on LeetCode`}
                              >
                                <ExternalLink className="size-4" strokeWidth={1.5} />
                              </a>
                            </Tooltip>
                            <Tooltip content="Details">
                              <button
                                type="button"
                                tabIndex={-1}
                                onClick={() => onOpenProblem(problem.id)}
                                className="inline-flex size-6 items-center justify-center rounded-control text-gray-11 hover:bg-gray-4 hover:text-gray-12"
                                aria-label={`Open details for ${problem.name}`}
                              >
                                <PanelRight className="size-4" strokeWidth={1.5} />
                              </button>
                            </Tooltip>
                          </div>
                        </div>
                      </td>
                    ) : null}
                    <td className={attemptCell}>
                      <DatePicker
                        variant="cell"
                        ariaLabel="Date"
                        className={cellTriggerClass}
                        value={attempt.attempted_on}
                        format={formatDateCompact}
                        onChange={(value) =>
                          value && store.patchAttempt(attempt.id, { attempted_on: value })
                        }
                        cell={`${r}:1`}
                      />
                    </td>
                    {offset === 0 ? (
                      <>
                        <td rowSpan={span} className={problemCell}>
                          <div className="h-8">
                            <ChipSelect
                              variant="cell"
                              ariaLabel="Topic"
                              className={cellTriggerClass}
                              value={problem.topic_id}
                              options={topicOptions}
                              placeholder=""
                              onChange={(value) =>
                                store.patchProblem(problem.id, { topic_id: value })
                              }
                              cell={`${r}:2`}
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
                              onChange={(value) =>
                                store.patchProblem(problem.id, { difficulty: value })
                              }
                              cell={`${r}:3`}
                            />
                          </div>
                        </td>
                      </>
                    ) : null}
                    <td className={attemptCell}>
                      <InlineInputCell
                        cell={`${r}:4`}
                        type="number"
                        ariaLabel="Time taken in minutes"
                        value={attempt.time_taken_min?.toString() ?? ""}
                        onSave={(value) => {
                          const minutes = value.trim() === "" ? null : Number.parseInt(value, 10);
                          if (minutes === null || (Number.isFinite(minutes) && minutes >= 0)) {
                            store.patchAttempt(attempt.id, { time_taken_min: minutes });
                          }
                        }}
                      />
                    </td>
                    <td className={attemptCell}>
                      <DatePicker
                        variant="cell"
                        ariaLabel="Redo date"
                        dueHighlight={last}
                        className={cellTriggerClass}
                        value={attempt.redo_on}
                        format={formatDateCompact}
                        onChange={(value) => store.patchAttempt(attempt.id, { redo_on: value })}
                        cell={`${r}:5`}
                      />
                    </td>
                    <td className={attemptCell}>
                      <DatePicker
                        variant="cell"
                        ariaLabel="Review date"
                        dueHighlight={last}
                        className={cellTriggerClass}
                        value={attempt.review_on}
                        format={formatDateCompact}
                        onChange={(value) => store.patchAttempt(attempt.id, { review_on: value })}
                        cell={`${r}:6`}
                      />
                    </td>
                    {offset === 0 ? (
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
                            cell={`${r}:7`}
                          />
                        </div>
                      </td>
                    ) : null}
                    <td className={attemptCell}>
                      <ChipSelect
                        variant="cell"
                        ariaLabel="Solved"
                        className={cellTriggerClass}
                        value={attempt.solved}
                        appearance="dot"
                        options={SOLVED_OPTIONS}
                        placeholder=""
                        onChange={(value) => store.patchAttempt(attempt.id, { solved: value })}
                        cell={`${r}:8`}
                      />
                    </td>
                    <td className={attemptCell}>
                      <ReflectionCell
                        cell={`${r}:9`}
                        value={attempt.reflection}
                        onSave={(reflection) => store.patchAttempt(attempt.id, { reflection })}
                      />
                    </td>
                    <td className={cn(attemptCell, "px-1")}>
                      <div className="flex items-center justify-end opacity-0 transition-opacity duration-150 group-hover/row:opacity-100 has-[[data-state=open]]:opacity-100">
                        {last ? (
                          <Tooltip content="Log another attempt">
                            <button
                              type="button"
                              onClick={() => store.addAttempt(problem.id)}
                              className="inline-flex size-6 items-center justify-center rounded-control text-gray-11 hover:bg-gray-4 hover:text-gray-12"
                              aria-label={`Log another attempt of ${problem.name}`}
                            >
                              <Plus className="size-4" strokeWidth={1.5} />
                            </button>
                          </Tooltip>
                        ) : null}
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            className="inline-flex size-6 items-center justify-center rounded-control text-gray-11 hover:bg-gray-4 hover:text-gray-12"
                            aria-label="Attempt actions"
                          >
                            <MoreHorizontal className="size-4" strokeWidth={1.5} />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onSelect={() => onOpenProblem(problem.id)}>
                              <PanelRight strokeWidth={1.5} />
                              Problem details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-danger"
                              onSelect={() => store.removeAttempt(attempt.id)}
                            >
                              <Trash2 strokeWidth={1.5} />
                              Delete attempt
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}

function column(id: string): ColumnDef {
  return COLUMNS.find((entry) => entry.id === id) as ColumnDef;
}
