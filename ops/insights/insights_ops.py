"""Helpers for ops/insights/install.sh (stdlib only).

Subcommands:
  render-datasources SECRETS OUT_YAML PASSWORD_DIR
      Render grafana/provisioning/datasources/leetlog.yaml for both environments,
      and one password file per environment (the YAML only references them).
  create-login {test|prod} [--dry-run] [--secrets FILE]
      Create or rotate the environment's Grafana login role (a member of
      insights_reader) on the database in $DB_URL, and store its connection
      settings and password in the secrets file. The password never reaches
      the terminal, argv or the server's statement log (it is sent as a SCRAM
      verifier). --dry-run prints the SQL with the verifier masked.
  collector-secrets OUT_ENV [--from FILE ...]
      Write the collector's settings (Vercel bypass secret, Test Supabase URL and
      secret key) into OUT_ENV (mode 600), taken from the environment or else from
      the operator's KEY=VALUE files. Other lines of OUT_ENV (e.g. Production's
      Supabase settings added by hand) are kept. Nothing is printed but key names.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import hmac
import os
import re
import secrets
import string
import subprocess
import sys
from urllib.parse import unquote, urlsplit

ENVIRONMENTS = {
    "test": {"uid": "leetlog-test", "name": "LeetLog Test"},
    "prod": {"uid": "leetlog-prod", "name": "LeetLog Production"},
}
NOT_WIRED_HOST = "not-wired-up.invalid"
DEFAULT_SECRETS = "/etc/leetlog-insights/secrets.env"
_KEY = re.compile(r"^([A-Z][A-Z0-9_]*)=(.*)$")


def parse_env(text: str) -> dict[str, str]:
    """KEY=VALUE lines; blank lines and # comments are skipped. Values are literal."""
    values: dict[str, str] = {}
    for line in text.splitlines():
        match = _KEY.match(line.strip())
        if match:
            values[match.group(1)] = match.group(2)
    return values


def set_env(text: str, updates: dict[str, str]) -> str:
    """Replace each KEY's line in place, or append it; other lines stay as they are."""
    remaining = dict(updates)
    lines = []
    for line in text.splitlines():
        match = _KEY.match(line.strip())
        if match and match.group(1) in remaining:
            key = match.group(1)
            lines.append(f"{key}={remaining.pop(key)}")
        else:
            lines.append(line)
    lines.extend(f"{key}={value}" for key, value in remaining.items())
    return "\n".join(lines) + "\n"


def scram_sha256(password: str, salt: bytes | None = None, iterations: int = 4096) -> str:
    """The SCRAM-SHA-256 verifier Postgres stores for `password` (as psql's \\password sends)."""
    salt = salt if salt is not None else secrets.token_bytes(16)
    salted = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, iterations)
    client_key = hmac.new(salted, b"Client Key", hashlib.sha256).digest()
    stored_key = hashlib.sha256(client_key).digest()
    server_key = hmac.new(salted, b"Server Key", hashlib.sha256).digest()

    def b64(raw: bytes) -> str:
        return base64.b64encode(raw).decode()

    return f"SCRAM-SHA-256${iterations}:{b64(salt)}${b64(stored_key)}:{b64(server_key)}"


def parse_db_url(url: str) -> dict[str, str]:
    """Host, port, database and pooler tenant of a postgres:// URL.

    Supabase's session pooler names users `<role>.<project-ref>`; the tenant
    suffix (with its dot) is returned so the login role can carry it too.
    """
    parts = urlsplit(url)
    if parts.scheme not in ("postgres", "postgresql") or not parts.hostname:
        raise ValueError("DB_URL is not a postgres:// URL")
    user = unquote(parts.username or "")
    tenant = user.split(".", 1)[1] if "." in user else ""
    return {
        "host": parts.hostname,
        "port": str(parts.port or 5432),
        "database": parts.path.lstrip("/") or "postgres",
        "tenant": f".{tenant}" if tenant else "",
    }


def pg_env(url: str) -> dict[str, str]:
    """libpq variables for `url`, so its password never appears in a process list."""
    parts = urlsplit(url)
    target = parse_db_url(url)
    env = {
        "PGHOST": target["host"],
        "PGPORT": target["port"],
        "PGDATABASE": target["database"],
        "PGUSER": unquote(parts.username or ""),
        "PGPASSWORD": unquote(parts.password or ""),
    }
    query = dict(p.split("=", 1) for p in parts.query.split("&") if "=" in p)
    if "sslmode" in query:
        env["PGSSLMODE"] = unquote(query["sslmode"])
    return env


def login_role(env: str) -> str:
    if env not in ENVIRONMENTS:
        raise ValueError(f"unknown environment {env!r} (use test or prod)")
    return f"insights_grafana_{env}"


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
alter role {role} with login connection limit 5 password '{verifier}';
alter role {role} set default_transaction_read_only = on;
alter role {role} set statement_timeout = '15s';
grant insights_reader to {role};
commit;
"""


TEMPLATE = os.path.join(
    os.path.dirname(os.path.abspath(__file__)), "grafana/provisioning/datasources/leetlog.yaml"
)
NOT_WIRED_PASSWORD = "not-wired-up"
_SAFE_VALUE = re.compile(r"^[A-Za-z0-9._@:/-]+$")


def environment_settings(values: dict[str, str], env: str) -> dict[str, str]:
    """Connection settings of one environment, or a placeholder when it is not wired up.

    Wired means INSIGHTS_<ENV>_DB_HOST and _PASSWORD are set. A placeholder host
    keeps the environment in the dashboard's selector while its panels fail visibly.
    """
    prefix = f"INSIGHTS_{env.upper()}_DB_"
    wired = bool(values.get(prefix + "HOST") and values.get(prefix + "PASSWORD"))
    settings = {
        "HOST": values.get(prefix + "HOST", "") if wired else NOT_WIRED_HOST,
        "PORT": values.get(prefix + "PORT", "5432"),
        "NAME": values.get(prefix + "NAME", "postgres"),
        "USER": values.get(prefix + "USER", login_role(env)),
        "SSLMODE": values.get(prefix + "SSLMODE", "require"),
    }
    for key, value in settings.items():
        # Grafana also expands $VAR in provisioning files: allow plain characters only.
        if not _SAFE_VALUE.match(value):
            raise ValueError(f"{prefix}{key} is empty or has characters that are not allowed")
    settings["PASSWORD"] = values.get(prefix + "PASSWORD", "") if wired else NOT_WIRED_PASSWORD
    settings["WIRED"] = "yes" if wired else ""
    return settings


def render_datasources(
    values: dict[str, str], password_dir: str, template: str | None = None
) -> tuple[str, dict[str, str]]:
    """Return (provisioning YAML, {password file path: password}) from the template."""
    if template is None:
        with open(TEMPLATE) as handle:
            template = handle.read()
    body = "\n".join(line for line in template.splitlines() if not line.startswith("#"))
    mapping = {"PASSWORD_DIR": password_dir}
    files: dict[str, str] = {}
    for env, meta in ENVIRONMENTS.items():
        settings = environment_settings(values, env)
        for key in ("HOST", "PORT", "NAME", "USER", "SSLMODE"):
            mapping[f"{env.upper()}_{key}"] = settings[key]
        files[os.path.join(password_dir, f"{meta['uid']}.password")] = settings["PASSWORD"]
    header = (
        "# Rendered by ops/insights/install.sh from /etc/leetlog-insights/secrets.env.\n"
        "# Do not edit: change the template in leetlog and re-run the install script.\n"
    )
    return header + string.Template(body).substitute(mapping) + "\n", files


def _write(path: str, content: str, mode: int) -> None:
    """Write atomically (temp file, then rename), created with `mode` from the start."""
    temp = f"{path}.tmp-{os.getpid()}"
    fd = os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, mode)
    try:
        with os.fdopen(fd, "w") as handle:
            handle.write(content)
            handle.flush()
            os.fsync(handle.fileno())
        os.chmod(temp, mode)
        os.replace(temp, path)
    except BaseException:
        if os.path.exists(temp):
            os.remove(temp)
        raise


def cmd_render(secrets_path: str, out_yaml: str, password_dir: str) -> int:
    values: dict[str, str] = {}
    if os.path.exists(secrets_path):
        with open(secrets_path) as handle:
            values = parse_env(handle.read())
    text, files = render_datasources(values, password_dir)
    for path, password in files.items():
        _write(path, password, 0o640)
    _write(out_yaml, text, 0o644)
    for env, meta in ENVIRONMENTS.items():
        wired = environment_settings(values, env)["WIRED"]
        print(f"  {meta['name']}: {'wired' if wired else 'NOT wired up (placeholder host)'}")
    return 0


def cmd_create_login(env: str, dry_run: bool, secrets_path: str) -> int:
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
    prefix = f"INSIGHTS_{env.upper()}_DB_"
    existing = ""
    if os.path.exists(secrets_path):
        with open(secrets_path) as handle:
            existing = handle.read()
    updated = set_env(
        existing,
        {
            prefix + "HOST": target["host"],
            prefix + "PORT": target["port"],
            prefix + "NAME": target["database"],
            prefix + "USER": role + target["tenant"],
            prefix + "PASSWORD": password,
        },
    )
    os.makedirs(os.path.dirname(secrets_path), exist_ok=True)
    _write(secrets_path, updated, 0o600)
    print(f"Login role {role} is ready; its settings are in {secrets_path}.")
    print("Run ops/insights/install.sh to load them into Grafana.")
    return 0


# Collector setting <- operator variable (in ~/leetlog-secrets.env or ~/leetlog-derived.env).
COLLECTOR_KEYS = {
    "INSIGHTS_VERCEL_BYPASS_SECRET": "VERCEL_AUTOMATION_BYPASS_SECRET",
    "INSIGHTS_TEST_SUPABASE_URL": "SUPABASE_URL_TEST",
    "INSIGHTS_TEST_SUPABASE_SECRET_KEY": "SUPABASE_SECRET_KEY_TEST",
}
# Supabase's Free plan database size quota (500 MiB, as its usage page measures it).
FREE_PLAN_DATABASE_SIZE_BYTES = "524288000"
# Collector settings written once when the line is missing; an existing line is kept,
# including an empty one (KEY=), which is how a limit is switched off.
# Test runs on the Free plan.
COLLECTOR_DEFAULTS = {
    "INSIGHTS_TEST_DATABASE_SIZE_LIMIT_BYTES": FREE_PLAN_DATABASE_SIZE_BYTES,
}
# systemd's EnvironmentFile parses quotes and backslashes: allow plain characters only.
_COLLECTOR_VALUE = re.compile(r"^[A-Za-z0-9._:/+=-]+$")


def parse_operator_env(text: str) -> dict[str, str]:
    """Like parse_env, but tolerates `export ` and one pair of surrounding quotes."""
    values = {}
    for line in text.splitlines():
        line = line.strip()
        if line.startswith("export "):
            line = line[len("export ") :].lstrip()
        match = _KEY.match(line)
        if match:
            value = match.group(2)
            if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
                value = value[1:-1]
            values[match.group(1)] = value
    return values


def collector_settings(sources: list[dict[str, str]]) -> dict[str, str]:
    """The collector settings found in `sources` (first source with a value wins)."""
    settings = {}
    for key, operator_key in COLLECTOR_KEYS.items():
        value = next((s[operator_key] for s in sources if s.get(operator_key)), "")
        if not value:
            continue
        if not _COLLECTOR_VALUE.match(value):
            raise ValueError(f"{operator_key} has characters that are not allowed")
        settings[key] = value.rstrip("/") if key.endswith("_URL") else value
    return settings


def cmd_collector_secrets(out_env: str, files: list[str]) -> int:
    sources = [dict(os.environ)]
    for path in files:
        if os.path.exists(path):
            with open(path) as handle:
                sources.append(parse_operator_env(handle.read()))
    settings = collector_settings(sources)
    existing = ""
    if os.path.exists(out_env):
        with open(out_env) as handle:
            existing = handle.read()
    if not existing:
        existing = (
            "# LeetLog Insights collector (root only, mode 600), read by\n"
            "# leetlog-insights-collector.service. Written by ops/insights/install.sh.\n"
            "# Optional, by hand: INSIGHTS_PROD_SUPABASE_URL, INSIGHTS_PROD_SUPABASE_SECRET_KEY,\n"
            f"# and INSIGHTS_PROD_DATABASE_SIZE_LIMIT_BYTES={FREE_PLAN_DATABASE_SIZE_BYTES}"
            " if Production is on the Free plan.\n"
        )
    before = parse_env(existing)
    defaults = {key: value for key, value in COLLECTOR_DEFAULTS.items() if key not in before}
    updated = set_env(existing, {**defaults, **settings})
    os.makedirs(os.path.dirname(out_env) or ".", exist_ok=True)
    _write(out_env, updated, 0o600)
    after = parse_env(updated)
    for key in COLLECTOR_KEYS:
        print(f"  {key}: {'set' if after.get(key) else 'MISSING'}")
    for key in COLLECTOR_DEFAULTS:
        print(f"  {key}: {'set' if after.get(key) else 'empty (no limit)'}")
    return 0


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    commands = parser.add_subparsers(dest="command", required=True)
    render = commands.add_parser("render-datasources")
    render.add_argument("secrets")
    render.add_argument("out_yaml")
    render.add_argument("password_dir")
    login = commands.add_parser("create-login")
    login.add_argument("env", choices=sorted(ENVIRONMENTS))
    login.add_argument("--dry-run", action="store_true")
    login.add_argument("--secrets", default=DEFAULT_SECRETS)
    collector = commands.add_parser("collector-secrets")
    collector.add_argument("out_env")
    collector.add_argument("--from", dest="files", action="append", default=[])
    args = parser.parse_args(argv)
    if args.command == "render-datasources":
        return cmd_render(args.secrets, args.out_yaml, args.password_dir)
    if args.command == "collector-secrets":
        return cmd_collector_secrets(args.out_env, args.files)
    return cmd_create_login(args.env, args.dry_run, args.secrets)


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
