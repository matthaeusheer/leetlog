# Runbook: operations

## Function region

| What | Where |
|---|---|
| Vercel functions | `fra1` (Frankfurt), `regions` in `vercel.json`, pinned by `scripts/vercel-config.test.ts` |
| Supabase (Production, Test) | `eu-central-1` (Frankfurt) |

- Verify after a deploy: `curl -sI https://leetlog.dev/login | grep x-vercel-id` contains `fra1` (before: `iad1`, Vercel's Washington default). Test: same with `TEST_URL`.
- Takes effect: Test env at the next merge to `main`; Production at the next Release.
- Still `iad1` after a deploy → set the region in Vercel, project, Settings, Functions.
- Moving the database → move `regions` with it.

## Backups

| Copy | Where | Notes |
|---|---|---|
| Supabase backups | Supabase, project, Database, Backups | the real recovery path; PITR optional |
| Extra data copy | **not built yet**: planned pull by the agent VM, outside GitHub | never a workflow artifact, never in git |

- Until the VM pull exists, Supabase backups are the only copy.
- No user data in GitHub: no export workflow, no artifacts, `*.csv` ignored.
- History: the old nightly export (`specs/export-backup.md`) ran until this was removed; its artifacts are deleted.

## Test keep-alive

`.github/workflows/keep-alive.yml`: `select 1` on the Test database at 03:17 UTC, environment `test`, only while `DEPLOY_ENABLED` is `true`. Keeps the free-tier project from pausing.

- Public repo: GitHub disables schedules after 60 days without commits. Re-enable under Actions, Keep Test Active.
- Production has no keep-alive (the old export pinged it): run it on Pro, or a free-tier project pauses when idle and has no backups.
