import { z } from "zod";

// The Assessment's report (ADR 0023, spec #432): written by Claude on the VM, validated by the
// worker before it is stored and again by the app before it is shown. Shared by both, so this
// file imports nothing but zod (the worker is bundled outside the Next app).

/** A short text: trimmed, never empty, at most `max` characters. */
const text = (max: number) => z.string().trim().min(1).max(max);

export const STANDINGS = ["strong", "solid", "weak", "untouched"] as const;
export const DIFFICULTIES = ["Easy", "Medium", "Hard"] as const;

export const ReportSchema = z.strictObject({
  v: z.literal(1),
  /** The road to the goal: 3–4 short sentences. */
  summary: text(800),
  /** Each Topic's standing, with a note. */
  topics: z
    .array(z.strictObject({ topic: text(200), standing: z.enum(STANDINGS), note: text(300) }))
    .max(60),
  /** Focus Topics: where to invest next. */
  focus: z.array(z.strictObject({ topic: text(200), why: text(300) })).max(3),
  /** Next problems: real LeetCode problems (the worker drops unknown numbers). */
  next: z
    .array(
      z.strictObject({
        number: z.int().min(1).max(100_000),
        name: text(200),
        difficulty: z.enum(DIFFICULTIES),
        topic: text(200),
        why: text(300),
      }),
    )
    .min(3)
    .max(6),
  /** Since last time; empty on the first Assessment. */
  changes: z.array(text(300)).max(8),
});

export type Report = z.infer<typeof ReportSchema>;
export type Standing = Report["topics"][number]["standing"];
export type NextProblem = Report["next"][number];

/** The report, or null when `value` is not a valid version-1 report. */
export function parseReport(value: unknown): Report | null {
  const result = ReportSchema.safeParse(value);
  return result.success ? result.data : null;
}

/** The report's JSON Schema, for `claude --json-schema` on the worker. */
export const REPORT_JSON_SCHEMA: Record<string, unknown> = z.toJSONSchema(ReportSchema, {
  target: "draft-7",
});
