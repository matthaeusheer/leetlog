"""LeetLog Insights collector (stdlib only): probes and Supabase metrics into VictoriaMetrics.

Every INSIGHTS_INTERVAL_SECONDS (default 60) it
  * probes GET <app>/login on Test (with the Vercel protection bypass header) and
    Production, and pushes leetlog_probe_up / _status_code / _duration_seconds;
  * pulls each configured Supabase project's Prometheus metrics endpoint
    (Test always; Production only when its URL and secret key are configured) and
    pushes them with an env label;
  * pushes leetlog_collector_last_success_timestamp{job,env} for every job that worked.

Runs as the systemd unit leetlog-insights-collector.service; its settings come from
/etc/leetlog-insights/collector.env (see ops/insights/README.md). Secret values and
URLs are never logged: errors are one short line naming the job and the error kind.
"""

from __future__ import annotations

import base64
import gzip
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
DEFAULT_APPS = {
    "test": "https://leetlog-test.vercel.app",
    "prod": "https://leetlog-prod.vercel.app",
}
PROBE_TARGETS = {"login": "/login"}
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


def load_config(env: dict[str, str]) -> Config:
    """Read the collector's settings from environment variables (pure; no I/O)."""
    bypass = env.get("INSIGHTS_VERCEL_BYPASS_SECRET", "")
    probes = []
    for name, default in DEFAULT_APPS.items():
        base = env.get(f"INSIGHTS_{name.upper()}_APP_URL", default).rstrip("/")
        # Only Test sits behind Deployment Protection; Production's pages are public.
        headers = {BYPASS_HEADER: bypass} if name == "test" and bypass else {}
        for target, path in PROBE_TARGETS.items():
            probes.append(Probe(name, target, base + path, headers))
    supabase = []
    for name in DEFAULT_APPS:
        url = env.get(f"INSIGHTS_{name.upper()}_SUPABASE_URL", "").rstrip("/")
        key = env.get(f"INSIGHTS_{name.upper()}_SUPABASE_SECRET_KEY", "")
        if url and key:
            supabase.append(SupabaseJob(name, url, key))
    return Config(
        probes=probes,
        supabase=supabase,
        victoriametrics=env.get("INSIGHTS_VICTORIAMETRICS_URL", "http://127.0.0.1:8428").rstrip("/"),
        interval=float(env.get("INSIGHTS_INTERVAL_SECONDS", "60")),
        timeout=float(env.get("INSIGHTS_TIMEOUT_SECONDS", "10")),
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


def success_line(job: str, env: str, timestamp: float) -> str:
    return f"leetlog_collector_last_success_timestamp{_labels(job=job, env=env)} {timestamp:.3f}\n"


def filter_metrics(text: str) -> tuple[str, int]:
    """Drop comments, blank lines and exporter self-metrics; return (text, sample count)."""
    kept = [
        line
        for line in text.splitlines()
        if line and not line.startswith("#") and not line.startswith(DROP_PREFIXES)
    ]
    return ("\n".join(kept) + "\n" if kept else ""), len(kept)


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
    except (OSError, ValueError):
        status = 0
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


def run_once(config: Config, failing: set[str]) -> None:
    """One collection cycle. `failing` tracks failed jobs so recoveries are logged once."""

    def report(job: str, error: BaseException | None) -> None:
        if error is None:
            if job in failing:
                failing.discard(job)
                log(f"{job}: ok again")
        else:
            failing.add(job)
            log(f"{job}: {describe(error)}")

    lines = []
    for probe in config.probes:
        result = run_probe(probe, config.timeout)
        lines.append(probe_lines(result))
        lines.append(success_line("probe", probe.env, time.time()))
        job = f"probe {probe.env}/{probe.target}"
        if result.up:
            report(job, None)
        elif job not in failing:
            failing.add(job)
            log(f"{job}: down (status {result.status_code})")
    try:
        push(import_url(config.victoriametrics), "".join(lines), config.timeout)
        report("push probes", None)
    except Exception as error:  # noqa: BLE001 - log and carry on
        report("push probes", error)

    for job in config.supabase:
        name = f"supabase {job.env}"
        try:
            text, _ = filter_metrics(fetch_supabase(job, config.timeout))
            push(import_url(config.victoriametrics, job.env), text, config.timeout)
            push(
                import_url(config.victoriametrics),
                success_line("supabase", job.env, time.time()),
                config.timeout,
            )
            report(name, None)
        except Exception as error:  # noqa: BLE001 - log and carry on
            report(name, error)


def main() -> int:
    config = load_config(dict(os.environ))
    stop = threading.Event()
    for sig in (signal.SIGTERM, signal.SIGINT):
        signal.signal(sig, lambda *_: stop.set())
    envs = ", ".join(job.env for job in config.supabase) or "none"
    log(
        f"collector started: {len(config.probes)} probes, Supabase metrics for {envs}, "
        f"every {config.interval:g} s"
    )
    if not any(p.headers for p in config.probes):
        log("no Vercel bypass secret: the Test probe will see Deployment Protection (401)")
    failing: set[str] = set()
    while not stop.is_set():
        started = time.monotonic()
        run_once(config, failing)
        stop.wait(max(1.0, config.interval - (time.monotonic() - started)))
    log("collector stopped")
    return 0


if __name__ == "__main__":
    sys.exit(main())
