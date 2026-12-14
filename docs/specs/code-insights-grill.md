# Code Insights dashboard: panel grill

The owner handed over the idea and is not available, so a panel decides: **PM** (value, scope), **UI/UX** (readability, states) and **Architect** (data, seams, security, failure modes). ⚠ marks decisions worth revisiting.

The idea: "a Code Insights dashboard. DORA metrics (non-negotiable), lines of code over time, number of PRs, lines per PR … the 10 most important metrics … build whatever collects the data … deploy so I see it in Grafana."

## Facts found first

| Fact | Consequence |
|---|---|
| Repo since 2026-11-20: ~530 commits on `main`, ~160 merged PRs, 9 Releases | Little history; every number must still read sensibly when sparse |
| Production deploys = `Deploy to Production` on a published Release; each attempt is a GitHub **deployment** in environment `production` with a final status (success/failure) | Canonical DORA deployment source, one GraphQL call |
| `production` also gets deployments with ref `main` from Nightly Export / Demo Reset (secrets only, no deploy) | Count only refs that are Release tags (`v*`) |
| Merges to `main` run `Deploy to Test` (CI + Test deploy) | Main-pipeline health comes from its runs |
| PRs are merge commits; authors: owner, `matthaeusheer-bot`, Renovate | Size from `git` diff of the merge commit; author split |
| No incident label or incident record exists | Need one for Change Failure Rate |
| VictoriaMetrics (agent-vm, 90 d retention) **keeps duplicate samples** with the same timestamp: re-pushing history double-counts (tested) | History is rewritten (delete own series, import) per run, not appended |
| VM Grafana: no SQLite/GitHub/Infinity plugins, plugin preinstall off | VictoriaMetrics is the only store; no new platform services |

## Round 1: scope

❓ **Q1 - The ten metrics**

- PM: DORA four first, then the six that explain them: how much code, how much flow, how big the batches, how fast reviews, how much waiting, how healthy `main` is. Out: per-person leaderboards, commit counts (noise with agents), code coverage (not measured today), Test-environment DORA.
- UI/UX: one screen, three sections: **DORA** (four tier-coloured stats + trends), **Delivery** (PRs, size, cycle time, WIP), **Codebase** (lines of code, main pipeline).
- Architect: every metric must be computable from GitHub + git alone.

➡️ The ten:

| # | Metric | Definition |
|---|---|---|
| 1 | Deployment Frequency | Releases successfully deployed to Production, trailing 30 d (and per day) |
| 2 | Lead Time for Changes | Median, over PRs first deployed in the trailing 30 d, of first commit (authored) → first successful Production deployment containing the merge commit |
| 3 | Change Failure Rate | Failed Production deployments / all Production deployments, trailing 30 d |
| 4 | Failed Deployment Recovery Time | Median time from a failed deployment to Production being good again, trailing 30 d |
| 5 | Lines of Code | Lines in the tracked tree at the end of each day, by Code area |
| 6 | PRs Merged | Per day by author kind (Owner, Agent, Renovate, Other); trailing-30 d total |
| 7 | PR Size | Median Lines changed per merged PR (trailing 30 d) and PRs by size bucket |
| 8 | PR Cycle Time | Median PR opened → merged, trailing 30 d |
| 9 | Open PRs | Open PRs at each day's end, and age of the oldest |
| 10 | Main Pipeline | Success rate and median duration of `Deploy to Test` runs on `main`, trailing 30 d |

---

❓ **Q2 - What counts as a failed deployment?** (Change Failure Rate, Recovery Time)

- PM: anything the owner had to fix in Production: a deploy that failed, or a shipped Release that broke something.
- Architect: deploy failures are in the data. Breakage after a successful deploy is not; Vercel instant rollbacks leave no GitHub trace. Add a GitHub label **`incident`**: an issue with it marks the latest successful Production deployment before the issue was opened as failed; closing the issue restores. Reverts/`fix:` heuristics rejected: most fixes are not incidents.
- UI/UX: panel descriptions state the rule; empty case reads "No Failures".

➡️ Failed deployment = deployment with final status failure/error, **or** the successful deployment an `incident` issue is attributed to. Recovered at: the next successful Production deployment (deploy failure) or the issue's close (incident). Several attempts at one Release each count as a deployment attempt for CFR; Deployment Frequency counts each Release once (first success). ⚠ revisit if rollbacks become common: then record them as incidents.

---

❓ **Q3 - What is a line of code?**

- PM: what we write and maintain, not what tools generate.
- Architect: count lines of text files on `main` by path, cumulative from git numstat of the first-parent history (exact, cheap). Exclude lockfiles, binaries, `public/`, `docs/assets/`, `content/` (library content, not code) and generated seed SQL (ADR 0003).
- UI/UX: stacked by area so growth is readable at a glance.

➡️ Code areas: **App** (`src/` minus tests), **Tests** (`*.test.*`, `*.spec.*`, `e2e/`, `supabase/tests/`, `ops/**/tests/`), **Database** (`supabase/` minus tests and generated seed), **Extension** (`extension/`), **Ops & Scripts** (`ops/`, `scripts/`, `.github/`, root config), **Docs** (`*.md` outside `content/`). PR Size uses the same rules (Lines changed = added + deleted in the merge commit's first-parent diff), so a lockfile bump is not an XL PR.

---

❓ **Q4 - Window and default range**

- PM: DORA is read over the last 30 days.
- UI/UX: stat tiles show trailing 30 d and never depend on the time picker (labelled "30 d"); trend graphs follow the time picker; default range 30 d.
- Architect: Python computes every trailing window for each day; queries stay trivial.

➡️ As stated. History older than VictoriaMetrics' 90 d retention is dropped from graphs (stats unaffected). ⚠

## Round 2: data and runtime

❓ **Q5 - Where does it run, what stores it?**

- Architect: a new oneshot `leetlog-code-insights` service + timer (every 15 min) in `ops/insights/`, stdlib Python + git, separate from the 60 s collector (different cadence, memory, secret). It keeps a bare mirror of the repo in its state directory, reads GitHub GraphQL/REST, computes a daily grid (UTC midnights over 90 d, plus "now") and rewrites its own series `leetlog_code_*` in VictoriaMetrics: `delete_series` for that prefix, then import. Alternatives rejected: appending (duplicates, Fact table), local Postgres/SQLite (new platform service), Grafana GitHub plugin (no LOC, no DORA joins, plugin installs off).
- UI/UX: a "Collector" row shows data age, like Technical.

➡️ As stated.

---

❓ **Q6 - GitHub credential**

- Architect: the repo is private, so a token is required. `install.sh` writes `INSIGHTS_GITHUB_TOKEN` into `/etc/leetlog-insights/code-insights.env` (root 600) from the bot's `gh auth token` unless a value is already there; the service only reads. It is the same token agents on the VM already hold, so exposure does not widen. Token goes to git via `GIT_CONFIG_*` env, never argv or logs.
- PM: fine-grained read-only token is better. ⚠ follow-up for the owner: replace with a fine-grained read-only token (Contents, Pull requests, Deployments, Issues, Actions: read); `install.sh` keeps an existing value.

➡️ As stated.

---

❓ **Q7 - Look and feel**

- UI/UX: DORA tiles coloured by DORA 2023 tiers (Elite green, High blue, Medium orange, Low red) with the tier in the description; units humanised (hours/days, %); Title Case titles as on the other dashboards; every panel has a one-line description with its definition; "No data" texts instead of empty frames.

| Metric | Elite | High | Medium | Low |
|---|---|---|---|---|
| Deployments (30 d) | ≥ 30 | ≥ 4 | ≥ 1 | 0 |
| Lead time | < 1 d | < 7 d | < 30 d | ≥ 30 d |
| Change failure rate | ≤ 5 % | ≤ 10 % | ≤ 15 % | > 15 % |
| Recovery time | < 1 h | < 1 d | < 7 d | ≥ 7 d |

➡️ As stated.

## Out of scope

Alerts, per-person stats, coverage, Test-environment DORA, a deployments table, backfill beyond 90 d.
