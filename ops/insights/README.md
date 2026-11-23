# LeetLog Insights

LeetLog's dashboards in the agent VM's Grafana (`http://100.92.170.15:3900`, folder **LeetLog**, Tailscale only). Decisions: [ADR 0013](../../docs/adr/0013-insights-pulled-from-our-database-into-the-vm-grafana.md), [`docs/specs/insights-grill.md`](../../docs/specs/insights-grill.md). This is VM tooling: it is not part of the app and is left out of releases (`.gitattributes`, `.vercelignore`).

**LeetLog Business** shows Users, Customers (Pro or Lifetime now), Sign-ups in range, Sign-ups per day and Users by Plan. Seeded accounts (the Personas and the Demo user) are left out of every number. The **Environment** selector switches between Test and Production.

**LeetLog Technical** shows Availability (24 h) and p95 latency of `/login`, latency and probe status over time, and the Supabase project's connections, database size, CPU, Auth responses by status class and Auth logins (`/token`, `/callback`). Its data comes from the collector (below) through VictoriaMetrics, not from the app database. Production's Supabase panels show "No data" until a Production key is configured for the collector.

## Data flow

```
app database (per environment)
  insights.users view (no emails, no ids)      <- migration 20261227000000_insights_users.sql
    readable by role insights_reader (no login)
      login role insights_grafana_<env>  in insights_reader, read-only, 15 s statement timeout
        Supabase session pooler (TLS)
          Grafana data source "LeetLog Test" / "LeetLog Production"
            dashboard JSON (grafana/dashboards/)
```

Grafana only pulls; nothing on the VM is reachable from the internet. The password of each login lives in root-only files on the VM, never in git.

The Technical dashboard is fed by the collector:

```
leetlog-insights-collector.service (every 60 s, collector.py, stdlib Python)
  GET https://leetlog-test.vercel.app/login   (x-vercel-protection-bypass header)
  GET https://leetlog-prod.vercel.app/login   (public page, read only)
      -> leetlog_probe_up / _status_code / _duration_seconds {env, target}
  GET <Supabase URL>/customer/v1/privileged/metrics   (basic auth service_role:<secret key>)
      -> Supabase's ~1,800 series, minus go_*, process_*, promhttp_*, otel_scope_*, with env=<env>
  -> POST http://127.0.0.1:8428/api/v1/import/prometheus   (agent-vm's VictoriaMetrics)
       -> Grafana data source "VictoriaMetrics" (uid victoriametrics, agent-vm's) -> LeetLog Technical
```

`leetlog_probe_up` is 1 for a 2xx or 3xx answer within 10 s (redirects are not followed). `leetlog_collector_last_success_timestamp{job,env}` marks each job (`probe`, `supabase`) that worked. Errors are logged as one short line per job without URLs or keys (`journalctl -u leetlog-insights-collector`).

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

`secrets.env` holds, per environment (`TEST`, `PROD`): `INSIGHTS_<ENV>_DB_HOST`, `_PORT`, `_NAME`, `_USER`, `_PASSWORD`, and optionally `_SSLMODE` (default `require`). An environment without a host and password is **not wired up**: its data source points at the placeholder host `not-wired-up.invalid`, so it stays in the Environment selector and its panels show "No data" with an error mark. agent-vm's own Grafana files are never changed; the script only reads Grafana's address and admin login from `/etc/agent-vm-monitoring/grafana.env` to reload provisioning.

## Wire up an environment

Once per environment, after its database has the migration (Test: every merge to `main`; Production: the next GitHub Release).

1. Create the Grafana login (a member of `insights_reader`). It generates a password, sends only its SCRAM verifier to the database, and writes host, user and password into `secrets.env`; nothing is printed. `DB_URL` is the environment's session pooler URL as `postgres` (`SUPABASE_DB_URL_TEST` / `SUPABASE_DB_URL_PROD` in the operator's secrets file):

   ```sh
   set -a; . ~/leetlog-secrets.env; set +a
   DB_URL="$SUPABASE_DB_URL_TEST" sudo --preserve-env=DB_URL python3 -I ops/insights/insights_ops.py create-login test
   ```

   Production: the same with `SUPABASE_DB_URL_PROD` and `prod`, run by the owner. To see the SQL first without running anything: `python3 -I ops/insights/insights_ops.py create-login prod --dry-run`. Re-running it rotates the password.

2. Install or update the dashboards and data sources (idempotent):

   ```sh
   sudo ops/insights/install.sh
   ```

   It reloads Grafana's provisioning through the admin API, or restarts `grafana-server` if that fails.

3. Open **LeetLog Business** and pick the environment.

## The collector (Technical dashboard)

`install.sh` also installs `leetlog-insights-collector.service` and (re)writes its settings in `/etc/leetlog-insights/collector.env` (root, 600; systemd reads it before it drops to its unprivileged dynamic user). The values are parsed, never sourced, from the sudo user's operator files and are never printed:

| `collector.env` | From |
|---|---|
| `INSIGHTS_VERCEL_BYPASS_SECRET` | `VERCEL_AUTOMATION_BYPASS_SECRET` in `~/leetlog-secrets.env` |
| `INSIGHTS_TEST_SUPABASE_URL` | `SUPABASE_URL_TEST` in `~/leetlog-derived.env` |
| `INSIGHTS_TEST_SUPABASE_SECRET_KEY` | `SUPABASE_SECRET_KEY_TEST` in `~/leetlog-derived.env` |

The Production probe needs nothing (it loads the public `/login`). **Production's Supabase metrics are optional**: to show them, the owner adds `INSIGHTS_PROD_SUPABASE_URL=https://<ref>.supabase.co` and `INSIGHTS_PROD_SUPABASE_SECRET_KEY=<a Production secret key>` to `collector.env` by hand (`sudo editor /etc/leetlog-insights/collector.env`) and runs `sudo systemctl restart leetlog-insights-collector`; `install.sh` keeps those lines. Without them the Production Supabase panels show "No data".

After rotating a key in an operator file, re-run `sudo ops/insights/install.sh`. Check the collector with `systemctl status leetlog-insights-collector` and `journalctl -u leetlog-insights-collector` (one line per failure and recovery, no URLs or keys); its memory is capped at 30 MB.

## Uninstall

```sh
sudo ops/insights/install.sh --uninstall
```

Removes LeetLog's dashboards, folder, data sources and password files from Grafana and the VM, and stops and removes the collector (metrics already in VictoriaMetrics stay until their retention ends). `secrets.env` and `collector.env` are kept. To remove a login from a database: `drop role insights_grafana_<env>;`.

## Tests

```sh
python3 -m unittest discover -s ops/insights/tests   # stdlib only
bash -n ops/insights/install.sh && shellcheck ops/insights/install.sh
```

The database side (`insights_reader` can read the views and nothing else) is covered by `supabase/tests/insights.test.ts` and the RLS audit (`pnpm test:db`).
