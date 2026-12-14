import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import {
  BUCKET_COUNT,
  BUCKET_DAYS,
  minuteTicks,
  monthTicks,
  percentile,
  type SolveTimeRow,
  solveTimeTrend,
  trendCeiling,
  trendShape,
  trendStart,
} from "./solve-time";

const today = "2026-11-22";

function row(date: string, minutes: number | null, rest: Partial<SolveTimeRow> = {}): SolveTimeRow {
  return { date, minutes, solved: "Yes", difficulty: "Medium", ...rest };
}

const filled = (rows: SolveTimeRow[], difficulty: "Easy" | "Medium" | "Hard" = "Medium") =>
  solveTimeTrend(rows, today)?.series.find((line) => line.difficulty === difficulty)?.points;

describe("percentile", () => {
  it("interpolates between the two nearest values", () => {
    expect(percentile([10], 0.9)).toBe(10);
    expect(percentile([10, 20], 0.5)).toBe(15);
    expect(percentile([30, 10, 20], 0.5)).toBe(20);
    expect(percentile([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 0.9)).toBe(90);
  });
});

describe("solveTimeTrend", () => {
  it("covers seven two-week buckets, the last one ending today", () => {
    const trend = solveTimeTrend([row(today, 20)], today);
    expect(trend?.buckets).toHaveLength(BUCKET_COUNT);
    expect(trend?.buckets.at(-1)).toEqual({ from: "2026-11-09", to: today });
    expect(trend?.buckets[0].from).toBe(trendStart(today));
    expect(trendStart(today)).toBe("2026-08-17");
  });

  it("puts boundary days in the right bucket and leaves out days outside the window", () => {
    const points = filled([
      row("2026-11-09", 10), // first day of the last bucket
      row("2026-11-08", 50), // last day of the one before
      row("2026-08-17", 30), // first day of the window
      row("2026-08-16", 99), // the day before
      row("2026-11-23", 99), // tomorrow
    ]);
    expect(points?.map((point) => point?.median ?? null)).toEqual([
      30,
      null,
      null,
      null,
      null,
      50,
      10,
    ]);
  });

  it("gives the median with the 10th and 90th percentile and the count", () => {
    const minutes = [10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30];
    expect(
      filled(
        minutes.map((value) => row(today, value)),
        "Medium",
      )?.at(-1),
    ).toEqual({ median: 20, low: 12, high: 28, count: 11 });
  });

  it("gives a single solve a band of no height", () => {
    expect(filled([row(today, 25)])?.at(-1)).toEqual({ median: 25, low: 25, high: 25, count: 1 });
  });

  it("leaves out failures, attempts without a time or difficulty, and keeps blank outcomes", () => {
    const points = filled([
      row(today, 90, { solved: "No" }),
      row(today, 80, { difficulty: null }),
      row(today, null),
      row(today, 0), // no time entered, not a 0-minute solve
      row(today, 20, { solved: null }),
      row(today, 30, { solved: "With hints" }),
    ]);
    expect(points?.at(-1)).toMatchObject({ median: 25, count: 2 });
  });

  it("has no line for a difficulty without solves, and is null without any", () => {
    const trend = solveTimeTrend([row(today, 20)], today);
    expect(trend?.series.map((line) => line.difficulty)).toEqual(["Medium"]);
    expect(solveTimeTrend([], today)).toBeNull();
    expect(solveTimeTrend([row(today, 60, { solved: "No" })], today)).toBeNull();
    expect(solveTimeTrend([row("2020-01-01", 20)], today)).toBeNull();
  });

  it("works across a year change", () => {
    const trend = solveTimeTrend([row("2026-12-31", 20)], "2027-01-05");
    expect(trend?.buckets.at(-1)).toEqual({ from: "2026-12-23", to: "2027-01-05" });
    expect(trend?.series[0].points.at(-1)?.count).toBe(1);
  });
});

describe("monthTicks", () => {
  it("places the first of every month between the first and the last bucket's middle", () => {
    const trend = solveTimeTrend([row(today, 20)], today);
    const ticks = monthTicks(trend?.buckets ?? []);
    expect(ticks.map((tick) => tick.label)).toEqual(["Sep", "Oct", "Nov"]);
    const axis = (BUCKET_COUNT - 1) * BUCKET_DAYS;
    // 23 Aug (middle of the first bucket) to 1 Sep is 8 and a half days.
    expect(ticks[0].at).toBeCloseTo(8.5 / axis, 5);
    for (const tick of ticks) {
      expect(tick.at).toBeGreaterThanOrEqual(0);
      expect(tick.at).toBeLessThanOrEqual(1);
    }
  });

  it("takes the buckets' length, for weekly buckets", () => {
    const weeks = [
      { from: "2026-11-01", to: "2026-11-07" },
      { from: "2026-11-08", to: "2026-11-14" },
      { from: "2026-11-15", to: "2026-11-21" },
      { from: "2026-11-22", to: "2026-11-28" },
      { from: "2026-11-29", to: "2026-12-05" },
    ];
    // 4 Nov (middle of the first week) to 1 Dec is 27 days of 28.
    expect(monthTicks(weeks, 7)).toEqual([{ label: "Dec", at: 27 / 28 }]);
  });
});

describe("trendCeiling", () => {
  const series = (...buckets: number[][]) => {
    const trend = solveTimeTrend(
      buckets.flatMap((minutes, index) =>
        minutes.map((value) => row(addDays("2026-08-17", index * 14), value)),
      ),
      today,
    );
    return trend?.series ?? [];
  };

  it("follows the highest 90th percentile while it is close to the medians", () => {
    expect(trendCeiling(series([20, 25, 30], [22, 28, 34]))).toBeCloseTo(32.8, 5);
  });

  it("is not stretched by one mistyped time: at most 1.5 times the highest median", () => {
    // 600 typed instead of 60: the median stays 30, the 90th percentile jumps to 486.
    expect(trendCeiling(series([25, 30, 600], [22, 28, 34]))).toBe(45);
  });

  it("keeps between 30 and 180 minutes of room", () => {
    expect(trendCeiling(series([8, 10, 40]))).toBe(30);
    expect(trendCeiling(series([600]))).toBe(180);
    expect(trendCeiling(series([5]))).toBe(5);
  });
});

describe("minuteTicks", () => {
  it("uses at most four round steps and leaves room above the highest value", () => {
    expect(minuteTicks(0)).toEqual([5]);
    expect(minuteTicks(15)).toEqual([5, 10, 15, 20]);
    expect(minuteTicks(28)).toEqual([10, 20, 30]);
    expect(minuteTicks(42)).toEqual([15, 30, 45]);
    expect(minuteTicks(67)).toEqual([20, 40, 60, 80]);
    for (const max of [1, 10, 13, 20, 61, 95, 181, 400, 1440, 100_000]) {
      const ticks = minuteTicks(max);
      expect(ticks.length).toBeLessThanOrEqual(4);
      expect(ticks.at(-1)).toBeGreaterThan(max);
    }
  });
});

describe("trendShape", () => {
  const point = (median: number, spread = 0) => ({
    median,
    low: median - spread,
    high: median + spread,
    count: 1,
  });
  const shape = (points: (ReturnType<typeof point> | null)[]) =>
    trendShape(
      points,
      (index) => index * 10,
      (minutes) => 100 - minutes,
    );

  it("draws one line and band through neighbouring buckets", () => {
    const { line, band, dot } = shape([point(10, 2), point(20, 5), point(15, 1)]);
    expect(line).toMatch(/^M0 90C.* 10 80C.* 20 85$/);
    expect(band).toMatch(/^M0 88C.* 10 75C.* 20 84L20 86C.* 10 85C.* 0 92Z$/);
    expect(dot).toBeNull();
  });

  it("bridges empty buckets: one unbroken line from the first solve to the last", () => {
    const { line, band } = shape([null, point(10), point(20), null, null, point(30), point(25)]);
    expect(line).toMatch(/^M10 90C.* 20 80C.* 50 70C.* 60 75$/);
    expect(line?.match(/M/g)).toHaveLength(1);
    expect(band?.match(/M/g)).toHaveLength(1);
  });

  it("shows a series with a single solve as a dot, and nothing without one", () => {
    expect(shape([null, point(12), null])).toEqual({ line: null, band: null, dot: 1 });
    expect(shape([null, null])).toEqual({ line: null, band: null, dot: null });
  });

  it("never draws beyond the values it joins", () => {
    const values = [10, 10, 50, 5, 5, 30, 12];
    const { line } = shape(values.map((value) => point(value)));
    const drawn = (line ?? "").split("C").slice(1);
    expect(drawn).toHaveLength(6);
    drawn.forEach((curve, index) => {
      const [, y1, , y2] = curve.split(" ").map(Number);
      const ends = [100 - values[index], 100 - values[index + 1]];
      for (const y of [y1, y2]) {
        expect(y).toBeGreaterThanOrEqual(Math.min(...ends) - 0.01);
        expect(y).toBeLessThanOrEqual(Math.max(...ends) + 0.01);
      }
    });
  });
});
