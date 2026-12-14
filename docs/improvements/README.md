# Improvement loop

One small Improvement proposal a day, steered by Owner feedback. Decision: [ADR 0025](../adr/0025-improvement-loop-records-merged-by-the-gate.md). Spec: #442.

## Flow

```mermaid
flowchart TD
  T[04:30 Zurich, agent VM timer] --> Q{open proposal PR?}
  Q -- yes, no new owner feedback --> S[skip]
  Q -- yes, owner commented since last push --> R[revise the PR]
  Q -- no --> H[harvest: record merged/closed proposals without a record]
  H --> C[4 scouts → judge panel → one idea]
  C --> P[implement, tests, screenshots → PR, owner as reviewer]
  P --> O((owner))
  O -- "/improvement-feedback" --> F
  O -- GitHub: comment, merge, close with reason --> F2[next run harvests it] --> F
  F[record PR: log.md + lessons.md] -- merge gate --> M[(main)]
  M --> C
```

## Files

| File | What | Who reads it |
|---|---|---|
| [`lessons.md`](lessons.md) | The owner's steer, distilled: short rules | Every proposal run, every UI or feature session (`AGENTS.md`) |
| [`log.md`](log.md) | One entry per proposal: what, why, verdict, the owner's words, lesson taken | Every proposal run (no repeats of rejected ideas) |

## Giving Owner feedback

| Where | How | Effect |
|---|---|---|
| Any Claude Code session on leetlog | `/improvement-feedback accept <why>` | Recorded; you merge the PR |
| | `/improvement-feedback revise <what to change>` | Recorded; the PR is changed and re-screenshotted |
| | `/improvement-feedback reject <why>` | Recorded; PR closed, branch deleted; next proposal tomorrow |
| GitHub | Review comment / comment on the PR | Next run revises the PR, records the feedback |
| | Merge without comment | Recorded as accepted |
| | Close with a comment | Recorded as rejected, the comment as reason |

- PR number optional: defaults to the one open proposal. No verdict: inferred from the words, confirmed once.
- The skill prints the Lesson it took; say so if it is wrong.
- "Not now" / "later" in a rejection: the idea may come back. Any other rejection: never again.

## Pieces

| Piece | Where |
|---|---|
| Daily run | `/improvement-proposal` skill (`.claude/skills/`), started by `improvement-proposer.timer` in `agent-vm` |
| Feedback | `/improvement-feedback` skill (`.claude/skills/`) |
| Record merge | `pnpm renovate:merge-gate <pr>`: kind `improvement-feedback/*` (ADR 0025) |
| Labels | `improvement-proposal` (the proposal PR), `improvement-feedback` (record PRs) |
| Failure | Issue "Improvement agent: run failed", mentioning the owner |

## Proposal rules

- One open proposal at a time. One PR, about a day of agent work.
- Out of bounds: Production, Releases, payments, auth, `.github/workflows`, secrets, `.env*`, the landing hero. Migrations only additive and only when the idea needs one.
- Follows `AGENTS.md`, `docs/ui-rules.md`, `lessons.md`; proof of work in the PR body.
