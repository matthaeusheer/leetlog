import contextlib
import http.server
import io
import os
import sys
import tempfile
import threading
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import collector  # noqa: E402
import insights_ops as ops  # noqa: E402


class ConfigTest(unittest.TestCase):
    def test_defaults_probe_both_environments_and_only_test_gets_the_bypass(self):
        config = collector.load_config({"INSIGHTS_VERCEL_BYPASS_SECRET": "s3cret"})
        by_env = {p.env: p for p in config.probes}
        self.assertEqual(by_env["test"].url, "https://leetlog-test.vercel.app/login")
        self.assertEqual(by_env["prod"].url, "https://leetlog-prod.vercel.app/login")
        self.assertEqual(by_env["test"].headers, {"x-vercel-protection-bypass": "s3cret"})
        self.assertEqual(by_env["prod"].headers, {})
        self.assertEqual(config.supabase, [])
        self.assertEqual(config.victoriametrics, "http://127.0.0.1:8428")
        self.assertEqual((config.interval, config.timeout), (60.0, 10.0))

    def test_supabase_jobs_need_url_and_key(self):
        config = collector.load_config(
            {
                "INSIGHTS_TEST_SUPABASE_URL": "https://ref.supabase.co/",
                "INSIGHTS_TEST_SUPABASE_SECRET_KEY": "k",
                "INSIGHTS_PROD_SUPABASE_URL": "https://prod.supabase.co",
            }
        )
        self.assertEqual(config.supabase, [collector.SupabaseJob("test", "https://ref.supabase.co", "k")])

    def test_no_bypass_header_without_a_secret(self):
        config = collector.load_config({})
        self.assertTrue(all(p.headers == {} for p in config.probes))


class LinesTest(unittest.TestCase):
    def test_probe_lines(self):
        result = collector.ProbeResult("test", "login", 200, 0.1234567)
        self.assertEqual(
            collector.probe_lines(result),
            'leetlog_probe_up{env="test",target="login"} 1\n'
            'leetlog_probe_status_code{env="test",target="login"} 200\n'
            'leetlog_probe_duration_seconds{env="test",target="login"} 0.123457\n',
        )

    def test_up_means_2xx_or_3xx(self):
        up = {code: collector.ProbeResult("t", "x", code, 0).up for code in (0, 199, 200, 307, 399, 401, 500)}
        self.assertEqual(up, {0: False, 199: False, 200: True, 307: True, 399: True, 401: False, 500: False})

    def test_label_values_are_escaped(self):
        line = collector.success_line('a"b\\c', "test", 12.5)
        self.assertEqual(
            line, 'leetlog_collector_last_success_timestamp{job="a\\"b\\\\c",env="test"} 12.500\n'
        )

    def test_filter_drops_comments_and_exporter_self_metrics(self):
        text = (
            "# HELP go_goroutines x\n# TYPE go_goroutines gauge\ngo_goroutines 7\n"
            "process_cpu_seconds_total 1\npromhttp_metric_handler_requests_total{code=\"200\"} 3\n"
            'otel_scope_info{a="b"} 1\n\n'
            '# TYPE pg_database_size_bytes gauge\npg_database_size_bytes{datname="postgres"} 1e+07\n'
            'node_cpu_seconds_total{cpu="0",mode="idle"} 5\n'
            'http_status_codes_total{code="200",service_type="gotrue"} 9\n'
        )
        filtered = collector.filter_metrics(text)
        self.assertEqual(
            filtered,
            'pg_database_size_bytes{datname="postgres"} 1e+07\n'
            'node_cpu_seconds_total{cpu="0",mode="idle"} 5\n'
            'http_status_codes_total{code="200",service_type="gotrue"} 9\n',
        )

    def test_filter_of_nothing(self):
        self.assertEqual(collector.filter_metrics("# only comments\n"), "")

    def test_import_url_adds_env_as_extra_label(self):
        self.assertEqual(
            collector.import_url("http://vm:8428", "test"),
            "http://vm:8428/api/v1/import/prometheus?extra_label=env=test",
        )
        self.assertEqual(collector.import_url("http://vm:8428"), "http://vm:8428/api/v1/import/prometheus")


class DescribeTest(unittest.TestCase):
    def test_never_includes_the_url_or_message(self):
        error = collector.urllib.error.HTTPError(
            "https://x.supabase.co/?key=s3cret", 401, "s3cret", None, None
        )
        self.assertEqual(collector.describe(error), "HTTP 401")
        reason = collector.urllib.error.URLError(TimeoutError("https://s3cret"))
        self.assertEqual(collector.describe(reason), "connection failed (TimeoutError)")
        self.assertEqual(collector.describe(ValueError("s3cret")), "ValueError")


class _Handler(http.server.BaseHTTPRequestHandler):
    seen: list = []

    def do_GET(self):  # noqa: N802
        _Handler.seen.append(self.headers)  # case-insensitive
        if self.path == "/redirect":
            self.send_response(307)
            self.send_header("Location", "/elsewhere")
        elif self.path == "/login":
            self.send_response(200)
        else:
            self.send_response(503)
        self.end_headers()

    def log_message(self, *args):
        pass


class ProbeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = http.server.HTTPServer(("127.0.0.1", 0), _Handler)
        cls.base = f"http://127.0.0.1:{cls.server.server_port}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def probe(self, path, headers=None):
        return collector.run_probe(collector.Probe("test", "login", self.base + path, headers or {}), 5)

    def test_ok_sends_user_agent_and_headers(self):
        result = self.probe("/login", {"x-vercel-protection-bypass": "b"})
        self.assertEqual((result.status_code, result.up), (200, True))
        self.assertEqual(_Handler.seen[-1]["User-Agent"], "leetlog-insights-probe")
        self.assertEqual(_Handler.seen[-1]["x-vercel-protection-bypass"], "b")

    def test_redirect_is_not_followed_and_counts_as_up(self):
        result = self.probe("/redirect")
        self.assertEqual((result.status_code, result.up), (307, True))

    def test_server_error_is_down(self):
        self.assertEqual(self.probe("/broken").status_code, 503)

    def test_no_response_is_status_zero(self):
        result = collector.run_probe(collector.Probe("test", "login", "http://127.0.0.1:1/login"), 2)
        self.assertEqual((result.status_code, result.up), (0, False))


class RunOnceTest(unittest.TestCase):
    def run_cycles(self, statuses):
        """Run one cycle per status of the Test probe; return (pushed texts, log lines)."""
        config = collector.Config(
            probes=[collector.Probe("test", "login", "http://unused/login")],
            supabase=[],
            victoriametrics="http://vm",
            interval=60,
            timeout=1,
        )
        pushed, logged, failing = [], [], {}
        originals = collector.run_probe, collector.push, collector.log
        try:
            collector.push = lambda url, text, timeout: pushed.append(text)
            collector.log = logged.append
            for status in statuses:
                collector.run_probe = lambda probe, timeout, s=status: collector.ProbeResult(
                    probe.env, probe.target, s, 0.5
                )
                collector.run_once(config, failing)
        finally:
            collector.run_probe, collector.push, collector.log = originals
        return pushed, logged

    def test_success_timestamp_only_for_a_probe_that_answered(self):
        pushed, _ = self.run_cycles([200, 503])
        self.assertIn("leetlog_collector_last_success_timestamp", pushed[0])
        self.assertNotIn("leetlog_collector_last_success_timestamp", pushed[1])
        self.assertIn('leetlog_probe_up{env="test",target="login"} 0', pushed[1])

    def test_failures_and_recoveries_are_logged_once(self):
        _, logged = self.run_cycles([503, 503, 0, 200, 200])
        self.assertEqual(
            logged,
            ["probe test/login: down (status 503)", "probe test/login: down (status 0)", "probe test/login: ok again"],
        )


class CollectorSecretsTest(unittest.TestCase):
    def test_operator_files_tolerate_export_and_quotes(self):
        text = 'export A="x y"\nB=\'z\'\nC=plain\n# D=no\n'
        self.assertEqual(ops.parse_operator_env(text), {"A": "x y", "B": "z", "C": "plain"})

    def test_settings_map_operator_names_and_first_source_wins(self):
        settings = ops.collector_settings(
            [
                {"SUPABASE_URL_TEST": "https://env.supabase.co/"},
                {
                    "SUPABASE_URL_TEST": "https://file.supabase.co",
                    "SUPABASE_SECRET_KEY_TEST": "sb_secret_abc",
                    "VERCEL_AUTOMATION_BYPASS_SECRET": "byp4ss",
                },
            ]
        )
        self.assertEqual(
            settings,
            {
                "INSIGHTS_VERCEL_BYPASS_SECRET": "byp4ss",
                "INSIGHTS_TEST_SUPABASE_URL": "https://env.supabase.co",
                "INSIGHTS_TEST_SUPABASE_SECRET_KEY": "sb_secret_abc",
            },
        )

    def test_rejects_values_systemd_would_reinterpret_without_echoing_them(self):
        with self.assertRaises(ValueError) as caught:
            ops.collector_settings([{"SUPABASE_SECRET_KEY_TEST": 'a"b$c'}])
        self.assertNotIn('a"b$c', str(caught.exception))

    def test_cmd_writes_mode_600_and_keeps_other_lines(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = os.path.join(tmp, "collector.env")
            with open(out, "w") as handle:
                handle.write("INSIGHTS_PROD_SUPABASE_URL=https://p.supabase.co\nINSIGHTS_VERCEL_BYPASS_SECRET=old\n")
            source = os.path.join(tmp, "operator.env")
            with open(source, "w") as handle:
                handle.write("VERCEL_AUTOMATION_BYPASS_SECRET=new\n")
            saved = {k: os.environ.pop(k) for k in list(os.environ) if k in ops.COLLECTOR_KEYS.values()}
            try:
                with contextlib.redirect_stdout(io.StringIO()):
                    ops.main(
                        ["collector-secrets", out, "--from", source, "--from", os.path.join(tmp, "missing")]
                    )
            finally:
                os.environ.update(saved)
            self.assertEqual(os.stat(out).st_mode & 0o777, 0o600)
            with open(out) as handle:
                self.assertEqual(
                    ops.parse_env(handle.read()),
                    {"INSIGHTS_PROD_SUPABASE_URL": "https://p.supabase.co", "INSIGHTS_VERCEL_BYPASS_SECRET": "new"},
                )


if __name__ == "__main__":
    unittest.main()
