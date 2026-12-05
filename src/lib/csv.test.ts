import { describe, expect, it } from "vitest";
import { parseCsv, parseSheet, parseSheetDate, toCsv } from "./csv";

describe("toCsv", () => {
  it("quotes commas, quotes and newlines and round-trips through parseCsv", () => {
    const rows = [["a,b", 'say "hi"', "line\nbreak", null, 3, true]];
    expect(parseCsv(toCsv(rows))).toEqual([["a,b", 'say "hi"', "line\nbreak", "", "3", "true"]]);
  });

  it("defuses cells that start like a formula", () => {
    expect(toCsv([["=SUM(A1)", "+1", "@x", "-5", "ok"]])).toBe("'=SUM(A1),'+1,'@x,-5,ok\r\n");
  });
});

const SHEET = [
  ",,,,,,,,,,,,,,,,",
  'Name,Date,Topic,Difficulty,"Time taken\n[min]","Redo\n[Date]","Review\n[Date]","Solved\nBefore?",Solved?,Reflection,,,Name,Date,Topic,Time taken [min],Notes',
  'Contains Duplicate,04.11.2026,Arrays & Hashing,Easy,10,,,Yes,With hints,"Set, then compare ""lengths""",,,System Design,05.11.2026,System Design,60,ignored',
  "Two Sum,7.11.2026,Arrays & Hashing,Easy,15,,9.11.2026,No,Yes,,,,,,,,",
  "Contains Duplicate,20.11.2026,Arrays & Hashing,Easy,5,,,No,Yes,Clean,,,,,,,",
  ",,,,,,,,,,,,Only side table,05.11.2026,Other,30,",
  "Broken,32.13.2026,Stack,Medium,,,,,,,,,,,,,",
].join("\n");

describe("parseCsv", () => {
  it("handles quotes, escaped quotes and newlines in fields", () => {
    expect(parseCsv('a,"b, c","d ""e""\nf"\r\n1,2,3')).toEqual([
      ["a", "b, c", 'd "e"\nf'],
      ["1", "2", "3"],
    ]);
  });
});

describe("parseSheetDate", () => {
  it("accepts DD.MM.YYYY and D.MM.YYYY", () => {
    expect(parseSheetDate("04.11.2026")).toBe("2026-11-04");
    expect(parseSheetDate("9.11.2026")).toBe("2026-11-09");
    expect(parseSheetDate("9.1.2026")).toBe("2026-01-09");
  });

  it("rejects impossible or malformed dates", () => {
    expect(parseSheetDate("32.13.2026")).toBeNull();
    expect(parseSheetDate("29.02.2026")).toBeNull();
    expect(parseSheetDate("2026-11-04")).toBeNull();
    expect(parseSheetDate("")).toBeNull();
  });
});

describe("parseSheet", () => {
  const { problems, warnings } = parseSheet(SHEET);

  it("collapses duplicate names into one problem with several attempts", () => {
    const duplicate = problems.find((problem) => problem.name === "Contains Duplicate");
    expect(problems).toHaveLength(2);
    expect(duplicate?.attempts.map((attempt) => attempt.date)).toEqual([
      "2026-11-04",
      "2026-11-20",
    ]);
  });

  it("takes problem fields from the first row that sets them", () => {
    const duplicate = problems.find((problem) => problem.name === "Contains Duplicate");
    expect(duplicate).toMatchObject({
      topic: "Arrays & Hashing",
      difficulty: "Easy",
    });
  });

  it("maps attempt columns and keeps quoted reflections intact", () => {
    const [first] = problems[0].attempts;
    expect(first).toMatchObject({
      timeTakenMin: 10,
      solved: "With hints",
      reflection: 'Set, then compare "lengths"',
    });
    const twoSum = problems.find((problem) => problem.name === "Two Sum");
    expect(twoSum?.attempts[0]).toMatchObject({
      date: "2026-11-07",
      reviewOn: "2026-11-09",
      redoOn: "2026-11-09", // a Review date counts as redo when Redo is empty
    });
  });

  it("reads the export's shape, without the old Solved before? column", () => {
    const exported = parseSheet(
      [
        "Name,Date,Topic,Difficulty,Time taken [min],Redo [Date],Review [Date],Solved?,Reflection,LeetCode number",
        "Two Sum,04.11.2026,Arrays & Hashing,Easy,15,09.11.2026,,With hints,Hash map,1",
      ].join("\n"),
    );
    expect(exported.problems[0]?.attempts[0]).toMatchObject({
      solved: "With hints",
      reflection: "Hash map",
    });
  });

  it("ignores the side table and warns about bad rows", () => {
    expect(problems.some((problem) => problem.name === "System Design")).toBe(false);
    expect(warnings).toEqual([expect.stringContaining("Broken")]);
  });
});
