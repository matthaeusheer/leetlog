import { describe, expect, it } from "vitest";
import {
  activeDaysInYear,
  currentStreak,
  heatmapMonths,
  intensity,
  longestStreak,
  median,
  yearSummary,
} from "./stats";

describe("streaks", () => {
  const days = ["2026-11-15", "2026-11-17", "2026-11-18", "2026-11-19", "2026-11-20"];

  it("counts the current streak ending today", () => {
    expect(currentStreak(days, "2026-11-20")).toBe(4);
  });

  it("keeps the streak alive when today has no attempt yet", () => {
    expect(currentStreak(days, "2026-11-21")).toBe(4);
    expect(currentStreak(days, "2026-11-22")).toBe(0);
  });

  it("finds the longest streak across gaps, months and years", () => {
    expect(longestStreak(days)).toBe(4);
    expect(longestStreak(["2025-12-30", "2025-12-31", "2026-01-01", "2026-03-01"])).toBe(3);
    expect(longestStreak([])).toBe(0);
  });

  it("ignores duplicate days", () => {
    expect(longestStreak(["2026-01-01", "2026-01-01", "2026-01-02"])).toBe(2);
  });

  it("counts active days per year", () => {
    expect(activeDaysInYear(["2025-12-31", "2026-01-01", "2026-01-01"], 2026)).toBe(1);
  });
});

describe("heatmap bucketing", () => {
  it("maps counts to 5 intensity steps", () => {
    expect([0, 1, 2, 3, 4, 5, 12].map(intensity)).toEqual([0, 1, 2, 3, 3, 4, 4]);
  });

  it("lays out each month as its own block of Monday-first week columns", () => {
    // 2026-01-01 is a Thursday → 3 padding cells (Mon–Wed) in January's first column.
    const months = heatmapMonths(2026, [
      { day: "2026-01-01", count: 2, names: ["Two Sum", "Contains Duplicate"] },
    ]);
    expect(months.map((entry) => entry.month)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    const [january, february] = months;
    expect(january.weeks[0].slice(0, 3)).toEqual([null, null, null]);
    expect(january.weeks[0][3]).toMatchObject({ day: "2026-01-01", count: 2, level: 2 });
    expect(months.every((entry) => entry.weeks.every((week) => week.length === 7))).toBe(true);
    // February 2026 starts on a Sunday: it opens with six padding cells.
    expect(february.weeks[0].filter((cell) => cell === null)).toHaveLength(6);
    expect(february.weeks[0][6]?.day).toBe("2026-02-01");
    const cells = months.flatMap((entry) => entry.weeks.flat()).filter(Boolean);
    expect(cells).toHaveLength(365);
    expect(cells.at(-1)?.day).toBe("2026-12-31");
  });

  it("handles leap years", () => {
    const cells = heatmapMonths(2028, []).flatMap((entry) => entry.weeks.flat());
    expect(cells.filter(Boolean)).toHaveLength(366);
  });
});

describe("year summary", () => {
  const daily = ["2025-12-30", "2025-12-31", "2026-01-01", "2026-01-02", "2026-03-01"].map(
    (day) => ({ day, count: 2, names: [] }),
  );

  it("sums the shown year and counts the streak back from today", () => {
    expect(yearSummary(2026, daily, "2026-03-01")).toEqual({
      attempts: 6,
      activeDays: 3,
      currentStreak: 1,
      maxStreak: 2,
    });
  });

  it("measures a past year's current streak from its last day", () => {
    expect(yearSummary(2025, daily, "2026-11-22")).toEqual({
      attempts: 4,
      activeDays: 2,
      currentStreak: 2,
      maxStreak: 2,
    });
  });
});

describe("median", () => {
  it("handles odd, even and empty inputs", () => {
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});
