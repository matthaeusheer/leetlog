/**
 * The Import history (GLOSSARY.md "Import"): what the Extension read on LeetCode and NeetCode,
 * as the Import page hands it to LeetLog (#476). Read as strictly as the Extension's requests.
 */
import { readProblemFacts } from "@/lib/extension/attempt-request";
import { Invalid, object, type Parsed, parse, text } from "@/lib/extension/fields";
import type { ProblemFacts } from "@/lib/extension/problem-facts";
import { readSubmission, type SubmissionInput } from "@/lib/extension/submission-request";

/** More than any real history (the owner's: 445), small enough for one request without code. */
export const MAX_IMPORT_SUBMISSIONS = 20_000;
export const MAX_IMPORT_PROBLEMS = 5_000;
const MAX_KEY = 300;

/** A problem as the history names it. `key`: the Extension's id for it (a slug). */
export type ImportProblem = { key: string; facts: ProblemFacts };

/** A Submission of the history: always with the site's id (LeetCode's id; NeetCode's problem + time). */
export type ImportSubmission = SubmissionInput & { external_id: string; problem: string };

export type ImportHistory = { problems: ImportProblem[]; submissions: ImportSubmission[] };

function list(value: unknown, path: string, max: number): unknown[] {
  if (!Array.isArray(value)) throw new Invalid(`${path} must be a list`);
  if (value.length > max) throw new Invalid(`${path} must hold at most ${max} items`);
  return value;
}

/** Reads an Import history. Every Submission names one of its problems and has a site id. */
export function parseImportHistory(input: unknown): Parsed<ImportHistory> {
  return parse(() => {
    const raw = object(input, "history");
    const problems = list(raw.problems, "problems", MAX_IMPORT_PROBLEMS).map((item, i) => {
      const problem = object(item, `problems[${i}]`);
      return {
        key: text(problem.key, `problems[${i}].key`, MAX_KEY, { required: true }),
        facts: readProblemFacts(problem.facts, `problems[${i}].facts`),
      };
    });
    const keys = new Set(problems.map((problem) => problem.key));
    if (keys.size !== problems.length) throw new Invalid("problems must not repeat a key");
    const submissions = list(raw.submissions, "submissions", MAX_IMPORT_SUBMISSIONS).map(
      (item, i): ImportSubmission => {
        const path = `submissions[${i}]`;
        const fields = object(item, path);
        const submission = readSubmission(fields, path);
        const problem = text(fields.problem, `${path}.problem`, MAX_KEY, { required: true });
        if (!keys.has(problem)) throw new Invalid(`${path}.problem must be one of the problems`);
        if (submission.external_id === null) throw new Invalid(`${path}.external_id is required`);
        return { ...submission, external_id: submission.external_id, problem };
      },
    );
    return { problems, submissions };
  });
}
