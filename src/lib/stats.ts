import { addDays, parseIsoDate, toIsoDate } from "./dates";

export type DailyCount = { day: string; count: number; names: string[] };

/**
 * Current streak: consecutive active days ending today, or ending yesterday
 * if today has no attempt yet (the streak is still alive until midnight).
 */
export function currentStreak(activeDays: Iterable<string>, today: string): number {
  const days = new Set(activeDays);
  let cursor = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function longestStreak(activeDays: Iterable<string>): number {
  const sorted = [...new Set(activeDays)].sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of sorted) {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return best;
}

export function activeDaysInYear(activeDays: Iterable<string>, year: number): number {
  const prefix = `${year}-`;
  return [...new Set(activeDays)].filter((day) => day.startsWith(prefix)).length;
}

/** 5-step intensity: 0 none, 1 = 1, 2 = 2, 3 = 3–4, 4 = 5+ attempts. */
export function intensity(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count <= 4) return 3;
  return 4;
}

export type HeatCell = { day: string; count: number; level: 0 | 1 | 2 | 3 | 4; names: string[] };

export type HeatMonth = {
  month: number;
  /** Week columns, Monday first; days outside the month are `null` (padding). */
  weeks: (HeatCell | null)[][];
};

/**
 * One block per month for a calendar year: columns are weeks (Monday first),
 * rows are weekdays. Each month starts in a fresh column at its own weekday.
 */
export function heatmapMonths(year: number, daily: DailyCount[]): HeatMonth[] {
  const byDay = new Map(daily.map((entry) => [entry.day, entry]));
  return Array.from({ length: 12 }, (_, month) => {
    const first = toIsoDate(new Date(Date.UTC(year, month, 1)));
    const length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const offset = (parseIsoDate(first).getUTCDay() + 6) % 7; // Monday = 0
    const slots: (HeatCell | null)[] = Array.from({ length: offset }, () => null);
    for (let index = 0; index < length; index++) {
      const day = addDays(first, index);
      const entry = byDay.get(day);
      const count = entry?.count ?? 0;
      slots.push({ day, count, level: intensity(count), names: entry?.names ?? [] });
    }
    while (slots.length % 7) slots.push(null);
    const weeks = Array.from({ length: slots.length / 7 }, (_, week) =>
      slots.slice(week * 7, week * 7 + 7),
    );
    return { month, weeks };
  });
}

export type YearSummary = {
  attempts: number;
  activeDays: number;
  currentStreak: number;
  maxStreak: number;
};

/**
 * Header numbers for the year shown. Current streak counts back from today, or
 * from 31 Dec for a past year; Max streak is the longest run inside the year.
 */
export function yearSummary(year: number, daily: DailyCount[], today: string): YearSummary {
  const prefix = `${year}-`;
  const inYear = daily.filter((entry) => entry.day.startsWith(prefix));
  const end = `${year}-12-31`;
  return {
    attempts: inYear.reduce((sum, entry) => sum + entry.count, 0),
    activeDays: inYear.length,
    currentStreak: currentStreak(
      daily.map((entry) => entry.day),
      today < end ? today : end,
    ),
    maxStreak: longestStreak(inYear.map((entry) => entry.day)),
  };
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function yearsWithData(daily: DailyCount[], today: string): number[] {
  const years = new Set(daily.map((entry) => Number(entry.day.slice(0, 4))));
  years.add(Number(today.slice(0, 4)));
  return [...years].sort((a, b) => b - a);
}

export { toIsoDate };
