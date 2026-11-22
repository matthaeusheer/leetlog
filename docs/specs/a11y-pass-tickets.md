# P-12 Accessibility pass: tickets

Thin slices, one commit each, in this order. Spec: `a11y-pass.md`.

| # | Slice | Files | Done when |
|---|-------|-------|-----------|
| T1 | Contrast tokens + reduced motion for popover/dialog animations, test-first | `src/styles/tokens.css`, `src/styles/tokens.test.ts` | token test red before, green after; `animate-fade-in`/`animate-pop-in` honour reduced motion |
| T2 | `scripts/a11y-check.mjs` axe runner | `scripts/a11y-check.mjs` | script runs against a local app and exits non-zero on serious/critical |
| T3 | Accessible names keep the value (cells, pickers, nav search, account menu, actions header) | `cells.tsx`, `date-picker.tsx`, `chip-select.tsx`, `tracker-table.tsx`, `nav.tsx`, `user-menu.tsx` | no `label-content-name-mismatch`, no `empty-table-header` |
| T4 | Heatmap cell role + combobox ARIA state | `heatmap.tsx`, `add-row.tsx` | no `aria-prohibited-attr`, no `aria-valid-attr-value` |
| T5 | Skip link, `<main>` target, underlined legal link | `(app)/layout.tsx`, `landing-shell.tsx`, `legal-page.tsx` | first Tab shows skip link; no `link-in-text-block` |
| T6 | Review fixes | as needed | code-review findings resolved |
