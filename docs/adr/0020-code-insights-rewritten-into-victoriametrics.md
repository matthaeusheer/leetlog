# Code Insights are computed on the VM and rewritten into VictoriaMetrics

Status: accepted.

## Context

The owner wants a Code Insights dashboard (DORA metrics, lines of code, PR flow) in the agent VM's Grafana next to Business and Technical (ADR 0013). The data lives in GitHub (deployments, PRs, issues, workflow runs) and git (lines of code). The only store Grafana can read on the VM, besides the app databases, is agent-vm's VictoriaMetrics (90 d retention). VictoriaMetrics keeps every pushed sample, also duplicates with the same timestamp, so pushing history again on every run double-counts. The repository is private.

## Decision

- **A oneshot collector** (`ops/insights/code_insights.py`, timer every 15 min) keeps a bare mirror of the repo, reads GitHub, and computes every metric itself for a daily grid (UTC midnights over 90 d, plus now), trailing windows included.
- **It rewrites its own history each run**: delete the series named `leetlog_code_*`, then import the new grid. Its data age goes to `leetlog_collector_last_success_timestamp{job="code"}`, outside that prefix.
- **DORA definitions are ours and explicit** (`docs/specs/code-insights-grill.md`): a Production deployment is a GitHub deployment to environment `production` from a Release tag; a failed one ended in failure, or has an issue labelled `incident` attributed to it.
- **GitHub access** is the bot's token copied by `install.sh` into a root-only file, unless the owner put a read-only token there.

## Why not the alternatives

- **Append only new samples**: late data (an `incident` label, a re-run deploy) would leave wrong history, and a lost state file duplicates everything.
- **A local Postgres or SQLite with a Grafana plugin**: a new platform service or plugin on agent-vm for a few hundred numbers.
- **Grafana's GitHub data source**: no lines of code, no joins between PRs and deployments, plugin installs are off.
- **Storing it in the app database**: repository stats do not belong with user data, and the collector would need write access to Production.

## Consequences

- Graphs reach back at most 90 days (VictoriaMetrics' retention); the 30-day stats are always exact.
- A run deletes and re-imports a few hundred series on the shared VictoriaMetrics; for a moment during it, panels can show partial data.
- Change Failure Rate only sees breakage that someone records as an `incident` issue.
