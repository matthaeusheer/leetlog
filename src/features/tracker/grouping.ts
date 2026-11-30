import type { Difficulty, SolveStatus } from "@/lib/enums";
import { fuzzyScoreFields } from "@/lib/fuzzy";
import type { Attempt, Problem, Topic } from "@/lib/types";
import type { Sort, SortKey } from "./sort";

export type ProblemGroup = {
  problem: Problem;
  /** The attempts listed, oldest first: all of them, or the ones the filters kept. */
  attempts: Attempt[];
  /**
   * The Problem's latest Attempt, also when a filter hides it: its redo date is the Problem's, as
   * on the Dashboard. While an attempt is being logged, the Draft attempt.
   */
  latest: Attempt;
};

export type SolvedFilter = SolveStatus | "none";
export type BeforeFilter = "yes" | "no" | "unset";

/**
 * Multi-value filters, combined with AND across fields and OR within a field
 * ("Topic is Trees or Graphs" and "Difficulty is Medium").
 */
export type TrackerFilters = {
  query: string;
  topics: string[];
  difficulties: Difficulty[];
  solved: SolvedFilter[];
  solvedBefore: BeforeFilter[];
  from: string | null;
  to: string | null;
};

export const EMPTY_FILTERS: TrackerFilters = {
  query: "",
  topics: [],
  difficulties: [],
  solved: [],
  solvedBefore: [],
  from: null,
  to: null,
};

export function activeFilterCount(filters: TrackerFilters) {
  return (
    (filters.topics.length ? 1 : 0) +
    (filters.difficulties.length ? 1 : 0) +
    (filters.solved.length ? 1 : 0) +
    (filters.solvedBefore.length ? 1 : 0) +
    (filters.from || filters.to ? 1 : 0)
  );
}

function byAttemptOrder(a: Attempt, b: Attempt) {
  return a.attempted_on.localeCompare(b.attempted_on) || a.created_at.localeCompare(b.created_at);
}

/** One group per problem with ≥ 1 attempt; attempts oldest first. */
export function groupAttempts(problems: Problem[], attempts: Attempt[]): ProblemGroup[] {
  const byProblem = new Map<string, Attempt[]>();
  for (const attempt of attempts) {
    const list = byProblem.get(attempt.problem_id) ?? [];
    list.push(attempt);
    byProblem.set(attempt.problem_id, list);
  }
  const groups: ProblemGroup[] = [];
  for (const problem of problems) {
    const list = byProblem.get(problem.id);
    if (!list?.length) continue;
    const sorted = [...list].sort(byAttemptOrder);
    groups.push({ problem, attempts: sorted, latest: sorted[sorted.length - 1] });
  }
  return groups;
}

/** What a Problem's row in the phone list says: its latest attempt and how many it has. */
export function groupSummary(group: ProblemGroup): { last: Attempt; count: number } {
  return { last: lastListed(group) as Attempt, count: group.attempts.length };
}

function attemptMatches(attempt: Attempt, filters: TrackerFilters) {
  if (filters.solved.length && !filters.solved.includes(attempt.solved ?? "none")) return false;
  if (filters.from && attempt.attempted_on < filters.from) return false;
  if (filters.to && attempt.attempted_on > filters.to) return false;
  return true;
}

function beforeKey(value: boolean | null): BeforeFilter {
  return value === null ? "unset" : value ? "yes" : "no";
}

/**
 * The groups the query finds, by name, Topic, Difficulty and LeetCode number ("112" or "#112");
 * each word may match a different one. Typos are forgiven only when nothing matches exactly:
 * "hard" must not find "Hand of Straights".
 */
function searchGroups(groups: ProblemGroup[], query: string, topics: Map<string, Topic>) {
  if (!query) return groups;
  const matching = (typos: boolean) =>
    groups.filter(({ problem }) => {
      const names = [
        problem.name,
        topics.get(problem.topic_id ?? "")?.name ?? "",
        problem.difficulty ?? "",
      ];
      const number = String(problem.leetcode_number ?? "");
      // Only the title of a fuzzy match forgives typos.
      return typos
        ? fuzzyScoreFields(query, names.join(" "), [number]) > 0
        : fuzzyScoreFields(query, "", [...names, number]) > 0;
    });
  const exact = matching(false);
  return exact.length ? exact : matching(true);
}

/**
 * Problem-level filters drop whole groups; attempt-level filters (status,
 * date range) keep only matching attempts and drop groups left empty.
 */
export function filterGroups(
  groups: ProblemGroup[],
  filters: TrackerFilters,
  topics: Map<string, Topic>,
): ProblemGroup[] {
  const attemptFiltered = Boolean(filters.solved.length || filters.from || filters.to);
  return searchGroups(groups, filters.query.trim(), topics).flatMap((group) => {
    const { problem } = group;
    if (filters.topics.length && !filters.topics.includes(problem.topic_id ?? "")) return [];
    if (
      filters.difficulties.length &&
      !filters.difficulties.includes(problem.difficulty as Difficulty)
    ) {
      return [];
    }
    if (
      filters.solvedBefore.length &&
      !filters.solvedBefore.includes(beforeKey(problem.solved_before))
    ) {
      return [];
    }
    if (!attemptFiltered) return [group];
    const attempts = group.attempts.filter((attempt) => attemptMatches(attempt, filters));
    return attempts.length ? [{ ...group, attempts }] : [];
  });
}

const DIFFICULTY_RANK: Record<string, number> = { Easy: 1, Medium: 2, Hard: 3 };
const SOLVED_RANK: Record<string, number> = {
  Yes: 1,
  "With hints": 2,
  "With solutions": 3,
  No: 4,
};

/** The latest attempt listed: a filter may have hidden newer ones (see `latest`). */
function lastListed(group: ProblemGroup): Attempt | undefined {
  return group.attempts[group.attempts.length - 1];
}

/** Attempts of one day are told apart by when they were logged. */
function newest(attempt: Attempt) {
  return `${attempt.attempted_on} ${attempt.created_at}`;
}

function sortValue(group: ProblemGroup, key: SortKey, topics: Map<string, Topic>) {
  const last = lastListed(group);
  switch (key) {
    case "name":
      return group.problem.name.toLowerCase();
    case "date":
      return last ? newest(last) : null;
    case "topic":
      return group.problem.topic_id ? (topics.get(group.problem.topic_id)?.position ?? null) : null;
    case "difficulty":
      return group.problem.difficulty ? DIFFICULTY_RANK[group.problem.difficulty] : null;
    case "time":
      return last?.time_taken_min ?? null;
    case "redo":
      return group.latest.redo_on;
    case "solvedBefore":
      return group.problem.solved_before === null ? null : group.problem.solved_before ? 0 : 1;
    case "solved":
      return last?.solved ? SOLVED_RANK[last.solved] : null;
  }
}

/**
 * Groups sort by the problem's value or their latest attempt's value. Empty values sort last in
 * both directions; ties are newest first, then by name.
 */
export function sortGroups(
  groups: ProblemGroup[],
  sort: Sort,
  topics: Map<string, Topic>,
): ProblemGroup[] {
  const direction = sort.desc ? -1 : 1;
  return [...groups].sort((left, right) => {
    const a = sortValue(left, sort.key, topics);
    const b = sortValue(right, sort.key, topics);
    if (a !== b) {
      if (a === null) return 1;
      if (b === null) return -1;
      return a < b ? -direction : direction;
    }
    const leftDate = sortValue(left, "date", topics) ?? "";
    const rightDate = sortValue(right, "date", topics) ?? "";
    if (leftDate !== rightDate) return leftDate < rightDate ? 1 : -1;
    return left.problem.name.localeCompare(right.problem.name);
  });
}

/** `found`, plus the given attempts where a filter took them out. */
function withAttempts(all: ProblemGroup[], found: ProblemGroup[], ids: ReadonlySet<string>) {
  const kept = new Map(found.map((group) => [group.problem.id, group.attempts]));
  return all.flatMap((group) => {
    const shown = kept.get(group.problem.id) ?? [];
    const list = group.attempts.filter((item) => shown.includes(item) || ids.has(item.id));
    return list.length ? [{ ...group, attempts: list }] : [];
  });
}

/**
 * What the Tracker shows. While an attempt is being logged, the draft (the Attempt and its Problem
 * as they were when logging started) decides where the row belongs, and the live values are shown
 * there: entering a value never moves the row being typed in.
 */
export function trackerGroups({
  problems,
  attempts,
  filters,
  sort,
  topics,
  draft,
  alwaysList,
}: {
  problems: Problem[];
  attempts: Attempt[];
  filters: TrackerFilters;
  sort: Sort;
  topics: Map<string, Topic>;
  draft: { problem: Problem; attempt: Attempt } | null;
  /** Attempts no filter may hide: the ones that could not be saved. */
  alwaysList: ReadonlySet<string>;
}): ProblemGroup[] {
  const arrange = (problemList: Problem[], attemptList: Attempt[]) => {
    const all = groupAttempts(problemList, attemptList);
    const found = filterGroups(all, filters, topics);
    return sortGroups(alwaysList.size ? withAttempts(all, found, alwaysList) : found, sort, topics);
  };
  if (!draft) return arrange(problems, attempts);

  const liveProblem = problems.find((problem) => problem.id === draft.problem.id);
  const liveAttempt = attempts.find((attempt) => attempt.id === draft.attempt.id);
  const live = (attempt: Attempt) =>
    attempt.id === draft.attempt.id ? (liveAttempt ?? attempt) : attempt;
  return arrange(
    problems.map((problem) => (problem.id === draft.problem.id ? draft.problem : problem)),
    attempts.map((attempt) => (attempt.id === draft.attempt.id ? draft.attempt : attempt)),
  ).map((group) =>
    group.problem.id === draft.problem.id
      ? {
          problem: liveProblem ?? group.problem,
          attempts: group.attempts.map(live),
          latest: live(group.latest),
        }
      : group,
  );
}
