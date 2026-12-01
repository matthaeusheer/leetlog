import { describe, expect, it } from "vitest";
import { formatDateCompact, formatDateNarrow, formatDayFull, formatDayOrdinal } from "./dates";

describe("formatDayOrdinal", () => {
  it("writes the month and the day with an ordinal suffix", () => {
    expect(formatDayOrdinal("2026-11-20")).toBe("Nov. 20th");
    expect(formatDayOrdinal("2026-01-01")).toBe("Jan. 1st");
    expect(formatDayOrdinal("2026-03-02")).toBe("Mar. 2nd");
    expect(formatDayOrdinal("2026-03-23")).toBe("Mar. 23rd");
  });

  it("uses th for the teens", () => {
    expect(formatDayOrdinal("2026-05-11")).toBe("May 11th");
    expect(formatDayOrdinal("2026-05-12")).toBe("May 12th");
    expect(formatDayOrdinal("2026-05-13")).toBe("May 13th");
  });
});

describe("formatDateCompact", () => {
  it("leaves the year out in the current year only", () => {
    expect(formatDateCompact("2026-01-01", "2026-11-22")).toBe("01.01.");
    expect(formatDateCompact("2025-12-31", "2026-01-01")).toBe("31.12.2025");
    expect(formatDateCompact("2027-01-05", "2026-11-22")).toBe("05.01.2027");
  });
});

describe("formatDateNarrow", () => {
  it("is the day and month in the current year", () => {
    expect(formatDateNarrow("2026-01-01", "2026-11-22")).toBe("01.01.");
  });

  it("is the month and the whole year in any other, never a two-digit year", () => {
    expect(formatDateNarrow("2025-12-31", "2026-01-01")).toBe("12.2025");
    expect(formatDateNarrow("2027-01-05", "2026-11-22")).toBe("01.2027");
  });
});

describe("formatDayFull", () => {
  it("writes weekday, month, ordinal day and year", () => {
    expect(formatDayFull("2026-11-22")).toBe("Sun, Nov. 22nd, 2026");
    expect(formatDayFull("2026-11-01")).toBe("Sun, Nov. 1st, 2026");
    expect(formatDayFull("2026-05-12")).toBe("Tue, May 12th, 2026");
  });
});
