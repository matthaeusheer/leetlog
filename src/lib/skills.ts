import { addDays, daysBetween, parseIsoDate } from "./dates";
import { DIFFICULTIES, type Difficulty, type SolveStatus } from "./enums";
import { isTimedSolve, monthTicks, percentile } from "./solve-time";
import type { Tint } from "./tints";

/**
 * Skills (GLOSSARY.md): Investment and Speed over a range of whole weeks that
 * ends today: 3, 6 or 12 months, or all time. Reasons: docs/specs/skills-grill.md.
 */
export const SKILL_RANGES = [3, 6, 12, "all"] as const;
export type SkillRange = (typeof SKILL_RANGES)[number];
export const DEFAULT_RANGE: SkillRange = 6;

/** A range as remembered in the browser ("3", "6", "12" or "all"); the default for anything else. */
export function parseSkillRange(stored: string | null): SkillRange {
  return SKILL_RANGES.find((range) => String(range) === stored) ?? DEFAULT_RANGE;
}

export const WEEK_DAYS = 7;
/** Speed's second group: each Topic and difficulty's latest this many solves. */
export const RECENT_SOLVES = 10;
const WEEKS: Record<Exclude<SkillRange, "all">, number> = { 3: 13, 6: 26, 12: 52 };
/** All time never draws fewer weeks than a month, nor more buckets than the widest range. */
const MIN_WEEKS = 5;
const MAX_BUCKETS = WEEKS[12];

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

/** The range's buckets: `days` long each, from `start`, the last one ending today. */
export type Span = { start: string; buckets: number; days: number };

/**
 * A month range is weekly. All time starts at the week of the first Attempt; past a year
 * its weeks group into buckets of 2, 3, ... weeks, so it never has more buckets than
 * 12 months has weeks; without any Attempt, it is the last month.
 */
export function skillSpan(rows: SkillRow[], range: SkillRange, today: string): Span {
  if (range !== "all") {
    const buckets = WEEKS[range];
    return { start: addDays(today, 1 - buckets * WEEK_DAYS), buckets, days: WEEK_DAYS };
  }
  let first = today;
  for (const row of rows) if (row.date < first) first = row.date;
  const weeks = Math.max(Math.floor(daysBetween(first, today) / WEEK_DAYS) + 1, MIN_WEEKS);
  const size = Math.ceil(weeks / MAX_BUCKETS);
  const buckets = Math.ceil(weeks / size);
  const days = size * WEEK_DAYS;
  return { start: addDays(today, 1 - buckets * days), buckets, days };
}

/** Bucket index of a date in the span, or -1 outside it. */
function bucketOf(date: string, span: Span): number {
  const index = Math.floor(daysBetween(span.start, date) / span.days);
  return index >= 0 && index < span.buckets ? index : -1;
}

/** Each Topic's share of every bucket's Attempts; every lane flat with none in the range. */
export function investment(
  rows: SkillRow[],
  topics: SkillTopic[],
  range: SkillRange,
  today: string,
): Investment {
  const span = skillSpan(rows, range, today);
  const { start, buckets: count, days } = span;
  const totals = new Array<number>(count).fill(0);
  const counts = new Map<string, number[]>();
  const known = new Set(topics.map((topic) => topic.id));
  for (const row of rows) {
    const week = bucketOf(row.date, span);
    if (week < 0) continue;
    totals[week] += 1;
    const key = topicKey(row, known);
    const weeks = counts.get(key) ?? new Array<number>(count).fill(0);
    weeks[week] += 1;
    counts.set(key, weeks);
  }
  const lane = (topic: SkillTopic): Lane => ({
    topic,
    weeks: (counts.get(topic.id) ?? totals.map(() => 0)).map((n, week) => ({
      count: n,
      share: totals[week] ? n / totals[week] : null,
    })),
  });
  return {
    weeks: totals.map((total, index) => {
      const from = addDays(start, index * days);
      return { from, to: addDays(from, days - 1), total };
    }),
    lanes: withNoTopic(topics, (id) => counts.has(id)).map(lane),
  };
}

/** More month labels than this crowd the axis: only past a year (All time). */
const MAX_TICKS = 13;
/** Steps that keep January and spread evenly over a year. */
const TICK_STEPS = [2, 3, 4, 6, 12];

/** Fewer month labels than this leave the axis bare (a new user's All time): weeks instead. */
const MIN_MONTH_TICKS = 3;
/** More week labels than this crowd the axis: every other week then. */
const MAX_WEEK_TICKS = 7;

/** "29 Nov": a week by its first day, day first (docs/design.md, Dates). */
function weekLabel(iso: string) {
  const month = parseIsoDate(iso)
    .toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })
    .replace("Sept", "Sep");
  return `${Number(iso.slice(8, 10))} ${month}`;
}

/** A label on each week's point (every other past 7), counted back from this week. */
function weekTicks(weeks: Week[]): { label: string; at: number }[] {
  const last = weeks.length - 1;
  const step = weeks.length > MAX_WEEK_TICKS ? 2 : 1;
  return weeks.flatMap((week, index) =>
    (last - index) % step ? [] : [{ label: weekLabel(week.from), at: last ? index / last : 0 }],
  );
}

/**
 * Month labels under the Investment chart (week labels while fewer than 3 months show). Past 13
 * months only every 2nd, 3rd, 4th, ... month keeps its label, January always among them and named
 * by its year.
 */
export function investmentTicks(weeks: Week[]): { label: string; at: number }[] {
  if (!weeks.length) return [];
  const days = daysBetween(weeks[0].from, weeks[0].to) + 1;
  const ticks = monthTicks(weeks, days);
  if (ticks.length < MIN_MONTH_TICKS) return weekTicks(weeks);
  if (ticks.length <= MAX_TICKS) return ticks;
  const step = TICK_STEPS.find((each) => ticks.length / each <= MAX_TICKS) ?? 12;
  const axis = daysBetween(weeks[0].from, weeks[weeks.length - 1].from);
  return ticks.flatMap((tick) => {
    const first = addDays(weeks[0].from, Math.round(tick.at * axis + (days - 1) / 2));
    const month = Number(first.slice(5, 7)) - 1;
    if (month % step) return [];
    return [month ? tick : { ...tick, label: first.slice(0, 4) }];
  });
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
  const span = skillSpan(rows, range, today);
  return speedOf(
    timed(rows).filter((row) => bucketOf(row.date, span) >= 0),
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
