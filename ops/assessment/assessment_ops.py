"""Operator helpers for the Assessment worker (stdlib only; run from the repo checkout).

Subcommands:
  create-login {test|prod|local} [--dry-run] [--env-file FILE]
      Create or rotate the environment's worker login (assessment_worker_<env>, a member of
      assessment_worker) on the database in $DB_URL, then write its connection URL as
      ASSESSMENT_<ENV>_DB_URL into the worker's env file and add the environment to
      ASSESSMENT_ENVIRONMENTS (this is what makes the worker serve it). The password never
      reaches the terminal, argv or the server's statement log (it is sent as a SCRAM
      verifier). --dry-run prints the SQL with the verifier masked.
  worker-env FILE --from OPERATOR_ENV --claude PATH
      Write the settings that come from the operator into the worker's env file (mode 600):
      ASSESSMENT_EMAILS and the optional ASSESSMENT_MODEL from OPERATOR_ENV (e.g.
      ~/leetlog-secrets.env), and the claude binary. Other lines (the database
      URLs) are kept. Nothing is printed but key names.
"""

from __future__ import annotations

import argparse
import os
import re
import secrets
import subprocess
import sys
from urllib.parse import quote

# Shared helpers (env files, SCRAM, libpq variables) live next door in ops/insights.
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "insights"))

from insights_ops import (  # noqa: E402
    _write,
    parse_db_url,
    parse_env,
    parse_operator_env,
    pg_env,
    scram_sha256,
    set_env,
)

ENVIRONMENTS = ("test", "prod", "local")
DEFAULT_ENV_FILE = "/etc/leetlog-assessment/worker.env"
HEADER = (
    "# LeetLog Assessment worker (root only, mode 600), read by leetlog-assessment.service.\n"
    "# Database URLs: ops/assessment/assessment_ops.py create-login; the rest: install.sh.\n"
)
# systemd's EnvironmentFile parses quotes and backslashes: allow plain characters only.
_PLAIN = re.compile(r"^[A-Za-z0-9._@:/+,=?&%-]*$")


def login_role(env: str) -> str:
    if env not in ENVIRONMENTS:
        raise ValueError(f"unknown environment {env!r} (use {', '.join(ENVIRONMENTS)})")
    return f"assessment_worker_{env}"


def login_sql(role: str, verifier: str) -> str:
    """Idempotent: creates the role, or rotates its password."""
    if not re.fullmatch(r"[a-z_][a-z0-9_]*", role):
        raise ValueError("bad role name")
    if "'" in verifier:
        raise ValueError("bad verifier")
    return f"""\\set ON_ERROR_STOP on
set client_min_messages = warning;
begin;
do $$
begin
  if not exists (select 1 from pg_roles where rolname = '{role}') then
    create role {role} login;
  end if;
end
$$;
alter role {role} with login connection limit 3 password '{verifier}';
alter role {role} set statement_timeout = '30s';
alter role {role} set idle_in_transaction_session_timeout = '60s';
grant assessment_worker to {role};
commit;
"""


def worker_url(env: str, target: dict[str, str], role: str, password: str) -> str:
    """The worker's postgres:// URL. Remote databases use TLS (libpq's `require` semantics)."""
    user = quote(role + target["tenant"], safe="")
    url = (
        f"postgresql://{user}:{quote(password, safe='')}@{target['host']}:{target['port']}"
        f"/{quote(target['database'], safe='')}"
    )
    return url if env == "local" else url + "?sslmode=require&uselibpqcompat=true"


def add_environment(current: str, env: str) -> str:
    names = [n.strip().upper() for n in current.split(",") if n.strip()]
    if env.upper() not in names:
        names.append(env.upper())
    return ",".join(names)


def _read(path: str) -> str:
    if os.path.exists(path):
        with open(path) as handle:
            return handle.read()
    return ""


def cmd_create_login(env: str, dry_run: bool, env_file: str) -> int:
    role = login_role(env)
    if dry_run:
        print(login_sql(role, "SCRAM-SHA-256$<generated>"), end="")
        return 0
    url = os.environ.get("DB_URL", "")
    if not url:
        print("Set DB_URL to the environment's session pooler URL (postgres user).", file=sys.stderr)
        return 2
    target = parse_db_url(url)
    password = secrets.token_hex(24)
    subprocess.run(
        ["psql", "--no-psqlrc", "--quiet"],
        input=login_sql(role, scram_sha256(password)),
        env={**os.environ, **pg_env(url)},
        text=True,
        check=True,
        stdout=subprocess.DEVNULL,
    )
    existing = _read(env_file) or HEADER
    updated = set_env(
        existing,
        {
            f"ASSESSMENT_{env.upper()}_DB_URL": worker_url(env, target, role, password),
            "ASSESSMENT_ENVIRONMENTS": add_environment(
                parse_env(existing).get("ASSESSMENT_ENVIRONMENTS", ""), env
            ),
        },
    )
    os.makedirs(os.path.dirname(os.path.abspath(env_file)), exist_ok=True)
    _write(env_file, updated, 0o600)
    print(f"Login role {role} is ready; the worker serves {env} via {env_file}.")
    return 0


OPERATOR_KEYS = ("ASSESSMENT_EMAILS", "ASSESSMENT_MODEL")


def worker_settings(operator: dict[str, str], claude: str) -> dict[str, str]:
    """The operator's settings for the worker: the keys OPERATOR_ENV has, even when empty."""
    settings = {"ASSESSMENT_CLAUDE": claude}
    for key in OPERATOR_KEYS:
        if key in operator:
            settings[key] = operator[key].replace(" ", "")
    for key, value in settings.items():
        if not _PLAIN.match(value):
            raise ValueError(f"{key} has characters that are not allowed")
    return settings


def cmd_worker_env(env_file: str, operator_file: str, claude: str) -> int:
    operator = parse_operator_env(_read(operator_file))
    existing = _read(env_file) or HEADER
    # A key gone from OPERATOR_ENV is gone from the worker too (unset allowlist: no sync).
    missing = [key for key in OPERATOR_KEYS if key not in operator]
    existing = "".join(
        line
        for line in existing.splitlines(keepends=True)
        if line.split("=", 1)[0].strip() not in missing
    )
    updated = set_env(existing, worker_settings(operator, claude))
    os.makedirs(os.path.dirname(os.path.abspath(env_file)), exist_ok=True)
    _write(env_file, updated, 0o600)
    after = parse_env(updated)
    for key in ("ASSESSMENT_ENVIRONMENTS", "ASSESSMENT_EMAILS", "ASSESSMENT_MODEL"):
        state = "set" if after.get(key) else "not set"
        print(f"  {key}: {state}")
    return 0


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    commands = parser.add_subparsers(dest="command", required=True)
    login = commands.add_parser("create-login")
    login.add_argument("env", choices=ENVIRONMENTS)
    login.add_argument("--dry-run", action="store_true")
    login.add_argument("--env-file", default=DEFAULT_ENV_FILE)
    worker = commands.add_parser("worker-env")
    worker.add_argument("env_file")
    worker.add_argument("--from", dest="operator_file", required=True)
    worker.add_argument("--claude", required=True)
    args = parser.parse_args(argv)
    if args.command == "worker-env":
        return cmd_worker_env(args.env_file, args.operator_file, args.claude)
    return cmd_create_login(args.env, args.dry_run, args.env_file)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
