import { describe, expect, it } from "vitest";
import {
  attemptsCsv,
  EXPORT_TABLES,
  type ExportData,
  exportFilename,
  exportJson,
  type FetchPage,
  fetchAll,
  loadExportData,
  PAGE_SIZE,
  type Row,
} from "./export";

const rowsFor = (n: number): Row[] => Array.from({ length: n }, (_, i) => ({ id: i }));
const paged =
  (all: Row[]): FetchPage =>
  async (_table, from, to) =>
    all.slice(from, to + 1);

const empty = (): ExportData => ({
  topics: [],
  problems: [],
  attempts: [],
  submissions: [],
  templates: [],
  code_examples: [],
  patterns: [],
  links: [],
  library_adoptions: [],
  library_recalls: [],
});

describe("fetchAll", () => {
  it("collects every page, also past the 1000-row API limit", async () => {
    const rows = await fetchAll(paged(rowsFor(2 * PAGE_SIZE + 5)), "attempts");
    expect(rows).toHaveLength(2 * PAGE_SIZE + 5);
  });

  it("handles an exact page boundary and an empty table", async () => {
    expect(await fetchAll(paged(rowsFor(PAGE_SIZE)), "attempts")).toHaveLength(PAGE_SIZE);
    expect(await fetchAll(paged([]), "attempts")).toEqual([]);
  });

  it("aborts when a page fails instead of returning a partial result", async () => {
    const failing: FetchPage = async (_t, from) => {
      if (from > 0) throw new Error("boom");
      return rowsFor(PAGE_SIZE);
    };
    await expect(fetchAll(failing, "attempts")).rejects.toThrow("boom");
  });
});

describe("loadExportData", () => {
  it("reads every exported table", async () => {
    const seen: string[] = [];
    await loadExportData(async (table) => {
      seen.push(table);
      return [];
    });
    expect(seen.sort()).toEqual(Object.keys(EXPORT_TABLES).sort());
  });

  it("includes the Submissions with their code and results", () => {
    const columns = EXPORT_TABLES.submissions.split(", ");
    expect(columns).toEqual(
      expect.arrayContaining([
        "id",
        "attempt_id",
        "submitted_at",
        "status",
        "code",
        "failed_input",
      ]),
    );
  });

  it("never selects user_id or search vectors", () => {
    for (const columns of Object.values(EXPORT_TABLES)) {
      expect(columns).not.toMatch(/user_id|fts/);
    }
  });
});

describe("exportJson", () => {
  it("wraps the tables with version, time and email", () => {
    const now = new Date("2026-11-22T10:00:00Z");
    const data = { ...empty(), topics: [{ id: "t1", name: "Arrays" }] };
    const parsed = JSON.parse(exportJson(data, { email: "a@b.c", now }));
    expect(parsed).toMatchObject({
      schemaVersion: 1,
      exportedAt: "2026-11-22T10:00:00.000Z",
      email: "a@b.c",
      topics: [{ id: "t1", name: "Arrays" }],
      codeExamples: [],
    });
    expect(parsed.code_examples).toBeUndefined();
  });
});

describe("attemptsCsv", () => {
  it("joins problem and topic, uses sheet dates and defuses formulas", () => {
    const csv = attemptsCsv({
      topics: [{ id: "t1", name: "Arrays & Hashing" }],
      problems: [
        {
          id: "p1",
          name: "Two Sum",
          topic_id: "t1",
          difficulty: "Easy",
          solved_before: false,
          leetcode_number: 1,
        },
      ],
      attempts: [
        {
          problem_id: "p1",
          attempted_on: "2026-11-04",
          time_taken_min: 15,
          redo_on: "2026-11-09",
          review_on: null,
          solved: "Yes",
          reflection: '=HYPERLINK(x), "quoted"',
        },
        { problem_id: "gone", attempted_on: "2026-11-01" },
      ],
    });
    const lines = csv.trimEnd().split("\r\n");
    expect(lines[0]).toMatch(/^Name,Date,Topic/);
    expect(lines).toHaveLength(2);
    expect(lines[1]).toBe(
      'Two Sum,04.11.2026,Arrays & Hashing,Easy,15,09.11.2026,,No,Yes,"\'=HYPERLINK(x), ""quoted""",1',
    );
  });
});

describe("exportFilename", () => {
  it("is dated and typed", () => {
    const now = new Date("2026-11-22T23:59:00Z");
    expect(exportFilename("json", now)).toBe("leetlog-export-2026-11-22.json");
    expect(exportFilename("csv", now)).toBe("leetlog-attempts-2026-11-22.csv");
  });
});
