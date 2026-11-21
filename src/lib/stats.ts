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

/**
 * GitHub-style grid for one calendar year: columns are weeks (Monday first),
 * rows are weekdays. Days outside the year are `null` (padding).
 */
export function heatmapWeeks(year: number, daily: DailyCount[]): (HeatCell | null)[][] {
  const byDay = new Map(daily.map((entry) => [entry.day, entry]));
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  const offset = (parseIsoDate(first).getUTCDay() + 6) % 7; // Monday = 0
  const weeks: (HeatCell | null)[][] = [];
  let week: (HeatCell | null)[] = Array.from({ length: offset }, () => null);
  for (let day = first; day <= last; day = addDays(day, 1)) {
    const entry = byDay.get(day);
    const count = entry?.count ?? 0;
    week.push({ day, count, level: intensity(count), names: entry?.names ?? [] });
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length) weeks.push([...week, ...Array.from({ length: 7 - week.length }, () => null)]);
  return weeks;
}

/** Column index (week) where each month starts, for labels. */
export function monthStarts(weeks: (HeatCell | null)[][]): { month: number; week: number }[] {
  const starts: { month: number; week: number }[] = [];
  weeks.forEach((week, index) => {
    for (const cell of week) {
      if (cell?.day.endsWith("-01")) {
        starts.push({ month: parseIsoDate(cell.day).getUTCMonth(), week: index });
      }
    }
  });
  return starts;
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
