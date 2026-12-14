import { isTestEnvironment } from "@/lib/environment";

/**
 * Feedback as a GitHub issue (ADR 0022, GLOSSARY: Feedback). Pure: the Server
 * Action validates with `checkFeedback`, then files what `buildFeedbackIssue` returns.
 * The issue is public, so it never carries a name, email or user id.
 */

export const FEEDBACK_KINDS = ["bug", "idea", "other"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_TEXT_MAX = 5000;
export const FEEDBACK_TITLE_MAX = 70;
const PATH_MAX = 200;

export type FeedbackContext = {
  /** The app path the dialog was opened on, without query or hash (`feedbackPath`). */
  path: string;
  environment: FeedbackEnvironment;
  userAgent: string;
};

export type FeedbackEnvironment = "Production" | "Test" | "Local";

export type FeedbackIssueInput = {
  kind: FeedbackKind | null;
  text: string;
  screenshotUrl?: string;
  context: FeedbackContext;
};

export type FeedbackIssue = { title: string; body: string; labels: string[] };

const KIND_LABEL: Record<FeedbackKind, string | null> = {
  bug: "bug",
  idea: "enhancement",
  other: null,
};
const KIND_NAME: Record<FeedbackKind, string> = { bug: "Bug", idea: "Idea", other: "Other" };

/** `@name` would ping a GitHub user or team: a zero-width joiner after the `@` stops it. */
function neutraliseMentions(text: string): string {
  return text.replace(/(^|[^\w`])@(?=[A-Za-z0-9])/g, "$1@‍");
}

function titleOf(text: string): string {
  const line = text.split("\n").find((l) => l.trim() !== "") ?? "";
  const chars = [...line.trim()];
  if (chars.length <= FEEDBACK_TITLE_MAX) return chars.join("");
  return `${chars
    .slice(0, FEEDBACK_TITLE_MAX - 1)
    .join("")
    .trimEnd()}…`;
}

export function buildFeedbackIssue(input: FeedbackIssueInput): FeedbackIssue {
  const text = neutraliseMentions(input.text.trim());
  const { context } = input;
  const label = input.kind ? KIND_LABEL[input.kind] : null;
  const body = [
    "**User message**",
    "",
    text,
    "",
    ...(input.screenshotUrl
      ? ["**Screenshot**", "", `![Screenshot](${input.screenshotUrl})`, ""]
      : []),
    "| | |",
    "| --- | --- |",
    `| Kind | ${input.kind ? KIND_NAME[input.kind] : "—"} |`,
    `| Page | \`${context.path}\` |`,
    `| Environment | ${context.environment} |`,
    `| Browser | ${summarizeBrowser(context.userAgent)} |`,
    "",
    "Sent with the LeetLog feedback form",
  ].join("\n");
  return {
    title: titleOf(text),
    body,
    labels: label ? ["customer-feedback", label] : ["customer-feedback"],
  };
}

export type FeedbackCheck =
  | { ok: true; value: { kind: FeedbackKind | null; text: string } }
  | { ok: false; error: string };

/** Validates what the dialog sent: a known kind or none, and 1–5000 characters after trimming. */
export function checkFeedback(input: unknown): FeedbackCheck {
  const { kind, text } = (input ?? {}) as { kind?: unknown; text?: unknown };
  if (kind !== null && kind !== undefined && !FEEDBACK_KINDS.includes(kind as FeedbackKind))
    return { ok: false, error: "Choose Bug, Idea or Other." };
  if (typeof text !== "string") return { ok: false, error: "Write something first." };
  const trimmed = text.trim();
  const length = [...trimmed].length;
  if (length < 1) return { ok: false, error: "Write something first." };
  if (length > FEEDBACK_TEXT_MAX)
    return { ok: false, error: `Use at most ${FEEDBACK_TEXT_MAX} characters.` };
  return { ok: true, value: { kind: (kind as FeedbackKind | null) ?? null, text: trimmed } };
}

/** The app path without query or hash; null for anything that is not a plain app path. */
export function feedbackPath(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const path = input.split(/[?#]/)[0];
  if (path.length > PATH_MAX) return null;
  if (!/^\/(?!\/)[A-Za-z0-9\-._~/%]*$/.test(path)) return null;
  return path;
}

export function feedbackEnvironment(
  env: Record<string, string | undefined> = process.env,
): FeedbackEnvironment {
  if (env.VERCEL_ENV === "production") return "Production";
  if (isTestEnvironment(env)) return "Test";
  return "Local";
}

/** "Chrome 142 on macOS": enough to reproduce, nothing that tells users apart. */
export function summarizeBrowser(userAgent: string): string {
  const browser =
    match(userAgent, /Edg(?:e|A|iOS)?\/(\d+)/, "Edge") ??
    match(userAgent, /Firefox\/(\d+)/, "Firefox") ??
    match(userAgent, /FxiOS\/(\d+)/, "Firefox") ??
    match(userAgent, /CriOS\/(\d+)/, "Chrome") ??
    match(userAgent, /Chrome\/(\d+)/, "Chrome") ??
    match(userAgent, /Version\/(\d+)[\d.]* (?:Mobile\/\S+ )?Safari\//, "Safari");
  if (!browser) return "Unknown";
  const os = /iPhone|iPad|iPod/.test(userAgent)
    ? "iOS"
    : /Android/.test(userAgent)
      ? "Android"
      : /Mac OS X|Macintosh/.test(userAgent)
        ? "macOS"
        : /Windows/.test(userAgent)
          ? "Windows"
          : /CrOS/.test(userAgent)
            ? "ChromeOS"
            : /Linux/.test(userAgent)
              ? "Linux"
              : null;
  return os ? `${browser} on ${os}` : browser;
}

function match(userAgent: string, pattern: RegExp, name: string): string | null {
  const version = pattern.exec(userAgent)?.[1];
  return version ? `${name} ${version}` : null;
}
