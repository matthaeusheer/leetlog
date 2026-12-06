# Demo and persona data come from a deterministic generator, committed as SQL

Status: accepted.

## Context

The demo (reset nightly by `psql` in CI) and the local test personas (loaded by `supabase db reset`) both need believable logs. Hand-written SQL could not express a realistic spread (an active phase four months back, a quiet stretch, a recent block, a few unsolved Problems) and the personas looked like `Sample problem 7`. Neither the nightly workflow nor `supabase db reset` can run TypeScript.

## Decision

A pure, seeded generator (`scripts/lib/seed`: Mulberry32 RNG, NeetCode 150 problems plus hand-written own Problems, profiles per user) produces Problems and Attempts with "days ago" offsets. `pnpm seed:generate` writes the result between `GENERATED` markers in `supabase/demo-seed.sql` and `supabase/seed.sql`; everything else in those files stays hand-written (templates, patterns and links of the demo, the persona accounts). A unit test regenerates in memory and fails on any difference from the committed files, so the SQL can never be edited by hand or drift. The output holds no absolute dates, so the log is as fresh as the day the SQL is applied.

Every new user (and so every persona) gets one default Template and one default Pattern from the sign-up trigger (see `GLOSSARY.md`, Default knowledge). Emil Empty keeps zero Problems; the fully empty Templates and Patterns pages are reached by deleting his two defaults.

## Consequences

- The nightly demo reset and `db reset` need no new tooling.
- Changing a profile or the generator means re-running `pnpm seed:generate` and committing the SQL diff.
- Optional profile `pace`: solve times scaled from `start` (oldest day) to `end` (today), no RNG draws. Peter (landing showcase) gets faster.
- Optional profile `submissions`: how many of the most recent Attempts on problems in `scripts/lib/seed/submit-catalog.ts` (hand-written Python 3, Accepted and failed) get one to four Submissions, times as seconds after midnight of the Attempt's day; own RNG stream, so the rest of the log stays. Demo user and seasoned personas only.
- `leetlog.only_persona` setting: `supabase/seed.sql` re-seeds one persona only (header); unset, all.
- Personas start from the defaults for templates and patterns; since ADR 0010 the seasoned ones also get extra Templates, Patterns and links from a generated catalog (`scripts/lib/seed/knowledge.ts`).

## Alternatives rejected

- Generating at apply time with TypeScript: the nightly workflow and `db reset` would need Node and credentials.
- Random data without a seed: diffs would churn and tests could not assert on the shape.
