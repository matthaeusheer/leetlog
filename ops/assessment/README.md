# LeetLog Assessment worker

Makes **Assessments** (GLOSSARY) on the agent VM: Claude Code headless, on the owner's subscription, no tools. Decisions: [ADR 0023](../../docs/adr/0023-assessment-by-claude-on-the-vm-polling-the-database.md), [`docs/specs/skills-grill.md`](../../docs/specs/skills-grill.md) rounds 4–6. VM tooling: left out of releases (`.gitattributes`, `.vercelignore`).

## Flow

```mermaid
flowchart LR
  U[Update on Skills] -->|request_assessment| DB[(assessments: requested)]
  T[leetlog-assessment.timer<br/>every minute] --> W[worker.mjs]
  W -->|sync_users ASSESSMENT_EMAILS| DB
  W -->|claim| DB
  W -->|snapshot + NeetCode 150 candidates on stdin| C["claude -p --tools '' --strict-mcp-config<br/>empty temp dir, 10 min"]
  C -->|structured_output| V{parseReport,<br/>LeetCode catalog check}
  V -->|valid, ≥ 3 Next problems| OK[complete: done]
  V -->|else / error / timeout| F[fail: failed]
```

## Files

| File | What |
|---|---|
| `worker.ts` | Entry: one tick per configured environment; exit 1 only when a database could not be reached or written. |
| `pipeline.ts` | The tick: sync, claim, snapshot, candidates, model, validate, catalog check, complete or fail. DB and model runner injected. |
| `runner.ts` | `claude` arguments, empty temp dir, stdin, timeout (kills the process group), `structured_output` + model name. |
| `config.ts` | Settings from the env file. |
| `db.ts` | The `assessment.*` functions over `pg`. |
| `prompt.md` | The system prompt. |
| `build.ts` | esbuild bundle → `dist/worker.mjs` + `dist/prompt.md` (`pnpm assessment:build`). |
| `install.sh` | Build, install to `/opt/leetlog-assessment`, write the env file, install the units. |
| `assessment_ops.py` | Operator: `create-login`, `worker-env`. |
| `systemd/` | `leetlog-assessment.service` (oneshot, 35 min limit: 10 min model per environment) and `.timer` (a minute after the last run). |

## Settings

`/etc/leetlog-assessment/worker.env` (root, 600; systemd reads it before dropping to the worker user):

| Key | Set by | What |
|---|---|---|
| `ASSESSMENT_ENVIRONMENTS` | `create-login` | Comma list of `TEST`, `PROD`, `LOCAL` the worker serves. |
| `ASSESSMENT_<ENV>_DB_URL` | `create-login` | That environment's worker login (`assessment_worker_<env>`). |
| `ASSESSMENT_EMAILS` | `install.sh`, from `~/leetlog-secrets.env` | Allowlist, comma separated, e.g. `you@example.com,friend@example.com`. Missing from the secrets file: no sync (the list stays as last synced). Empty: nobody. |
| `ASSESSMENT_MODEL` | `install.sh`, from `~/leetlog-secrets.env` | Optional `--model` (e.g. `opus`); default: Claude Code's. |
| `ASSESSMENT_CLAUDE` | `install.sh` | Path of `claude` for the worker user. |

- Node: the worker user's `mise which node` (≥ 22), written into the unit at install.
- Never put a real email in this repo, an issue or a PR.

## Install

```sh
# 1. Allowlist in the operator's secrets file
echo 'ASSESSMENT_EMAILS=you@example.com' >> ~/leetlog-secrets.env
# 2. Build and install (as the user that holds the Claude login, claude-agent)
sudo ops/assessment/install.sh
```

- Re-run after changing `ASSESSMENT_EMAILS`/`ASSESSMENT_MODEL` or the worker's code.
- Logs: `journalctl -u leetlog-assessment` (ids and outcomes only; no snapshot, report, email or stack trace).
- Remove: `sudo ops/assessment/install.sh --uninstall` (keeps `worker.env`).

## Going live per environment

Once per environment, after the migration `20270101000000_assessments.sql` reached it:

```sh
# DB_URL: the environment's session pooler URL as postgres (from the Supabase dashboard)
sudo --preserve-env=DB_URL python3 -I ops/assessment/assessment_ops.py create-login test   # or prod
```

- Creates or rotates `assessment_worker_<env>` (member of `assessment_worker`: execute on `assessment.*` only), writes `ASSESSMENT_<ENV>_DB_URL` (TLS) and adds the environment to `ASSESSMENT_ENVIRONMENTS`.
- The password never reaches argv, the terminal or the statement log (SCRAM verifier). `--dry-run` prints the SQL.
- The next tick serves it; no restart needed.
- Take an environment offline: remove it from `ASSESSMENT_ENVIRONMENTS` in `worker.env`.

## Local run (by hand)

Against the shared local stack (`supabase status`, DB on `127.0.0.1:55322`). Nothing in `/etc` or `/opt`; the env file lives in a scratch folder.

- Each tick replaces the local allowlist with `ASSESSMENT_EMAILS`: list every Persona other sessions rely on.
- A tick also claims any other open local request.

```sh
S=$(mktemp -d)                                    # scratch
pnpm assessment:build                             # or: devbox run -- pnpm assessment:build
# Worker login assessment_worker_local + ASSESSMENT_LOCAL_DB_URL, ASSESSMENT_ENVIRONMENTS=LOCAL
DB_URL=postgresql://postgres:postgres@127.0.0.1:55322/postgres \
  python3 -I ops/assessment/assessment_ops.py create-login local --env-file "$S/worker.env"
# Allowlist: a seeded Persona with a rich log
echo 'ASSESSMENT_EMAILS=lulu@leetlog.test' > "$S/operator.env"
python3 -I ops/assessment/assessment_ops.py worker-env "$S/worker.env" \
  --from "$S/operator.env" --claude "$(command -v claude)"

# A request as Lulu (what Update does)
PGPASSWORD=postgres psql -h 127.0.0.1 -p 55322 -U postgres -d postgres <<'SQL'
begin;
select set_config('request.jwt.claims',
  json_build_object('sub', id, 'role', 'authenticated')::text, true)
from auth.users where email = 'lulu@leetlog.test';
set local role authenticated;
select public.request_assessment();
commit;
SQL

# One tick (about a minute)
(set -a; . "$S/worker.env"; set +a; node ops/assessment/dist/worker.mjs)
# [LOCAL] 1 users; <id> done

PGPASSWORD=postgres psql -h 127.0.0.1 -p 55322 -U postgres -d postgres \
  -c "select status, model, error, report->>'summary' from assessments order by requested_at desc limit 1"
```

## Tests

| What | Command |
|---|---|
| Pipeline (fake DB + runner), runner, config | `pnpm vitest run ops/assessment` |
| Operator script | `python3 -m unittest discover -s ops/assessment/tests` |
