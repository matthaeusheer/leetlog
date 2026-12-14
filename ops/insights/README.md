# LeetLog Insights

LeetLog's dashboards in the agent VM's Grafana (`http://<vm-tailscale-ip>:3900`, folder **LeetLog**, Tailscale only). Decisions: [ADR 0013](../../docs/adr/0013-insights-pulled-from-our-database-into-the-vm-grafana.md), [`docs/specs/insights-grill.md`](../../docs/specs/insights-grill.md). This is VM tooling: it is not part of the app and is left out of releases (`.gitattributes`, `.vercelignore`).

**LeetLog Business** has four sections:

- **Users**: Users, Customers (Pro or Lifetime now), % Paying (Customers / Users), Sign-Ups in Range and Logins in Range; Sign-Ups per Day next to Sign-Ups (Cumulative); Users by Plan next to Free, Pro and Lifetime Users (Cumulative).
- **Logins and Checkout**: Logins per Day by Method (Google, Dev Form, Persona) and the Checkout Funnel in Range (checkouts started against Plans upgraded, by Plan).
- **Revenue**: Revenue in Range (per currency), Revenue per Day by Plan and the latest 20 Payments.
- **Price Feedback**: Price Feedback in Range (count) and Latest Price Feedback (50 newest in range: time, Plan, price in USD, viewer, note). Anonymous: Seeded accounts not left out. Source: the form below the pricing cards (ADR 0024).

Seeded accounts (the Personas and the Demo user) are left out of every user number and of Logins in Range (persona Logins are excluded there, and dev-form sign-ins as a Persona are not recorded as Logins at all); telemetry events carry no user, so the funnel cannot tell them apart. The cumulative graphs step up at the moment each account was created and include everything before the selected range, so they show the right total on any range, even the last hour. There is no plan history: each Plan graph counts the Users on that Plan **today** from the moment their account was created, so a later upgrade counts from then and a Lapsed user leaves the paid curves (each panel's description says so). The **Environment** selector switches between Test and Production. **Seeded Accounts in Revenue** (default Exclude) adds the Seeded accounts' Payments to the three Revenue panels: on Test, test purchases are usually made as a Persona.

Revenue is the sum of Payments (first Pro payments, Pro renewals, Lifetime purchases) that the Stripe webhook recorded (`docs/payments.md`): no refunds subtracted, no backfill of Payments from before it shipped. Amounts are shown in the currency's main unit; each currency gets its own value and series. Pro renewals are recorded only where the environment's Stripe webhook endpoint sends `invoice.paid` (step 5 below).

**LeetLog Users** (uid `leetlog-users`, default last 30 days): who uses LeetLog and how, by name and email (ADR 0026; spec #494). Variables: **Environment**, **Seeded Accounts** (default Exclude).

| Row | Panels |
|---|---|
| **Overview** | Users · Active Today · Active (7 d) · Active (30 d) · Stickiness (avg daily active ÷ Active (30 d)) · Attempts in Range |
| **Engagement** | Active Users per Day · Attempts per Day |
| **Distributions** | Attempts per Usage Day (0 … 11+) · Usage Days per User in Range (None … 15+) · Minutes in App per Usage Day (1–5 … 61+) |
| **Top Users** | Top Users in Range: 25 by Usage days, then Attempts, then Minutes; name, email, Plan, joined, last active, Usage Days, Visits, Minutes, Attempts (range), Problems, Submissions (all-time) |
| **Needs Attention** | Activation of Sign-Ups in Range (signed up → Activated → 2+ → 5+ Usage days) · Slipping Away (≥ 3 Usage days in days 15–44 ago, none since) · Near the Problem Limit (Free, ≥ 15 Problems) |

| Term | Means (GLOSSARY.md) |
|---|---|
| Usage day | A user's local day with an Attempt, a new Problem or Minutes in app |
| Minutes in app | One per minute LeetLog is open, visible and used (app heartbeat → `record_activity`) |
| Visit | A return after more than 30 minutes away |

- Usage days are local dates: a range ends at its end date + 14 h (UTC+14), so users east of UTC keep their today.
- Minutes and Visits start when ADR 0026 ships (Test: merge; Production: next Release); older Usage days come from Attempts and Problems.
- Source views: `insights.user_accounts`, `insights.user_days` (migration `20270107000000_user_activity.sql`). Unlike the other views they hold ids and emails.

**LeetLog Technical** answers four questions, one section each, plus a collapsed row for the data pipeline:

- **Availability** (is the site up?): Availability (24 h), Last Status Code, Downtime in Range and a timeline of Site Probe Results.
- **Performance** (is it fast?): Response Time p95, LCP, INP and CLS p75, Response Time over time and Web Vitals p75 over time.
- **Errors** (is something failing?): App Errors in Range, App Errors per Hour by Source, Auth Responses by Status Class and Auth Sign-In Responses (`/token`, `/callback`) from Supabase Auth, and the latest 50 App errors (time, source, route, error, message, digest).
- **Database** (is it healthy, is it filling up?): Disk Used, Disk Available and Disk Used (%) of the database's data volume (`/data`; orange from 80 %, red from 90 %, since Supabase goes read-only at about 95 %), Database Size (all databases, as Supabase's usage page reports it), Database Space Remaining and Database Size Used (%) against the collector's `INSIGHTS_<ENV>_DATABASE_SIZE_LIMIT_BYTES` (both say "No Limit on This Plan" without one), both over time, plus Connections and CPU.
- **Collector** (collapsed): Collector Data Age.

The **Site probe** is the collector's anonymous request for the public sign-in page (`GET /login`, no account, no cookies, every 10 minutes: each one costs Vercel CPU); Availability and Response Time come from it. The probe and Supabase panels come from the collector (below) through VictoriaMetrics; the App panels from the Environment's `insights` views (data source `leetlog-${env}`, so the one **Environment** switch drives both kinds). Production's Database and Auth panels show "No data" until a Production key is configured for the collector.

Logins, App errors, Web Vitals and the funnel events are recorded only where the app runs with `NEXT_PUBLIC_TELEMETRY_PROVIDER=database` (Test: Vercel Preview variable; see `docs/specs/p09-error-boundaries-telemetry.md`). Until then, and before the migration has run, those panels show "No data" or an error mark.

**LeetLog Code Insights** (uid `leetlog-code`, default last 30 days): how LeetLog's code reaches users. Decisions: [ADR 0020](../../docs/adr/0020-code-insights-rewritten-into-victoriametrics.md), definitions: [`docs/specs/code-insights-grill.md`](../../docs/specs/code-insights-grill.md).

| Row | Panels |
|---|---|
| **DORA (Last 30 d)** | 4 tiles, last 30 d, coloured by DORA tier (Elite green, High blue, Medium orange, Low red): Deployment Frequency, Lead Time for Changes, Change Failure Rate, Recovery Time (DORA's Failed Deployment Recovery Time) · each tile's daily trend below it (Failure Rate Trend: failed-deployment count in the tooltip) · Production Deployments per Day |
| **Delivery** | 4 tiles: PRs Merged (30 d), PR Cycle Time (30 d, median opened → merged), Open PRs, Oldest Open PR (age) · below them: PRs Merged per Day (stacked by author: Owner, Agent, Renovate, Other), PR Cycle Time (Trailing 30 d), Open PRs Over Time (count, oldest age on the right axis) |
| **Codebase** | 4 tiles: Lines of Code (now), Main Pipeline Success (30 d; green ≥ 90 %, orange ≥ 75 %, red below), Main Pipeline Duration (30 d, median of successful runs), PR Size (30 d, median Lines changed) · Lines of Code by Area (stacked) · PRs by Size (30 d, XS ≤ 10, S ≤ 100, M ≤ 400, L ≤ 1,000, XL > 1,000 Lines changed) |
| **Collector** (collapsed) | Code Data Age |

### Delivery definitions

| Term | Means |
|---|---|
| PRs | PRs into `main` only |
| Owner · Agent · Renovate · Other | Author `matthaeusheer` · `matthaeusheer-bot` · `renovate` / `renovate[bot]` / `app/renovate` · anyone else |
| PR cycle time | Opened → merged; median of the PRs merged in the window; closed unmerged PRs left out |
| Open PRs at t | Opened by t, not merged or closed by t (drafts count); Oldest Open PR = 0 / "No Open PRs" when none |

### Code areas (Lines of code, PR size)

First matching rule wins; Lines changed (PR size) uses the same rules.

| # | Path | Area |
|---|---|---|
| 1a | `content/`, `supabase/seed-content/` (Library and seed content) · `public/`, `docs/assets/` · lockfiles (`pnpm-lock.yaml`, `uv.lock`, `devbox.lock`, `*.lock`) · images, fonts, media, archives (`png`, `svg`, `woff2`, `gif`, `pdf` …) · `LICENSE`, `LICENSE.md` | left out |
| 1b | Generated: `supabase/seed.sql`, `supabase/demo-seed.sql` (whole files, ADR 0003), `supabase/migrations/*_library_content.sql`, `src/lib/database.types.ts`, `src/data/leetcode-problems.json`, `extension/src/data/problem-table.json` | left out |
| 2 | `*.md` anywhere else | Docs |
| 3 | `*.test.*`, `*.spec.*`, `e2e/`, `supabase/tests/`, `tests/` under `ops/` | Tests |
| 4 | `src/` | App |
| 5 | `supabase/` | Database |
| 6 | `extension/` | Extension |
| 7 | Everything else: `ops/`, `scripts/`, `.github/`, root config, dotfiles (`.husky/`, `.vscode/`), `docs/ops/*.sql` | Ops & Scripts (`area="ops"`) |

| Metric | Source |
|---|---|
| Lines of code | Mirror: `git log --first-parent --diff-merges=first-parent --no-renames --numstat` of `main`, summed per area up to each grid time · rename = delete + add, so totals = direct count of the tree · binary diffs skipped (a text file turned binary would drift) |
| PR size | That log's entry for the PR's merge commit (diff against its first parent) · merge not on `main`: skipped |
| Main pipeline | GitHub REST: `Deploy to Test` (`deploy-test.yml`) runs on `main`, from 30 d before the grid (GitHub lists at most 1,000) · success ratio: completed runs minus `cancelled`/`skipped`, absent when none · duration: `updated_at − run_started_at`, successful runs · window by completion (`updated_at`) |

### Recording an Incident

- Breakage in Production that users could notice, after a successful deploy → open a GitHub issue with the label **`incident`**.
- It fails the latest successful Production deployment before the issue was opened (Change Failure Rate).
- Closing the issue = recovered (Recovery Time runs from opening to close; open = unrecovered).
- Not for ordinary bugs. A failed deploy counts by itself; no issue needed.

## Data flow

```
app database (per environment)
  insights.users view (no emails, no ids)      <- migration 20261227000000_insights_users.sql
  insights.events, insights.app_errors         <- migration 20261228000000_telemetry_events.sql
    (rows written by the app's `database` telemetry provider, NEXT_PUBLIC_TELEMETRY_PROVIDER=database)
  insights.payments (no ids)                   <- migration 20261229000000_payments.sql
    (rows written by the Stripe webhook, one per paid checkout or Pro renewal)
  insights.price_feedback (no ids)             <- migration 20270103000000_price_feedback.sql
    (rows written by the pricing form's server action, Price feedback)
  insights.user_accounts, insights.user_days   <- migration 20270107000000_user_activity.sql
    (named: ids, emails, Display Names; Minutes in app from the app's heartbeat, ADR 0026)
    readable by role insights_reader (no login)
      login role insights_grafana_<env>  in insights_reader, read-only, 15 s statement timeout
        Supabase session pooler (TLS)
          Grafana data source "LeetLog Test" / "LeetLog Production"
            dashboard JSON (grafana/dashboards/)
```

Grafana only pulls; nothing on the VM is reachable from the internet. The password of each login lives in root-only files on the VM, never in git.

The Technical dashboard is fed by the collector:

```
leetlog-insights-collector.service (every 60 s, probes every 600 s, collector.py, stdlib Python)
  GET https://leetlog-test.vercel.app/login   (x-vercel-protection-bypass header)
  GET https://leetlog.dev/login              (public page, read only)
      -> leetlog_probe_up / _status_code / _duration_seconds {env, target}
  GET <Supabase URL>/customer/v1/privileged/metrics   (basic auth service_role:<secret key>)
      -> Supabase's ~1,800 series, minus go_*, process_*, promhttp_*, otel_scope_*, with env=<env>
  INSIGHTS_<ENV>_DATABASE_SIZE_LIMIT_BYTES   (optional setting, the plan's database size quota)
      -> leetlog_database_size_limit_bytes {env}
  -> POST http://127.0.0.1:8428/api/v1/import/prometheus   (agent-vm's VictoriaMetrics)
       -> Grafana data source "VictoriaMetrics" (uid victoriametrics, agent-vm's) -> LeetLog Technical
```

`leetlog_probe_up` is 1 for a 2xx or 3xx answer within 10 s (redirects are not followed). `leetlog_collector_last_success_timestamp{job,env}` marks each job (`probe`, `supabase`) that worked. Errors are logged as one short line per job without URLs or keys (`journalctl -u leetlog-insights-collector`).

### The Code Insights collector

A systemd timer on the VM, not a long-running process; the dashboard links here ("How It Runs"). The flow:

```
leetlog-code-insights.timer (2 min after boot, then every 15 min)
  leetlog-code-insights.service (oneshot, code_insights.py, stdlib Python + git)
    GitHub GraphQL: deployments in environment production, PRs into main (open, closed, merged), issues labelled incident
    GitHub REST: Deploy to Test runs on main (the main pipeline)
    git fetch main + tags -> bare repo /var/lib/leetlog-code-insights/leetlog.git (ancestry,
      first-parent numstat of main for Lines of code and PR size, streamed)
    -> computes leetlog_code_* for UTC midnights over 90 days, plus now
    -> POST 127.0.0.1:8428
         history changed: /api/v1/import/prometheus (the whole grid, label gen=<run ms>),
                          /internal/force_flush, /api/v1/admin/tsdb/delete_series {__name__=~"leetlog_code_.*",gen!="<run ms>"}
         unchanged:       /api/v1/import/prometheus (only the samples at now, same gen)
       then leetlog_collector_last_success_timestamp{job="code"}
         -> Grafana data source "VictoriaMetrics" (queries: max without (gen) (...)) -> LeetLog Code Insights
```

| Rule | Why |
|---|---|
| A changed history is imported as a new generation (`gen` label), then older generations are deleted | VictoriaMetrics keeps duplicate samples (appending double-counts), and series deleted and imported again lose samples later (seen on v1.156) |
| Unchanged history: only the samples at now are added | Fewer new series; the history changes about daily (new day, deploy, PR) |
| Dashboards read `max without (gen) (...)` | Hides the moment two generations exist |
| A failed GitHub or git fetch writes nothing, exits 1 | Old data stays; Code Data Age rises |
| Token: GraphQL header and `GIT_CONFIG_*` variables only | Never in argv, logs or the git config |
| `MemoryMax=300M`, DynamicUser, state dir only | Hardened like the collector; git needs more memory |

Logs: `sudo journalctl -u leetlog-code-insights` (one line per run: what it wrote, or why it failed). Run now: `sudo systemctl start leetlog-code-insights`. Stop: `sudo systemctl disable --now leetlog-code-insights.timer`. Next run: `systemctl list-timers leetlog-code-insights.timer`.

## Files

| In the repo | On the VM |
|---|---|
| `grafana/dashboards/*.json` | `/etc/leetlog-insights/dashboards/` (644) |
| `grafana/provisioning/dashboards/leetlog.yaml` | `/etc/grafana/provisioning/dashboards/leetlog.yaml` |
| `grafana/provisioning/datasources/leetlog.yaml` (template) | `/etc/grafana/provisioning/datasources/leetlog.yaml`, rendered; it references the passwords with `$__file{...}` |
| | `/etc/leetlog-insights/secrets.env` (root, 600): the logins |
| | `/etc/leetlog-insights/grafana/leetlog-<env>.password` (root:grafana, 640) |
| `collector.py` | `/opt/leetlog-insights/collector.py` (644) |
| `systemd/leetlog-insights-collector.service` | `/etc/systemd/system/leetlog-insights-collector.service` |
| | `/etc/leetlog-insights/collector.env` (root, 600): the collector's keys |
| `code_insights.py` | `/opt/leetlog-insights/code_insights.py` (644) |
| `systemd/leetlog-code-insights.{service,timer}` | `/etc/systemd/system/` |
| | `/etc/leetlog-insights/code-insights.env` (root, 600): `INSIGHTS_GITHUB_TOKEN` |
| | `/var/lib/leetlog-code-insights/` (the service's own state): the bare git repo, `generation.json` (current generation, history digest) |

`secrets.env` holds, per environment (`TEST`, `PROD`): `INSIGHTS_<ENV>_DB_HOST`, `_PORT`, `_NAME`, `_USER`, `_PASSWORD`, and optionally `_SSLMODE` (default `require`). An environment without a host and password is **not wired up**: its data source points at the placeholder host `not-wired-up.invalid`, so it stays in the Environment selector and its panels show "No data" with an error mark. agent-vm's own Grafana files are never changed; the script only reads Grafana's address and admin login from `/etc/agent-vm-monitoring/grafana.env` to reload provisioning.

## Wire up an environment

Once per environment, after its database has the migration (Test: every merge to `main`; Production: the next GitHub Release).

1. Create the Grafana login (a member of `insights_reader`). It generates a password, sends only its SCRAM verifier to the database, and writes host, user and password into `secrets.env`; nothing is printed. `DB_URL` is the environment's session pooler URL as `postgres` (`SUPABASE_DB_URL_TEST` / `SUPABASE_DB_URL_PROD` in `~/leetlog-derived.env`, not `~/leetlog-secrets.env`):

   ```sh
   set -a; . ~/leetlog-derived.env; set +a
   DB_URL="$SUPABASE_DB_URL_TEST" sudo --preserve-env=DB_URL python3 -I ops/insights/insights_ops.py create-login test
   ```

   Production: the same with `SUPABASE_DB_URL_PROD` and `prod`, run by the owner. To see the SQL first without running anything: `python3 -I ops/insights/insights_ops.py create-login prod --dry-run`. Re-running it rotates the password.

2. Install or update the dashboards and data sources (idempotent):

   ```sh
   sudo ops/insights/install.sh
   ```

   It reloads Grafana's provisioning through the admin API, or restarts `grafana-server` if that fails.

3. Open **LeetLog Business** and pick the environment.

4. For Logins, App errors and Web Vitals, set `NEXT_PUBLIC_TELEMETRY_PROVIDER=database` on the environment's Vercel deployment (Test: Preview scope; Production: Production scope, by the owner) and redeploy. The variable is inlined at build time.

5. For Pro renewals in Revenue, the environment's Stripe webhook endpoint must send `invoice.paid`. Test's endpoint does (since #193). **Production's does not yet**: at go-live the owner adds `invoice.paid` to the leetlog-prod endpoint (Stripe dashboard: Developers, Webhooks, the leetlog-prod endpoint, "Select events"; or the API call in `docs/payments.md`, which passes the full list). Without it, Production records first payments and Lifetime purchases but no renewals.

6. Optional, for the Technical dashboard's Database panels: give the collector the environment's Supabase key (Production: `INSIGHTS_PROD_SUPABASE_URL` and `INSIGHTS_PROD_SUPABASE_SECRET_KEY`, see the collector section below) and, only if the project is on the Free plan, `INSIGHTS_PROD_DATABASE_SIZE_LIMIT_BYTES=524288000` in `collector.env`; then `sudo systemctl restart leetlog-insights-collector`. Test gets its key and limit from `install.sh`.

## The collector (Technical dashboard)

`install.sh` also installs `leetlog-insights-collector.service` and (re)writes its settings in `/etc/leetlog-insights/collector.env` (root, 600; systemd reads it before it drops to its unprivileged dynamic user). The values are parsed, never sourced, from the sudo user's operator files and are never printed:

| `collector.env` | From |
|---|---|
| `INSIGHTS_VERCEL_BYPASS_SECRET` | `VERCEL_AUTOMATION_BYPASS_SECRET` in `~/leetlog-secrets.env` |
| `INSIGHTS_TEST_SUPABASE_URL` | `SUPABASE_URL_TEST` in `~/leetlog-derived.env` |
| `INSIGHTS_TEST_SUPABASE_SECRET_KEY` | `SUPABASE_SECRET_KEY_TEST` in `~/leetlog-derived.env` |
| `INSIGHTS_TEST_DATABASE_SIZE_LIMIT_BYTES` | Written as `524288000` (500 MiB, the Free plan's database size quota as Supabase's usage page measures it) when the line is missing; an existing value is kept |

**Database size limit.** `INSIGHTS_<ENV>_DATABASE_SIZE_LIMIT_BYTES` (optional, per environment, a positive integer in bytes) is pushed every cycle as `leetlog_database_size_limit_bytes{env}`, with or without a Supabase key; the Technical dashboard compares the database size with it. Set it only for a project on the Free plan: paid plans have no fixed database size cap (they bill for disk), and without a value the dashboard shows "No Limit on This Plan" (after VictoriaMetrics drops the last sample, about 5 minutes). To switch Test's limit off, leave its line empty (`INSIGHTS_TEST_DATABASE_SIZE_LIMIT_BYTES=`): `install.sh` re-adds the default only when the line is missing. An invalid value is skipped and named once in the log at start (never its value).

The Production probe needs nothing (it loads the public `/login`). **Production's Supabase metrics are optional**: to show them, the owner adds `INSIGHTS_PROD_SUPABASE_URL=https://<ref>.supabase.co` and `INSIGHTS_PROD_SUPABASE_SECRET_KEY=<a Production secret key>` to `collector.env` by hand (`sudo editor /etc/leetlog-insights/collector.env`) and runs `sudo systemctl restart leetlog-insights-collector`; `install.sh` keeps those lines. Without them the Production Supabase panels show "No data".

After rotating a key in an operator file, re-run `sudo ops/insights/install.sh`. Check the collector with `systemctl status leetlog-insights-collector` and `journalctl -u leetlog-insights-collector` (one line per failure and recovery, no URLs or keys); its memory is capped at 30 MB.

## The Code Insights token

| | |
|---|---|
| Setting | `INSIGHTS_GITHUB_TOKEN` in `/etc/leetlog-insights/code-insights.env` (root, 600) |
| Seeded by | `install.sh`: the sudo user's `gh auth token` (the bot's), only when the file has no value; never printed |
| Kept | Any existing value (re-running `install.sh` does not overwrite it) |
| Optional | `INSIGHTS_VICTORIAMETRICS_URL` (default `http://127.0.0.1:8428`) |

⚠ **Follow-up for the owner**: replace the copied bot token with a fine-grained read-only token for `matthaeusheer/leetlog` (Contents, Pull requests, Deployments, Issues, Actions: read):

```sh
sudo editor /etc/leetlog-insights/code-insights.env   # INSIGHTS_GITHUB_TOKEN=<token>
sudo systemctl start leetlog-code-insights            # check: journalctl -u leetlog-code-insights
```

## Uninstall

```sh
sudo ops/insights/install.sh --uninstall
```

Removes LeetLog's dashboards, folder, data sources and password files from Grafana and the VM, and stops and removes both collectors and the Code Insights git mirror (metrics already in VictoriaMetrics stay until their retention ends). `secrets.env`, `collector.env` and `code-insights.env` are kept. To remove a login from a database: `drop role insights_grafana_<env>;`.

## Tests

```sh
python3 -m unittest discover -s ops/insights/tests   # stdlib only
bash -n ops/insights/install.sh && shellcheck ops/insights/install.sh
```

The database side (`insights_reader` can read the views and nothing else) is covered by `supabase/tests/insights.test.ts` and the RLS audit (`pnpm test:db`).
