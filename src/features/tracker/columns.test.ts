import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACTIONS_WIDTH, COLUMNS, DIVIDER_AFTER, REFLECTION_MIN_WIDTH } from "./columns";

const tokens = readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8");

/** The width in rem of a `w-*` class (the one from `sm` up, if there are two). */
const rem = (widthClass: string) => {
  const name = (widthClass.split(" ").at(-1) ?? "").replace(/^sm:/, "").replace(/^w-/, "");
  const match = tokens.match(new RegExp(`--spacing-${name}:\\s*([\\d.]+)rem;`));
  if (!match) throw new Error(`no token for ${widthClass}`);
  return Number(match[1]);
};

describe("Tracker column widths", () => {
  it("add up to the table's minimum width", () => {
    const columns = COLUMNS.flatMap((column) => (column.width ? [rem(column.width)] : []));
    const sum = columns.reduce((a, b) => a + b, 0) + rem(ACTIONS_WIDTH) + rem(REFLECTION_MIN_WIDTH);
    expect(sum).toBeCloseTo(rem("w-table-min"));
  });

  it("make the table at least 16% narrower than the 74rem before the compact Tracker", () => {
    // 20% before the Links column (#310), which costs a narrow 6rem; narrower Redo and Date (#336).
    expect(rem("w-table-min")).toBeLessThanOrEqual(74 * 0.84);
  });

  it("fit a 1280px window beside the nav, so the Tracker never scrolls sideways there", () => {
    // The app is at 110% (1rem = 17.6px); the nav is 13.75rem.
    expect(rem("w-table-min")).toBeLessThanOrEqual(1280 / 17.6 - 13.75);
  });

  it("give the problem side at most 36.5rem, 40rem before #346: the attempt side gets the rest", () => {
    const problem = COLUMNS.filter((column) => column.scope === "problem").reduce(
      (sum, column) => sum + rem(column.width ?? ""),
      0,
    );
    expect(problem).toBeLessThanOrEqual(36.5);
  });

  it("fit Redo and Date to a narrow date (31.12., another year 08.2025), at most 4rem", () => {
    for (const id of ["redo", "date"]) {
      expect(rem(COLUMNS.find((column) => column.id === id)?.width ?? "")).toBeLessThanOrEqual(4);
    }
  });

  it("keep the Links column narrow at most 6rem", () => {
    expect(rem(COLUMNS.find((column) => column.id === "links")?.width ?? "")).toBeLessThanOrEqual(
      6,
    );
  });
});

describe("Tracker column order", () => {
  it("puts the Problem first, Redo and Links included, then each attempt", () => {
    expect(COLUMNS.map((column) => column.id)).toEqual([
      "name",
      "topic",
      "difficulty",
      "solvedBefore",
      "redo",
      "links",
      "date",
      "time",
      "solved",
      "reflection",
    ]);
    const firstAttempt = COLUMNS.findIndex((column) => column.scope === "attempt");
    expect(COLUMNS.slice(0, firstAttempt).every((column) => column.scope === "problem")).toBe(true);
    expect(COLUMNS.slice(firstAttempt).every((column) => column.scope === "attempt")).toBe(true);
    expect(DIVIDER_AFTER).toBe("links");
  });

  it("asks Before? and says the full question in the tooltip", () => {
    const before = COLUMNS.find((column) => column.id === "solvedBefore");
    expect(before).toMatchObject({ header: "Before?", title: "Solved before?" });
  });
});
