/**
 * How a Submission (GLOSSARY.md) reads wherever it is shown: its verdict's label and tint, the
 * one the Attempt view starts on, its figures and its language.
 */
import { SUBMISSION_STATUSES, type SubmissionStatus } from "./extension/submission-request";
import { TINT, type Tint } from "./tints";

export type Verdict = { label: string; tint: Tint };

/** Accepted green; Wrong Answer, Runtime and Compile Error red; the limits orange; other gray. */
const VERDICTS: Record<SubmissionStatus, Verdict> = {
  accepted: { label: "Accepted", tint: TINT.green },
  wrong_answer: { label: "Wrong Answer", tint: TINT.red },
  time_limit_exceeded: { label: "Time Limit Exceeded", tint: TINT.orange },
  memory_limit_exceeded: { label: "Memory Limit Exceeded", tint: TINT.orange },
  output_limit_exceeded: { label: "Output Limit Exceeded", tint: TINT.orange },
  runtime_error: { label: "Runtime Error", tint: TINT.red },
  compile_error: { label: "Compile Error", tint: TINT.red },
  other: { label: "Other", tint: null },
};

/** A stored status as one the app knows; anything else is `other`. */
export function toSubmissionStatus(status: string): SubmissionStatus {
  return (SUBMISSION_STATUSES as readonly string[]).includes(status)
    ? (status as SubmissionStatus)
    : "other";
}

export function verdict(status: string): Verdict {
  return VERDICTS[toSubmissionStatus(status)];
}

type Judged = { id: string; status: string; submitted_at: string };

/** Oldest first, by when they were submitted. */
export function inSubmitOrder<S extends Pick<Judged, "submitted_at">>(list: readonly S[]): S[] {
  return [...list].sort((a, b) => Date.parse(a.submitted_at) - Date.parse(b.submitted_at));
}

/** Newest first, as the Attempt view lists them: the latest submit on top. */
export function newestFirst<S extends Pick<Judged, "submitted_at">>(list: readonly S[]): S[] {
  return inSubmitOrder(list).reverse();
}

/** The figure beside its verdict in a list: an Accepted one's runtime, else its tests passed. */
export function submissionGist(submission: {
  status: string;
  runtime_ms: number | null;
  passed_tests: number | null;
  total_tests: number | null;
}): string {
  const { status, runtime_ms, passed_tests, total_tests } = submission;
  if (status === "accepted" && runtime_ms !== null) return `${runtime_ms} ms`;
  if (passed_tests !== null && total_tests !== null) return `${passed_tests} / ${total_tests}`;
  return "";
}

/** `22.2 MB`; under a megabyte `812 KB`. */
export function formatMemory(kb: number): string {
  return kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

/** `beats 54%` (rounded down: 99.8 is not all). */
export function beats(percentile: number | null): string | null {
  return percentile === null ? null : `beats ${Math.floor(percentile)}%`;
}

/** `15:04`: when it was submitted, in `timeZone` (the browser's by default). */
export function formatSubmitTime(iso: string, timeZone?: string): string {
  return new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone,
  });
}

/** LeetCode's language slugs (`lang`) with the names LeetCode shows and their Shiki grammar. */
const LANGUAGES: Record<string, { label: string; grammar?: string }> = {
  python3: { label: "Python3", grammar: "python" },
  python: { label: "Python", grammar: "python" },
  cpp: { label: "C++", grammar: "cpp" },
  c: { label: "C", grammar: "cpp" },
  java: { label: "Java", grammar: "java" },
  javascript: { label: "JavaScript", grammar: "javascript" },
  typescript: { label: "TypeScript", grammar: "typescript" },
  golang: { label: "Go", grammar: "go" },
  go: { label: "Go", grammar: "go" },
  csharp: { label: "C#" },
  kotlin: { label: "Kotlin" },
  swift: { label: "Swift" },
  rust: { label: "Rust" },
  ruby: { label: "Ruby" },
  scala: { label: "Scala" },
  php: { label: "PHP" },
  dart: { label: "Dart" },
};

export function languageLabel(language: string | null): string | null {
  return language === null ? null : (LANGUAGES[language]?.label ?? language);
}

/** The grammar to highlight it with; `text` when the code block has none for it. */
export function codeGrammar(language: string | null): string {
  return (language && LANGUAGES[language]?.grammar) || "text";
}

/** Which Submission the Attempt view starts on: the last Accepted, else the last. */
export function defaultSubmission(list: readonly Judged[]): string | null {
  const ordered = inSubmitOrder(list);
  const accepted = ordered.filter((submission) => submission.status === "accepted");
  return (accepted.at(-1) ?? ordered.at(-1))?.id ?? null;
}
