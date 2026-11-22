# P-12 Accessibility pass

Status: implemented. Grill: `a11y-pass-grill.md`. Tickets: `a11y-pass-tickets.md`.

## Goal

Zero serious/critical axe-core violations (WCAG 2.1 A/AA + best-practice rules) on the public pages and the signed-in app pages, in light and dark, without refactors, new dependencies or file moves. Keep each edit small to avoid conflicts with the open PRs.

## Measurement

`scripts/a11y-check.mjs` runs axe-core in headless chromium over:

- signed out: `/home`, `/login`, `/privacy`, `/terms`
- signed in (local dev persona Peter Pro, 35 problems): `/`, `/tracker`, `/patterns`, `/graph`, `/templates`, `/account`

the signed-in pages in light and dark (the marketing surface and login are always dark, so scanned once). It exits 1 on serious/critical findings and prints the contrast ratio and a snippet of the offending HTML. Usage is in the script header (needs a running app, the local Supabase stack, and `axe-core` + `playwright-core` installed outside the repo via `A11Y_DEPS`).

Baseline on `origin/main`: 38 serious/critical rule hits over 20 page/theme runs (details in the PR description).

## Requirements and design

1. **Contrast tokens.** Every text token reaches 4.5:1 on `gray-1/2/3` in both themes. Values: `gray-10` light `#6b6b6b`, dark `#8a8a8a`; `accent-text` light `#0a69bf`; `warning` light `oklch(0.52 0.14 55)`. Enforced by `src/styles/tokens.test.ts` (runs in `pnpm check`).
2. **Accessible names keep the value.** Tracker cell triggers (`InlineInputCell`, `ReflectionCell`, `DatePicker`, `ChipSelect`) no longer replace their content with `aria-label`; the field name is `sr-only` text before the visible value. The tracker "Actions" column header has `sr-only` text instead of an `aria-label` on an empty `th`.
3. **Shell controls.** The nav search button and account menu contain their visible text in their name (`max-lg:sr-only` instead of `hidden lg:inline` plus a differing `aria-label`); keycaps are `aria-hidden`.
4. **Heatmap.** Focusable day cells with activity get `role="img"` so their `aria-label` is permitted.
5. **Combobox state.** The "Log an attempt" cmdk input has `aria-controls` only while the list is mounted and a truthful `aria-expanded`.
6. **Bypass blocks.** "Skip to content" link first in the app layout and marketing shell; `<main id="main" tabIndex={-1}>` takes focus.
7. **Links in text.** The legal pages' contact link is underlined (distinguishable without colour).
8. **Reduced motion.** `animate-fade-in` and `animate-pop-in` are disabled under `prefers-reduced-motion: reduce` (the lamp and the testimonials wall already were).

## Verified manually

- First Tab on `/home` focuses a visible "Skip to content" link; Enter moves focus to `<main id="main">`.
- Focus ring: the global `:focus-visible` outline in `tokens.css` is untouched; custom `outline-none` controls (cells, chip select, date picker) provide a ring or border.

## Known gaps (not fixed here)

- Axe covers a fraction of WCAG. No real screen reader (NVDA/VoiceOver) pass was possible on the VM.
- `gray-9` (placeholders, icons, empty-value text) is below 4.5:1 in light mode. Axe does not flag placeholders; icons are non-text. Raising it would change the look of many empty states, so it is left for a design decision.
- Heatmap and tracker have no arrow-key grid navigation (Tab/Enter work).
- Open dialogs, popovers and the command palette were not individually scanned; axe was run on page load states only. Radix provides focus trap, Escape and `aria-modal` for them.
- Pages from open PRs (demo mode, onboarding, account deletion, export) are not covered and should be re-checked with the script after merge.
- Touch-target size (WCAG 2.2 AA, 24 px) not audited for the 16 px icon buttons.
- The 3D/graph canvas content (`/graph`) has no text alternative beyond its page heading; axe reports no violation but the visual graph is not available to screen-reader users.
