"""LeetLog Insights collector (stdlib only): probes and Supabase metrics into VictoriaMetrics.

Every INSIGHTS_INTERVAL_SECONDS (default 60) it
  * every INSIGHTS_PROBE_INTERVAL_SECONDS (default 600) only: probes GET <app>/login on
    Test (with the Vercel protection bypass header) and Production, and pushes
    leetlog_probe_up / _status_code / _duration_seconds. Rarer than the rest because
    each probe runs the app's proxy and renders /login on Vercel (Fluid Active CPU);
  * pulls each configured Supabase project's Prometheus metrics endpoint
    (Test always; Production only when its URL and secret key are configured) and
    pushes them with an env label;
  * pushes leetlog_database_size_limit_bytes{env} for each environment whose
    INSIGHTS_<ENV>_DATABASE_SIZE_LIMIT_BYTES is set (the plan's database size quota);
  * pushes leetlog_collector_last_success_timestamp{job,env} for every job that worked
    (a probe that got a 2xx/3xx answer, a Supabase pull that was stored).

Runs as the systemd unit leetlog-insights-collector.service; its settings come from
/etc/leetlog-insights/collector.env (see ops/insights/README.md). Secret values and
URLs are never logged: errors are one short line naming the job and the error kind.
"""

from __future__ import annotations

import base64
import gzip
import http.client
import os
import signal
import sys
import threading
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from urllib.parse import quote

USER_AGENT = "leetlog-insights-probe"
# Environment -> the app's base URL; /login is probed on each.
APPS = {
    "test": "https://leetlog-test.vercel.app",
    "prod": "https://leetlog-prod.vercel.app",
}
PROBE_PATH = "/login"
# Families that only describe the exporters themselves; everything else is kept.
DROP_PREFIXES = ("go_", "process_", "promhttp_", "otel_scope_")
BYPASS_HEADER = "x-vercel-protection-bypass"


@dataclass(frozen=True)
class Probe:
    env: str
    target: str
    url: str
    headers: dict[str, str] = field(default_factory=dict)


@dataclass(frozen=True)
class SupabaseJob:
    env: str
    url: str
    secret_key: str


@dataclass(frozen=True)
class ProbeResult:
    env: str
    target: str
    status_code: int  # 0 when no HTTP response arrived (timeout, DNS, TLS ...)
    duration_seconds: float

    @property
    def up(self) -> bool:
        return 200 <= self.status_code < 400


@dataclass(frozen=True)
class Config:
    probes: list[Probe]
    supabase: list[SupabaseJob]
    victoriametrics: str
    interval: float
    timeout: float
    # Seconds between Site probes (each one costs Vercel CPU, so rarer than `interval`).
    probe_interval: float = 600.0
    # Environment -> the plan's database size quota in bytes (only where one is set).
    size_limits: dict[str, int] = field(default_factory=dict)
    # Names of settings that were set but invalid (their values are never logged).
    invalid_settings: list[str] = field(default_factory=list)


def _positive_int(value: str) -> int | None:
    value = value.strip()
    number = int(value) if value.isascii() and value.isdigit() else 0
    return number if number > 0 else None


def load_config(env: dict[str, str]) -> Config:
    """Read the collector's settings from environment variables (pure; no I/O)."""
    bypass = env.get("INSIGHTS_VERCEL_BYPASS_SECRET", "")
    # Only Test sits behind Deployment Protection; Production's pages are public.
    probes = [
        Probe(name, "login", base + PROBE_PATH, {BYPASS_HEADER: bypass} if name == "test" and bypass else {})
        for name, base in APPS.items()
    ]
    supabase = []
    for name in APPS:
        url = env.get(f"INSIGHTS_{name.upper()}_SUPABASE_URL", "").rstrip("/")
        key = env.get(f"INSIGHTS_{name.upper()}_SUPABASE_SECRET_KEY", "")
        if url and key:
            supabase.append(SupabaseJob(name, url, key))
    size_limits, invalid = {}, []
    for name in APPS:
        setting = f"INSIGHTS_{name.upper()}_DATABASE_SIZE_LIMIT_BYTES"
        if not env.get(setting, "").strip():  # unset or empty: no quota
            continue
        limit = _positive_int(env[setting])
        if limit is None:
            invalid.append(setting)
        else:
            size_limits[name] = limit
    return Config(
        probes=probes,
        supabase=supabase,
        victoriametrics=env.get("INSIGHTS_VICTORIAMETRICS_URL", "http://127.0.0.1:8428").rstrip("/"),
        interval=float(env.get("INSIGHTS_INTERVAL_SECONDS", "60")),
        timeout=float(env.get("INSIGHTS_TIMEOUT_SECONDS", "10")),
        probe_interval=float(env.get("INSIGHTS_PROBE_INTERVAL_SECONDS", "600")),
        size_limits=size_limits,
        invalid_settings=invalid,
    )


def _label_value(value: str) -> str:
    return value.replace("\\", "\\\\").replace("\n", "\\n").replace('"', '\\"')


def _labels(**labels: str) -> str:
    return "{" + ",".join(f'{k}="{_label_value(v)}"' for k, v in labels.items()) + "}"


def probe_lines(result: ProbeResult) -> str:
    """The Prometheus text lines of one probe result."""
    labels = _labels(env=result.env, target=result.target)
    return (
        f"leetlog_probe_up{labels} {1 if result.up else 0}\n"
        f"leetlog_probe_status_code{labels} {result.status_code}\n"
        f"leetlog_probe_duration_seconds{labels} {result.duration_seconds:.6f}\n"
    )


def size_limit_lines(size_limits: dict[str, int]) -> str:
    """One leetlog_database_size_limit_bytes line per environment with a quota."""
    return "".join(
        f"leetlog_database_size_limit_bytes{_labels(env=env)} {limit}\n"
        for env, limit in size_limits.items()
    )


def success_line(job: str, env: str, timestamp: float) -> str:
    return f"leetlog_collector_last_success_timestamp{_labels(job=job, env=env)} {timestamp:.3f}\n"


def filter_metrics(text: str) -> str:
    """Drop comments, blank lines and exporter self-metrics."""
    kept = [
        line
        for line in text.splitlines()
        if line and not line.startswith("#") and not line.startswith(DROP_PREFIXES)
    ]
    return "\n".join(kept) + "\n" if kept else ""


def import_url(victoriametrics: str, env: str | None = None) -> str:
    """VictoriaMetrics' Prometheus import endpoint; env becomes an extra label on every series."""
    url = f"{victoriametrics}/api/v1/import/prometheus"
    return f"{url}?extra_label={quote(f'env={env}', safe='=')}" if env else url


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):  # noqa: ANN001
        return None  # a 3xx is an answer (it counts as up), not something to follow


_OPENER = urllib.request.build_opener(_NoRedirect)


def run_probe(probe: Probe, timeout: float) -> ProbeResult:
    request = urllib.request.Request(probe.url, headers={"User-Agent": USER_AGENT, **probe.headers})
    started = time.monotonic()
    try:
        with _OPENER.open(request, timeout=timeout) as response:
            response.read()
            status = response.status
    except urllib.error.HTTPError as error:
        status = error.code
        error.close()
    except (OSError, ValueError, http.client.HTTPException):
        status = 0  # timeout, DNS, TLS, refused, or a broken HTTP answer
    return ProbeResult(probe.env, probe.target, status, time.monotonic() - started)


def fetch_supabase(job: SupabaseJob, timeout: float) -> str:
    token = base64.b64encode(f"service_role:{job.secret_key}".encode()).decode()
    request = urllib.request.Request(
        f"{job.url}/customer/v1/privileged/metrics",
        headers={
            "Authorization": f"Basic {token}",
            "Accept-Encoding": "gzip",
            "User-Agent": USER_AGENT,
        },
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        body = response.read()
        if response.headers.get("Content-Encoding") == "gzip":
            body = gzip.decompress(body)
    return body.decode("utf-8", errors="replace")


def push(url: str, text: str, timeout: float) -> None:
    if not text:
        return
    request = urllib.request.Request(
        url, data=text.encode(), method="POST", headers={"Content-Type": "text/plain"}
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        response.read()


def describe(error: BaseException) -> str:
    """A short, secret-free description of an error (never its URL or message body)."""
    if isinstance(error, urllib.error.HTTPError):
        return f"HTTP {error.code}"
    if isinstance(error, urllib.error.URLError):
        return f"connection failed ({type(error.reason).__name__})"
    return type(error).__name__


def log(message: str) -> None:
    print(message, flush=True)


def run_once(config: Config, failing: dict[str, str], probe: bool = True) -> None:
    """One collection cycle; `probe` says whether the Site probes are due this cycle.
    `failing` maps failing jobs to their problem, so each failure, change of problem
    and recovery is logged once, not every minute."""

    def report(job: str, problem: str | None) -> None:
        if problem is None:
            if failing.pop(job, None) is not None:
                log(f"{job}: ok again")
        elif failing.get(job) != problem:
            failing[job] = problem
            log(f"{job}: {problem}")

    # The plan limits are configuration: pushed every cycle, with or without a Supabase key.
    lines = [size_limit_lines(config.size_limits)]
    for target in config.probes if probe else []:
        result = run_probe(target, config.timeout)
        lines.append(probe_lines(result))
        if result.up:  # so the data age also rises while a probe keeps failing
            lines.append(success_line("probe", target.env, time.time()))
        report(
            f"probe {target.env}/{target.target}",
            None if result.up else f"down (status {result.status_code})",
        )
    try:
        push(import_url(config.victoriametrics), "".join(lines), config.timeout)
        report("push probes and limits", None)
    except Exception as error:  # noqa: BLE001 - log and carry on
        report("push probes and limits", describe(error))

    for job in config.supabase:
        name = f"supabase {job.env}"
        try:
            text = filter_metrics(fetch_supabase(job, config.timeout))
            push(import_url(config.victoriametrics, job.env), text, config.timeout)
            push(
                import_url(config.victoriametrics),
                success_line("supabase", job.env, time.time()),
                config.timeout,
            )
            report(name, None)
        except Exception as error:  # noqa: BLE001 - log and carry on
            report(name, describe(error))


def startup_messages(config: Config) -> list[str]:
    """What the collector logs once at start: its jobs and any setting it ignores."""
    envs = ", ".join(job.env for job in config.supabase) or "none"
    limits = ", ".join(config.size_limits) or "none"
    messages = [
        f"collector started: {len(config.probes)} probes, Supabase metrics for {envs}, "
        f"database size limit for {limits}, every {config.interval:g} s "
        f"(probes every {config.probe_interval:g} s)"
    ]
    if not any(p.headers for p in config.probes):
        messages.append("no Vercel bypass secret: the Test probe will see Deployment Protection (401)")
    messages += [f"{name} is not a positive integer (bytes); ignored" for name in config.invalid_settings]
    return messages


def main() -> int:
    config = load_config(dict(os.environ))
    stop = threading.Event()
    for sig in (signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, lambda *_: stop.set())
    for message in startup_messages(config):
        log(message)
    failing: dict[str, str] = {}
    next_probe = time.monotonic()
    while not stop.is_set():
        started = time.monotonic()
        probe = started >= next_probe
        if probe:
            next_probe = started + config.probe_interval
        try:
            run_once(config, failing, probe)
        except Exception as error:  # noqa: BLE001 - one bad cycle must not stop the loop
            log(f"cycle failed: {describe(error)}")
        stop.wait(max(1.0, config.interval - (time.monotonic() - started)))
    log("collector stopped")
    return 0


if __name__ == "__main__":
    sys.exit(main())
