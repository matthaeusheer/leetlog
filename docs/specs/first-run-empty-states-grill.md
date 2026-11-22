# First-run empty states: grill

Skeptic questions (code-grounded) and the product owner / architect answers. No human was available, so both roles were played; answers lean towards the smallest thing that works.

**Q1. The package lists "Import from CSV" and "Browse seeded templates" CTAs. Do those exist?**
No. CSV import is a CLI script (`scripts/import-sheet.ts`), there is no in-app flow, and `handle_new_user` seeds only Topics (`seed_topics_for_user`), no templates or patterns. Answer: do not invent CTAs that lead nowhere. Use what exists: log a first attempt (tracker add-row), "New template/pattern" and "Paste Markdown" import (templates, patterns). Report the gap in the PR.

**Q2. What is "empty" on the dashboard? `topics` is never empty (seeded), `daily` can be empty while Problems exist.**
First run means no Problems and no Attempts. `dashboard_stats` has `total_attempts` but no Problem count, and `topics[].total` ignores Problems without a Topic. Answer: add one cheap `count` head query to `loadDashboard` and derive with a pure `isFirstRun({ problemCount, totalAttempts })`. A user with a Problem but no Attempt is not first-run: the normal panels already degrade ("Nothing to redo.", "No attempts yet.").

**Q3. Replace the whole grid or keep the cards with per-card empty text?**
Replace with one welcome card. Six cards of zeros and "No problems yet" is the blank dashboard we are fixing. The page header stays.

**Q4. The graph always has Topic nodes, so `nodes.length === 0` never triggers for a new user. Real?**
Yes, verified in `build.ts` (topic nodes are emitted unconditionally). The empty check must ignore Topic nodes: empty when no Problem, Template or Pattern node exists. Pure helper `isGraphEmpty(graph)` next to `build.ts`, unit tested.

**Q5. Demo viewers: do empty-state CTAs write?**
The demo is seeded, so empty states do not normally show. Still, they must not offer writes. Reuse `NewEntryButton` and `ImportDialog`, which already disable/hide for `useDemo()` (#32). The tracker CTA is only a focus helper, disabled with `DEMO_DISABLED_HINT` for demo like the add-row. Navigation links (dashboard to tracker) are not writes and stay enabled.

**Q6. Free-plan Problem limit: does a CTA lead into a dead end?**
A new account has zero Problems, so the limit is not hit. The tracker add-row handles the limit itself.

**Q7. Where does the tracker CTA focus go? `/` already focuses `input[aria-label="Log an attempt"]`.**
Reuse the same selector in a small handler; no new state. Empty state only when there are no Attempts and no filters (filtered "No matches" stays unchanged).

**Q8. Does the empty tracker hide the filter bar and header?**
No, keep the layout stable; only the table area changes. Less diff, less conflict with P-11/P-10.

**Q9. Should the empty state component change?**
Add nothing structural, only optional multi-action support via the existing `action` slot (a flex row wrapper at call sites). Keeps the shared primitive (touched by a11y later) untouched.

**Q10. How do we test and show it?**
Vitest for the two pure derivations. Visual: Playwright CLI screenshots with a fresh empty local user in light and dark (the app has both themes). No component tests: the repo has none for views and the logic worth testing is the derivation.
