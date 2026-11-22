# First-run empty states: tickets

Thin slices, one commit each. Not GitHub issues.

1. **Dashboard first-run state.** `isFirstRun` + test, `problemCount` in `loadDashboard`, welcome card. Acceptance: a fresh user sees the welcome card; a user with one Problem sees the normal grid.
2. **Tracker empty state.** CTA focuses the add-row input; disabled for demo. Acceptance: fresh user sees guidance; demo shows it disabled.
3. **Graph empty state.** `isGraphEmpty` + test, explanation and links. Acceptance: fresh user (Topics only) sees the empty state, not floating Topics.
4. **Templates and patterns empty states.** Explanation plus New/Import actions. Acceptance: fresh user sees both actions; filtered-empty unchanged; demo shows no working write.
