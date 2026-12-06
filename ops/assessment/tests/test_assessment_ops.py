import contextlib
import io
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import assessment_ops as ops  # noqa: E402


class LoginTest(unittest.TestCase):
    def test_role_per_environment(self):
        self.assertEqual(ops.login_role("prod"), "assessment_worker_prod")
        with self.assertRaises(ValueError):
            ops.login_role("staging")

    def test_sql_grants_only_the_worker_role(self):
        sql = ops.login_sql("assessment_worker_test", "SCRAM-SHA-256$x")
        self.assertIn("grant assessment_worker to assessment_worker_test;", sql)
        self.assertNotIn("grant postgres", sql)


class UrlTest(unittest.TestCase):
    def test_remote_url_keeps_the_pooler_tenant_and_uses_tls(self):
        target = {"host": "pooler.example", "port": "5432", "database": "postgres", "tenant": ".ref"}
        self.assertEqual(
            ops.worker_url("prod", target, "assessment_worker_prod", "abc"),
            "postgresql://assessment_worker_prod.ref:abc@pooler.example:5432/postgres"
            "?sslmode=require&uselibpqcompat=true",
        )

    def test_local_url_has_no_tls(self):
        target = {"host": "127.0.0.1", "port": "55322", "database": "postgres", "tenant": ""}
        self.assertEqual(
            ops.worker_url("local", target, "assessment_worker_local", "abc"),
            "postgresql://assessment_worker_local:abc@127.0.0.1:55322/postgres",
        )


class SettingsTest(unittest.TestCase):
    def test_environments_are_added_once(self):
        self.assertEqual(ops.add_environment("", "test"), "TEST")
        self.assertEqual(ops.add_environment("TEST", "prod"), "TEST,PROD")
        self.assertEqual(ops.add_environment("TEST,PROD", "test"), "TEST,PROD")

    def test_worker_settings_from_the_operator_file(self):
        settings = ops.worker_settings(
            {"ASSESSMENT_EMAILS": "you@example.com, other@example.com", "OTHER": "x"},
            "/home/u/.local/bin/claude",
        )
        self.assertEqual(
            settings,
            {
                "ASSESSMENT_CLAUDE": "/home/u/.local/bin/claude",
                "ASSESSMENT_EMAILS": "you@example.com,other@example.com",
            },
        )

    def test_an_empty_key_is_kept_empty(self):
        settings = ops.worker_settings({"ASSESSMENT_EMAILS": ""}, "claude")
        self.assertEqual(settings["ASSESSMENT_EMAILS"], "")

    def test_worker_env_drops_keys_gone_from_the_operator_file(self):
        with tempfile.TemporaryDirectory() as tmp:
            env_file = os.path.join(tmp, "worker.env")
            operator = os.path.join(tmp, "operator.env")
            with open(env_file, "w") as handle:
                handle.write("ASSESSMENT_LOCAL_DB_URL=x\nASSESSMENT_EMAILS=old@example.com\n")
            with open(operator, "w") as handle:
                handle.write("ASSESSMENT_MODEL=opus\n")
            with contextlib.redirect_stdout(io.StringIO()):
                ops.cmd_worker_env(env_file, operator, "claude")
            with open(env_file) as handle:
                values = ops.parse_env(handle.read())
        self.assertEqual(
            values,
            {
                "ASSESSMENT_LOCAL_DB_URL": "x",
                "ASSESSMENT_CLAUDE": "claude",
                "ASSESSMENT_MODEL": "opus",
            },
        )

    def test_worker_settings_refuse_quotes(self):
        with self.assertRaises(ValueError):
            ops.worker_settings({"ASSESSMENT_MODEL": 'opus"'}, "claude")


if __name__ == "__main__":
    unittest.main()
