"""The Code Insights core against the spec's definitions (docs/specs/code-insights-grill.md).

Fixtures are tiny hand-made histories; expected values are worked out by hand.
"""

import base64
import contextlib
import http.server
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import threading
import unittest
import urllib.parse
from datetime import datetime, timezone

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import code_insights as ci  # noqa: E402


def at(text):
    return datetime.fromisoformat(text).replace(tzinfo=timezone.utc)


def ms(text):
    return int(at(text).timestamp() * 1000)


NOW = at("2026-12-05T10:00:00")


def deploy(ref, commit, *statuses):
    """A Production deployment with (state, time) statuses, newest first as GitHub lists them."""
    return ci.Deployment(ref=ref, commit=commit, statuses=tuple((s, at(t)) for s, t in statuses))


def samples(deployments=(), prs=(), incidents=(), contains=lambda deploy, merge: False, now=NOW):
    return ci.dora_samples(deployments, prs, incidents, contains, now)


def series(emitted, name, **labels):
    """{timestamp_ms: value} of one series."""
    return {s.timestamp_ms: s.value for s in emitted if s.name == name and dict(s.labels) == labels}


def at_now(emitted, name):
    """The series' sample at run time (None when absent)."""
    return series(emitted, name).get(ms("2026-12-05T10:00:00"))


class DeploymentsPerDayTest(unittest.TestCase):
    def test_counts_attempts_per_utc_day_by_result(self):
        result = samples(
            [
                deploy("v1.0.0", "a", ("FAILURE", "2026-12-01T12:00:00"), ("IN_PROGRESS", "2026-12-01T11:59:00")),
                deploy("v1.0.0", "a", ("SUCCESS", "2026-12-01T15:00:00")),
                deploy("v1.0.1", "b", ("SUCCESS", "2026-12-01T23:59:59")),
                deploy("v1.0.2", "c", ("SUCCESS", "2026-12-02T00:00:00")),
            ]
        )
        success = series(result, "leetlog_code_deployments", result="success")
        failure = series(result, "leetlog_code_deployments", result="failure")
        self.assertEqual(success[ms("2026-12-01T00:00:00")], 2)
        self.assertEqual(success[ms("2026-12-02T00:00:00")], 1)
        self.assertEqual(failure[ms("2026-12-01T00:00:00")], 1)
        self.assertEqual(failure[ms("2026-12-02T00:00:00")], 0)

    def test_grid_is_90_utc_days_ending_today(self):
        success = series(samples(), "leetlog_code_deployments", result="success")
        self.assertEqual(len(success), 90)
        self.assertEqual(min(success), ms("2026-09-07T00:00:00"))
        self.assertEqual(max(success), ms("2026-12-05T00:00:00"))
        self.assertEqual(set(success.values()), {0})


    def test_ignores_main_ref_deployments_and_attempts_without_a_final_result(self):
        result = samples(
            [
                deploy("main", "m", ("SUCCESS", "2026-12-01T03:00:00")),  # Nightly Export / Demo Reset
                deploy("v1.0.0", "a", ("IN_PROGRESS", "2026-12-01T12:00:00")),
                deploy("v1.0.0", "a", ("INACTIVE", "2026-12-01T13:00:00")),
                deploy("release-x", "x", ("SUCCESS", "2026-12-01T14:00:00")),
            ]
        )
        for kind in ("success", "failure"):
            self.assertEqual(set(series(result, "leetlog_code_deployments", result=kind).values()), {0}, kind)

    def test_a_success_later_marked_inactive_still_counts_at_its_success_time(self):
        result = samples(
            [deploy("v1.0.0", "a", ("INACTIVE", "2026-12-03T09:00:00"), ("SUCCESS", "2026-12-01T15:00:00"))]
        )
        success = series(result, "leetlog_code_deployments", result="success")
        self.assertEqual(success[ms("2026-12-01T00:00:00")], 1)
        self.assertEqual(sum(success.values()), 1)


    def test_a_run_at_midnight_samples_each_gauge_once_there(self):
        midnight = at("2026-12-05T00:00:00")
        releases = [s.timestamp_ms for s in samples(now=midnight) if s.name == "leetlog_code_releases_deployed_30d"]
        self.assertEqual(len(releases), len(set(releases)))
        self.assertEqual(len(releases), 90)


class ReleasesDeployedTest(unittest.TestCase):
    def test_counts_each_release_once_at_its_first_success_over_trailing_30_days(self):
        result = samples(
            [
                deploy("v1.0.0", "a", ("FAILURE", "2026-11-01T12:00:00")),
                deploy("v1.0.0", "a", ("SUCCESS", "2026-11-01T15:00:00")),
                deploy("v1.0.0", "a", ("SUCCESS", "2026-11-10T15:00:00")),  # re-run of the same Release
                deploy("v1.0.1", "b", ("SUCCESS", "2026-12-04T15:00:00")),
                deploy("v1.0.2", "c", ("FAILURE", "2026-12-05T08:00:00")),  # never succeeded
            ]
        )
        releases = series(result, "leetlog_code_releases_deployed_30d")
        self.assertEqual(at_now(result, "leetlog_code_releases_deployed_30d"), 1)  # v1.0.0 left the window
        self.assertEqual(releases[ms("2026-12-01T00:00:00")], 1)  # (Nov 1, Dec 1]: v1.0.0
        self.assertEqual(releases[ms("2026-11-01T00:00:00")], 0)  # before v1.0.0's first success
        self.assertEqual(releases[ms("2026-11-30T00:00:00")], 1)
        self.assertEqual(len(releases), 91)  # 90 midnights plus now


def incident(number, created, closed=None):
    return ci.Incident(number=number, created_at=at(created), closed_at=at(closed) if closed else None)


class ChangeFailureRateTest(unittest.TestCase):
    def test_failed_attempts_over_all_attempts_in_the_window(self):
        result = samples(
            [
                deploy("v1.0.0", "a", ("FAILURE", "2026-12-01T12:00:00")),
                deploy("v1.0.0", "a", ("SUCCESS", "2026-12-01T15:00:00")),
                deploy("v1.0.1", "b", ("SUCCESS", "2026-12-03T15:00:00")),
                deploy("v0.9.0", "z", ("FAILURE", "2026-10-01T15:00:00")),  # outside the window at now
            ]
        )
        self.assertEqual(at_now(result, "leetlog_code_failed_deployments_30d"), 1)
        self.assertAlmostEqual(at_now(result, "leetlog_code_change_failure_ratio_30d"), 1 / 3)

    def test_ratio_is_absent_without_deployments_but_failures_read_zero(self):
        result = samples([deploy("v0.9.0", "z", ("FAILURE", "2026-10-01T15:00:00"))])
        self.assertIsNone(at_now(result, "leetlog_code_change_failure_ratio_30d"))
        self.assertEqual(at_now(result, "leetlog_code_failed_deployments_30d"), 0)
        ratio = series(result, "leetlog_code_change_failure_ratio_30d")
        self.assertEqual(ratio[ms("2026-10-02T00:00:00")], 1)
        self.assertNotIn(ms("2026-09-30T00:00:00"), ratio)

    def test_an_incident_fails_the_latest_successful_deployment_before_it_was_opened(self):
        result = samples(
            [
                deploy("v1.0.0", "a", ("SUCCESS", "2026-12-01T15:00:00")),
                deploy("v1.0.1", "b", ("FAILURE", "2026-12-02T08:00:00")),
                deploy("v1.0.1", "b", ("SUCCESS", "2026-12-03T15:00:00")),
            ],
            incidents=[
                incident(7, "2026-12-02T10:00:00", "2026-12-02T12:00:00"),  # -> v1.0.0
                incident(8, "2026-12-02T11:00:00"),  # also v1.0.0: one Failed deployment
                incident(9, "2026-11-01T00:00:00"),  # before any deployment: nothing to blame
            ],
        )
        self.assertEqual(at_now(result, "leetlog_code_failed_deployments_30d"), 2)  # v1.0.0 and v1.0.1's failure
        self.assertAlmostEqual(at_now(result, "leetlog_code_change_failure_ratio_30d"), 2 / 3)


class RecoveryTimeTest(unittest.TestCase):
    def test_a_failed_attempt_recovers_at_the_next_successful_deployment(self):
        result = samples(
            [
                deploy("v1.0.0", "a", ("FAILURE", "2026-12-01T12:00:00")),
                deploy("v1.0.0", "a", ("SUCCESS", "2026-12-01T15:00:00")),
            ]
        )
        recovery = series(result, "leetlog_code_recovery_time_seconds_30d")
        self.assertEqual(at_now(result, "leetlog_code_recovery_time_seconds_30d"), 3 * 3600)
        self.assertNotIn(ms("2026-12-01T00:00:00"), recovery)  # not recovered yet at that time
        self.assertEqual(recovery[ms("2026-12-02T00:00:00")], 3 * 3600)

    def test_an_incident_recovers_when_its_issue_is_closed_and_the_median_is_taken(self):
        result = samples(
            [
                deploy("v1.0.0", "a", ("SUCCESS", "2026-12-01T15:00:00")),
                deploy("v1.0.1", "b", ("FAILURE", "2026-12-03T08:00:00")),
                deploy("v1.0.1", "b", ("SUCCESS", "2026-12-03T09:00:00")),
            ],
            incidents=[incident(7, "2026-12-02T10:00:00", "2026-12-02T12:00:00")],
        )
        # the Incident: opened -> closed, 2 h; the failed attempt: 1 h; median 1.5 h
        self.assertEqual(at_now(result, "leetlog_code_recovery_time_seconds_30d"), 1.5 * 3600)

    def test_open_incidents_and_failures_without_a_later_success_are_unrecovered(self):
        result = samples(
            [
                deploy("v1.0.0", "a", ("SUCCESS", "2026-12-01T15:00:00")),
                deploy("v1.0.1", "b", ("FAILURE", "2026-12-03T08:00:00")),
            ],
            incidents=[
                incident(7, "2026-12-02T10:00:00", "2026-12-02T12:00:00"),
                incident(8, "2026-12-02T11:00:00"),  # same deployment, still open
            ],
        )
        self.assertIsNone(at_now(result, "leetlog_code_recovery_time_seconds_30d"))
        self.assertEqual(series(result, "leetlog_code_recovery_time_seconds_30d"), {})
        self.assertEqual(at_now(result, "leetlog_code_failed_deployments_30d"), 2)


def pr(number, first_commit, merge_commit, merged="2026-11-30T00:00:00"):
    return ci.PullRequest(
        number=number,
        author="matthaeusheer-bot",
        created_at=at(first_commit),
        merged_at=at(merged),
        merge_commit=merge_commit,
        first_commit_at=at(first_commit),
    )


class LeadTimeTest(unittest.TestCase):
    # git ancestry: the Release commit -> the merge commits it contains
    HISTORY = {"r1": {"m1"}, "r2": {"m1", "m2", "m3"}}

    @staticmethod
    def contains(deploy_commit, merge_commit):
        return merge_commit in LeadTimeTest.HISTORY.get(deploy_commit, set())

    def test_median_from_first_commit_to_the_first_successful_deployment_containing_the_merge(self):
        result = samples(
            [
                deploy("v1.0.0", "r1", ("SUCCESS", "2026-12-01T12:00:00")),
                deploy("v1.0.1", "r2", ("FAILURE", "2026-12-02T09:00:00")),  # failures deliver nothing
                deploy("v1.0.1", "r2", ("SUCCESS", "2026-12-02T12:00:00")),
                deploy("v1.0.1", "r2", ("SUCCESS", "2026-12-04T12:00:00")),  # re-run: not first
            ],
            prs=[
                pr(1, "2026-12-01T10:00:00", "m1"),  # v1.0.0: 2 h (not again with v1.0.1)
                pr(2, "2026-12-01T12:00:00", "m2"),  # v1.0.1: 24 h
                pr(3, "2026-12-02T08:00:00", "m3"),  # v1.0.1: 4 h
                pr(4, "2026-12-02T08:00:00", "m4"),  # never deployed
            ],
            contains=self.contains,
        )
        lead = series(result, "leetlog_code_lead_time_seconds_30d")
        self.assertEqual(at_now(result, "leetlog_code_lead_time_seconds_30d"), 4 * 3600)  # of 2, 24, 4 h
        self.assertEqual(lead[ms("2026-12-02T00:00:00")], 2 * 3600)  # only PR 1 deployed by then
        self.assertNotIn(ms("2026-12-01T00:00:00"), lead)  # nothing deployed yet: absent

    def test_prs_without_a_merge_commit_are_skipped(self):
        result = samples(
            [deploy("v1.0.0", "r1", ("SUCCESS", "2026-12-01T12:00:00"))],
            prs=[pr(1, "2026-12-01T10:00:00", None)],
            contains=lambda deploy, merge: True,
        )
        self.assertIsNone(at_now(result, "leetlog_code_lead_time_seconds_30d"))


def merged(number, author, created, merged_at):
    return ci.PullRequest(
        number=number,
        author=author,
        created_at=at(created),
        merged_at=at(merged_at),
        merge_commit=f"m{number}",
        first_commit_at=at(created),
    )


def unmerged(number, created, closed=None, author="matthaeusheer"):
    return ci.UnmergedPullRequest(number=number, author=author, created_at=at(created), closed_at=at(closed) if closed else None)


def delivery(prs=(), unmerged_prs=(), now=NOW):
    return ci.code_samples(ci.Inputs(prs=list(prs), unmerged_prs=list(unmerged_prs)), now)


class PrsMergedTest(unittest.TestCase):
    def test_counts_merges_per_utc_day_by_author_kind(self):
        result = delivery(
            [
                merged(1, "matthaeusheer", "2026-12-01T08:00:00", "2026-12-01T09:00:00"),
                merged(2, "matthaeusheer-bot", "2026-12-01T08:00:00", "2026-12-01T23:59:59"),
                merged(3, "matthaeusheer-bot", "2026-11-30T08:00:00", "2026-12-02T00:00:00"),
                merged(4, "renovate", "2026-12-01T08:00:00", "2026-12-01T10:00:00"),
                merged(5, "renovate[bot]", "2026-12-01T08:00:00", "2026-12-01T11:00:00"),
                merged(6, "app/renovate", "2026-12-01T08:00:00", "2026-12-01T12:00:00"),
                merged(7, "dependabot", "2026-12-01T08:00:00", "2026-12-01T13:00:00"),
                merged(8, "", "2026-12-01T08:00:00", "2026-12-01T14:00:00"),  # deleted account
            ]
        )
        day1, day2 = ms("2026-12-01T00:00:00"), ms("2026-12-02T00:00:00")
        expected = {"owner": (1, 0), "agent": (1, 1), "renovate": (3, 0), "other": (2, 0)}
        for kind, (first, second) in expected.items():
            merges = series(result, "leetlog_code_prs_merged", author=kind)
            self.assertEqual((merges[day1], merges[day2]), (first, second), kind)
            self.assertEqual(len(merges), 90, kind)

    def test_closed_unmerged_and_open_prs_are_not_merges(self):
        result = delivery(unmerged_prs=[unmerged(1, "2026-12-01T08:00:00", "2026-12-01T09:00:00"), unmerged(2, "2026-12-01T08:00:00")])
        for kind in ("owner", "agent", "renovate", "other"):
            self.assertEqual(set(series(result, "leetlog_code_prs_merged", author=kind).values()), {0}, kind)
        self.assertEqual(at_now(result, "leetlog_code_prs_merged_30d"), 0)

    def test_merges_over_the_trailing_30_days(self):
        result = delivery(
            [
                merged(1, "matthaeusheer", "2026-11-01T08:00:00", "2026-11-05T10:00:00"),  # left the window by now
                merged(2, "matthaeusheer", "2026-11-01T08:00:00", "2026-11-05T10:00:01"),  # (Nov 5 10:00, Dec 5 10:00]
                merged(3, "renovate", "2026-12-05T09:00:00", "2026-12-05T10:00:00"),
            ]
        )
        merges = series(result, "leetlog_code_prs_merged_30d")
        self.assertEqual(at_now(result, "leetlog_code_prs_merged_30d"), 2)
        self.assertEqual(merges[ms("2026-12-05T00:00:00")], 2)  # PRs 1 and 2, not yet 3
        self.assertEqual(merges[ms("2026-11-05T00:00:00")], 0)
        self.assertEqual(len(merges), 91)


class PrCycleTimeTest(unittest.TestCase):
    def test_median_opened_to_merged_of_the_prs_merged_in_the_window(self):
        result = delivery(
            [
                merged(1, "matthaeusheer", "2026-12-01T08:00:00", "2026-12-01T09:00:00"),  # 1 h
                merged(2, "matthaeusheer-bot", "2026-12-01T08:00:00", "2026-12-01T11:00:00"),  # 3 h
                merged(3, "renovate", "2026-11-25T08:00:00", "2026-12-03T08:00:00"),  # 8 d
                merged(4, "renovate", "2026-10-01T08:00:00", "2026-10-02T08:00:00"),  # outside the window at now
            ],
            [unmerged(5, "2026-11-01T08:00:00", "2026-12-02T08:00:00")],  # closed unmerged: no cycle
        )
        cycle = series(result, "leetlog_code_pr_cycle_time_seconds_30d")
        self.assertEqual(at_now(result, "leetlog_code_pr_cycle_time_seconds_30d"), 3 * 3600)
        self.assertEqual(cycle[ms("2026-12-02T00:00:00")], 2 * 3600)  # median of 1 h and 3 h
        self.assertEqual(cycle[ms("2026-10-03T00:00:00")], 86400)

    def test_absent_when_nothing_was_merged_in_the_window(self):
        result = delivery([merged(1, "matthaeusheer", "2026-10-01T08:00:00", "2026-10-02T08:00:00")])
        cycle = series(result, "leetlog_code_pr_cycle_time_seconds_30d")
        self.assertIsNone(at_now(result, "leetlog_code_pr_cycle_time_seconds_30d"))
        self.assertNotIn(ms("2026-10-02T00:00:00"), cycle)  # merged after that midnight
        self.assertIn(ms("2026-10-03T00:00:00"), cycle)
        self.assertNotIn(ms("2026-11-02T00:00:00"), cycle)  # (Oct 3, Nov 2]: left again


class OpenPrsTest(unittest.TestCase):
    def test_open_at_t_means_created_by_t_and_not_merged_or_closed_by_t(self):
        result = delivery(
            [merged(1, "matthaeusheer-bot", "2026-12-01T08:00:00", "2026-12-03T08:00:00")],
            [
                unmerged(2, "2026-12-02T00:00:00", "2026-12-04T00:00:00"),  # closed unmerged
                unmerged(3, "2026-11-20T12:00:00"),  # still open
                unmerged(4, "2026-12-05T09:00:00"),  # still open, opened this morning
            ],
        )
        open_prs = series(result, "leetlog_code_prs_open")
        oldest = series(result, "leetlog_code_pr_oldest_open_age_seconds")
        self.assertEqual(open_prs[ms("2026-11-20T00:00:00")], 0)
        self.assertEqual(open_prs[ms("2026-11-21T00:00:00")], 1)  # PR 3
        self.assertEqual(open_prs[ms("2026-12-02T00:00:00")], 3)  # PRs 1, 3 and 2 (created at that instant)
        self.assertEqual(open_prs[ms("2026-12-04T00:00:00")], 1)  # 1 merged, 2 closed by then
        self.assertEqual(at_now(result, "leetlog_code_prs_open"), 2)  # PRs 3 and 4
        self.assertEqual(oldest[ms("2026-11-21T00:00:00")], 12 * 3600)
        self.assertEqual(at_now(result, "leetlog_code_pr_oldest_open_age_seconds"), (14 * 86400) + 22 * 3600)
        self.assertEqual(len(open_prs), 91)

    def test_no_open_prs_read_zero_with_an_oldest_age_of_zero(self):
        result = delivery([merged(1, "matthaeusheer", "2026-12-01T08:00:00", "2026-12-01T09:00:00")])
        self.assertEqual(set(series(result, "leetlog_code_prs_open").values()), {0})
        self.assertEqual(set(series(result, "leetlog_code_pr_oldest_open_age_seconds").values()), {0})
        self.assertEqual(len(series(result, "leetlog_code_pr_oldest_open_age_seconds")), 91)


class ExpositionTest(unittest.TestCase):
    def test_prometheus_lines_carry_millisecond_timestamps(self):
        text = ci.prometheus_text(
            [
                ci.Sample("leetlog_code_deployments", (("result", "success"),), 1764547200000, 2),
                ci.Sample("leetlog_code_change_failure_ratio_30d", (), 1764928800000, 0.25),
            ]
        )
        self.assertEqual(
            text,
            'leetlog_code_deployments{result="success"} 2 1764547200000\n'
            "leetlog_code_change_failure_ratio_30d 0.25 1764928800000\n",
        )


class ParseGitHubTest(unittest.TestCase):
    def test_deployments(self):
        node = {
            "ref": {"name": "v0.0.1"},
            "commitOid": "a46f5a69",
            "statuses": {"nodes": [{"state": "FAILURE", "createdAt": "2026-11-23T12:18:54Z"}]},
        }
        self.assertEqual(
            ci.parse_deployment(node),
            ci.Deployment("v0.0.1", "a46f5a69", (("FAILURE", at("2026-11-23T12:18:54")),)),
        )
        self.assertEqual(ci.parse_deployment({**node, "ref": None}).ref, "")  # tag deleted

    def test_pull_requests(self):
        node = {
            "number": 12,
            "createdAt": "2026-11-21T10:00:00Z",
            "mergedAt": "2026-11-21T12:00:00Z",
            "author": {"login": "renovate"},
            "mergeCommit": {"oid": "m12"},
            "commits": {"nodes": [{"commit": {"authoredDate": "2026-11-21T09:30:00+01:00"}}]},
        }
        self.assertEqual(
            ci.parse_pull_request(node),
            ci.PullRequest(12, "renovate", at("2026-11-21T10:00:00"), at("2026-11-21T12:00:00"), "m12", at("2026-11-21T08:30:00")),
        )
        bare = ci.parse_pull_request({**node, "author": None, "mergeCommit": None, "commits": {"nodes": []}})
        self.assertEqual((bare.author, bare.merge_commit, bare.first_commit_at), ("", None, at("2026-11-21T10:00:00")))

    def test_open_and_closed_unmerged_pull_requests(self):
        node = {
            "number": 13,
            "createdAt": "2026-11-21T10:00:00Z",
            "mergedAt": None,
            "closedAt": "2026-11-22T10:00:00Z",
            "author": {"login": "matthaeusheer-bot"},
            "mergeCommit": None,
            "commits": {"nodes": []},
        }
        self.assertEqual(
            ci.parse_unmerged_pull_request(node),
            ci.UnmergedPullRequest(13, "matthaeusheer-bot", at("2026-11-21T10:00:00"), at("2026-11-22T10:00:00")),
        )
        still_open = ci.parse_unmerged_pull_request({**node, "closedAt": None, "author": None})
        self.assertEqual((still_open.author, still_open.closed_at), ("", None))

    def test_incidents(self):
        self.assertEqual(
            ci.parse_incident({"number": 3, "createdAt": "2026-12-01T00:00:00Z", "closedAt": None}),
            ci.Incident(3, at("2026-12-01T00:00:00"), None),
        )


class CodeAreaTest(unittest.TestCase):
    """docs/specs/code-insights-grill.md Q3, with the edge cases in ops/insights/README.md."""

    def test_paths_fall_into_their_code_area(self):
        cases = {
            "src/features/tracker/tracker-view.tsx": "app",
            "src/app/globals.css": "app",
            "src/features/tracker/tracker-store.test.ts": "tests",
            "src/lib/x.spec.tsx": "tests",
            "e2e/login.ts": "tests",
            "supabase/tests/helpers.ts": "tests",
            "ops/insights/tests/test_code_insights.py": "tests",
            "ops/links-dashboard/tests/conftest.py": "tests",
            "extension/src/api.test.ts": "tests",
            "scripts/lib/merge-gate.test.ts": "tests",
            "supabase/migrations/20261120000000_schema.sql": "database",
            "supabase/config.toml": "database",
            "extension/src/api.ts": "extension",
            "extension/src/panel/panel.html": "extension",
            "ops/insights/code_insights.py": "ops",
            "scripts/build-extension.ts": "ops",
            ".github/workflows/ci.yml": "ops",
            "package.json": "ops",
            "biome.json": "ops",
            ".husky/pre-commit": "ops",
            "docs/ops/beta-users.sql": "ops",
            "README.md": "docs",
            "docs/adr/0003-generated-seed-sql.md": "docs",
            "ops/insights/README.md": "docs",
            ".claude/skills/renovate-fix/SKILL.md": "docs",
        }
        for path, area in cases.items():
            self.assertEqual(ci.code_area(path), area, path)

    def test_content_lockfiles_generated_files_and_binaries_are_left_out(self):
        for path in (
            "content/library/arrays.md",
            "content/library/releases.lock",
            "pnpm-lock.yaml",
            "devbox.lock",
            "ops/links-dashboard/uv.lock",
            "public/landing/showcase-graph.webp",
            "docs/assets/hero.gif",
            "src/app/_fonts/geist-sans-latin.woff2",
            "src/app/icon.svg",
            "extension/icons/16.png",
            "ops/links-dashboard/docs/screenshot.png",
            "src/lib/database.types.ts",
            "src/data/leetcode-problems.json",
            "extension/src/data/problem-table.json",
            "supabase/seed.sql",
            "supabase/demo-seed.sql",
            "supabase/migrations/20261226000001_library_content.sql",
            "supabase/seed-content/templates.md",
            "LICENSE",
            "LICENSE.md",
        ):
            self.assertIsNone(ci.code_area(path), path)


# `git log --numstat -z` output with the collector's NUMSTAT_FORMAT: a header token per commit,
# then one token per file (added, deleted, path), each ended by NUL
NUMSTAT = (
    "\0commit aaa 1764583200\0\n"  # 2025-12-01T10:00:00Z
    "10\t0\tsrc/a.ts\0"
    "4\t1\tsrc/a.test.ts\0"
    "7000\t0\tpnpm-lock.yaml\0"
    "-\t-\tsrc/logo.bin\0"
    "\0commit bbb 1764669600\0"  # an empty commit, no files
    "\0commit ccc 1764756000\0\n"
    "0\t3\tsrc/a.ts\0"
    "2\t2\tREADME.md\0"
)


class ParseNumstatTest(unittest.TestCase):
    def test_sums_added_and_deleted_lines_per_code_area_and_commit(self):
        chunks = [NUMSTAT[i : i + 7] for i in range(0, len(NUMSTAT), 7)]  # tokens cut across reads
        self.assertEqual(
            list(ci.parse_numstat(chunks)),
            [
                ci.CommitLines("aaa", at("2025-12-01T10:00:00"), (("app", 10, 0), ("tests", 4, 1))),
                ci.CommitLines("bbb", at("2025-12-02T10:00:00"), ()),
                ci.CommitLines("ccc", at("2025-12-03T10:00:00"), (("app", 0, 3), ("docs", 2, 2))),
            ],
        )

    def test_lines_changed_counts_only_classified_files(self):
        first = next(ci.parse_numstat([NUMSTAT]))
        self.assertEqual(first.changed, 15)


def commit(sha, when, *areas):
    return ci.CommitLines(sha, at(when), tuple(areas))


def code(**inputs):
    return ci.code_samples(ci.Inputs(**inputs), NOW)


class LinesOfCodeTest(unittest.TestCase):
    COMMITS = [
        commit("old", "2026-08-01T10:00:00", ("app", 100, 0)),  # before the grid: still counted
        commit("a", "2026-12-01T10:00:00", ("app", 10, 0), ("tests", 5, 1)),
        commit("b", "2026-12-03T12:00:00", ("app", 0, 3), ("docs", 4, 0)),
        commit("c", "2026-12-05T09:00:00", ("ops", 2, 0)),
    ]

    def test_lines_per_area_are_the_running_total_at_each_grid_time(self):
        result = code(commits=self.COMMITS)
        app = series(result, "leetlog_code_lines", area="app")
        self.assertEqual(app[ms("2026-12-01T00:00:00")], 100)
        self.assertEqual(app[ms("2026-12-02T00:00:00")], 110)
        self.assertEqual(app[ms("2026-12-04T00:00:00")], 107)
        self.assertEqual(app[ms("2026-12-05T10:00:00")], 107)
        self.assertEqual(series(result, "leetlog_code_lines", area="tests")[ms("2026-12-05T10:00:00")], 4)
        docs = series(result, "leetlog_code_lines", area="docs")
        self.assertEqual((docs[ms("2026-12-03T00:00:00")], docs[ms("2026-12-04T00:00:00")]), (0, 4))
        ops = series(result, "leetlog_code_lines", area="ops")
        self.assertEqual((ops[ms("2026-12-05T00:00:00")], ops[ms("2026-12-05T10:00:00")]), (0, 2))

    def test_every_area_has_a_sample_at_every_grid_time(self):
        result = code(commits=self.COMMITS)
        for area in ("app", "tests", "database", "extension", "ops", "docs"):
            self.assertEqual(len(series(result, "leetlog_code_lines", area=area)), 91, area)
        self.assertEqual(set(series(result, "leetlog_code_lines", area="database").values()), {0})


def merged_as(number, merged_at, merge_commit):
    moment = at(merged_at)
    return ci.PullRequest(number, "matthaeusheer", moment, moment, merge_commit, moment)


class PrSizeTest(unittest.TestCase):
    COMMITS = [
        commit("old", "2026-10-01T10:00:00", ("app", 90, 10)),
        commit("a", "2026-12-01T10:00:00", ("app", 10, 0), ("tests", 5, 1)),
        commit("b", "2026-12-03T12:00:00", ("app", 0, 3), ("docs", 4, 0)),
    ]
    PRS = [
        merged_as(1, "2026-10-01T10:00:00", "old"),  # 100 Lines changed, out of the window at now
        merged_as(2, "2026-12-01T10:00:00", "a"),  # 16
        merged_as(3, "2026-12-03T12:00:00", "b"),  # 7
        merged_as(4, "2026-12-04T12:00:00", "f" * 40),  # merge not on main's first-parent history: skipped
        merged_as(5, "2026-12-04T12:00:00", None),
    ]

    def test_median_lines_changed_of_prs_merged_in_the_trailing_30_days(self):
        result = code(commits=self.COMMITS, prs=self.PRS)
        size = series(result, "leetlog_code_pr_size_lines_30d")
        self.assertEqual(size[ms("2026-12-05T10:00:00")], 11.5)
        self.assertEqual(size[ms("2026-10-15T00:00:00")], 100)
        self.assertNotIn(ms("2026-11-15T00:00:00"), size)  # no PR merged in (Oct 16, Nov 15]: absent

    def test_prs_per_size_bucket_always_emit_all_five_buckets(self):
        result = code(commits=self.COMMITS, prs=self.PRS)
        now = ms("2026-12-05T10:00:00")
        counts = {size: series(result, "leetlog_code_prs_by_size_30d", size=size)[now] for size in ("XS", "S", "M", "L", "XL")}
        self.assertEqual(counts, {"XS": 1, "S": 1, "M": 0, "L": 0, "XL": 0})
        quiet = ms("2026-11-15T00:00:00")
        self.assertEqual(
            {size: series(result, "leetlog_code_prs_by_size_30d", size=size)[quiet] for size in ("XS", "S", "M", "L", "XL")},
            {"XS": 0, "S": 0, "M": 0, "L": 0, "XL": 0},
        )

    def test_size_buckets_are_upper_bounds_in_lines_changed(self):
        cases = {0: "XS", 10: "XS", 11: "S", 100: "S", 101: "M", 400: "M", 401: "L", 1000: "L", 1001: "XL"}
        for lines, size in cases.items():
            self.assertEqual(ci.size_bucket(lines), size, lines)


def run_json(conclusion, started, updated, status="completed"):
    """A workflow run as GitHub's REST API lists it (fields the collector reads)."""
    return {"status": status, "conclusion": conclusion, "run_started_at": started + "Z", "updated_at": updated + "Z"}


class MainPipelineTest(unittest.TestCase):
    RUNS = [
        run_json("success", "2026-12-01T10:00:00", "2026-12-01T10:05:00"),  # 300 s
        run_json("success", "2026-12-02T10:00:00", "2026-12-02T10:15:00"),  # 900 s
        run_json("failure", "2026-12-03T10:00:00", "2026-12-03T10:02:00"),
        run_json("cancelled", "2026-12-03T11:00:00", "2026-12-03T11:01:00"),  # superseded: not counted
        run_json("skipped", "2026-12-03T12:00:00", "2026-12-03T12:00:00"),
        run_json(None, "2026-12-05T09:50:00", "2026-12-05T09:55:00", status="in_progress"),
        run_json("success", "2026-10-01T10:00:00", "2026-10-01T10:01:00"),  # out of the window at now
    ]

    def result(self):
        return code(runs=[ci.parse_workflow_run(r) for r in self.RUNS])

    def test_success_ratio_over_completed_runs_without_cancelled_or_skipped(self):
        ratio = series(self.result(), "leetlog_code_pipeline_success_ratio_30d")
        self.assertAlmostEqual(ratio[ms("2026-12-05T10:00:00")], 2 / 3)
        self.assertEqual(ratio[ms("2026-10-15T00:00:00")], 1)
        self.assertNotIn(ms("2026-11-15T00:00:00"), ratio)  # no completed run in the window: absent

    def test_duration_is_the_median_of_successful_runs_from_start_to_finish(self):
        duration = series(self.result(), "leetlog_code_pipeline_duration_seconds_30d")
        self.assertEqual(duration[ms("2026-12-05T10:00:00")], 600)
        self.assertEqual(duration[ms("2026-10-15T00:00:00")], 60)
        self.assertNotIn(ms("2026-11-15T00:00:00"), duration)

    def test_parses_a_run_without_a_conclusion(self):
        run = ci.parse_workflow_run(run_json(None, "2026-12-05T09:50:00", "2026-12-05T09:55:00", status="queued"))
        self.assertEqual(
            run, ci.WorkflowRun("queued", "", at("2026-12-05T09:50:00"), at("2026-12-05T09:55:00"))
        )


class FakeServer:
    """GitHub GraphQL and VictoriaMetrics on one local port, recording every request."""

    def __init__(self, pages):
        self.pages = pages  # query keyword -> list of reply pages, or an int HTTP status
        self.requests = []
        fake = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def do_POST(self):  # noqa: N802
                body = self.rfile.read(int(self.headers["Content-Length"])).decode()
                fake.requests.append((self.path, dict(self.headers), body))
                status, reply = 204, b""
                if self.path.endswith("/delete_series"):
                    status = fake.pages.get("delete", 204)
                if self.path == "/graphql":
                    payload = json.loads(body)
                    kind = next(k for k in fake.pages if k in payload["query"])
                    pages = fake.pages[kind]
                    if isinstance(pages, int):
                        status = pages
                    else:
                        index = int(payload["variables"]["after"] or 0)
                        page = {"nodes": pages[index], "pageInfo": {"hasNextPage": index + 1 < len(pages), "endCursor": str(index + 1)}}
                        status, reply = 200, json.dumps({"data": {"repository": {"page": page}}}).encode()
                self.send_response(status)
                self.send_header("Content-Length", str(len(reply)))
                self.end_headers()
                self.wfile.write(reply)

            def do_GET(self):  # noqa: N802 - GitHub REST: the workflow runs, by ?page=
                fake.requests.append((self.path, dict(self.headers), ""))
                pages = fake.pages.get("runs", [[]])
                if isinstance(pages, int):
                    status, reply = pages, b""
                else:
                    query = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query)
                    runs = pages[int(query["page"][0]) - 1]
                    status, reply = 200, json.dumps({"total_count": 0, "workflow_runs": runs}).encode()
                self.send_response(status)
                self.send_header("Content-Length", str(len(reply)))
                self.end_headers()
                self.wfile.write(reply)

            def log_message(self, *args):
                pass

        self.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def close(self):
        self.server.shutdown()
        self.server.server_close()

    def paths(self):
        return [path for path, _, _ in self.requests]


def git(cwd, *args):
    env = {"PATH": os.environ["PATH"], "HOME": cwd, "GIT_CONFIG_NOSYSTEM": "1", "GIT_CONFIG_GLOBAL": "/dev/null"}
    identity = ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "init.defaultBranch=main"]
    return subprocess.run(["git", *identity, *args], cwd=cwd, env=env, check=True, capture_output=True, text=True).stdout.strip()


class RunnerTest(unittest.TestCase):
    """One run against a fake GitHub, a fake VictoriaMetrics and a tiny real git repository."""

    TOKEN = "ghs_s3cret-token"

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        origin = os.path.join(self.tmp.name, "origin")
        os.makedirs(origin)
        git(origin, "init", "--quiet")
        git(origin, "commit", "--quiet", "--allow-empty", "-m", "first")
        self.merge = git(origin, "rev-parse", "HEAD")
        git(origin, "commit", "--quiet", "--allow-empty", "-m", "release")
        self.release = git(origin, "rev-parse", "HEAD")
        git(origin, "tag", "v1.0.0")
        git(origin, "commit", "--quiet", "--allow-empty", "-m", "later")
        self.later = git(origin, "rev-parse", "HEAD")
        self.origin = origin
        self.state = os.path.join(self.tmp.name, "state")
        os.makedirs(self.state)

    def start(self, pages):
        fake = FakeServer(pages)
        self.addCleanup(fake.close)
        config = ci.Config(
            token=self.TOKEN,
            victoriametrics=fake.url,
            state_dir=self.state,
            graphql_url=fake.url + "/graphql",
            api_url=fake.url,
            repo_url="file://" + self.origin,
        )
        return fake, config

    def github(self):
        deployment = {
            "ref": {"name": "v1.0.0"},
            "commitOid": self.release,
            "statuses": {"nodes": [{"state": "SUCCESS", "createdAt": "2026-12-01T12:00:00Z"}]},
        }
        def pr(number, oid):
            return {
                "number": number,
                "createdAt": "2026-12-01T09:00:00Z",
                "mergedAt": "2026-12-01T10:00:00Z",
                "author": {"login": "matthaeusheer"},
                "mergeCommit": {"oid": oid},
                "commits": {"nodes": [{"commit": {"authoredDate": "2026-12-01T08:00:00Z"}}]},
            }
        still_open = {**pr(3, None), "createdAt": "2026-12-04T10:00:00Z", "mergedAt": None, "closedAt": None}
        closed = {**pr(4, None), "mergedAt": None, "closedAt": "2026-12-02T09:00:00Z"}
        return {
            "deployments(": [[deployment], []],  # two pages: the cursor is followed
            "pullRequests(": [[pr(1, self.merge), still_open], [pr(2, self.later), closed]],
            "issues(": [[]],
        }

    def run_quietly(self, config, now=NOW):
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = ci.run(config, now)
        return code, output.getvalue()

    @staticmethod
    def writes(fake):
        """The requests to VictoriaMetrics (not GitHub's GraphQL or REST)."""
        return [(path, body) for path, _, body in fake.requests if path != "/graphql" and not path.startswith("/repos/")]

    def test_imports_a_new_generation_then_deletes_every_other_then_records_success(self):
        fake, config = self.start(self.github())
        code, output = self.run_quietly(config)
        self.assertEqual(code, 0, output)
        writes = self.writes(fake)
        self.assertEqual(
            [path for path, _ in writes],
            [
                "/api/v1/import/prometheus",
                "/internal/force_flush",  # so the delete also finds series imported seconds ago
                "/api/v1/admin/tsdb/delete_series",
                "/api/v1/import/prometheus",
            ],
        )
        gen = str(ms("2026-12-05T10:00:00"))
        self.assertEqual(
            urllib.parse.parse_qs(writes[2][1]), {"match[]": [f'{{__name__=~"leetlog_code_.*",gen!="{gen}"}}']}
        )
        grid = writes[0][1]
        # PR 1 (first commit 08:00) is in v1.0.0 (deployed 12:00); PR 2's merge came later
        self.assertIn(f'leetlog_code_lead_time_seconds_30d{{gen="{gen}"}} 14400 {ms("2026-12-05T10:00:00")}\n', grid)
        self.assertIn(f'leetlog_code_releases_deployed_30d{{gen="{gen}"}} 1 {ms("2026-12-05T10:00:00")}\n', grid)
        self.assertIn(f'leetlog_code_deployments{{result="success",gen="{gen}"}} 1 {ms("2026-12-01T00:00:00")}\n', grid)
        # open and closed-unmerged PRs are fetched too: PR 3 is open, PR 4 was closed unmerged
        self.assertIn(f'leetlog_code_prs_merged{{author="owner",gen="{gen}"}} 2 {ms("2026-12-01T00:00:00")}\n', grid)
        self.assertIn(f'leetlog_code_prs_open{{gen="{gen}"}} 1 {ms("2026-12-05T10:00:00")}\n', grid)
        self.assertIn(f'leetlog_code_prs_open{{gen="{gen}"}} 1 {ms("2026-12-02T00:00:00")}\n', grid)
        self.assertIn(f'leetlog_code_pr_oldest_open_age_seconds{{gen="{gen}"}} 86400 {ms("2026-12-05T10:00:00")}\n', grid)
        query = next(json.loads(body)["query"] for path, _, body in fake.requests if "pullRequests(" in body)
        self.assertIn('baseRefName: "main"', query)
        self.assertIn("states: [OPEN, CLOSED, MERGED]", query)
        self.assertTrue(all(line.startswith("leetlog_code_") for line in grid.splitlines()))
        self.assertEqual(writes[3][1], f'leetlog_collector_last_success_timestamp{{job="code"}} {NOW.timestamp():.3f}\n')
        self.assertIn("new generation", output)

    def test_an_unchanged_history_only_appends_the_run_time_samples_to_its_generation(self):
        fake, config = self.start(self.github())
        self.assertEqual(self.run_quietly(config)[0], 0)
        fake.requests.clear()
        later = at("2026-12-05T10:15:00")
        code, output = self.run_quietly(config, later)
        self.assertEqual(code, 0, output)
        writes = self.writes(fake)
        self.assertEqual([path for path, _ in writes], ["/api/v1/import/prometheus"] * 2)  # no delete
        gen = str(ms("2026-12-05T10:00:00"))
        lines = writes[0][1].splitlines()
        names = {line.split("{")[0] for line in lines}  # the gauges at run time, no daily counts
        self.assertIn("leetlog_code_releases_deployed_30d", names)
        self.assertIn("leetlog_code_prs_open", names)
        self.assertIn("leetlog_code_lines", names)
        self.assertNotIn("leetlog_code_deployments", names)
        self.assertNotIn("leetlog_code_recovery_time_seconds_30d", names)  # absent without failures
        self.assertTrue(all(f'gen="{gen}"}}' in line and line.endswith(f" {ms('2026-12-05T10:15:00')}") for line in lines))
        self.assertIn("appended", output)
        self.assertTrue(os.path.isdir(os.path.join(self.state, "leetlog.git")))  # the mirror was reused

    def test_a_release_commit_missing_from_the_mirror_contains_nothing(self):
        pages = self.github()
        pages["deployments("][0][0] = {**pages["deployments("][0][0], "commitOid": "0" * 40}
        fake, config = self.start(pages)
        code, output = self.run_quietly(config)
        self.assertEqual(code, 0, output)
        self.assertNotIn("leetlog_code_lead_time_seconds_30d", self.writes(fake)[0][1])
        self.assertIn("leetlog_code_releases_deployed_30d", self.writes(fake)[0][1])

    def test_a_changed_history_starts_a_new_generation(self):
        fake, config = self.start(self.github())
        self.assertEqual(self.run_quietly(config)[0], 0)
        fake.requests.clear()
        code, _ = self.run_quietly(config, at("2026-12-06T00:15:00"))  # a new day: the grid moved
        self.assertEqual(code, 0)
        self.assertIn("/api/v1/admin/tsdb/delete_series", [path for path, _ in self.writes(fake)])

    def test_a_failed_delete_is_retried_with_a_new_generation_next_run(self):
        fake, config = self.start(self.github())
        fake.pages["delete"] = 500
        code, output = self.run_quietly(config)
        self.assertEqual((code, output.strip()), (1, "write to VictoriaMetrics failed: HTTP 500"))
        del fake.pages["delete"]
        fake.requests.clear()
        self.assertEqual(self.run_quietly(config, at("2026-12-05T10:15:00"))[0], 0)
        self.assertIn("/api/v1/admin/tsdb/delete_series", [path for path, _ in self.writes(fake)])

    def test_a_failed_fetch_writes_nothing_and_never_logs_the_token(self):
        pages = {**self.github(), "issues(": 502}
        fake, config = self.start(pages)
        code, output = self.run_quietly(config)
        self.assertEqual(code, 1)
        self.assertEqual(set(fake.paths()), {"/graphql"})
        self.assertEqual(output.strip(), "fetch failed, nothing written: HTTP 502")
        self.assertNotIn(self.TOKEN, output)

    def test_a_failed_git_fetch_writes_nothing(self):
        fake, config = self.start(self.github())
        config = ci.Config(**{**config.__dict__, "repo_url": "file://" + self.tmp.name + "/missing"})
        code, output = self.run_quietly(config)
        self.assertEqual(code, 1)
        self.assertEqual(set(fake.paths()), {"/graphql"})
        self.assertEqual(output.strip(), "fetch failed, nothing written: git fetch failed (exit 128)")

    def test_lines_and_pr_size_come_from_mains_first_parent_history(self):
        origin = self.origin
        with open(os.path.join(origin, "a.ts"), "w") as handle:  # root config: Ops & Scripts
            handle.write("1\n2\n3\n")
        git(origin, "add", ".")
        git(origin, "commit", "--quiet", "-m", "code")
        git(origin, "checkout", "--quiet", "-b", "feature")
        os.makedirs(os.path.join(origin, "docs"))
        with open(os.path.join(origin, "docs", "x.md"), "w") as handle:
            handle.write("a\nb\n")
        with open(os.path.join(origin, "pnpm-lock.yaml"), "w") as handle:
            handle.write("lock\n" * 50)
        git(origin, "add", ".")
        git(origin, "commit", "--quiet", "-m", "docs")
        git(origin, "checkout", "--quiet", "main")
        git(origin, "merge", "--quiet", "--no-ff", "-m", "Merge pull request #7", "feature")
        merge = git(origin, "rev-parse", "HEAD")
        os.makedirs(os.path.join(origin, "src"))
        git(origin, "mv", "a.ts", "src/a.ts")  # a rename moves the lines between areas
        git(origin, "commit", "--quiet", "-m", "move")
        pages = self.github()
        pages["pullRequests("] = [[{**pages["pullRequests("][0][0], "number": 7, "mergeCommit": {"oid": merge}}]]
        fake, config = self.start(pages)
        code, output = self.run_quietly(config, at("2099-01-01T00:00:00"))  # after the test's commits
        self.assertEqual(code, 0, output)
        grid = self.writes(fake)[0][1]
        now = ms("2099-01-01T00:00:00")
        lines = {
            area: re.search(rf'leetlog_code_lines{{area="{area}",gen="\d+"}} (\d+) {now}\n', grid).group(1)
            for area in ("app", "docs", "ops", "tests")
        }
        self.assertEqual(lines, {"app": "3", "docs": "2", "ops": "0", "tests": "0"})
        self.assertNotIn("leetlog_code_pr_size_lines_30d", grid)  # merged in 2026: outside the window
        fake.requests.clear()
        code, output = self.run_quietly(config)  # PR #7 was merged on 2026-12-01
        self.assertEqual(code, 0, output)
        grid = self.writes(fake)[0][1]
        # the merge's first-parent diff: docs/x.md (2 lines); the lockfile is left out
        self.assertRegex(grid, rf'leetlog_code_pr_size_lines_30d{{gen="\d+"}} 2 {ms("2026-12-05T10:00:00")}\n')
        self.assertRegex(grid, rf'leetlog_code_prs_by_size_30d{{size="XS",gen="\d+"}} 1 {ms("2026-12-05T10:00:00")}\n')

    def test_pipeline_runs_are_read_page_by_page_from_github_rest(self):
        page = [run_json("success", "2026-12-01T10:00:00", "2026-12-01T10:10:00")] * ci.RUNS_PER_PAGE
        fake, config = self.start({**self.github(), "runs": [page, [run_json("failure", "2026-12-02T10:00:00", "2026-12-02T10:01:00")]]})
        code, output = self.run_quietly(config)
        self.assertEqual(code, 0, output)
        gets = [(path, headers) for path, headers, body in fake.requests if "/actions/" in path]
        self.assertEqual(len(gets), 2)
        path, query = gets[0][0].split("?")
        self.assertEqual(path, "/repos/matthaeusheer/leetlog/actions/workflows/deploy-test.yml/runs")
        self.assertEqual(
            urllib.parse.parse_qs(query),
            {"branch": ["main"], "created": [">=2026-08-08"], "per_page": ["100"], "page": ["1"]},
        )
        self.assertEqual(gets[0][1]["Authorization"], f"Bearer {self.TOKEN}")
        grid = self.writes(fake)[0][1]
        now = ms("2026-12-05T10:00:00")
        self.assertRegex(grid, rf'leetlog_code_pipeline_success_ratio_30d{{gen="\d+"}} 0\.99\d* {now}\n')
        self.assertRegex(grid, rf'leetlog_code_pipeline_duration_seconds_30d{{gen="\d+"}} 600 {now}\n')

    def test_a_failed_runs_fetch_writes_nothing(self):
        fake, config = self.start({**self.github(), "runs": 502})
        code, output = self.run_quietly(config)
        self.assertEqual((code, output.strip()), (1, "fetch failed, nothing written: HTTP 502"))
        self.assertFalse(self.writes(fake))

    def test_the_token_goes_to_github_as_a_header_and_to_git_only_through_the_environment(self):
        fake, config = self.start(self.github())
        self.run_quietly(config)
        graphql = [headers for path, headers, _ in fake.requests if path == "/graphql"]
        self.assertTrue(all(h["Authorization"] == f"bearer {self.TOKEN}" for h in graphql))
        env = ci.git_env(self.TOKEN)
        self.assertEqual((env["GIT_CONFIG_COUNT"], env["GIT_CONFIG_KEY_0"]), ("1", "http.extraHeader"))
        expected = base64.b64encode(f"x-access-token:{self.TOKEN}".encode()).decode()
        self.assertEqual(env["GIT_CONFIG_VALUE_0"], f"Authorization: Basic {expected}")


class LoadConfigTest(unittest.TestCase):
    def test_defaults(self):
        config = ci.load_config({"INSIGHTS_GITHUB_TOKEN": "t", "STATE_DIRECTORY": "/var/lib/leetlog-code-insights"})
        self.assertEqual(
            (config.victoriametrics, config.state_dir, config.repo_url),
            ("http://127.0.0.1:8428", "/var/lib/leetlog-code-insights", "https://github.com/matthaeusheer/leetlog.git"),
        )

    def test_a_missing_token_is_an_error_naming_only_the_setting(self):
        with self.assertRaisesRegex(ci.ConfigError, "^INSIGHTS_GITHUB_TOKEN is not set$"):
            ci.load_config({"INSIGHTS_GITHUB_TOKEN": " "})


if __name__ == "__main__":
    unittest.main()
