# Deploys run from GitHub Actions through the Vercel CLI, for both environments

Status: accepted.

## Context

Vercel's Git integration deploys every push: `main` becomes Production and branches become previews. We want something else: merging to `main` updates the **Test environment** (`test.leetlog.dev`, its own Supabase project), and Production (`leetlog.dev`) changes only when a **Release** is published. Each deploy must also run the checks, apply the database migrations to the right Supabase project, re-seed the Demo user and the Personas, and smoke-test what it deployed. Vercel's Git integration can do none of those steps, and it cannot hold Production back until a release.

## Decision

- Both environments deploy from GitHub Actions with the Vercel CLI (`pull`, `build`, `deploy --prebuilt`), following Vercel's "deploy on a git tag" pattern with the `release: published` trigger. The Git integration is switched off for `main` only (`vercel.json`, `git.deploymentEnabled.main = false`), so other branches keep their automatic preview deploys.
- Test deploys as a preview deployment aliased to `test.leetlog.dev`, so it never becomes Vercel's "production" and its variables are the Preview ones scoped to the branch `main`. Production is `deploy --prod`; instant rollback in Vercel keeps working because these are ordinary Vercel deployments.
- The workflow runs `pnpm check`, then builds, then applies migrations, seeds, deploys and runs the preflight against the deployed URL. The build comes before the database change so a broken build leaves the database alone. Migrations still run before the new code is live, so every migration must keep the running version working (backward-compatible).
- GitHub Environments `test` (only `main`) and `production` (`v*` tags, plus `main` for the nightly jobs; only a Release deploys) hold the per-environment secrets (database URL, Demo and Persona passwords). The repository holds the Vercel token and ids. One repository variable, `DEPLOY_ENABLED`, keeps the whole pipeline (and the nightly workflows) dark until the accounts exist.
- Deployments carry the commit and ref as Vercel metadata, so the dashboard links them to commits.
- Actions are pinned to commit SHAs and the Vercel token reaches the CLI through the environment, never a command line.

## Why not the alternatives

- **Vercel Git integration for everything**: Production would deploy on every merge to `main`; migrations, seeding and the preflight would run nowhere, or in a separate system.
- **Integration for `main`, Actions only for migrations**: a deploy and its migration could drift (a build live before its migration, or the reverse), and nothing could gate the deploy on the checks.
- **Vercel's production branch set to a `release` branch**: a branch to maintain, and still no migrations or seeding.

## Consequences

- The owner creates the GitHub Environments, secrets and the variable (`docs/runbook-launch.md`); until `DEPLOY_ENABLED` is `true` merging this changes nothing.
- A Vercel dashboard "Redeploy" does not re-run migrations or seeds. To undo a bad deploy, roll back in Vercel; to ship a fix, publish a new Release.
- The persona seed runs against hosted databases with a password parameter; Test keeps the repo's dev password, Production gets its own secret.
