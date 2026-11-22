# Nightly export without committing user data: tickets

Local only, no GitHub issues. Order: 1 -> 2 -> 3.

## 1. Workflow invariants test (red) and workflow rewrite
- Vitest test `scripts/export-workflow.test.ts` over `.github/workflows/export.yml`.
- Rewrite: keep-alive step, export to `$RUNNER_TEMP`, optional age encryption, public-repo guard, upload-artifact with 14-day retention, no commit/push, read-only permissions.
Acceptance: test green; workflow no longer contains `git push`.

## 2. Stop tracking exports
- `.gitignore` `exports/*` except README; `exports/README.md` explains where backups go now.
Acceptance: `git check-ignore exports/attempts.csv` matches.

## 3. Ops runbook and doc touch-ups
- `docs/runbook-ops.md`: secrets, restore, history purge command, retention, verification of the first run.
- README deploy step 6 and runbook-demo cross-reference updated.
Acceptance: no doc still says the Action commits CSVs to `exports/`.
