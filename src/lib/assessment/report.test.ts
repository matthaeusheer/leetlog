import { describe, expect, it } from "vitest";
import { parseReport, REPORT_JSON_SCHEMA, type Report } from "./report";

const valid: Report = {
  v: 1,
  summary: "Solid on arrays and hashing. Graphs are untouched. Trees are slow on Medium.",
  topics: [
    { topic: "Arrays & Hashing", standing: "strong", note: "Fast and steady." },
    { topic: "Trees", standing: "weak", note: "Medium takes twice your median." },
    { topic: "Graphs", standing: "untouched", note: "No Attempts yet." },
  ],
  focus: [{ topic: "Graphs", why: "Common in interviews and not started." }],
  next: [
    {
      number: 200,
      name: "Number of Islands",
      difficulty: "Medium",
      topic: "Graphs",
      why: "Core BFS.",
    },
    { number: 133, name: "Clone Graph", difficulty: "Medium", topic: "Graphs", why: "Graph copy." },
    {
      number: 102,
      name: "Binary Tree Level Order Traversal",
      difficulty: "Medium",
      topic: "Trees",
      why: "BFS on trees.",
    },
  ],
  changes: [],
};

const withChange = (patch: Record<string, unknown>) => ({ ...valid, ...patch });

describe("parseReport", () => {
  it("accepts a valid first Assessment and returns it unchanged", () => {
    expect(parseReport(valid)).toEqual(valid);
  });

  it("accepts Since last time bullets", () => {
    const report = withChange({ changes: ["Trees moved from Weak to Solid."] });
    expect(parseReport(report)?.changes).toEqual(["Trees moved from Weak to Solid."]);
  });

  it.each([
    ["null", null],
    ["a string", "report"],
    ["another version", withChange({ v: 2 })],
    ["no summary", withChange({ summary: undefined })],
    ["an empty summary", withChange({ summary: "" })],
    ["an unknown standing", withChange({ topics: [{ topic: "T", standing: "great", note: "n" }] })],
    [
      "a lowercase difficulty",
      withChange({ next: valid.next.map((n) => ({ ...n, difficulty: "easy" })) }),
    ],
    [
      "a fractional LeetCode number",
      withChange({ next: valid.next.map((n) => ({ ...n, number: 1.5 })) }),
    ],
    ["a LeetCode number of 0", withChange({ next: valid.next.map((n) => ({ ...n, number: 0 })) })],
    ["an extra field", withChange({ score: 7 })],
    [
      "an extra field in a Next problem",
      withChange({ next: valid.next.map((n) => ({ ...n, url: "x" })) }),
    ],
  ])("refuses %s", (_label, input) => {
    expect(parseReport(input)).toBeNull();
  });

  it("allows no Focus Topics and at most three", () => {
    const focus = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ topic: `T${i}`, why: "w" }));
    expect(parseReport(withChange({ focus: focus(0) }))).not.toBeNull();
    expect(parseReport(withChange({ focus: focus(3) }))).not.toBeNull();
    expect(parseReport(withChange({ focus: focus(4) }))).toBeNull();
  });

  it("needs 3 to 6 Next problems", () => {
    const next = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ ...valid.next[0], number: i + 1 }));
    expect(parseReport(withChange({ next: next(2) }))).toBeNull();
    expect(parseReport(withChange({ next: next(3) }))).not.toBeNull();
    expect(parseReport(withChange({ next: next(6) }))).not.toBeNull();
    expect(parseReport(withChange({ next: next(7) }))).toBeNull();
  });

  it("bounds the length of the texts", () => {
    expect(parseReport(withChange({ summary: "x".repeat(800) }))).not.toBeNull();
    expect(parseReport(withChange({ summary: "x".repeat(801) }))).toBeNull();
    const note = (n: number) =>
      withChange({ topics: [{ topic: "T", standing: "solid", note: "x".repeat(n) }] });
    expect(parseReport(note(300))).not.toBeNull();
    expect(parseReport(note(301))).toBeNull();
    expect(parseReport(withChange({ changes: ["x".repeat(301)] }))).toBeNull();
    expect(parseReport(withChange({ changes: Array(9).fill("c") }))).toBeNull();
  });
});

describe("REPORT_JSON_SCHEMA", () => {
  it("is a closed object schema with the report's fields, for claude --json-schema", () => {
    const schema = REPORT_JSON_SCHEMA as {
      type: string;
      required: string[];
      additionalProperties: boolean;
      properties: Record<string, { type?: string; maxItems?: number; minItems?: number }>;
    };
    expect(schema.type).toBe("object");
    expect(schema.additionalProperties).toBe(false);
    expect([...schema.required].sort()).toEqual([
      "changes",
      "focus",
      "next",
      "summary",
      "topics",
      "v",
    ]);
    expect(schema.properties.next).toMatchObject({ type: "array", minItems: 3, maxItems: 6 });
    expect(schema.properties.focus).toMatchObject({ type: "array", maxItems: 3 });
  });

  it("is plain JSON", () => {
    expect(JSON.parse(JSON.stringify(REPORT_JSON_SCHEMA))).toEqual(REPORT_JSON_SCHEMA);
  });
});
