/**
 * Fixed interval ladder for pattern recall (handover §4.5). See
 * docs/concepts/spaced-repetition.md for why this beats SM-2 here.
 */
export const LADDER = [1, 3, 7, 21, 60] as const;

/** "Got it" → next rung (stays at the top); "Again" → back to 1 day. */
export function nextInterval(current: number, gotIt: boolean): number {
  if (!gotIt) return LADDER[0];
  const next = LADDER.find((step) => step > current);
  return next ?? LADDER[LADDER.length - 1];
}
