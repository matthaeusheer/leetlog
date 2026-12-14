import { addDays, daysBetween, parseIsoDate, toIsoDate } from "./dates";
import { DIFFICULTIES, type Difficulty, type SolveStatus } from "./enums";

/**
 * The Solve time trend (GLOSSARY.md): the median solve time per difficulty in
 * two-week buckets, with the 10th to 90th percentile around it, and the
 * geometry to draw it. Reasons: docs/specs/solve-time-trend-grill.md.
 */
export const BUCKET_DAYS = 14;
export const BUCKET_COUNT = 7;

export type SolveTimeRow = {
  date: string;
  minutes: number | null;
  solved: SolveStatus | null;
  difficulty: Difficulty | null;
};
export type TrendBucket = { from: string; to: string };
export type TrendPoint = { median: number; low: number; high: number; count: number };
export type TrendSeries = {
  difficulty: Difficulty;
  /** One per bucket; `null` where nothing was solved. */
  points: (TrendPoint | null)[];
};
export type SolveTimeTrend = { buckets: TrendBucket[]; series: TrendSeries[] };

/** First day of the window that ends today. */
export function trendStart(today: string): string {
  return addDays(today, 1 - BUCKET_DAYS * BUCKET_COUNT);
}

/** Linear interpolation between the two nearest values, like Postgres `percentile_cont`. */
export function percentile(values: number[], fraction: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * fraction;
  const below = Math.floor(position);
  const above = Math.ceil(position);
  return sorted[below] + (sorted[above] - sorted[below]) * (position - below);
}

/**
 * Whether an Attempt counts as a solve with a time. 0 minutes means the time
 * was not entered, not a solve in no time.
 */
export function isTimedSolve<T extends Pick<SolveTimeRow, "minutes" | "solved" | "difficulty">>(
  row: T,
): row is T & { minutes: number; difficulty: Difficulty } {
  return Boolean(row.difficulty && row.minutes && row.solved !== "No");
}

/** `null` when nothing was solved in the window. */
export function solveTimeTrend(rows: SolveTimeRow[], today: string): SolveTimeTrend | null {
  const start = trendStart(today);
  const minutes = new Map<Difficulty, number[][]>();
  for (const row of rows) {
    if (!isTimedSolve(row)) continue;
    const bucket = Math.floor(daysBetween(start, row.date) / BUCKET_DAYS);
    if (bucket < 0 || bucket >= BUCKET_COUNT) continue;
    const buckets = minutes.get(row.difficulty) ?? Array.from({ length: BUCKET_COUNT }, () => []);
    buckets[bucket].push(row.minutes);
    minutes.set(row.difficulty, buckets);
  }
  if (!minutes.size) return null;
  return {
    buckets: Array.from({ length: BUCKET_COUNT }, (_, index) => {
      const from = addDays(start, index * BUCKET_DAYS);
      return { from, to: addDays(from, BUCKET_DAYS - 1) };
    }),
    series: DIFFICULTIES.flatMap((difficulty) => {
      const buckets = minutes.get(difficulty);
      return buckets ? [{ difficulty, points: buckets.map(toPoint) }] : [];
    }),
  };
}

function toPoint(values: number[]): TrendPoint | null {
  if (!values.length) return null;
  return {
    median: percentile(values, 0.5),
    low: percentile(values, 0.1),
    high: percentile(values, 0.9),
    count: values.length,
  };
}

/**
 * The first day of every month as a share (0 to 1) of the x axis, which runs
 * from the middle of the first bucket to the middle of the last one.
 */
export function monthTicks(
  buckets: TrendBucket[],
  bucketDays = BUCKET_DAYS,
): { label: string; at: number }[] {
  if (buckets.length < 2) return [];
  const middle = (bucketDays - 1) / 2;
  const axis = daysBetween(buckets[0].from, buckets[buckets.length - 1].from);
  const ticks: { label: string; at: number }[] = [];
  const month = parseIsoDate(buckets[0].from);
  month.setUTCDate(1);
  for (;;) {
    const at = (daysBetween(buckets[0].from, toIsoDate(month)) - middle) / axis;
    if (at > 1) return ticks;
    if (at >= 0) {
      const label = month.toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" });
      ticks.push({ label: label.replace("Sept", "Sep"), at });
    }
    month.setUTCMonth(month.getUTCMonth() + 1);
  }
}

/** Room for the y axis: a third of a slow Hard on top of the highest median, between these. */
const CEILING_MIN = 30;
const CEILING_MAX = 180;
const CEILING_OVER_MEDIAN = 1.5;

/**
 * The highest minutes the y axis must show: the highest 90th percentile, but
 * at most 1.5 times the highest median (kept between 30 and 180), so one
 * mistyped time cannot flatten every line. Whatever is above is clipped.
 */
export function trendCeiling(series: TrendSeries[]): number {
  const points = series.flatMap(({ points }) => points.filter((point) => point !== null));
  const highest = (key: "median" | "high") => Math.max(0, ...points.map((point) => point[key]));
  const cap = Math.min(Math.max(highest("median") * CEILING_OVER_MEDIAN, CEILING_MIN), CEILING_MAX);
  return Math.min(highest("high"), cap);
}

const STEPS = [5, 10, 15, 20, 30, 60, 120, 240];
const MAX_TICKS = 4;
/** Room above the highest value, so nothing sits on the top gridline. */
const HEADROOM = 1.05;

/** Gridlines above 0: at most four round steps, the last one above `max`. */
export function minuteTicks(max: number): number[] {
  const top = Math.max(max, 1) * HEADROOM;
  const step =
    STEPS.find((candidate) => top <= candidate * MAX_TICKS) ?? Math.ceil(top / MAX_TICKS / 60) * 60;
  return Array.from({ length: Math.ceil(top / step) }, (_, index) => (index + 1) * step);
}

type Position = { x: number; y: number };
/** One cubic curve between two neighbouring points. */
type Curve = { from: Position; c1: Position; c2: Position; to: Position };

/** Monotone cubic curves (Fritsch-Carlson): smooth, and never beyond the values they join. */
function curves(points: Position[]): Curve[] {
  const slopes = points
    .slice(1)
    .map((point, index) => (point.y - points[index].y) / (point.x - points[index].x));
  const tangents = points.map((_, index) => {
    const before = slopes[index - 1];
    const after = slopes[index];
    if (before === undefined) return after;
    if (after === undefined) return before;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  return points.slice(1).map((to, index) => {
    const from = points[index];
    const third = (to.x - from.x) / 3;
    return {
      from,
      c1: { x: from.x + third, y: from.y + tangents[index] * third },
      c2: { x: to.x - third, y: to.y - tangents[index + 1] * third },
      to,
    };
  });
}

const at = ({ x, y }: Position) => `${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`;
const forward = ({ c1, c2, to }: Curve) => `C${at(c1)} ${at(c2)} ${at(to)}`;
const backward = ({ from, c1, c2 }: Curve) => `C${at(c2)} ${at(c1)} ${at(from)}`;

/** An SVG path through two or more points as one monotone curve (see `curves`). */
export function monotonePath(points: Position[]): string {
  const through = curves(points);
  return `M${at(through[0].from)}${through.map(forward).join("")}`;
}

type TrendShape = {
  /** The median line, unbroken from the first filled bucket to the last; `null` below two. */
  line: string | null;
  /** The 10th to 90th percentile band around it, closed; `null` below two filled buckets. */
  band: string | null;
  /** The one filled bucket of a series that has only one, which has no line to show it. */
  dot: number | null;
};

/**
 * One smooth line and band through every filled bucket. Empty buckets are
 * bridged: the curve joins the solves on either side, so the trend never breaks.
 */
export function trendShape(
  points: TrendSeries["points"],
  x: (index: number) => number,
  y: (minutes: number) => number,
): TrendShape {
  const filled = points.flatMap((point, index) => (point ? [{ index, point }] : []));
  if (filled.length < 2) return { line: null, band: null, dot: filled[0]?.index ?? null };
  const through = (key: "median" | "low" | "high") =>
    curves(filled.map(({ index, point }) => ({ x: x(index), y: y(point[key]) })));
  const median = through("median");
  const high = through("high");
  const back = through("low").reverse();
  return {
    line: `M${at(median[0].from)}${median.map(forward).join("")}`,
    band: `M${at(high[0].from)}${high.map(forward).join("")}L${at(back[0].to)}${back.map(backward).join("")}Z`,
    dot: null,
  };
}
