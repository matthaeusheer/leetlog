import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ACTIONS_WIDTH, COLUMNS, REFLECTION_MIN_WIDTH } from "./columns";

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

  it("make the table at least 20% narrower than the 74rem before the compact Tracker", () => {
    expect(rem("w-table-min")).toBeLessThanOrEqual(74 * 0.8);
  });
});
