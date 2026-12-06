import { describe, expect, it } from "vitest";
import {
  investment,
  investmentTicks,
  parseSkillRange,
  recentSpeed,
  type SkillRow,
  skillSpan,
  speed,
  speedLevel,
} from "./skills";
import { monthTicks } from "./solve-time";

const today = "2026-12-05";
const topics = [
  { id: "arrays", name: "Arrays & Hashing", hue: 25 },
  { id: "trees", name: "Trees", hue: 150 },
];

function row(date: string, topicId: string | null, rest: Partial<SkillRow> = {}): SkillRow {
  return { date, topicId, minutes: 20, solved: "Yes", difficulty: "Medium", ...rest };
}

describe("investment", () => {
  it("splits the range into weeks, the last one ending today", () => {
    const result = investment([row(today, "arrays")], topics, 3, today);
    expect(result?.weeks).toHaveLength(13);
    expect(result?.weeks.at(-1)).toMatchObject({ from: "2026-11-29", to: today });
    expect(result?.weeks[0].from).toBe("2026-09-06");
  });

  it("gives each Topic its share of that week's Attempts", () => {
    const result = investment(
      [row(today, "arrays"), row(today, "arrays"), row("2026-12-01", "trees")],
      topics,
      3,
      today,
    );
    const last = (id: string) => result?.lanes.find((lane) => lane.topic.id === id)?.weeks.at(-1);
    expect(result?.weeks.at(-1)?.total).toBe(3);
    expect(last("arrays")).toEqual({ count: 2, share: 2 / 3 });
    expect(last("trees")).toEqual({ count: 1, share: 1 / 3 });
  });

  it("counts the first day of the range and today, nothing before or after", () => {
    const rows = [
      row("2026-09-05", "arrays"),
      row("2026-09-06", "arrays"),
      row(today, "trees"),
      row("2026-12-06", "trees"),
    ];
    const result = investment(rows, topics, 3, today);
    expect(result?.weeks.map((week) => week.total)).toEqual([1, ...Array(11).fill(0), 1]);
  });

  it("leaves weeks without Attempts empty and untouched Topics flat", () => {
    const result = investment([row(today, "arrays")], topics, 3, today);
    expect(result?.weeks[0].total).toBe(0);
    expect(result?.lanes[0].weeks[0]).toEqual({ count: 0, share: null });
    const trees = result?.lanes.find((lane) => lane.topic.id === "trees");
    expect(trees?.weeks.at(-1)).toEqual({ count: 0, share: 0 });
    expect(trees?.weeks.every((week) => week.count === 0 && !week.share)).toBe(true);
  });

  it("keeps the Topics' order", () => {
    const result = investment([row(today, "trees")], topics, 3, today);
    expect(result?.lanes.map((lane) => lane.topic.name)).toEqual(["Arrays & Hashing", "Trees"]);
  });

  it("adds a No topic lane last, only when it has Attempts", () => {
    const without = investment([row(today, "arrays")], topics, 3, today);
    expect(without?.lanes).toHaveLength(2);
    const result = investment(
      [row(today, "arrays"), row(today, null), row(today, "deleted")],
      topics,
      3,
      today,
    );
    expect(result?.lanes.at(-1)?.topic).toEqual({ id: "", name: "No topic", hue: null });
    expect(result?.lanes.at(-1)?.weeks.at(-1)).toEqual({ count: 2, share: 2 / 3 });
  });

  it("draws every week flat with no Attempt in the range", () => {
    const result = investment([row("2026-01-01", "arrays")], topics, 3, today);
    expect(result?.weeks).toHaveLength(13);
    expect(result?.weeks.every((week) => week.total === 0)).toBe(true);
    expect(result?.lanes.flatMap((lane) => lane.weeks).every((week) => week.share === null)).toBe(
      true,
    );
  });
});

describe("speed", () => {
  const cell = (rows: SkillRow[], id: string, difficulty: "Easy" | "Medium" | "Hard") =>
    speed(rows, topics, 3, today)?.rows.find((entry) => entry.topic.id === id)?.cells[difficulty];

  it("gives the median Solve time per Topic and difficulty, with solves and range", () => {
    const rows = [row(today, "arrays", { minutes: 10 }), row(today, "arrays", { minutes: 30 })];
    rows.push(row(today, "arrays", { minutes: 14 }));
    expect(cell(rows, "arrays", "Medium")).toEqual({ median: 14, count: 3, low: 10, high: 30 });
  });

  it("leaves Topic and difficulty without a solve empty, every Topic in order", () => {
    const result = speed([row(today, "trees", { difficulty: "Hard" })], topics, 3, today);
    expect(result?.rows.map((entry) => entry.topic.name)).toEqual(["Arrays & Hashing", "Trees"]);
    expect(result?.rows[0].cells).toEqual({ Easy: null, Medium: null, Hard: null });
    expect(result?.rows[1].cells.Easy).toBeNull();
  });

  it("follows the Solve time rules: no time, no difficulty or not solved don't count", () => {
    const rows = [
      row(today, "arrays", { minutes: null }),
      row(today, "arrays", { minutes: 0 }),
      row(today, "arrays", { solved: "No" }),
      row(today, "arrays", { difficulty: null }),
      row(today, "arrays", { solved: "With hints", minutes: 40 }),
    ];
    expect(cell(rows, "arrays", "Medium")).toEqual({ median: 40, count: 1, low: 40, high: 40 });
  });

  it("counts only the range", () => {
    const rows = [row("2026-09-05", "arrays", { minutes: 99 }), row(today, "arrays")];
    expect(cell(rows, "arrays", "Medium")?.count).toBe(1);
  });

  it("puts No topic last, only when it has solves", () => {
    const result = speed(
      [row(today, null), row(today, "arrays", { solved: "No" })],
      topics,
      3,
      today,
    );
    expect(result?.rows.at(-1)?.topic.name).toBe("No topic");
    const none = speed(
      [row(today, "arrays"), row(today, null, { solved: "No" })],
      topics,
      3,
      today,
    );
    expect(none?.rows).toHaveLength(2);
  });

  it("gives the median of every solve per difficulty, across Topics", () => {
    const rows = [
      row(today, "arrays", { minutes: 10 }),
      row(today, "arrays", { minutes: 20 }),
      row(today, "trees", { minutes: 60 }),
    ];
    expect(speed(rows, topics, 3, today)?.overall).toEqual({ Easy: null, Medium: 20, Hard: null });
  });

  it("is null with no solve in the range", () => {
    expect(speed([row(today, "arrays", { solved: "No" })], topics, 3, today)).toBeNull();
  });
});

describe("parseSkillRange", () => {
  it("reads every range as stored, the old numbers included", () => {
    expect(["3", "6", "12", "all"].map(parseSkillRange)).toEqual([3, 6, 12, "all"]);
  });

  it("falls back to 6 months for anything else", () => {
    expect([null, "", "0", "24", "All"].map(parseSkillRange)).toEqual([6, 6, 6, 6, 6]);
  });
});

describe("All time", () => {
  const old = row("2024-12-05", "trees", { minutes: 50 });

  it("starts at the week of the first Attempt, weekly up to a year", () => {
    const result = investment(
      [row(today, "arrays"), row("2026-07-08", "trees")],
      topics,
      "all",
      today,
    );
    expect(result?.weeks).toHaveLength(22);
    expect(result?.weeks[0]).toMatchObject({ from: "2026-07-05", to: "2026-07-11", total: 1 });
    expect(result?.weeks.at(-1)).toMatchObject({ from: "2026-11-29", to: today, total: 1 });
  });

  it("never draws fewer weeks than a month", () => {
    expect(skillSpan([row(today, "arrays")], "all", today)).toEqual({
      start: "2026-11-01",
      buckets: 5,
      days: 7,
    });
  });

  it("groups weeks past a year, so no more buckets than 12 months has weeks", () => {
    const span = skillSpan([row(today, "arrays"), old], "all", today);
    expect(span).toEqual({ start: "2024-12-01", buckets: 35, days: 21 });
    const result = investment([row(today, "arrays"), old], topics, "all", today);
    expect(result?.weeks[0]).toMatchObject({ from: "2024-12-01", to: "2024-12-21", total: 1 });
    expect(result?.weeks.at(-1)).toMatchObject({ from: "2026-11-15", to: today, total: 1 });
  });

  it("counts Attempts and solves older than 12 months", () => {
    const rows = [row(today, "trees", { minutes: 10 }), old];
    expect(investment(rows, topics, 12, today)?.weeks.reduce((sum, w) => sum + w.total, 0)).toBe(1);
    expect(speed(rows, topics, 12, today)?.rows[1].cells.Medium?.count).toBe(1);
    expect(speed(rows, topics, "all", today)?.rows[1].cells.Medium).toMatchObject({
      count: 2,
      median: 30,
    });
  });

  it("draws the last month, flat, without any Attempt", () => {
    expect(skillSpan([], "all", today)).toEqual(skillSpan([row(today, "arrays")], "all", today));
    const result = investment([], topics, "all", today);
    expect(result?.weeks).toHaveLength(5);
    expect(result?.lanes).toHaveLength(2);
    expect(speed([], topics, "all", today)).toBeNull();
  });
});

describe("investmentTicks", () => {
  it("labels every month up to a year", () => {
    const weeks = investment([row(today, "arrays")], topics, 12, today)?.weeks ?? [];
    expect(investmentTicks(weeks)).toEqual(monthTicks(weeks, 7));
  });

  it("past a year labels every other month, Januaries by their year", () => {
    const weeks =
      investment([row(today, "arrays"), row("2024-12-05", "trees")], topics, "all", today)?.weeks ??
      [];
    expect(investmentTicks(weeks).map((tick) => tick.label)).toEqual([
      "2025",
      "Mar",
      "May",
      "Jul",
      "Sep",
      "Nov",
      "2026",
      "Mar",
      "May",
      "Jul",
      "Sep",
      "Nov",
    ]);
  });
});

describe("investmentTicks, short ranges", () => {
  it("labels every week by its first day when fewer than 3 months show", () => {
    const weeks = investment([row(today, "arrays")], topics, "all", today).weeks;
    expect(investmentTicks(weeks)).toEqual([
      { label: "1 Nov", at: 0 },
      { label: "8 Nov", at: 0.25 },
      { label: "15 Nov", at: 0.5 },
      { label: "22 Nov", at: 0.75 },
      { label: "29 Nov", at: 1 },
    ]);
  });

  it("past 7 weeks labels every other week, ending at this week", () => {
    const weeks = investment(
      [row(today, "arrays"), row("2026-10-07", "trees")],
      topics,
      "all",
      today,
    ).weeks;
    expect(weeks).toHaveLength(9);
    expect(investmentTicks(weeks).map((tick) => tick.label)).toEqual([
      "4 Oct",
      "18 Oct",
      "1 Nov",
      "15 Nov",
      "29 Nov",
    ]);
  });

  it("keeps month labels from 3 months on", () => {
    const weeks = investment([row(today, "arrays")], topics, 3, today).weeks;
    expect(investmentTicks(weeks).map((tick) => tick.label)).toEqual(["Oct", "Nov", "Dec"]);
  });
});

describe("speedLevel", () => {
  const at = (median: number, count = 2) => ({ median, count, low: median, high: median });

  it("compares a cell with the difficulty's median: faster, even, slower, much slower", () => {
    expect(speedLevel(at(14), 20)).toBe("faster");
    expect(speedLevel(at(20), 20)).toBe("even");
    expect(speedLevel(at(24), 20)).toBe("even");
    expect(speedLevel(at(26), 20)).toBe("slower");
    expect(speedLevel(at(36), 20)).toBe("slowest");
  });

  it("is untinted below 2 solves", () => {
    expect(speedLevel(at(60, 1), 20)).toBeNull();
    expect(speedLevel(null, 20)).toBeNull();
  });
});

describe("recentSpeed", () => {
  it("takes each Topic and difficulty's latest solves, however old", () => {
    const rows = [
      row("2025-01-01", "arrays", { minutes: 90 }),
      ...Array.from({ length: 10 }, (_, day) =>
        row(`2026-11-${String(day + 10)}`, "arrays", { minutes: 10 + day }),
      ),
      row("2025-06-01", "trees", { minutes: 40, difficulty: "Hard" }),
    ];
    const result = recentSpeed(rows, topics, 10);
    const cell = (id: string, difficulty: "Medium" | "Hard") =>
      result?.rows.find((entry) => entry.topic.id === id)?.cells[difficulty];
    expect(cell("arrays", "Medium")).toMatchObject({ count: 10, low: 10, high: 19 });
    expect(cell("trees", "Hard")).toMatchObject({ count: 1, median: 40 });
  });

  it("leaves out what is not a Solve time", () => {
    const rows = [
      row(today, "arrays", { solved: "No", minutes: 60 }),
      row(today, "arrays", { minutes: 0 }),
      row(today, "arrays", { minutes: 12 }),
    ];
    expect(recentSpeed(rows, topics, 10)?.rows[0].cells.Medium).toMatchObject({ count: 1 });
  });

  it("compares with the median of every recent solve of that difficulty", () => {
    const rows = [row(today, "arrays", { minutes: 10 }), row(today, "trees", { minutes: 30 })];
    expect(recentSpeed(rows, topics, 10)?.overall.Medium).toBe(20);
  });

  it("is null without any solve", () => {
    expect(recentSpeed([], topics, 10)).toBeNull();
  });
});
