import { DIFFICULTIES, type Difficulty, SOLVE_STATUSES, type SolveStatus } from "./enums";

/** RFC 4180 CSV: quoted fields may contain commas, quotes ("") and newlines. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const input = text.replace(/^﻿/, "");
  for (let index = 0; index < input.length; index++) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        field += '"';
        index++;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") index++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += char;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** `DD.MM.YYYY` or `D.M.YYYY` → ISO `YYYY-MM-DD`; anything else → null. */
export function parseSheetDate(value: string): string | null {
  const match = /^\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$/.exec(value);
  if (!match) return null;
  const [, day, month, year] = match;
  const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10) === iso ? iso : null;
}

export type SheetAttempt = {
  row: number;
  date: string;
  timeTakenMin: number | null;
  redoOn: string | null;
  reviewOn: string | null;
  solved: SolveStatus | null;
  reflection: string | null;
};

export type SheetProblem = {
  name: string;
  topic: string | null;
  difficulty: Difficulty | null;
  attempts: SheetAttempt[];
};

export type SheetParseResult = { problems: SheetProblem[]; warnings: string[] };

const normalize = (value: string) => value.trim().replace(/\s+/g, " ");

function matchEnum<T extends string>(value: string, options: readonly T[]): T | null {
  const needle = normalize(value).toLowerCase();
  return options.find((option) => option.toLowerCase() === needle) ?? null;
}

/**
 * Maps the Google Sheet export to problems with attempts. Only the tracker
 * columns (Name · Date · Topic · Difficulty · Time · Redo · Review ·
 * Solved? · Reflection) are read; side tables to the right are ignored. An
 * older sheet's "Solved before?" column before Solved? is skipped. Rows with
 * the same name become one problem with several attempts; problem fields come
 * from the first row that sets them.
 */
export function parseSheet(text: string): SheetParseResult {
  const rows = parseCsv(text);
  const headerIndex = rows.findIndex((row) => normalize(row[0] ?? "").toLowerCase() === "name");
  if (headerIndex === -1)
    return { problems: [], warnings: ["No header row starting with “Name” found."] };

  const warnings: string[] = [];
  const problems = new Map<string, SheetProblem>();
  const solvedColumn = rows[headerIndex]
    .slice(0, 10)
    .findIndex((cell) => normalize(cell).toLowerCase() === "solved?");
  const solvedAt = solvedColumn === -1 ? 7 : solvedColumn;

  rows.slice(headerIndex + 1).forEach((cells, offset) => {
    const rowNumber = headerIndex + offset + 2; // 1-based, as in the sheet
    const name = normalize(cells[0] ?? "");
    if (!name) return;
    const date = parseSheetDate(cells[1] ?? "");
    if (!date) {
      warnings.push(`Row ${rowNumber} (${name}): unreadable date “${cells[1] ?? ""}”, skipped.`);
      return;
    }
    const minutes = Number.parseInt(cells[4] ?? "", 10);
    const solvedRaw = cells[solvedAt] ?? "";
    const solved = matchEnum(solvedRaw, SOLVE_STATUSES);
    if (solvedRaw.trim() && !solved)
      warnings.push(`Row ${rowNumber}: unknown Solved? value “${solvedRaw}”.`);

    const key = name.toLowerCase();
    const problem = problems.get(key) ?? {
      name,
      topic: null,
      difficulty: null,
      attempts: [],
    };
    problem.topic ??= normalize(cells[2] ?? "") || null;
    problem.difficulty ??= matchEnum(cells[3] ?? "", DIFFICULTIES);
    problem.attempts.push({
      row: rowNumber,
      date,
      timeTakenMin: Number.isFinite(minutes) && minutes >= 0 ? minutes : null,
      // The app schedules redos only; a sheet "Review" date counts as a redo when Redo is empty.
      redoOn: parseSheetDate(cells[5] ?? "") ?? parseSheetDate(cells[6] ?? ""),
      reviewOn: parseSheetDate(cells[6] ?? ""),
      solved,
      reflection: (cells[solvedAt + 1] ?? "").trim() || null,
    });
    problems.set(key, problem);
  });

  for (const problem of problems.values()) {
    problem.attempts.sort((a, b) => a.date.localeCompare(b.date) || a.row - b.row);
  }
  return { problems: [...problems.values()], warnings };
}

type CsvCell = string | number | boolean | null | undefined;

/** A cell that a spreadsheet would run as a formula gets a leading apostrophe. */
function guardCell(value: string): string {
  return /^[=+@\t\r]/.test(value) ? `'${value}` : value;
}

/** RFC 4180 CSV (CRLF rows). Null/undefined become empty cells; formula-looking text is defused. */
export function toCsv(rows: CsvCell[][]): string {
  const cell = (value: CsvCell) => {
    if (value === null || value === undefined) return "";
    const text = typeof value === "string" ? guardCell(value) : String(value);
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  };
  return `${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}
