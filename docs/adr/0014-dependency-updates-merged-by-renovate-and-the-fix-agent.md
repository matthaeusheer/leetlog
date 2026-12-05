# Dependency updates are merged by Renovate and the fix agent, Production stays behind a Release

Status: accepted.

## Context

Renovate proposes dependency updates once a week (Monday night, Zurich time). The owner does not want to merge routine bumps by hand, nor to fix every update that breaks the build. Every other change to `main` is merged by the owner, and the bot user never merges. The repository is private on GitHub Free: there are no rulesets, no branch protection, no required checks and no native auto-merge, so GitHub cannot stop a merge of a red PR, by Renovate, by an agent or by the owner. A merge to `main` deploys to the Test environment (ADR 0012); only a Release deploys to Production.

## Decision

- **Renovate merges its own non-major updates** (and the weekly lockfile maintenance) when every check on the PR is green, inside the Monday 00:00–04:00 window: `automergeType: pr`, `platformAutomerge: false`, so Renovate itself checks the PR and merges. Majors and `0.x` minors carry the `major` label and are never merged automatically, except **low-risk majors** (amended 2026-12): the dev tooling, type packages and GitHub Actions that `renovate.json` lists. They never ship to users and CI proves them, so they also carry `low-risk-major` and merge like non-majors. Typescript, pnpm, Node, runtime libraries, `@types/node`/`react`, the Supabase and Vercel CLIs stay with the owner.
- **The fix agent merges only through the merge gate.** It runs headless on the agent VM at 06:00 on Monday, fixes failing non-major Renovate PRs (or a Test environment an automerge broke) and merges them with `pnpm renovate:merge-gate <pr-number>`. It also merges, unchanged, a green non-major Renovate PR that Renovate has not merged yet: the hosted app runs only every few hours, so it may not come back inside the window. The gate merges, with a merge commit, only an open, non-draft, non-conflicting PR into `main` that is one of three kinds: a `renovate/*` branch opened by Renovate, without the `major` label (or with both `major` and `low-risk-major`) and not the onboarding PR (`renovate/configure`); the agent's fix-forward of a Test environment an automerge broke (a `renovate-fix/*` branch opened by the bot user, labelled `agent-fix`, without `major`); or the agent's revert of a Renovate merge (a `renovate-revert/*` branch opened by the bot user, labelled `agent-revert`). The author check means a branch name alone never qualifies a PR. It merges only when every check run and commit status on its head commit concluded SUCCESS; no checks at all is a refusal. Neutral and skipped count as not green: without branch protection nothing says which checks are required, and a check that did not run proved nothing. The decision is a pure function (`scripts/lib/merge-gate.ts`) with tests.
- **The fix agent never merges a major other than a low-risk one.** It may fix one, comments what broke and what it changed, labels it `ready-for-human`, and the owner merges it.
- **Production stays behind a Release a human publishes.** Updates and agent fixes reach Test the same morning and Production with the owner's next Release, whose notes list them.

## Why not the alternatives

- **GitHub Pro with rulesets and required checks**: GitHub would enforce green checks on every merge, the owner's included. Rejected on cost for a single-owner project; the owner accepts the risk instead.
- **Making the repository public** (rulesets are free there): exposes the code, the workflows and the ops setup. Not wanted.
- **Human-only merges**: updates pile up and wait for the owner, which is the problem this solves; the same green checks would still be the only evidence the owner looks at for a patch bump.

## Consequences

- Merge safety relies on Renovate's all-checks-green rule and on the merge gate, not on GitHub: a bug in either, or a check that goes green wrongly, reaches Test. Test's preflight and the fix agent's Test repair (and revert) are the safety net; nothing reaches Production unseen.
- The owner's own PRs stay unenforced, as before: GitHub still lets anyone with write access merge a red PR.
- The Release notes are the review point for dependency updates and agent fixes: the owner reads them before publishing.
- The bot may merge in leetlog only through the gate; the global agent rules carry that one exception and point here.
