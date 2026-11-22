/** A brand-new account: Topics are seeded, but there are no Problems and no Attempts. */
export function isFirstRun({
  problemCount,
  totalAttempts,
}: {
  problemCount: number;
  totalAttempts: number;
}) {
  return problemCount === 0 && totalAttempts === 0;
}
