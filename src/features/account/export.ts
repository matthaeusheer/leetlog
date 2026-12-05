import { toCsv } from "@/lib/csv";

/** Tables in the export, each with an explicit column list (never `select *`: no search vectors, no user_id). */
export const EXPORT_TABLES = {
  topics: "id, name, hue, position, created_at",
  problems:
    "id, name, leetcode_number, url, topic_id, difficulty, solved_before, catalog_position, created_at, updated_at",
  attempts:
    "id, problem_id, attempted_on, time_taken_min, redo_on, review_on, solved, reflection, created_at, updated_at",
  submissions:
    "id, attempt_id, submitted_at, site, external_id, status, language, code, runtime_ms, memory_kb, runtime_percentile, memory_percentile, passed_tests, total_tests, failed_input, actual_output, expected_output, error_message, created_at",
  templates:
    "id, name, slug, topic_id, signals, data_structures, time_complexity, space_complexity, variations, pitfalls, why_note, created_at, updated_at",
  code_examples: "id, template_id, title, language, code, position, created_at",
  patterns: "id, title, section, rule, why, example, trap, why_note, created_at, updated_at",
  links: "id, a_kind, a_id, b_kind, b_id, created_at",
  library_adoptions:
    "id, library_item_id, library_version, entity_kind, entity_id, unlock_via, recall_text, why_note, created_at",
  library_recalls: "library_item_id, recall_text, created_at",
} as const;

export type ExportTable = keyof typeof EXPORT_TABLES;
export type Row = Record<string, unknown>;

/** Reads rows `from..to` (inclusive) of a table in a stable order; throws on failure. */
export type FetchPage = (table: ExportTable, from: number, to: number) => Promise<Row[]>;

export const PAGE_SIZE = 1000; // PostgREST returns at most 1000 rows per request

export async function fetchAll(fetchPage: FetchPage, table: ExportTable): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const page = await fetchPage(table, from, from + PAGE_SIZE - 1);
    rows.push(...page);
    if (page.length < PAGE_SIZE) return rows;
  }
}

export type ExportData = Record<ExportTable, Row[]>;

export async function loadExportData(fetchPage: FetchPage): Promise<ExportData> {
  const tables = Object.keys(EXPORT_TABLES) as ExportTable[];
  const results = await Promise.all(tables.map((table) => fetchAll(fetchPage, table)));
  return Object.fromEntries(tables.map((table, i) => [table, results[i]])) as ExportData;
}

export function exportJson(data: ExportData, meta: { email: string; now: Date }): string {
  const { code_examples: codeExamples, ...rest } = data;
  return JSON.stringify(
    {
      schemaVersion: 1,
      exportedAt: meta.now.toISOString(),
      email: meta.email,
      ...rest,
      codeExamples,
    },
    null,
    2,
  );
}

/** `2026-11-04` -> `04.11.2026`, the sheet format `import:sheet` reads. */
function sheetDate(iso: unknown): string {
  if (typeof iso !== "string") return "";
  const [year, month, day] = iso.slice(0, 10).split("-");
  return year && month && day ? `${day}.${month}.${year}` : "";
}

/** Attempts in the shape of the original tracker sheet, joined with Problem and topic. */
export function attemptsCsv(data: Pick<ExportData, "attempts" | "problems" | "topics">): string {
  const problems = new Map(data.problems.map((p) => [p.id, p]));
  const topics = new Map(data.topics.map((t) => [t.id, t.name as string]));
  const rows: (string | number | null)[][] = [
    [
      "Name",
      "Date",
      "Topic",
      "Difficulty",
      "Time taken [min]",
      "Redo [Date]",
      "Review [Date]",
      "Solved Before?",
      "Solved?",
      "Reflection",
      "LeetCode number",
    ],
  ];
  const sorted = [...data.attempts].sort((a, b) =>
    String(a.attempted_on).localeCompare(String(b.attempted_on)),
  );
  for (const attempt of sorted) {
    const problem = problems.get(attempt.problem_id);
    if (!problem) continue;
    const before = problem.solved_before;
    rows.push([
      problem.name as string,
      sheetDate(attempt.attempted_on),
      topics.get(problem.topic_id) ?? "",
      (problem.difficulty as string | null) ?? "",
      (attempt.time_taken_min as number | null) ?? null,
      sheetDate(attempt.redo_on),
      sheetDate(attempt.review_on),
      before === true ? "Yes" : before === false ? "No" : "",
      (attempt.solved as string | null) ?? "",
      (attempt.reflection as string | null) ?? "",
      (problem.leetcode_number as number | null) ?? null,
    ]);
  }
  return toCsv(rows);
}

export type ExportFormat = "json" | "csv";

export function exportFilename(format: ExportFormat, now: Date): string {
  const day = now.toISOString().slice(0, 10);
  return format === "csv" ? `leetlog-attempts-${day}.csv` : `leetlog-export-${day}.json`;
}
