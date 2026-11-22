import { describe, expect, it } from "vitest";
import { formatDayOrdinal } from "./dates";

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
