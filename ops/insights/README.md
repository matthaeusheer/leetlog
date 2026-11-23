# LeetLog Insights

LeetLog's dashboards in the agent VM's Grafana (`http://100.92.170.15:3900`, folder **LeetLog**, Tailscale only). Decisions: [ADR 0013](../../docs/adr/0013-insights-pulled-from-our-database-into-the-vm-grafana.md), [`docs/specs/insights-grill.md`](../../docs/specs/insights-grill.md). This is VM tooling: it is not part of the app and is left out of releases (`.gitattributes`, `.vercelignore`).

**LeetLog Business** shows Users, Customers (Pro or Lifetime now), Sign-ups in range, Sign-ups per day and Users by Plan. Seeded accounts (the Personas and the Demo user) are left out of every number. The **Environment** selector switches between Test and Production.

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

## Files

| In the repo | On the VM |
|---|---|
| `grafana/dashboards/*.json` | `/etc/leetlog-insights/dashboards/` (644) |
| `grafana/provisioning/dashboards/leetlog.yaml` | `/etc/grafana/provisioning/dashboards/leetlog.yaml` |
| `grafana/provisioning/datasources/leetlog.yaml` (template) | `/etc/grafana/provisioning/datasources/leetlog.yaml`, rendered; it references the passwords with `$__file{...}` |
| | `/etc/leetlog-insights/secrets.env` (root, 600): the logins |
| | `/etc/leetlog-insights/grafana/leetlog-<env>.password` (root:grafana, 640) |

`secrets.env` holds, per environment (`TEST`, `PROD`): `INSIGHTS_<ENV>_DB_HOST`, `_PORT`, `_NAME`, `_USER`, `_PASSWORD`, and optionally `_SSLMODE` (default `require`). An environment without a host and password is **not wired up**: its data source points at the placeholder host `production-not-wired-up.invalid`, so it stays in the Environment selector and its panels show "No data" with an error mark. agent-vm's own Grafana files are never changed; the script only reads Grafana's address and admin login from `/etc/agent-vm-monitoring/grafana.env` to reload provisioning.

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

## Uninstall

```sh
sudo ops/insights/install.sh --uninstall
```

Removes LeetLog's dashboards, folder, data sources and password files from Grafana and the VM. `secrets.env` is kept. To remove a login from a database: `drop role insights_grafana_<env>;`.

## Tests

```sh
python3 -m unittest discover -s ops/insights/tests   # stdlib only
bash -n ops/insights/install.sh && shellcheck ops/insights/install.sh
```

The database side (`insights_reader` can read the views and nothing else) is covered by `supabase/tests/insights.test.ts` and the RLS audit (`pnpm test:db`).
