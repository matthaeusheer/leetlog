/** The Interview goal (GLOSSARY.md): at most this many characters, as the database checks. */
export const GOAL_MAX = 300;

/**
 * The goal as stored: one line, runs of whitespace collapsed, trimmed; `null` when empty
 * (clearing the goal). An error when too long.
 */
export function checkInterviewGoal(
  input: string,
): { ok: true; value: string | null } | { ok: false; error: string } {
  const value = input.replace(/\s+/g, " ").trim();
  if (!value) return { ok: true, value: null };
  if (value.length > GOAL_MAX) return { ok: false, error: `Keep it under ${GOAL_MAX} characters.` };
  return { ok: true, value };
}
