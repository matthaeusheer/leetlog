# Runbook: operations

Design: [`specs/export-backup.md`](specs/export-backup.md).

## Nightly export (backup copy)

`.github/workflows/export.yml` runs at 03:17 UTC and on demand (*Actions → nightly-export → Run workflow*). It:

1. pings the Test database with `select 1` in its own job, environment `test` (keeps the free-tier Supabase project active);
2. in environment `production`, exports the 7 tables as CSV, excluding the Demo user (`profiles.is_demo`) and the Personas (fixed ids `d0000000-0000-4000-8000-...`);
3. uploads them as the workflow artifact `leetlog-export-<run id>`, **kept 14 days**.

Nothing is committed to git. User rows never enter the repository or its history. Both jobs run only while the repository variable `DEPLOY_ENABLED` is `true`.

| Secret | Required | Notes |
| --- | --- | --- |
| `SUPABASE_DB_URL` | yes, in both GitHub Environments | `test`: the Test project (keep-alive). `production`: Supabase → Connect → Session pooler connection string, with the DB password. |
| `BACKUP_AGE_RECIPIENT` | recommended | An `age` public key (`age1...`). With it, the artifact is a single encrypted `export.tar.gz.age`. Mandatory if the repository is public: the run fails rather than upload plain CSV. |

### Set up encryption (once)

```sh
age-keygen -o leetlog-backup.key      # prints the public key (age1...)
```

Store `leetlog-backup.key` in your password manager (it is the only way to read the backups; never commit it). Add the printed public key as the Actions secret `BACKUP_AGE_RECIPIENT`.

Without the secret on a private repo the artifact is plain CSV, readable by anyone with access to the repository, and the run shows a warning.

### Read or restore a backup

```sh
gh run list --workflow nightly-export --limit 5
gh run download <run id> -D backup
age -d -i leetlog-backup.key backup/leetlog-export-*/export.tar.gz.age | tar -xz -C backup   # encrypted runs only
```

The CSVs are for reading and re-importing selectively. `attempts.csv` is joined with problem and topic (like the original sheet; check `scripts/import-sheet.ts` for whether its columns match before using it to re-import); the other files match their tables' columns and can be loaded with `\copy <table> (<columns>) from '<file>' csv header`. They are a convenience copy, not point-in-time recovery: enable Supabase backups for that (see `docs/LAUNCH.md`). The restore path is documented but has not been rehearsed against production.

Delete the downloaded folder when done.

### Purging CSVs from git history

None of the history contains CSVs (`git log --all -- 'exports/*.csv'` is empty as of this change). If one ever appears, remove it from every commit and force-push (a decision for the repo owner, it rewrites history):

```sh
git filter-repo --path-glob 'exports/*.csv' --invert-paths
```

Then ask GitHub support to drop cached views, and rotate anything sensitive the files contained.

### Verify after a change

Run the workflow manually and check that the run is green, the artifact exists with the expected expiry, and `git log origin/main -- exports` shows no new commit.
