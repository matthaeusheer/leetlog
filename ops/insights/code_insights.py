"""LeetLog Code Insights collector (stdlib only): DORA and delivery metrics from GitHub and git into VictoriaMetrics.

One run (leetlog-code-insights.service, every 15 min):
  * reads Production deployments, PRs into `main` (open, closed, merged) and `incident` issues
    through GitHub GraphQL;
  * fetches `main` and the tags into a bare git repo in $STATE_DIRECTORY (for "does this
    Release contain that PR", by git ancestry);
  * computes every `leetlog_code_*` series for a daily grid (UTC midnights over 90 days, plus
    now), trailing 30-day windows included;
  * rewrites that history in VictoriaMetrics (it keeps duplicate samples, so nothing is
    appended twice): a changed history is imported under a new `gen` label, then every other
    generation is deleted; an unchanged one only gets the run-time samples (see write());
  * pushes leetlog_collector_last_success_timestamp{job="code"}.
A failed fetch writes nothing. The token reaches git through GIT_CONFIG_* variables, never
argv, and is never logged.

Pure core first (parsed inputs in, samples out; no I/O), thin runner below it.
Definitions: docs/specs/code-insights-grill.md; decision: docs/adr/0020.
"""

from __future__ import annotations

import base64
import hashlib
import json
import os
import re
import statistics
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone

DAY = timedelta(days=1)
GRID_DAYS = 90
# Label of each written history ("generation"); dashboards read `max without (gen) (...)`.
GENERATION_LABEL = "gen"
WINDOW = timedelta(days=30)
RELEASE_REF = re.compile(r"^v\d")


@dataclass(frozen=True)
class Deployment:
    """A GitHub deployment in environment `production`, with its statuses (state, time)."""

    ref: str
    commit: str
    statuses: tuple[tuple[str, datetime], ...]


@dataclass(frozen=True)
class Incident:
    """A GitHub issue labelled `incident`; closed_at is None while it is open."""

    number: int
    created_at: datetime
    closed_at: datetime | None


@dataclass(frozen=True)
class PullRequest:
    """A merged PR; merge_commit is None when GitHub has none (e.g. a squash elsewhere)."""

    number: int
    author: str
    created_at: datetime
    merged_at: datetime
    merge_commit: str | None
    first_commit_at: datetime


@dataclass(frozen=True)
class UnmergedPullRequest:
    """A PR into `main` that is still open (closed_at None) or was closed without a merge."""

    number: int
    author: str
    created_at: datetime
    closed_at: datetime | None


@dataclass(frozen=True)
class Sample:
    name: str
    labels: tuple[tuple[str, str], ...]
    timestamp_ms: int
    value: float


@dataclass(frozen=True)
class Attempt:
    """A Production deployment with a final result: `at` is its success or failure status time."""

    ref: str
    commit: str
    succeeded: bool
    at: datetime


@dataclass(frozen=True)
class FailedDeployment:
    """A failed attempt, or a successful one with Incidents attributed to it.

    `at` places it in a window (its status time); recovery runs from `failed_at` (the failure
    status, or the first Incident's opening) to `recovered_at` (None while unrecovered)."""

    at: datetime
    failed_at: datetime
    recovered_at: datetime | None


def _ms(moment: datetime) -> int:
    return int(moment.timestamp() * 1000)


def day_starts(now: datetime) -> list[datetime]:
    """UTC midnights of the last GRID_DAYS days, today's included, oldest first."""
    today = now.astimezone(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    return [today - DAY * offset for offset in range(GRID_DAYS - 1, -1, -1)]


def production_attempts(deployments: Iterable[Deployment]) -> list[Attempt]:
    """Production deployments of Release tags with a final result, oldest first."""
    attempts = []
    for deployment in deployments:
        if not RELEASE_REF.match(deployment.ref or ""):
            continue
        times = {state: [t for s, t in deployment.statuses if s == state] for state in ("SUCCESS", "FAILURE", "ERROR")}
        if times["SUCCESS"]:
            attempts.append(Attempt(deployment.ref, deployment.commit, True, min(times["SUCCESS"])))
        elif times["FAILURE"] or times["ERROR"]:
            attempts.append(Attempt(deployment.ref, deployment.commit, False, min(times["FAILURE"] + times["ERROR"])))
    return sorted(attempts, key=lambda a: a.at)


def failed_deployments(attempts: list[Attempt], incidents: Iterable[Incident]) -> list[FailedDeployment]:
    """Failed deployments per the spec: failed attempts, recovered by the next success, and the
    latest success before each Incident was opened, recovered when all its Incidents are closed."""
    successes = [a for a in attempts if a.succeeded]
    result = []
    for attempt in attempts:
        if not attempt.succeeded:
            recovery = next((s.at for s in successes if s.at > attempt.at), None)
            result.append(FailedDeployment(attempt.at, attempt.at, recovery))
    blamed: dict[Attempt, list[Incident]] = {}
    for issue in incidents:
        before = [s for s in successes if s.at < issue.created_at]
        if before:
            blamed.setdefault(before[-1], []).append(issue)
    for attempt, issues in blamed.items():
        closes = [i.closed_at for i in issues]
        recovery = None if None in closes else max(closes)
        result.append(FailedDeployment(attempt.at, min(i.created_at for i in issues), recovery))
    return result


def lead_times(
    attempts: list[Attempt], prs: Iterable[PullRequest], contains: Callable[[str, str], bool]
) -> list[tuple[datetime, float]]:
    """(first deployed at, Lead time in seconds) per PR some successful deployment contains."""
    successes = [a for a in attempts if a.succeeded]
    result = []
    for pr in prs:
        if not pr.merge_commit:
            continue
        deployed = next((s.at for s in successes if contains(s.commit, pr.merge_commit)), None)
        if deployed is not None:
            result.append((deployed, (deployed - pr.first_commit_at).total_seconds()))
    return result


def _median(values: list[float]) -> float | None:
    return statistics.median(values) if values else None


def _daily_counts(name: str, label: str, events: Iterable[tuple[str, datetime]], keys: Iterable[str], now: datetime) -> list[Sample]:
    """One sample per day and key: the events of that UTC day, stamped at its start."""
    days = day_starts(now)
    counts = {(key, day): 0 for key in keys for day in days}
    for key, moment in events:
        day = moment.astimezone(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        if (key, day) in counts:
            counts[(key, day)] += 1
    return [Sample(name, ((label, key),), _ms(day), count) for (key, day), count in counts.items()]


def gauge_times(now: datetime) -> list[datetime]:
    """Where trailing-window gauges are sampled: every grid midnight, plus now (once, if a midnight)."""
    days = day_starts(now)
    return days if now == days[-1] else [*days, now]


def _trailing_gauge(name: str, now: datetime, value: Callable[[datetime, datetime], float | None]) -> list[Sample]:
    """One sample per gauge time t of value(t - WINDOW, t); a None value leaves the sample out."""
    result = []
    for end in gauge_times(now):
        number = value(end - WINDOW, end)
        if number is not None:
            result.append(Sample(name, (), _ms(end), number))
    return result


def _within(moment: datetime, start: datetime, end: datetime) -> bool:
    """The trailing window (start, end]."""
    return start < moment <= end


def dora_samples(
    deployments: Iterable[Deployment],
    prs: Iterable[PullRequest],
    incidents: Iterable[Incident],
    contains: Callable[[str, str], bool],
    now: datetime,
) -> list[Sample]:
    attempts = production_attempts(deployments)
    first_success: dict[str, datetime] = {}
    for attempt in attempts:
        if attempt.succeeded:
            first_success.setdefault(attempt.ref, attempt.at)
    result = _daily_counts(
        "leetlog_code_deployments",
        "result",
        (("success" if a.succeeded else "failure", a.at) for a in attempts),
        ("success", "failure"),
        now,
    )
    result += _trailing_gauge(
        "leetlog_code_releases_deployed_30d",
        now,
        lambda start, end: sum(_within(t, start, end) for t in first_success.values()),
    )
    leads = lead_times(attempts, prs, contains)
    result += _trailing_gauge(
        "leetlog_code_lead_time_seconds_30d",
        now,
        lambda start, end: _median([lead for deployed, lead in leads if _within(deployed, start, end)]),
    )
    failed = failed_deployments(attempts, incidents)
    result += _trailing_gauge(
        "leetlog_code_failed_deployments_30d",
        now,
        lambda start, end: sum(_within(f.at, start, end) for f in failed),
    )

    def failure_ratio(start: datetime, end: datetime) -> float | None:
        total = sum(_within(a.at, start, end) for a in attempts)
        return sum(_within(f.at, start, end) for f in failed) / total if total else None

    result += _trailing_gauge("leetlog_code_change_failure_ratio_30d", now, failure_ratio)
    result += _trailing_gauge(
        "leetlog_code_recovery_time_seconds_30d",
        now,
        lambda start, end: _median(
            [
                (f.recovered_at - f.failed_at).total_seconds()
                for f in failed
                if f.recovered_at is not None and _within(f.recovered_at, start, end)
            ]
        ),
    )
    return result


# GitHub login -> author kind of `leetlog_code_prs_merged{author}`; any other login is "other"
AUTHOR_KINDS = {
    "matthaeusheer": "owner",
    "matthaeusheer-bot": "agent",
    "renovate": "renovate",
    "renovate[bot]": "renovate",
    "app/renovate": "renovate",
}


AUTHORS = ("owner", "agent", "renovate", "other")


def author_kind(login: str) -> str:
    return AUTHOR_KINDS.get(login, "other")


def delivery_samples(prs: Iterable[PullRequest], unmerged: Iterable[UnmergedPullRequest], now: datetime) -> list[Sample]:
    """The Delivery row: merges per day by author kind, merges and cycle time over trailing
    30 days, and the PRs open at each gauge time with the oldest one's age."""
    prs, unmerged = list(prs), list(unmerged)
    result = _daily_counts(
        "leetlog_code_prs_merged",
        "author",
        ((author_kind(pr.author), pr.merged_at) for pr in prs),
        AUTHORS,
        now,
    )
    result += _trailing_gauge(
        "leetlog_code_prs_merged_30d", now, lambda start, end: sum(_within(pr.merged_at, start, end) for pr in prs)
    )
    result += _trailing_gauge(
        "leetlog_code_pr_cycle_time_seconds_30d",
        now,
        lambda start, end: _median(
            [(pr.merged_at - pr.created_at).total_seconds() for pr in prs if _within(pr.merged_at, start, end)]
        ),
    )
    # (opened, merged or closed; None while open) of every PR
    spans = [(pr.created_at, pr.merged_at) for pr in prs] + [(pr.created_at, pr.closed_at) for pr in unmerged]
    for moment in gauge_times(now):
        open_since = [start for start, end in spans if start <= moment and (end is None or end > moment)]
        oldest = (moment - min(open_since)).total_seconds() if open_since else 0
        result.append(Sample("leetlog_code_prs_open", (), _ms(moment), len(open_since)))
        result.append(Sample("leetlog_code_pr_oldest_open_age_seconds", (), _ms(moment), oldest))
    return result


@dataclass(frozen=True)
class Inputs:
    """Everything the core reads. #404 adds its inputs here and its samples below."""

    deployments: list[Deployment] = field(default_factory=list)
    prs: list[PullRequest] = field(default_factory=list)  # merged into `main`
    incidents: list[Incident] = field(default_factory=list)
    # Release commit -> every commit it contains (git ancestry, the commit itself included)
    ancestry: dict[str, frozenset[str]] = field(default_factory=dict)
    # PRs into `main` still open or closed without a merge (Delivery: open PRs)
    unmerged_prs: list[UnmergedPullRequest] = field(default_factory=list)

    def contains(self, deploy_commit: str, merge_commit: str) -> bool:
        return merge_commit in self.ancestry.get(deploy_commit, frozenset())


def code_samples(inputs: Inputs, now: datetime) -> list[Sample]:
    """Every `leetlog_code_*` sample of one run."""
    return [
        *dora_samples(inputs.deployments, inputs.prs, inputs.incidents, inputs.contains, now),
        *delivery_samples(inputs.prs, inputs.unmerged_prs, now),
    ]


def _label_value(value: str) -> str:
    return value.replace("\\", "\\\\").replace("\n", "\\n").replace('"', '\\"')


def _number(value: float) -> str:
    return str(int(value)) if float(value).is_integer() else repr(float(value))


def with_generation(samples: Iterable[Sample], generation: str) -> list[Sample]:
    """The samples with the generation label that tells one write of the history from another."""
    return [Sample(s.name, (*s.labels, (GENERATION_LABEL, generation)), s.timestamp_ms, s.value) for s in samples]


def history_digest(samples: Iterable[Sample], now: datetime) -> str:
    """A fingerprint of everything but the run-time samples: equal digests, equal history."""
    history = [s for s in samples if s.timestamp_ms != _ms(now)]
    return hashlib.sha256(prometheus_text(history).encode()).hexdigest()


def prometheus_text(samples: Iterable[Sample]) -> str:
    """Prometheus exposition lines with millisecond timestamps (VictoriaMetrics' import format)."""
    lines = []
    for sample in samples:
        labels = ",".join(f'{key}="{_label_value(value)}"' for key, value in sample.labels)
        name = f"{sample.name}{{{labels}}}" if labels else sample.name
        lines.append(f"{name} {_number(sample.value)} {sample.timestamp_ms}\n")
    return "".join(lines)


# --- GitHub's GraphQL nodes -> core inputs (pure) ---


def _time(text: str) -> datetime:
    return datetime.fromisoformat(text.replace("Z", "+00:00")).astimezone(timezone.utc)


def parse_deployment(node: dict) -> Deployment:
    return Deployment(
        ref=(node.get("ref") or {}).get("name", ""),
        commit=node["commitOid"],
        statuses=tuple((s["state"], _time(s["createdAt"])) for s in node["statuses"]["nodes"]),
    )


def parse_pull_request(node: dict) -> PullRequest:
    commits = node["commits"]["nodes"]
    created = _time(node["createdAt"])
    return PullRequest(
        number=node["number"],
        author=(node.get("author") or {}).get("login", ""),
        created_at=created,
        merged_at=_time(node["mergedAt"]),
        merge_commit=(node.get("mergeCommit") or {}).get("oid"),
        first_commit_at=_time(commits[0]["commit"]["authoredDate"]) if commits else created,
    )


def parse_unmerged_pull_request(node: dict) -> UnmergedPullRequest:
    return UnmergedPullRequest(
        number=node["number"],
        author=(node.get("author") or {}).get("login", ""),
        created_at=_time(node["createdAt"]),
        closed_at=_time(node["closedAt"]) if node.get("closedAt") else None,
    )


def parse_incident(node: dict) -> Incident:
    return Incident(
        number=node["number"],
        created_at=_time(node["createdAt"]),
        closed_at=_time(node["closedAt"]) if node.get("closedAt") else None,
    )


# --- Runner (I/O) ---

OWNER, REPO = "matthaeusheer", "leetlog"
USER_AGENT = "leetlog-code-insights"
METRIC_PREFIX = "leetlog_code_"
GIT_TIMEOUT = 300

DEPLOYMENTS_QUERY = """
query($owner: String!, $repo: String!, $after: String) {
  repository(owner: $owner, name: $repo) {
    page: deployments(environments: ["production"], first: 100, after: $after,
                      orderBy: {field: CREATED_AT, direction: ASC}) {
      pageInfo { hasNextPage endCursor }
      nodes { ref { name } commitOid statuses(first: 20) { nodes { state createdAt } } }
    }
  }
}"""

PULL_REQUESTS_QUERY = """
query($owner: String!, $repo: String!, $after: String) {
  repository(owner: $owner, name: $repo) {
    page: pullRequests(baseRefName: "main", states: [OPEN, CLOSED, MERGED], first: 100, after: $after,
                       orderBy: {field: CREATED_AT, direction: ASC}) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number createdAt mergedAt closedAt author { login } mergeCommit { oid }
        commits(first: 1) { nodes { commit { authoredDate } } }
      }
    }
  }
}"""

INCIDENTS_QUERY = """
query($owner: String!, $repo: String!, $after: String) {
  repository(owner: $owner, name: $repo) {
    page: issues(labels: ["incident"], first: 100, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes { number createdAt closedAt }
    }
  }
}"""


class FetchError(Exception):
    """A secret-free reason a fetch failed (safe to log)."""


class ConfigError(Exception):
    """A missing or invalid setting, named without its value (safe to log)."""


@dataclass(frozen=True)
class Config:
    token: str
    victoriametrics: str
    state_dir: str
    graphql_url: str = "https://api.github.com/graphql"
    repo_url: str = f"https://github.com/{OWNER}/{REPO}.git"
    timeout: float = 30.0


def load_config(env: dict[str, str]) -> Config:
    """The runner's settings from environment variables (pure; no I/O)."""
    token = env.get("INSIGHTS_GITHUB_TOKEN", "").strip()
    if not token:
        raise ConfigError("INSIGHTS_GITHUB_TOKEN is not set")
    return Config(
        token=token,
        victoriametrics=env.get("INSIGHTS_VICTORIAMETRICS_URL", "http://127.0.0.1:8428").rstrip("/"),
        # systemd's StateDirectory= sets STATE_DIRECTORY (colon-separated when there are several)
        state_dir=env.get("STATE_DIRECTORY", "").split(":")[0] or "/var/lib/leetlog-code-insights",
    )


def _post(url: str, body: bytes, headers: dict[str, str], timeout: float) -> bytes:
    request = urllib.request.Request(url, data=body, method="POST", headers={"User-Agent": USER_AGENT, **headers})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return response.read()


def graphql_nodes(config: Config, query: str) -> list[dict]:
    """Every node of the query's `page` connection, following its cursor."""
    nodes: list[dict] = []
    after = None
    while True:
        body = json.dumps({"query": query, "variables": {"owner": OWNER, "repo": REPO, "after": after}})
        reply = json.loads(
            _post(
                config.graphql_url,
                body.encode(),
                {"Authorization": f"bearer {config.token}", "Content-Type": "application/json"},
                config.timeout,
            )
        )
        if reply.get("errors") or not reply.get("data"):
            kinds = sorted({str(e.get("type", "unknown")) for e in reply.get("errors") or [{}]})
            raise FetchError(f"GitHub GraphQL error ({', '.join(kinds)})")
        page = reply["data"]["repository"]["page"]
        nodes += page["nodes"]
        if not page["pageInfo"]["hasNextPage"]:
            return nodes
        after = page["pageInfo"]["endCursor"]


def git_env(token: str) -> dict[str, str]:
    """git's environment: no user or system config, no prompts, the token as an HTTP header."""
    basic = base64.b64encode(f"x-access-token:{token}".encode()).decode()
    return {
        "PATH": os.environ.get("PATH", "/usr/bin:/bin"),
        "HOME": "/nonexistent",
        "GIT_CONFIG_NOSYSTEM": "1",
        "GIT_CONFIG_GLOBAL": "/dev/null",
        "GIT_TERMINAL_PROMPT": "0",
        "GIT_CONFIG_COUNT": "1",
        "GIT_CONFIG_KEY_0": "http.extraHeader",
        "GIT_CONFIG_VALUE_0": f"Authorization: Basic {basic}",
    }


def _git(env: dict[str, str], *args: str) -> str:
    command = args[2] if args[0] == "-C" else args[0]  # for the log line: "fetch", "rev-list" ...
    try:
        done = subprocess.run(["git", *args], env=env, capture_output=True, text=True, timeout=GIT_TIMEOUT, check=True)
    except subprocess.CalledProcessError as error:  # its stderr may name the URL: not logged
        raise FetchError(f"git {command} failed (exit {error.returncode})") from None
    except subprocess.TimeoutExpired:
        raise FetchError(f"git {command} timed out") from None
    return done.stdout


def sync_mirror(config: Config) -> str:
    """A bare repo in the state directory with `main` and every tag, fetched fresh."""
    path = os.path.join(config.state_dir, "leetlog.git")
    env = git_env(config.token)
    if not os.path.isdir(path):
        _git(env, "init", "--quiet", "--bare", path)
    refspecs = ("+refs/heads/main:refs/heads/main", "+refs/tags/*:refs/tags/*")
    _git(env, "-C", path, "fetch", "--quiet", "--prune", "--no-tags", config.repo_url, *refspecs)
    return path


def ancestry(config: Config, mirror: str, commits: Iterable[str]) -> dict[str, frozenset[str]]:
    """Each commit -> the commits it contains (itself included). A commit the mirror lacks
    (not on `main` or a tag any more) contains nothing; any other git failure raises."""
    env = git_env(config.token)
    result = {}
    for commit in set(commits):
        known = subprocess.run(
            ["git", "-C", mirror, "cat-file", "-e", f"{commit}^{{commit}}"], env=env, capture_output=True, timeout=GIT_TIMEOUT
        )
        result[commit] = frozenset(_git(env, "-C", mirror, "rev-list", commit, "--").split()) if known.returncode == 0 else frozenset()
    return result


def fetch_inputs(config: Config) -> Inputs:
    deployments = [parse_deployment(n) for n in graphql_nodes(config, DEPLOYMENTS_QUERY)]
    pull_requests = graphql_nodes(config, PULL_REQUESTS_QUERY)
    prs = [parse_pull_request(n) for n in pull_requests if n.get("mergedAt")]
    unmerged = [parse_unmerged_pull_request(n) for n in pull_requests if not n.get("mergedAt")]
    incidents = [parse_incident(n) for n in graphql_nodes(config, INCIDENTS_QUERY)]
    mirror = sync_mirror(config)
    released = [a.commit for a in production_attempts(deployments) if a.succeeded]
    return Inputs(deployments, prs, incidents, ancestry(config, mirror, released), unmerged_prs=unmerged)


def _read_state(path: str) -> dict:
    try:
        with open(path) as handle:
            state = json.load(handle)
        return state if isinstance(state, dict) else {}
    except (OSError, ValueError):
        return {}


def _write_state(path: str, state: dict) -> None:
    with open(path + ".new", "w") as handle:
        json.dump(state, handle)
    os.replace(path + ".new", path)


def write(config: Config, samples: list[Sample], now: datetime) -> str:
    """Rewrite the `leetlog_code_*` history in VictoriaMetrics, then record the success.

    VictoriaMetrics keeps duplicate samples, and series deleted and then imported again lose
    samples later (seen with v1.156), so each changed history is imported under a new `gen`
    label and every other generation is deleted afterwards; no series is ever re-imported.
    An unchanged history only gets the run-time samples appended to its generation.
    Returns what it did, for the log."""
    vm = config.victoriametrics
    text = {"Content-Type": "text/plain"}
    state_path = os.path.join(config.state_dir, "generation.json")
    state = _read_state(state_path)
    digest = history_digest(samples, now)
    if state.get("digest") == digest and state.get("generation"):
        generation = str(state["generation"])
        latest = [s for s in samples if s.timestamp_ms == _ms(now)]
        _post(f"{vm}/api/v1/import/prometheus", prometheus_text(with_generation(latest, generation)).encode(), text, config.timeout)
        done = f"appended {len(latest)} samples to generation {generation}"
    else:
        generation = str(_ms(now))
        _post(f"{vm}/api/v1/import/prometheus", prometheus_text(with_generation(samples, generation)).encode(), text, config.timeout)
        # series imported seconds ago (a quick re-run) are not searchable yet: flush them first
        _post(f"{vm}/internal/force_flush", b"", {}, config.timeout)
        others = f'{{__name__=~"{METRIC_PREFIX}.*",{GENERATION_LABEL}!="{generation}"}}'
        form = urllib.parse.urlencode({"match[]": others}).encode()
        _post(f"{vm}/api/v1/admin/tsdb/delete_series", form, {"Content-Type": "application/x-www-form-urlencoded"}, config.timeout)
        _write_state(state_path, {"generation": generation, "digest": digest})
        done = f"new generation {generation} with {len(samples)} samples"
    success = f'leetlog_collector_last_success_timestamp{{job="code"}} {now.timestamp():.3f}\n'
    _post(f"{vm}/api/v1/import/prometheus", success.encode(), text, config.timeout)
    return done


def describe(error: BaseException) -> str:
    """A short, secret-free description of an error (never a URL, header or body)."""
    if isinstance(error, FetchError):
        return str(error)
    if isinstance(error, urllib.error.HTTPError):
        return f"HTTP {error.code}"
    if isinstance(error, urllib.error.URLError):
        return f"connection failed ({type(error.reason).__name__})"
    return type(error).__name__


def log(message: str) -> None:
    print(message, flush=True)


def run(config: Config, now: datetime | None = None) -> int:
    """One collection: 0 on success, 1 when it failed (a failed fetch writes nothing)."""
    now = now or datetime.now(timezone.utc)
    try:
        inputs = fetch_inputs(config)
    except Exception as error:  # noqa: BLE001 - one short line, then exit non-zero
        log(f"fetch failed, nothing written: {describe(error)}")
        return 1
    samples = code_samples(inputs, now)
    try:
        done = write(config, samples, now)
    except Exception as error:  # noqa: BLE001
        log(f"write to VictoriaMetrics failed: {describe(error)}")
        return 1
    log(
        f"{done} (from {len(inputs.deployments)} deployments, "
        f"{len(inputs.prs)} merged and {len(inputs.unmerged_prs)} other PRs, {len(inputs.incidents)} incidents)"
    )
    return 0


def main() -> int:
    try:
        config = load_config(dict(os.environ))
    except ConfigError as error:
        log(str(error))
        return 2
    started = time.monotonic()
    code = run(config)
    if code == 0:
        log(f"done in {time.monotonic() - started:.1f} s")
    return code


if __name__ == "__main__":
    sys.exit(main())
