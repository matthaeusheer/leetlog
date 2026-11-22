# Nightly export without committing user data

Status: implemented in this branch. Decisions in [`export-backup-grill.md`](export-backup-grill.md). Stacked on demo mode (#32), which added the demo-user exclusion to the export.

## Problem

`export.yml` committed every user's CSV rows to the git repo. With more than one user that puts personal data (reflections, code) into git history, which is hard to delete and unsuitable for launch.

## Behaviour

- Nightly (and manual) run: first `select 1` against `SUPABASE_DB_URL` (keep-alive), then export the 7 tables to `$RUNNER_TEMP/export/`.
- Demo user rows are excluded as before.
- If the secret `BACKUP_AGE_RECIPIENT` (an `age` public key) is set, the CSVs are packed into `leetlog-export.tar.gz.age` and only that is uploaded.
- Without it: allowed on a private repo (plain CSV artifact, warning); refused with a failing run on a public repo.
- Artifact `leetlog-export-<date>`, retention 14 days. Nothing is committed; permissions are `contents: read`.
- `exports/` stays in the repo only as `README.md`; `exports/*` is git-ignored otherwise.

## Out of scope

Rewriting git history (none contains CSVs today; the runbook has the command), restoring automation, Supabase's own backups/PITR (user setting).

## Tests

`scripts`-level Vitest test parses `export.yml` and asserts: no `git push`/`git add`, `contents: read`, every export query has the demo exclusion, `retention-days` is set, public-repo guard present.
