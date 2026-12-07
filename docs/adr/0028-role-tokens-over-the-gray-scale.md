# Components name a role, not a gray step

Status: accepted.

## Context

- Components paint with the raw 12-step scale (`text-gray-11`, `border-gray-6`): ~650 uses in ~110 files.
- The step says *which shade*, not *what for*. The same intent drifts across steps; `design.md` and the code disagree on which border step is the default.
- Some subtrees are dark while `<html>` is light (`class="dark"` on the landing, login and consent pages).

## Decision

| Piece | Choice |
|---|---|
| Roles | `text-fg*`, `bg-canvas/surface/element*/line/inverse*`, `border-line*` (table in `docs/design.md`) |
| Namespaces | Per property (`--text-color-*`, `--background-color-*`, `--border-color-*` …): a role only exists where it makes sense, `bg-fg-muted` generates nothing |
| Values | Aliases of the gray steps; no color changes |
| Resolution | `@theme inline`, so each utility emits `var(--gray-N)` and resolves at its element, right under a `.dark` subtree. Role CSS variables for TS and inline styles are declared in both the light and dark blocks |
| Guard | A test fails on `*-gray-N` and `var(--gray-N)` outside `tokens.css` and an allowlist |
| Allowlist | Data viz and the marketing illustrations: they use the scale as a scale. Each entry has a reason |

## Considered options

- **Keep the raw scale** (Radix semantics already encode role by step): no migration, but the intent stays implicit and drifts.
- **Roles as plain `--color-*`**: simpler, but every role becomes every utility (`bg-fg`, `text-canvas`).
- **Roles alongside raw grays, no guard**: two names for one color, mixed forever.

## Consequences

- A new gray use needs a role, or a reason on the allowlist.
- Retheming a role is its lines in `tokens.css`: one per namespace, plus its variable in the light and dark blocks.
