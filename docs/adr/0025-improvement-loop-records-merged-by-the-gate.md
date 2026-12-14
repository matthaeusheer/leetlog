# Improvement loop: a daily agent proposal, Owner feedback records merged by the gate

Status: accepted.

## Context

- The owner wants one small Improvement proposal a day as a PR, and wants their Owner feedback to steer later work.
- Owner feedback must outlive the PR: a rejected proposal's PR is closed, so a record on its branch would be lost.
- The bot never merges (global rules), except where an ADR allows it (ADR 0014's merge gate).

## Decision

| Piece | Choice |
|---|---|
| Run | Agent VM user timer, daily 04:30 Europe/Zurich, `claude -p "/improvement-proposal"` in a fresh worktree (wrapper in `agent-vm`, like ADR 0014's fix agent). |
| Limit | At most one open PR labelled `improvement-proposal`; while open, the run only revises it on new owner feedback. |
| Records | `docs/improvements/log.md` (every proposal and verdict) and `lessons.md` (the distilled steer) on `main`. `AGENTS.md` sends every session to the Lessons. |
| Record path | A bot PR on `improvement-feedback/<pr>`, labelled `improvement-feedback`, changing only `docs/improvements/**`. |
| Record merge | The merge gate gets a fourth kind for it: same rules as ADR 0014 (open, not draft, into `main`, mergeable, every check SUCCESS) plus every changed file under `docs/improvements/` and at least one. |
| Code | The proposal PR is never merged by the bot; the owner merges it. |

## Considered options

- **Record on the proposal branch**: lost when the PR is rejected and closed.
- **Owner merges each record PR**: one more click per piece of Owner feedback; the loop should cost the owner nothing but the verdict.
- **Records on a never-merged branch (like `pr-assets`)**: no merge needed, but implementation sessions on `main` would not see the Lessons.
- **GitHub issue as the log**: not in the docs next to what was done, and not in agents' context by default.

## Consequences

- The bot may merge notes about its own proposals, nothing else new: a path check, not trust, keeps code out.
- A wrong Lesson reaches `main` unreviewed; the owner corrects it with the next Owner feedback, and the skill prints each Lesson it takes.
- Record merges deploy `main` to the Test environment like any merge; docs change nothing there.
- The global rules' merge exception for leetlog gains this kind (`agent-vm`).
