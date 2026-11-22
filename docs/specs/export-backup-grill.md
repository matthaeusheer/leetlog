# Nightly export without committing user data: grill

Skeptic questions grounded in code, answered by the product owner/architect (no human available; lean answers). Package P-08.

**Q1. Where does the CSV go instead of git?**
`export.yml` writes `exports/*.csv` then `git add exports && git push` with `contents: write`.
A: A workflow artifact (`actions/upload-artifact`), retention 14 days. Nothing is committed; `contents: write` becomes `contents: read`.

**Q2. Are artifacts private enough?**
Artifacts are readable by anyone who can read the repo. `gh repo view` shows leetlog is PRIVATE today.
A: Fine while private, but a later visibility flip would expose them. The workflow encrypts with `age` when the `BACKUP_AGE_RECIPIENT` secret (public key) exists, and refuses to upload plain CSV when the repo is public.

**Q3. What if the age key is missing on a private repo?**
A: Upload plain CSV (private repo, 14-day retention), and print a warning annotation recommending the key. Encryption is opt-in for private, mandatory for public.

**Q4. What if the repo is public and no key is set?**
A: Run the keep-alive query, skip the export, and fail the job with a clear message. Silent no-backup is worse than a red run.

**Q5. Does the keep-alive survive?**
Today the export's queries double as the Supabase free-tier keep-alive; a failed export step would skip them.
A: Add an explicit first step `select 1` that always runs before export, so the project stays active even when the export is refused.

**Q6. What happens to the CSVs already committed?**
`git log --all -- 'exports/*.csv'` finds 0 commits; only `exports/README.md` was ever committed.
A: Nothing to purge today. The runbook documents a `git filter-repo` command in case history ever gets CSVs (e.g. a run from an older revision).

**Q7. How do we stop it recurring?**
A: `.gitignore` gets `exports/*` with `!exports/README.md`, and the workflow writes to `$RUNNER_TEMP` rather than the checkout, so even a stray `git add` cannot pick rows up. The checkout step is dropped (no repo files needed).

**Q8. Demo user exclusion?**
A: Unchanged; every query keeps `not exists (... is_demo ...)`. Kept verbatim.

**Q9. How does a restore work, and has anyone tested it?**
A: Runbook: `gh run download`, `age -d -i key.txt`, then `\copy ... from` into the tables, or just read the CSVs. A shell test cannot hit a real DB here, so a unit-style script test checks the workflow YAML invariants (no `git push`, no `contents: write`, demo exclusion in every query, artifact retention set). Honest limit: the restore path is documented, not exercised against production.

**Q10. 14 days enough? Also dependencies on secrets names?**
A: Nightly runs; 14 days gives two weeks of rollback and bounds exposure. Supabase's own backups (LAUNCH item) are the real DR; this is a convenience copy. Secret `SUPABASE_DB_URL` stays; new optional `BACKUP_AGE_RECIPIENT`.
