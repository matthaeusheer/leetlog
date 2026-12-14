# Library curation

How a Library item is written, reviewed, released, versioned and retired. The design is `docs/library-design.md`, the decisions are ADR 0005 and ADR 0011, the terms are in `GLOSSARY.md`.

One rule above the others: **an item exists to be rewritten.** The Library lends a user a first draft of an idea; success is the user's copy ending up in their own words (ADR 0005). Write for that: short, correct, specific, with the trap stated.

## 1. Where things live

| What | Where |
| --- | --- |
| An item | `content/library/<slug>.md` |
| Its Python check (templates) | `content/library/checks/<slug>.py` |
| The parser | `src/lib/library/content.ts` |
| Validation, drift and "the code runs" tests | `scripts/lib/library.test.ts` |
| The release (generated, never edited) | `supabase/migrations/<stamp>_library_content.sql` |
| The tables and the adopt/recall/body functions | `supabase/migrations/20261226000000_library.sql` |

## 2. File format

Front matter, then `##` sections. A Template:

```markdown
---
slug: two-pointers          # kebab-case, equals the file name, never changes
kind: template              # template | pattern
title: Two Pointers         # becomes the user's name for it: unique per kind
topic: Two Pointers         # one of the 19 new-user Topics (the NeetCode names)
summary: One line, 120 characters at most, no line break.
related: [167, 125, 15, 11] # LeetCode numbers: the Unlock and the "log an attempt" list
version: 1                  # whole number, see "Versioning"
---

## Signals          (required)  bullets: when to reach for it
## Data structures  (optional)
## Time             (required)
## Space            (required)
## Variations       (optional)
## Pitfalls         (required)
## Code: <title>    (1 to 3)    exactly one fenced ```python block each
```

A Pattern has `section: Choosing a technique` in the front matter (its group heading) and the sections `Rule`, `Why`, `Example`, `Trap` (all required), and no code. Optional front matter on either kind: `default: true` (only the Hash Map pair: see section 7) and `published: false` (see "Retiring").

The sections map field for field onto the user's Template and Pattern, so an Adoption is a copy and the editor shows what you wrote. The parser rejects unknown keys, unknown or repeated sections, empty sections and code that is not one fenced block.

## 3. Quality bar and style guide

An item is ready when all of this is true.

**Original.** Written by us, in our words. No text from a book, editorial, video or another site; no problem statement, constraints list, example block or URL (the test looks for the telltale signs, but the guarantee is the author). Name a problem by its title or LeetCode number, nothing more.

**Correct.** Every complexity claim is right for the code shown. Every claim in Pitfalls is something you have seen go wrong. Say what the idea needs (sorted input, positive numbers) where it needs it.

**Small.** One reusable idea per item, not one problem. A Template is a skeleton plus the signals that tell you to use it; a Pattern is the rule for recognising the situation plus its trap. If you need a second heading level, it is two items.

**Plain.** Short bullets and sentences. Present tense, direct address avoided ("move `lo` up", not "you should move"). No hype, no "powerful", "simply", "just". Name the trap, not the moral. Inline code for identifiers. Comments in code explain why, not what, in a few words. Names say what they hold: no single-letter variables (`index`, `value`, `row, col`), except a `k` the problem itself names.

**Recognisable in the Template and the Pattern.** A Template answers "how do I write it"; its Signals answer "when". A Pattern answers "which technique is this" and must not repeat the Template's code. Link the two by writing the Pattern's Example with the same problem names the Template's Variations use.

**Python, runnable.** Code is Python 3, standard library only, with a function a reader can paste and call. Every example block is self-contained (include its `import`). `content/library/checks/<slug>.py` is appended to the item's code blocks and run by `pnpm test` with `python3 -I`: write assertions for the documented cases, edge cases (empty input, one element, no answer) and, where a brute force is short, a randomised comparison against it. A template without a check fails the test.

**Related problems are real.** `related` lists 3 to 6 LeetCode numbers that practise the idea, best-known first (fewer only when the catalog has no other problem where the item is the standard tool). Each must exist in `src/data/leetcode-problems.json` (the test checks). They decide the Unlock, so list only problems where the item is the standard tool.

**A good summary** names the idea and the move in one line a user can read before they have unlocked anything. It must not answer the recall question ("when would you use this?"): the Signals stay behind the Unlock.

**Not a good fit for the Library:** an idea that needs a long explanation, a trick used by one problem, a duplicate of an existing item with different wording, anything we cannot test.

## 4. Review (a PR, like code)

Content changes and their generated release go in one PR. The reviewer reads the rendered Markdown, not the SQL, and checks: the quality bar above; that `pnpm test` and `pnpm check` are green (parse, slugs, catalog numbers, "the code runs", drift); that the version was bumped if existing text changed; and that no other item changed by accident. A second pair of eyes on any complexity claim. The PR body lists what was run.

## 5. Releasing

Production applies migrations only, so a content change is a migration. `pnpm library:generate` renders all items as idempotent upserts into a release file.

- `pnpm library:generate` writes the release and records its SHA-256 in `content/library/releases.lock`. If the content already matches the latest release it says so.
- **A release is frozen from the moment it is generated.** The generator refuses to rewrite a locked release, and `pnpm test` fails when any release file differs from its lock line, or when a lock line that exists on `origin/main` has changed (CI fetches full history for this). So an edit to an already-merged release cannot pass, and an edit to the Markdown after merge needs a new release: `pnpm library:generate --new <stamp>` (a 14-digit timestamp later than every existing migration) writes `supabase/migrations/<stamp>_library_content.sql` and locks it.
- To redo a release that was **never merged** (while your PR is open), delete its file and its line in the lock, then generate. That deletion is visible in review, and the main-branch check still protects every merged release.
- Apply locally with `psql` (the file is idempotent), run `pnpm test`, and `pnpm test:db` for the database side.

An item row is replaced only by a **higher version**, so every release can list all items and unchanged ones do nothing. The tests fail if the latest release differs from the Markdown, and if the text of an item changes while its version does not.

## 6. Versioning

`version` is a whole number starting at 1. Bump it when the content a user would want to know about changes: a corrected complexity or trap, a new variation, a fixed or replaced example. Do not bump it for a typo that changes no meaning (then the stored text stays as it is until the next real change, which is acceptable; if the typo matters, bump).

A user's copy remembers the version it was made from (`library_version`). **The "newer version" notice:** when `library_items.version` is higher than the copy's, the Library card says "Added, newer version" and the item's sheet says a newer version exists and that the copy is unchanged. Nothing is ever applied to the copy automatically (ADR 0005, D5), and the notice is the only effect. The user can open the item to read the new text and copy what they want. A read-only diff is a later phase.

Because the notice reaches every user who adopted the item, a bump is a small announcement: bump for substance.

## 7. The default items

Exactly one Template and one Pattern carry `default: true`: the Hash Map pair every new user, persona and the demo get from the sign-up trigger (`seed_default_knowledge_for_user` copies them with the same function Adoption uses). This is the single source of that text.

- They are always published, and neither may be retired.
- Changing one changes only future sign-ups (and the copies' "newer version" notice); existing users keep what they have.
- Keep the title of each stable: tests and the seeds refer to "Hash Map" and "Trade space for time with a hash map" by name.

## 8. Retiring

Set `published: false` in the front matter and bump `version`, generate a new release. The item disappears from the Library and cannot be unlocked or adopted. Copies users already made are theirs and are untouched; so is the log of the adoption. A retired item's slug is never reused for a different idea. To bring it back, set `published: true` and bump again.

## 9. Checklist for a new item

1. Pick the idea and the kind; check there is no overlapping item.
2. Write `content/library/<slug>.md`; write `checks/<slug>.py` for a Template.
3. `pnpm exec vitest run scripts/lib/library.test.ts` until green.
4. `pnpm library:generate` (or `--new <stamp>` if the last release is merged).
5. Open the Library locally: read the card, the locked item in its sheet, the unlocked body, and the copy in the Editor.
6. PR: say what you ran and what you did not.
