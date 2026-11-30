import type { SortKey } from "./sort";

export type ColumnDef = {
  id: SortKey | "links" | "reflection";
  header: string;
  /** Full label for the header tooltip when the header is abbreviated. */
  title?: string;
  /** A `w-*` class of a named token (tokens.css); null takes the remaining width. */
  width: string | null;
  scope: "problem" | "attempt";
};

/** Columns whose header sorts the table. */
export const sortable = (id: ColumnDef["id"]): id is SortKey =>
  id !== "links" && id !== "reflection";

/** Problem columns left of the divider, attempt columns right of it. */
export const COLUMNS: ColumnDef[] = [
  // The problem (once per group, merged over its rows) …
  { id: "name", header: "Name", width: "w-col-md sm:w-col-name", scope: "problem" },
  { id: "topic", header: "Topic", width: "w-col-topic", scope: "problem" },
  { id: "difficulty", header: "Difficulty", width: "w-col-difficulty", scope: "problem" },
  {
    id: "solvedBefore",
    header: "Before?",
    title: "Solved before?",
    width: "w-col-before",
    scope: "problem",
  },
  // Its latest attempt's redo date (grouping.ts), as on the Dashboard.
  { id: "redo", header: "Redo", width: "w-col-date", scope: "problem" },
  // Its Templates and Patterns.
  { id: "links", header: "Links", width: "w-col-links", scope: "problem" },
  // … then each attempt.
  { id: "date", header: "Date", width: "w-col-date", scope: "attempt" },
  { id: "time", header: "Min", title: "Time taken [min]", width: "w-col-time", scope: "attempt" },
  { id: "solved", header: "Solved?", width: "w-col-solved", scope: "attempt" },
  // Takes the remaining width.
  { id: "reflection", header: "Reflection", width: null, scope: "attempt" },
];

/** The last problem column: the divider runs along its right edge. */
export const DIVIDER_AFTER = COLUMNS.findLast((column) => column.scope === "problem")
  ?.id as ColumnDef["id"];

/** Each column's index, the second half of a cell's `data-cell="row:column"`. */
export const COLUMN_INDEX = Object.fromEntries(
  COLUMNS.map((column, index) => [column.id, index]),
) as Record<ColumnDef["id"], number>;

/** The last column, after the reflection: the "..." menu. */
export const ACTIONS_WIDTH = "w-col-actions";
/** The least the reflection keeps (part of `--spacing-table-min`). */
export const REFLECTION_MIN_WIDTH = "w-col-reflection";
