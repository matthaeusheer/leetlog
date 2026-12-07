/**
 * The Import page's pure parts (#476): what is selected at first, what a filter shows, what
 * Import counts, and how the chosen history is cut into batches the server accepts.
 */
import type { Difficulty } from "@/lib/enums";
import type { ProblemSite } from "@/lib/extension/problem-facts";
import type { ImportHistory } from "./history";
import type { ImportSelection, ReviewAttempt, ReviewProblem } from "./plan";

/** Per Problem (review key), the chosen days. */
export type Chosen = Map<string, Set<string>>;

/** Everything not yet in LeetLog: the default, so most users just press Import. */
export function initialChoice(rows: ReviewProblem[]): Chosen {
  return new Map(
    rows
      .filter((row) => row.state !== "existing")
      .map((row) => [
        row.key,
        new Set(row.attempts.filter((a) => a.state !== "existing").map((a) => a.day)),
      ]),
  );
}

/**
 * Keeps the choice for rows already shown and chooses new rows (and new days) as they stream in,
 * so reading on never undoes what the user deselected.
 */
export function mergeChoice(
  previous: ReviewProblem[],
  next: ReviewProblem[],
  chosen: Chosen,
): Chosen {
  const merged: Chosen = new Map();
  const before = new Map(previous.map((row) => [row.key, row]));
  for (const [key, days] of initialChoice(next)) {
    const old = before.get(key);
    if (!old) {
      merged.set(key, days);
      continue;
    }
    const oldDays = new Set(old.attempts.map((a) => a.day));
    const kept = chosen.get(key) ?? new Set<string>();
    const fresh = [...days].filter((day) => kept.has(day) || !oldDays.has(day));
    if (fresh.length) merged.set(key, new Set(fresh));
  }
  return merged;
}

export function toSelection(chosen: Chosen): ImportSelection {
  return [...chosen]
    .filter(([, days]) => days.size > 0)
    .map(([key, days]) => ({ key, days: [...days].sort() }));
}

/**
 * "Import 84 Problems · 131 Attempts · adds submissions to 3 logged": what the chosen days write. Problems
 * and Attempts count only new ones; `additions` counts chosen days whose Attempt is in LeetLog
 * already and only gains Submissions (its Reflection, Minutes and Solved? stay).
 */
export function counts(rows: ReviewProblem[], chosen: Chosen) {
  let problems = 0;
  let attempts = 0;
  let additions = 0;
  for (const row of rows) {
    const days = chosen.get(row.key);
    const picked = row.attempts.filter((a) => a.state !== "existing" && days?.has(a.day));
    const fresh = picked.filter((a) => a.state === "new").length;
    if (fresh > 0 && row.problemId === null) problems++;
    attempts += fresh;
    additions += picked.length - fresh;
  }
  return { problems, attempts, additions };
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

/**
 * What the Import does to a day, for its row: a new day counts its submissions (wide screens
 * only, `short` null); a logged day gains submissions or is already logged. `short` fits a phone.
 */
export function dayLabel(attempt: ReviewAttempt): { full: string; short: string | null } {
  const submissions = plural(attempt.newSubmissions, "submission");
  if (attempt.state === "new") return { full: submissions, short: null };
  if (attempt.state === "partly")
    return { full: `Adds ${submissions} to your Attempt`, short: `Adds ${submissions}` };
  return { full: "Already logged", short: "Already logged" };
}

/**
 * The Import button: "Import 84 Problems · 131 Attempts" plus, from sm up, "adds submissions to 3
 * logged" (`additions`); with only additions chosen, "Add submissions to 3 logged Attempts".
 */
export function importLabelParts(total: ReturnType<typeof counts>): {
  main: string;
  additions: string | null;
} {
  const parts = [
    total.problems ? plural(total.problems, "Problem") : null,
    total.attempts || !total.additions ? plural(total.attempts, "Attempt") : null,
  ].filter(Boolean);
  if (!parts.length)
    return {
      main: `Add submissions to ${plural(total.additions, "logged Attempt")}`,
      additions: null,
    };
  return {
    main: `Import ${parts.join(" · ")}`,
    additions: total.additions ? `adds submissions to ${total.additions} logged` : null,
  };
}

export type ImportFilters = {
  query: string;
  difficulties: Difficulty[];
  topics: string[];
  sites: ProblemSite[];
};
export const NO_FILTERS: ImportFilters = { query: "", difficulties: [], topics: [], sites: [] };

export function isFiltering(filters: ImportFilters) {
  return (
    filters.query.trim() !== "" ||
    filters.difficulties.length > 0 ||
    filters.topics.length > 0 ||
    filters.sites.length > 0
  );
}

export function matchesFilters(row: ReviewProblem, filters: ImportFilters): boolean {
  const query = filters.query.trim().toLowerCase();
  if (
    query &&
    !row.facts.name.toLowerCase().includes(query) &&
    String(row.facts.number ?? "") !== query
  ) {
    return false;
  }
  if (
    filters.difficulties.length &&
    !filters.difficulties.includes(row.facts.difficulty as Difficulty)
  )
    return false;
  if (filters.topics.length && !filters.topics.includes(row.facts.topic ?? "")) return false;
  if (
    filters.sites.length &&
    !row.attempts.some((a) => a.sites.some((s) => filters.sites.includes(s)))
  )
    return false;
  return true;
}

/** The history without code: what the preview needs, a fraction of the size. */
export function withoutCode(history: ImportHistory): ImportHistory {
  return { ...history, submissions: history.submissions.map((s) => ({ ...s, code: null })) };
}

/** Under Vercel's 4.5 MB body limit, with room for the selection and the action's framing. */
export const BATCH_BUDGET = 3_000_000;

export type Batch = { history: ImportHistory; selection: ImportSelection };

/**
 * The chosen part of the history in batches of whole Problems (every key of a Problem travels
 * together, so a Problem read on both sites lands in one batch). A Problem bigger than the budget
 * on its own is a batch of its own; the database keeps only its latest 50 per day anyway.
 */
export function batches(
  history: ImportHistory,
  rows: ReviewProblem[],
  selection: ImportSelection,
  budget = BATCH_BUDGET,
): Batch[] {
  const rowByKey = new Map(rows.map((row) => [row.key, row]));
  const problemsByKey = new Map(history.problems.map((p) => [p.key, p]));
  const submissionsByKey = new Map<string, ImportHistory["submissions"]>();
  for (const submission of history.submissions) {
    const list = submissionsByKey.get(submission.problem) ?? [];
    list.push(submission);
    submissionsByKey.set(submission.problem, list);
  }
  const out: Batch[] = [];
  let current: Batch = { history: { problems: [], submissions: [] }, selection: [] };
  let size = 0;
  for (const item of selection) {
    const row = rowByKey.get(item.key);
    if (!row) continue;
    const problems = row.keys.flatMap((key) => problemsByKey.get(key) ?? []);
    const submissions = row.keys.flatMap((key) => submissionsByKey.get(key) ?? []);
    const weight = JSON.stringify(problems).length + JSON.stringify(submissions).length;
    if (size > 0 && size + weight > budget) {
      out.push(current);
      current = { history: { problems: [], submissions: [] }, selection: [] };
      size = 0;
    }
    current.history.problems.push(...problems);
    current.history.submissions.push(...submissions);
    current.selection.push(item);
    size += weight;
  }
  if (current.selection.length) out.push(current);
  return out;
}
