/**
 * What the Extension section's mockup shows: a submission not judged yet (`idle`), "Accepted",
 * then the Log panel. The finished state comes first, as it is what shows before the loop plays
 * (server render, reduced motion), so starting the loop changes nothing at once.
 */
export type ExtensionPhase = "idle" | "accepted" | "panel";

const STEPS: readonly { phase: ExtensionPhase; ms: number }[] = [
  { phase: "panel", ms: 5000 },
  { phase: "idle", ms: 1400 },
  { phase: "accepted", ms: 1000 },
];

export const EXTENSION_LOOP_MS = STEPS.reduce((sum, step) => sum + step.ms, 0);

/** Where a replay starts: the submission not judged yet, so it ends on the Log panel. */
export const EXTENSION_REPLAY_MS = STEPS[0].ms;

/** The phase `ms` milliseconds into the loop. */
export function extensionPhaseAt(ms: number): ExtensionPhase {
  let at = ms % EXTENSION_LOOP_MS;
  for (const step of STEPS) {
    if (at < step.ms) return step.phase;
    at -= step.ms;
  }
  return "panel";
}
