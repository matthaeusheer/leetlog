---
name: improvement-feedback
description: Record the owner's feedback on an Improvement proposal PR (accept, revise or reject, with the reason) in docs/improvements, distill a Lesson, and act on it: revise changes the PR, reject closes it.
argument-hint: "[pr-number] [accept|revise|reject] <your words>"
disable-model-invocation: true
---

# Owner feedback on an Improvement proposal

The owner tells you what they think of the daily Improvement proposal. Process: `docs/improvements/README.md`; policy: ADR 0025.

Arguments: `$ARGUMENTS`.

## 1. Which proposal

- A number in the arguments: that PR. It must carry the `improvement-proposal` label; if not, say so and stop.
- No number: `gh pr list --state open --label improvement-proposal --json number,title,url`. One: that one. None: say so and stop. Several: ask which (AskUserQuestion).

Read it: `gh pr view <pr> --json number,title,body,headRefName,url,comments,reviews` and `gh pr diff <pr> --name-only`.

## 2. Which verdict

| Verdict | When |
|---|---|
| `accept` | Wants it as is (praise, "ship it", "good") |
| `revise` | Wants it, but changed ("make …", "move …", "instead …") |
| `reject` | Does not want it; "not now" / "later" makes it `rejected (not now)`: it may come back |

Given explicitly: use it. Otherwise infer it from the words and confirm once with AskUserQuestion (your reading first, marked Recommended). No words at all: ask for the reason; a verdict without a reason teaches nothing.

## 3. Record

Follow [recording.md](recording.md): one log entry with the owner's words verbatim, and the Lesson (or `none`). For `revise`, record before changing the PR, so the words are kept even if the change fails.

## 4. Act

- **accept**: `gh pr comment <pr> --body "Accepted: <words>. Ready to merge."`. Never merge it yourself: the owner merges.
- **revise**: in a fresh worktree on the PR's branch (`git fetch origin <branch>`, `git worktree add .claude/worktrees/<name> origin/<branch>`, then `git switch -c <branch> --track origin/<branch>` inside it; never another session's worktree), make exactly the change asked, following `AGENTS.md`, `docs/ui-rules.md` and `docs/improvements/lessons.md`. Run `devbox run -- pnpm check`, retake the screenshots that changed (AGENTS.md, Proof of work), push, update the PR body's Screenshots, then `gh pr comment <pr>` with what changed. Remove the worktree.
- **reject**: `gh pr close <pr> --delete-branch --comment "Rejected: <words>. Recorded in docs/improvements/log.md; the next proposal comes with the next daily run."`.

## 5. Tell the owner

Three lines, no more:

- the verdict and what happened to the PR (link)
- the record PR (link) and whether the gate merged it
- **Lesson taken**: the line written to `lessons.md`, or "none: specific to this PR". Ask them to say so if it is wrong.
