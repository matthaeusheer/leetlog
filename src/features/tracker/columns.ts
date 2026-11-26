import type { SortKey } from "./sort";

export type ColumnDef = {
  id: SortKey | "reflection";
  header: string;
  /** Full label for the header tooltip when the header is abbreviated. */
  title?: string;
  /** A `w-*` class of a named token (tokens.css); null takes the remaining width. */
  width: string | null;
  scope: "problem" | "attempt";
};

/** Problem columns left of the divider, attempt columns right of it. */
export const COLUMNS: ColumnDef[] = [
  // The problem (once per group) …
  { id: "name", header: "Name", width: "w-col-md sm:w-col-name", scope: "problem" },
  { id: "topic", header: "Topic", width: "w-col-topic", scope: "problem" },
  { id: "difficulty", header: "Difficulty", width: "w-col-difficulty", scope: "problem" },
  {
    id: "solvedBefore",
    header: "Before",
    title: "Solved before?",
    width: "w-col-before",
    scope: "problem",
  },
  // … then each attempt.
  { id: "date", header: "Date", width: "w-col-date", scope: "attempt" },
  { id: "time", header: "Min", title: "Time taken [min]", width: "w-col-time", scope: "attempt" },
  { id: "redo", header: "Redo", width: "w-col-date", scope: "attempt" },
  { id: "solved", header: "Solved?", width: "w-col-solved", scope: "attempt" },
  // Takes the remaining width.
  { id: "reflection", header: "Reflection", width: null, scope: "attempt" },
];

/** The last column, after the reflection: the "..." menu. */
export const ACTIONS_WIDTH = "w-col-actions";
/** The least the reflection keeps (part of `--spacing-table-min`). */
export const REFLECTION_MIN_WIDTH = "w-col-reflection";
