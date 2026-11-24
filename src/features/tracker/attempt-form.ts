import type { SolveStatus } from "@/lib/enums";
import type { Attempt } from "@/lib/types";

/** The attempt form on phones (log-sheet.tsx), as typed. */
export type AttemptForm = {
  date: string;
  /** Digits only; empty is no time. */
  minutes: string;
  solved: SolveStatus | null;
  redo: string | null;
  reflection: string;
};

type AttemptFields = Pick<
  Attempt,
  "attempted_on" | "time_taken_min" | "solved" | "redo_on" | "reflection"
>;

export function formFromAttempt(attempt: AttemptFields): AttemptForm {
  return {
    date: attempt.attempted_on,
    minutes: attempt.time_taken_min?.toString() ?? "",
    solved: attempt.solved,
    redo: attempt.redo_on,
    reflection: attempt.reflection ?? "",
  };
}

/** Whole minutes: digits only, without leading zeros beyond one, at most four of them. */
export function cleanMinutes(raw: string): string {
  return raw
    .replace(/\D/g, "")
    .replace(/^0+(?=\d)/, "")
    .slice(0, 4);
}

/** The form as an attempt's fields: no time or reflection is null, as in the grid. */
function fields(form: AttemptForm): AttemptFields {
  const minutes = cleanMinutes(form.minutes);
  return {
    attempted_on: form.date,
    time_taken_min: minutes === "" ? null : Number.parseInt(minutes, 10),
    solved: form.solved,
    redo_on: form.redo,
    reflection: form.reflection.trim() ? form.reflection : null,
  };
}

/** What Save sends: the fields that differ from `base` (the attempt as it is, or a blank one). */
export function attemptChanges(form: AttemptForm, base: AttemptFields): Partial<Attempt> {
  const next = fields(form);
  const changes: Partial<Attempt> = {};
  for (const key of Object.keys(next) as (keyof AttemptFields)[])
    if (next[key] !== base[key]) Object.assign(changes, { [key]: next[key] });
  return changes;
}

/** Something was typed or picked that Save would send. */
export function formChanged(form: AttemptForm, base: AttemptFields): boolean {
  return Object.keys(attemptChanges(form, base)).length > 0;
}
