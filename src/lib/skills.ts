import { addDays, daysBetween } from "./dates";
import { DIFFICULTIES, type Difficulty, type SolveStatus } from "./enums";
import { isTimedSolve, percentile } from "./solve-time";
import type { Tint } from "./tints";

/**
 * Skills (GLOSSARY.md): Investment and Speed over a range of whole weeks that
 * ends today. Reasons: docs/specs/skills-grill.md.
 */
export const SKILL_RANGES = [3, 6, 12] as const;
export type SkillRange = (typeof SKILL_RANGES)[number];
export const DEFAULT_RANGE: SkillRange = 6;
/** The widest range, which the server reads. */
export const WIDEST_RANGE: SkillRange = 12;

export const WEEK_DAYS = 7;
/** Speed's second group: each Topic and difficulty's latest this many solves. */
export const RECENT_SOLVES = 10;
const WEEKS: Record<SkillRange, number> = { 3: 13, 6: 26, 12: 52 };

export type SkillRow = {
  date: string;
  topicId: string | null;
  minutes: number | null;
  solved: SolveStatus | null;
  difficulty: Difficulty | null;
};
export type SkillTopic = { id: string; name: string; hue: Tint };
export type Week = { from: string; to: string; total: number };
/** `share` is `null` in a week without any Attempt: empty, not zero. */
export type LaneWeek = { count: number; share: number | null };
export type Lane = { topic: SkillTopic; weeks: LaneWeek[] };
export type Investment = { weeks: Week[]; lanes: Lane[] };

/** Where Attempts of a Problem without a Topic (or with a deleted one) go. */
export const NO_TOPIC: SkillTopic = { id: "", name: "No topic", hue: null };

/** The row's Topic id, or No topic's when it has none the user still has. */
function topicKey(row: SkillRow, known: Set<string>): string {
  return row.topicId && known.has(row.topicId) ? row.topicId : NO_TOPIC.id;
}

/** The user's Topics in order, then No topic when it has rows. */
function withNoTopic(topics: SkillTopic[], has: (id: string) => boolean): SkillTopic[] {
  return has(NO_TOPIC.id) ? [...topics, NO_TOPIC] : topics;
}

/** First day of the range's first week. */
export function rangeStart(today: string, range: SkillRange): string {
  return addDays(today, 1 - WEEKS[range] * WEEK_DAYS);
}

/** Week index of a date in the range, or -1 outside it. */
function weekOf(date: string, today: string, range: SkillRange): number {
  const index = Math.floor(daysBetween(rangeStart(today, range), date) / WEEK_DAYS);
  return index >= 0 && index < WEEKS[range] ? index : -1;
}

/** Each Topic's share of every week's Attempts; `null` with no Attempt in the range. */
export function investment(
  rows: SkillRow[],
  topics: SkillTopic[],
  range: SkillRange,
  today: string,
): Investment | null {
  const count = WEEKS[range];
  const start = rangeStart(today, range);
  const totals = new Array<number>(count).fill(0);
  const counts = new Map<string, number[]>();
  const known = new Set(topics.map((topic) => topic.id));
  for (const row of rows) {
    const week = weekOf(row.date, today, range);
    if (week < 0) continue;
    totals[week] += 1;
    const key = topicKey(row, known);
    const weeks = counts.get(key) ?? new Array<number>(count).fill(0);
    weeks[week] += 1;
    counts.set(key, weeks);
  }
  if (!totals.some(Boolean)) return null;
  const lane = (topic: SkillTopic): Lane => ({
    topic,
    weeks: (counts.get(topic.id) ?? totals.map(() => 0)).map((n, week) => ({
      count: n,
      share: totals[week] ? n / totals[week] : null,
    })),
  });
  return {
    weeks: totals.map((total, index) => {
      const from = addDays(start, index * WEEK_DAYS);
      return { from, to: addDays(from, WEEK_DAYS - 1), total };
    }),
    lanes: withNoTopic(topics, (id) => counts.has(id)).map(lane),
  };
}

export type SpeedCell = { median: number; count: number; low: number; high: number };
export type SpeedRow = { topic: SkillTopic; cells: Record<Difficulty, SpeedCell | null> };
export type Speed = {
  rows: SpeedRow[];
  /** The median of every solve of a difficulty in the range, across Topics. */
  overall: Record<Difficulty, number | null>;
};

const byDifficulty = <T>(value: (difficulty: Difficulty) => T) =>
  Object.fromEntries(DIFFICULTIES.map((difficulty) => [difficulty, value(difficulty)])) as Record<
    Difficulty,
    T
  >;

function toCell(values: number[] | undefined): SpeedCell | null {
  if (!values?.length) return null;
  return {
    median: percentile(values, 0.5),
    count: values.length,
    low: Math.min(...values),
    high: Math.max(...values),
  };
}

function push<K>(map: Map<K, number[]>, key: K, value: number) {
  const values = map.get(key);
  if (values) values.push(value);
  else map.set(key, [value]);
}

type TimedSolve = SkillRow & { minutes: number; difficulty: Difficulty };

/** Median per Topic and difficulty of these solves; `null` without any. */
function speedOf(solves: TimedSolve[], topics: SkillTopic[]): Speed | null {
  const known = new Set(topics.map((topic) => topic.id));
  const minutes = new Map<string, number[]>();
  const all = new Map<Difficulty, number[]>();
  const solved = new Set<string>();
  for (const row of solves) {
    const topic = topicKey(row, known);
    solved.add(topic);
    push(minutes, `${topic} ${row.difficulty}`, row.minutes);
    push(all, row.difficulty, row.minutes);
  }
  if (!all.size) return null;
  return {
    rows: withNoTopic(topics, (id) => solved.has(id)).map((topic) => ({
      topic,
      cells: byDifficulty((difficulty) => toCell(minutes.get(`${topic.id} ${difficulty}`))),
    })),
    overall: byDifficulty((difficulty) => toCell(all.get(difficulty))?.median ?? null),
  };
}

const timed = (rows: SkillRow[]): TimedSolve[] => rows.filter(isTimedSolve);

/** Median Solve time per Topic and difficulty; `null` with no solve in the range. */
export function speed(
  rows: SkillRow[],
  topics: SkillTopic[],
  range: SkillRange,
  today: string,
): Speed | null {
  return speedOf(
    timed(rows).filter((row) => weekOf(row.date, today, range) >= 0),
    topics,
  );
}

/** The same, over each Topic and difficulty's latest `count` solves, however old. */
export function recentSpeed(rows: SkillRow[], topics: SkillTopic[], count: number): Speed | null {
  const known = new Set(topics.map((topic) => topic.id));
  const taken = new Map<string, number>();
  const latest = [...timed(rows)]
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter((row) => {
      const key = `${topicKey(row, known)} ${row.difficulty}`;
      const soFar = taken.get(key) ?? 0;
      taken.set(key, soFar + 1);
      return soFar < count;
    });
  return speedOf(latest, topics);
}

export type SpeedLevel = "faster" | "even" | "slower" | "slowest";
/** Below 2 solves a median says too little to compare. */
const MIN_SOLVES = 2;
const FASTER = 0.8;
const SLOWER = 1.25;
const SLOWEST = 1.75;

/** How a cell compares with the user's median for its difficulty; `null` is untinted. */
export function speedLevel(cell: SpeedCell | null, overall: number | null): SpeedLevel | null {
  if (!cell || cell.count < MIN_SOLVES || !overall) return null;
  const ratio = cell.median / overall;
  if (ratio < FASTER) return "faster";
  if (ratio >= SLOWEST) return "slowest";
  return ratio >= SLOWER ? "slower" : "even";
}
