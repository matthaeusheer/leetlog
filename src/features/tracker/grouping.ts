import type { Difficulty, SolveStatus } from "@/lib/enums";
import { fuzzyScoreFields } from "@/lib/fuzzy";
import type { Attempt, Problem, Topic } from "@/lib/types";

export type ProblemGroup = { problem: Problem; attempts: Attempt[] };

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

export type SortKey =
  | "name"
  | "date"
  | "topic"
  | "difficulty"
  | "time"
  | "redo"
  | "review"
  | "solvedBefore"
  | "solved";

export type Sort = { key: SortKey; desc: boolean };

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
    if (list?.length) groups.push({ problem, attempts: [...list].sort(byAttemptOrder) });
  }
  return groups;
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
 * Problem-level filters drop whole groups; attempt-level filters (status,
 * date range) keep only matching attempts and drop groups left empty.
 * The query matches the name fuzzily (word prefix, substring, one typo) and the LeetCode number ("112" or "#112").
 */
export function filterGroups(groups: ProblemGroup[], filters: TrackerFilters): ProblemGroup[] {
  const query = filters.query.trim();
  const attemptFiltered = Boolean(filters.solved.length || filters.from || filters.to);
  return groups.flatMap((group) => {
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
    if (
      query &&
      fuzzyScoreFields(query, problem.name, [String(problem.leetcode_number ?? "")]) === 0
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

function latest(group: ProblemGroup) {
  return group.attempts[group.attempts.length - 1];
}

function sortValue(group: ProblemGroup, key: SortKey, topics: Map<string, Topic>) {
  const last = latest(group);
  switch (key) {
    case "name":
      return group.problem.name.toLowerCase();
    case "date":
      return last?.attempted_on ?? null;
    case "topic":
      return group.problem.topic_id ? (topics.get(group.problem.topic_id)?.position ?? null) : null;
    case "difficulty":
      return group.problem.difficulty ? DIFFICULTY_RANK[group.problem.difficulty] : null;
    case "time":
      return last?.time_taken_min ?? null;
    case "redo":
      return last?.redo_on ?? null;
    case "review":
      return last?.review_on ?? null;
    case "solvedBefore":
      return group.problem.solved_before === null ? null : group.problem.solved_before ? 0 : 1;
    case "solved":
      return last?.solved ? SOLVED_RANK[last.solved] : null;
  }
}

/** Groups sort by the problem's value or their latest attempt's value. Empty values sort last. */
export function sortGroups(
  groups: ProblemGroup[],
  sort: Sort,
  topics: Map<string, Topic>,
): ProblemGroup[] {
  const direction = sort.desc ? -1 : 1;
  return [...groups].sort((left, right) => {
    const a = sortValue(left, sort.key, topics);
    const b = sortValue(right, sort.key, topics);
    if (a === null && b === null) return 0;
    if (a === null) return 1;
    if (b === null) return -1;
    if (a < b) return -direction;
    if (a > b) return direction;
    return left.problem.name.localeCompare(right.problem.name);
  });
}
