import base64
import hashlib
import hmac
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import insights_ops as ops  # noqa: E402


class EnvFileTest(unittest.TestCase):
    def test_parse_skips_comments_and_keeps_values_literal(self):
        text = "# comment\n\nINSIGHTS_TEST_DB_HOST=db.example\nBAD line\nX_Y=a=b\n"
        self.assertEqual(ops.parse_env(text), {"INSIGHTS_TEST_DB_HOST": "db.example", "X_Y": "a=b"})

    def test_set_replaces_in_place_and_appends_new_keys(self):
        text = "# keep\nA=1\nB=2\n"
        self.assertEqual(ops.set_env(text, {"B": "3", "C": "4"}), "# keep\nA=1\nB=3\nC=4\n")

    def test_set_on_empty_file(self):
        self.assertEqual(ops.set_env("", {"A": "1"}), "A=1\n")


class ScramTest(unittest.TestCase):
    def test_verifier_matches_the_scram_definition(self):
        salt = b"0123456789abcdef"
        verifier = ops.scram_sha256("secret", salt=salt)
        head, keys = verifier.split("$", 1)[1].split("$")
        iterations, salt_b64 = head.split(":")
        stored_b64, server_b64 = keys.split(":")
        self.assertTrue(verifier.startswith("SCRAM-SHA-256$4096:"))
        self.assertEqual(iterations, "4096")
        self.assertEqual(base64.b64decode(salt_b64), salt)
        salted = hashlib.pbkdf2_hmac("sha256", b"secret", salt, 4096)
        client_key = hmac.new(salted, b"Client Key", hashlib.sha256).digest()
        self.assertEqual(base64.b64decode(stored_b64), hashlib.sha256(client_key).digest())
        server_key = hmac.new(salted, b"Server Key", hashlib.sha256).digest()
        self.assertEqual(base64.b64decode(server_b64), server_key)

    def test_salt_is_random_by_default(self):
        self.assertNotEqual(ops.scram_sha256("x"), ops.scram_sha256("x"))


class DbUrlTest(unittest.TestCase):
    def test_session_pooler_url(self):
        url = "postgresql://postgres.abcref:pw@aws-0-eu-central-1.pooler.supabase.com:5432/postgres"
        self.assertEqual(
            ops.parse_db_url(url),
            {
                "host": "aws-0-eu-central-1.pooler.supabase.com",
                "port": "5432",
                "database": "postgres",
                "tenant": ".abcref",
            },
        )

    def test_direct_url_has_no_tenant(self):
        self.assertEqual(ops.parse_db_url("postgres://postgres@127.0.0.1/db")["tenant"], "")

    def test_pg_env_carries_the_password_outside_argv(self):
        env = ops.pg_env("postgresql://postgres.ref:p%40ss@pooler.example:6543/db?sslmode=require")
        self.assertEqual(
            env,
            {
                "PGHOST": "pooler.example",
                "PGPORT": "6543",
                "PGDATABASE": "db",
                "PGUSER": "postgres.ref",
                "PGPASSWORD": "p@ss",
                "PGSSLMODE": "require",
            },
        )

    def test_rejects_other_schemes(self):
        with self.assertRaises(ValueError):
            ops.parse_db_url("https://example.com")


class LoginSqlTest(unittest.TestCase):
    def test_creates_or_rotates_a_read_only_member_of_insights_reader(self):
        sql = ops.login_sql("insights_grafana_test", "SCRAM-SHA-256$4096:a$b:c")
        self.assertIn("if not exists (select 1 from pg_roles where rolname = 'insights_grafana_test')", sql)
        self.assertIn("password 'SCRAM-SHA-256$4096:a$b:c'", sql)
        self.assertIn("grant insights_reader to insights_grafana_test;", sql)
        self.assertIn("default_transaction_read_only = on", sql)

    def test_only_known_environments(self):
        self.assertEqual(ops.login_role("prod"), "insights_grafana_prod")
        with self.assertRaises(ValueError):
            ops.login_role("staging")

    def test_rejects_quotes_in_the_verifier(self):
        with self.assertRaises(ValueError):
            ops.login_sql("insights_grafana_test", "x' ; drop table y; --")


class RenderTest(unittest.TestCase):
    wired = {
        "INSIGHTS_TEST_DB_HOST": "pooler.example",
        "INSIGHTS_TEST_DB_USER": "insights_grafana_test.ref",
        "INSIGHTS_TEST_DB_PASSWORD": "pw-test",
    }

    def test_wired_environment_references_its_password_file(self):
        text, files = ops.render_datasources(self.wired, "/run/pw")
        self.assertEqual(files["/run/pw/leetlog-test.password"], "pw-test")
        test = text.split("uid: leetlog-prod", 1)[0]
        self.assertIn('url: "pooler.example:5432"', test)
        self.assertIn('user: "insights_grafana_test.ref"', test)
        self.assertIn("password: $__file{/run/pw/leetlog-test.password}", test)
        self.assertNotIn("pw-test", text)

    def test_unwired_environment_points_at_a_placeholder(self):
        text, files = ops.render_datasources(self.wired, "/run/pw")
        prod = text.split("uid: leetlog-prod", 1)[1]
        self.assertIn(f'url: "{ops.NOT_WIRED_HOST}:5432"', prod)
        self.assertIn('user: "insights_grafana_prod"', prod)
        self.assertEqual(files["/run/pw/leetlog-prod.password"], ops.NOT_WIRED_PASSWORD)

    def test_both_environments_always_listed_and_no_placeholder_left(self):
        text, _ = ops.render_datasources({}, "/run/pw")
        self.assertIn("name: LeetLog Test", text)
        self.assertIn("name: LeetLog Production", text)
        self.assertIn('sslmode: "require"', text)
        self.assertNotIn("${", text)
        self.assertNotIn("$$", text)
        self.assertTrue(text.startswith("# Rendered by"))

    def test_rejects_values_grafana_would_expand(self):
        with self.assertRaises(ValueError):
            ops.render_datasources({**self.wired, "INSIGHTS_TEST_DB_USER": "a$HOME"}, "/run/pw")

    def test_cmd_render_writes_files_with_modes(self):
        with tempfile.TemporaryDirectory() as tmp:
            secrets_path = os.path.join(tmp, "secrets.env")
            pw_dir = os.path.join(tmp, "grafana")
            os.mkdir(pw_dir)
            with open(secrets_path, "w") as handle:
                handle.write(ops.set_env("", self.wired))
            out = os.path.join(tmp, "leetlog.yaml")
            with open(os.devnull, "w") as devnull:
                stdout, sys.stdout = sys.stdout, devnull
                try:
                    ops.cmd_render(secrets_path, out, pw_dir)
                finally:
                    sys.stdout = stdout
            password_file = os.path.join(pw_dir, "leetlog-test.password")
            with open(password_file) as handle:
                self.assertEqual(handle.read(), "pw-test")
            self.assertEqual(os.stat(password_file).st_mode & 0o777, 0o640)
            self.assertEqual(os.stat(out).st_mode & 0o777, 0o644)


if __name__ == "__main__":
    unittest.main()
