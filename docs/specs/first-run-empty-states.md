# Spec: First-run empty states

Status: ready for tickets. Decisions: [`first-run-empty-states-grill.md`](first-run-empty-states-grill.md). Stacked on demo mode (#32). Closes the LAUNCH item "First-run experience". Terms follow [`GLOSSARY.md`](../../GLOSSARY.md).

## Problem

A new account has Topics (seeded) and nothing else. The dashboard shows empty charts, the graph shows lonely Topic nodes, and templates/patterns say only "No templates yet". Nothing tells the user what to do first.

## Goals

- Every main page of an account with no data says what the page is for and offers the next step.
- No CTA that does not exist in the product (no CSV import UI, no seeded templates).
- Demo viewers never get a working write CTA.

## Non-goals

In-app CSV import, seeding example Problems/templates for new accounts, onboarding tours, changes to the filtered "no matches" states, changes to `EmptyState` itself.

## Design

- **Derivations (pure, tested):** `isFirstRun({ problemCount, totalAttempts })` in `features/dashboard/first-run.ts`; `isGraphEmpty(graph)` in `features/graph/build.ts` (no Problem, Template or Pattern node; Topic nodes do not count).
- **Dashboard:** `loadDashboard` also returns `problemCount` (head count). When first-run, the page renders a single welcome card with: "Log your first attempt" (link to `/tracker`), and short text explaining the dashboard fills in as you log; plus secondary links "Write a template" (`/templates`) and "Add a pattern" (`/patterns`). Normal grid otherwise.
- **Tracker:** no attempts and no filters: description ("Type a problem name above; pick from the LeetCode list or add your own"), button "Log an attempt" focusing the add-row input; disabled with the demo hint for demo.
- **Graph:** `isGraphEmpty` shows an explanation (the graph links Problems, templates and patterns) and links to the Tracker and Templates.
- **Templates / Patterns:** empty (not filtered) states explain the concept and show `NewEntryButton` and `ImportDialog` (both already demo-aware).
- Partial data (a Problem but no Attempt, etc.) keeps the existing per-panel text.

## Testing

Vitest for the two derivations. Manual: Playwright screenshots with a fresh user, light and dark.
