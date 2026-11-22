# The Library is copy-on-adopt, with friction by design

Status: accepted (design only; not yet built). Full design: `docs/library-design.md`.

## Context

LeetLog wants an opt-in catalog of the most important patterns and templates. Its thesis is that skill is built gradually by the user, so a one-click import of finished notes would work against the product.

## Decision

Adopting a Library item **copies** it into the user's own template or pattern (with a `library_item_id` and version for provenance). Adoption is gated: the user first logs an Attempt on a related Problem or writes a recall answer (Unlock), must write a Why note, and is limited to 3 Adoptions per rolling 7 days on every Plan. Newer library versions are shown as a notice and diff, never applied automatically. Content is first-party, repo-sourced and English.

## Consequences

- The copy is fully the user's: editable, deletable, exportable, covered by existing RLS.
- Retiring a Library item never breaks users' data.
- The gate is a nudge, not security: a determined user can fake it. We measure edit rate instead of policing.
- The Library is not a Plan lever; Free keeps unlimited templates and patterns.

## Alternatives rejected

Live link to the library item (users cannot edit; items feel like someone else's page; breaks RLS ownership), import-all or bundles (the blind import this design avoids), gating the Library behind Pro (contradicts the product message), user-submitted items (moderation and licensing cost).
