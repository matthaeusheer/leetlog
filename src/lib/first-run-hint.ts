/**
 * The First-run hint (GLOSSARY.md): shown while the user has no saved Problem, never in the
 * Demo. `problemCount` counts saved Problems only, so a Problem still being logged does not end it.
 */
export function showFirstRunHint({ problemCount, demo }: { problemCount: number; demo: boolean }) {
  return problemCount === 0 && !demo;
}
