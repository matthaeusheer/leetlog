/**
 * Annotations (GLOSSARY.md): one-off offer cards, each dismissible. What the user chose lives
 * in `profiles.annotations`, per key. At most one shows at a time; never in the Demo.
 */
import { PROBLEM_SITES, type ProblemSite } from "@/lib/extension/problem-facts";

export const ANNOTATION_KEYS = ["import"] as const;
export type AnnotationKey = (typeof ANNOTATION_KEYS)[number];

/** Maybe later (hidden for the rest of that day) or Don't show again. */
export type AnnotationState = { snoozed_on: string } | { dismissed: true };
export type Annotations = Partial<Record<AnnotationKey, AnnotationState>>;

export type AnnotationChoice = "later" | "never";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The stored choices; anything unreadable counts as no choice. */
export function readAnnotations(value: unknown): Annotations {
  if (!isRecord(value)) return {};
  const out: Annotations = {};
  for (const key of ANNOTATION_KEYS) {
    const state = value[key];
    if (!isRecord(state)) continue;
    if (state.dismissed === true) out[key] = { dismissed: true };
    else if (typeof state.snoozed_on === "string" && DAY.test(state.snoozed_on)) {
      out[key] = { snoozed_on: state.snoozed_on };
    }
  }
  return out;
}

export function annotationState(choice: AnnotationChoice, today: string): AnnotationState {
  return choice === "never" ? { dismissed: true } : { snoozed_on: today };
}

/** `profiles.last_imports`: per site, when it was last imported. */
export function readLastImports(value: unknown): Partial<Record<ProblemSite, string>> {
  if (!isRecord(value)) return {};
  const out: Partial<Record<ProblemSite, string>> = {};
  for (const site of PROBLEM_SITES) {
    const at = value[site];
    if (typeof at === "string" && !Number.isNaN(Date.parse(at))) out[site] = at;
  }
  return out;
}

export type AnnotationContext = {
  problemCount: number;
  /** Has imported from any site. */
  imported: boolean;
  annotations: Annotations;
  /** The user's day, `YYYY-MM-DD`. */
  today: string;
  demo: boolean;
};

/**
 * The Import offer: for users with Problems (without, the Get-started banner offers it) who
 * never imported, haven't dismissed it, and didn't say Maybe later today.
 */
export function shouldShowAnnotation(key: AnnotationKey, context: AnnotationContext): boolean {
  if (context.demo) return false;
  const state = context.annotations[key];
  if (state && "dismissed" in state) return false;
  if (state && state.snoozed_on >= context.today) return false;
  switch (key) {
    case "import":
      return context.problemCount > 0 && !context.imported;
  }
}

/** The one Annotation to show, if any: the first in ANNOTATION_KEYS that should. */
export function annotationToShow(context: AnnotationContext): AnnotationKey | null {
  return ANNOTATION_KEYS.find((key) => shouldShowAnnotation(key, context)) ?? null;
}
