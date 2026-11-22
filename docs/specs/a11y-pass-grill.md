# P-12 Accessibility pass: grill

Solo run, so both roles are played: skeptic questions, then product-owner/architect answers. Questions are grounded in the code as of `origin/main` (bee747e).

## Questions and answers

1. **Q: "Accessibility pass" is unbounded. What is the bar, and how do we know we hit it?**
   A: WCAG 2.1 AA as measured by axe-core (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `best-practice`). The bar is zero serious/critical axe violations on the key pages, signed out and as a seeded persona, in light and dark. A one-off script (`scripts/a11y-check.mjs`) measures it. Axe finds roughly a third of real issues, so the spec also lists manual checks (keyboard, focus, reduced motion) and what stays unverified.

2. **Q: The muted text token `gray-10` is used everywhere. Changing it ripples across the whole UI. Why not fix call sites?**
   A: The token is wrong (3.7:1 light, 4.5:1 borderline dark), and it is used as text in dozens of places. Fixing call sites means dozens of conflicting edits across open PRs (#32 to #44). One token edit is a two-line diff that cannot conflict with a component PR. Visual cost: `gray-10` moves slightly towards `gray-11`; hierarchy stays because size and weight carry it too. `gray-9` stays as is: it is only used for icons, placeholders and disabled values, which WCAG exempts or treats as non-text (placeholder contrast is listed as a known gap).

3. **Q: A token tweak can regress silently next month. How do we stop it?**
   A: A vitest (`src/styles/tokens.test.ts`) parses `tokens.css`, converts hex and OKLCH, and asserts 4.5:1 for every text token (gray-10/11/12, accent-text, danger, warning) on gray-1/2/3 in both themes, plus danger on danger-subtle. It runs in `pnpm check`, so no browser is needed in CI. This is the TDD part: red first, then the token edit.

4. **Q: The tracker table has 182 `label-content-name-mismatch` hits. Is that cosmetic?**
   A: No, it is a real bug. Cell triggers set `aria-label="Problem name"`, which replaces the cell's content for assistive tech: a screen-reader user hears "Problem name, button" and never the problem name. Same for date, solved, topic, reflection. Fix: drop the `aria-label` and render the field name as `sr-only` text before the visible value, so the name is "Problem name: Two Sum". Speech-input users can also say the visible text.

5. **Q: Why `sr-only` text rather than `aria-labelledby` or a `title`?**
   A: `aria-labelledby` needs ids in a table with hundreds of cells, and the visible value is a child we do not own (`display` ReactNode, Chip). `sr-only` text composes naturally into the name with no ids and works for every variant. It keeps the diff to one line per component.

6. **Q: The nav search button and account menu hide their label with `hidden lg:inline`. Why are they flagged, and is `display: none` not already correct below lg?**
   A: Below lg the label is hidden and the icon needs a name, so the button had an `aria-label`, but at lg the visible text ("Search" plus the "⌘ K" keycaps) was not contained in it ("Search (⌘K)"), which breaks speech-input users. Fix: no `aria-label`; keep the text always in the DOM and hide it visually below lg with `max-lg:sr-only`; mark the keycaps `aria-hidden`. The account button now announces the email rather than "Account", which is more useful.

7. **Q: The heatmap `<rect>` cells carry `aria-label` without a role, and axe calls it prohibited. Is a role enough?**
   A: Yes for this: cells with a count are focusable and are labelled data points, so `role="img"` is the right, minimal fix. Empty cells stay unlabelled and unfocusable, so they carry no role. A fuller keyboard model (arrow-key grid navigation) is out of scope: the cells show a tooltip on focus, which already works with Tab.

8. **Q: The "Log an attempt" combobox has a critical `aria-valid-attr-value` (aria-controls pointing at a list that is not mounted). Can't we fix it in cmdk?**
   A: cmdk spreads user props before its own, so we cannot override `aria-controls`/`aria-expanded` via props, and patching node_modules is out. A small effect in `add-row.tsx` synchronises the two attributes with the popover's `open` state (remove `aria-controls` when closed, set `aria-expanded` truthfully). It is ugly but local and removable once cmdk fixes it. The same wrapper (`CommandInput`) is only used inside open popovers, so it is not affected.

9. **Q: Keyboard users tab through the whole nav on every page. Add a skip link? And landmarks?**
   A: Yes. One visually hidden "Skip to content" link, first in the app layout and the marketing shell, targeting `<main id="main" tabIndex={-1}>`. The `<main>`, `<nav aria-label="Main">` landmarks already exist; the login page already has `<main>`. A skip link on the single-form login page would be noise, so it is not added there.

10. **Q: Reduced motion: does the lamp honour it? What about the rest?**
    A: The lamp (`lampTarget` with `reducedMotion`, covered by `lamp-motion.test.ts`) and the testimonials wall (`animate-scroll-up`) already do. What is missing: `animate-fade-in` and `animate-pop-in` (dialogs, popovers, toasts) ignore the preference. Add the same `@media (prefers-reduced-motion: reduce) { animation: none }` to those two utilities in `tokens.css`. Short transitions (150 ms colour changes) stay: they are not vestibular triggers.

11. **Q: Where do the axe check's dependencies go? Adding `@axe-core/playwright` is a heavy new devDependency and the lockfile conflicts with every other PR.**
    A: Nowhere in the repo. The script imports `axe-core` and `playwright-core` from a directory given by `A11Y_DEPS` (one `npm i` in a temp dir), uses the pre-installed Playwright chromium, and signs in via the dev persona buttons. It is a manual tool and not in `pnpm check`; the token test is the CI-enforced part. Trade-off: it is not run automatically, so regressions in markup are caught only when someone runs it.

12. **Q: What do we explicitly not do?**
    A: No new dependency, no refactor or file move, no restyling beyond token values, no grid-navigation model for the heatmap or tracker, no screen-reader-with-real-AT testing (not available on the VM), no Lighthouse, no touch-target sizing audit (WCAG 2.2 target size AA is 24 px; the 32 px controls pass, 16 px icon-only buttons are noted as unverified). Document all of it in the spec's "Known gaps".
