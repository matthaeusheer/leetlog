# Exports

This folder is intentionally empty. The nightly export (`.github/workflows/export.yml`) no
longer writes CSVs into git: user rows must not land in the repository or its history.

Instead each run uploads a **workflow artifact** (`leetlog-export-<run id>`, kept 14 days),
optionally encrypted with `age`. Download it from the run's page in the *Actions* tab, or with
`gh run download`. `attempts.csv` is joined with problem and topic, so it reads like the
original sheet. Restore steps are in [`docs/runbook-ops.md`](../docs/runbook-ops.md).

`.gitignore` ignores everything here except this file, so a CSV placed here by hand
(e.g. from a local test) cannot be committed by accident.
