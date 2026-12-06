"""The provisioned dashboards against the layout in spec #202 (stdlib only).

The expected rows, titles and positions are written out by hand from the spec's tables,
independently of the JSON, so any drift in the dashboards fails here.
"""

import json
import os
import re
import unittest

DASHBOARDS = os.path.join(os.path.dirname(__file__), "..", "grafana", "dashboards")

# Title Case (spec #202): every word capitalized except these, unless first; both parts
# of a hyphenated word capitalized; abbreviations keep their usual form.
SMALL_WORDS = {"a", "an", "the", "and", "or", "by", "for", "in", "of", "on", "per", "to", "vs"}
ABBREVIATIONS = {"p75", "p95", "h", "d"}


def load(name):
    with open(os.path.join(DASHBOARDS, name)) as handle:
        return json.load(handle)


def title_case_problems(title):
    """The words of `title` that break the Title Case rule (empty when it follows it)."""
    problems = []
    for index, word in enumerate(title.split()):
        bare = word.strip("()[],:")
        if not bare or not re.search("[A-Za-z]", bare) or bare in ABBREVIATIONS:
            continue
        if index > 0 and bare.lower() in SMALL_WORDS:
            if bare != bare.lower():
                problems.append(word)
            continue
        if any(part and not part[0].isupper() for part in bare.split("-")):
            problems.append(word)
    return problems


def sections(dashboard):
    """[(row title or None, [panel, ...]), ...] in the JSON's order; collapsed rows hold
    their panels inside the row panel."""
    result = [(None, [])]
    for panel in dashboard["panels"]:
        if panel["type"] == "row":
            result.append((panel["title"], list(panel.get("panels", []))))
        else:
            result[-1][1].append(panel)
    return [(row, panels) for row, panels in result if row is not None or panels]


def layout(dashboard):
    """[(row, [(title, x, w, h), ...]), ...]"""
    return [
        (row, [(p["title"], p["gridPos"]["x"], p["gridPos"]["w"], p["gridPos"]["h"]) for p in panels])
        for row, panels in sections(dashboard)
    ]


def all_panels(dashboard):
    return [panel for _, panels in sections(dashboard) for panel in panels]


def overlaps(a, b):
    return not (
        a["x"] + a["w"] <= b["x"]
        or b["x"] + b["w"] <= a["x"]
        or a["y"] + a["h"] <= b["y"]
        or b["y"] + b["h"] <= a["y"]
    )


class TitleCaseCheckerTest(unittest.TestCase):
    def test_accepts_the_rule(self):
        for title in (
            "Sign-Ups per Day",
            "Logins and Checkout",
            "% Paying",
            "Availability (24 h)",
            "Response Time p95",
            "Web Vitals p75 (LCP, INP, FCP, TTFB)",
            "Free Users (Cumulative)",
            "In Range",
        ):
            self.assertEqual(title_case_problems(title), [], title)

    def test_rejects_lower_case_words_and_hyphen_parts(self):
        self.assertEqual(title_case_problems("Sign-ups in range"), ["Sign-ups", "range"])
        self.assertEqual(title_case_problems("Checkout funnel"), ["funnel"])
        self.assertEqual(title_case_problems("p95 probe latency"), ["probe", "latency"])

    def test_rejects_capitalized_small_words_after_the_first(self):
        self.assertEqual(title_case_problems("Sign-Ups Per Day"), ["Per"])
        self.assertEqual(title_case_problems("Logins And Checkout"), ["And"])
        self.assertEqual(title_case_problems("In Range"), [])


class DashboardContract:
    """Checks shared by both dashboards; subclasses set FILE, UID, TITLE, EXPECTED."""

    FILE = UID = TITLE = None
    EXPECTED = []

    @classmethod
    def setUpClass(cls):
        cls.dashboard = load(cls.FILE)

    def test_rows_and_panels_follow_the_spec_in_order(self):
        self.assertEqual(layout(self.dashboard), self.EXPECTED)

    def test_uid_and_title_are_unchanged(self):
        self.assertEqual((self.dashboard["uid"], self.dashboard["title"]), (self.UID, self.TITLE))

    def test_titles_are_title_case_without_excl(self):
        titles = [row for row, _ in sections(self.dashboard) if row]
        titles += [p["title"] for p in all_panels(self.dashboard)]
        titles += [v["label"] for v in self.dashboard["templating"]["list"]]
        for title in titles:
            self.assertEqual(title_case_problems(title), [], title)
            self.assertNotIn("excl.", title)

    def test_every_panel_has_a_description_and_no_data_text(self):
        for panel in all_panels(self.dashboard):
            self.assertTrue(panel.get("description", "").strip(), panel["title"])
            if panel["type"] == "text":  # static Markdown: no data to be missing
                continue
            self.assertTrue(
                panel["fieldConfig"]["defaults"].get("noValue", "").strip(), panel["title"]
            )

    def test_grid_stays_in_24_columns_without_overlaps(self):
        top = [p for p in self.dashboard["panels"]]
        groups = [top] + [p.get("panels", []) for p in top if p["type"] == "row" and p.get("collapsed")]
        for group in groups:
            for panel in group:
                pos = panel["gridPos"]
                self.assertGreaterEqual(pos["x"], 0, panel["title"])
                self.assertLessEqual(pos["x"] + pos["w"], 24, panel["title"])
            for i, a in enumerate(group):
                for b in group[i + 1 :]:
                    self.assertFalse(overlaps(a["gridPos"], b["gridPos"]), (a["title"], b["title"]))

    def test_panels_are_in_reading_order(self):
        top = [(p["gridPos"]["y"], p["gridPos"]["x"]) for p in self.dashboard["panels"]]
        self.assertEqual(top, sorted(top))

    def test_panel_ids_are_unique(self):
        top = self.dashboard["panels"]
        ids = [p["id"] for p in top] + [c["id"] for p in top for c in p.get("panels", [])]
        self.assertEqual(len(ids), len(set(ids)))


class BusinessDashboardTest(DashboardContract, unittest.TestCase):
    FILE = "leetlog-business.json"
    UID = "leetlog-business"
    TITLE = "LeetLog Business"
    EXPECTED = [
        (
            "Users",
            [
                ("Users", 0, 5, 4),
                ("Customers", 5, 5, 4),
                ("% Paying", 10, 4, 4),
                ("Sign-Ups in Range", 14, 5, 4),
                ("Logins in Range", 19, 5, 4),
                ("Sign-Ups per Day", 0, 12, 8),
                ("Sign-Ups (Cumulative)", 12, 12, 8),
                ("Users by Plan", 0, 12, 8),
                ("Free Users (Cumulative)", 12, 4, 8),
                ("Pro Users (Cumulative)", 16, 4, 8),
                ("Lifetime Users (Cumulative)", 20, 4, 8),
            ],
        ),
        (
            "Logins and Checkout",
            [
                ("Logins per Day by Method", 0, 12, 8),
                ("Checkout Funnel in Range", 12, 12, 8),
            ],
        ),
        (
            "Revenue",
            [
                ("Revenue in Range", 0, 24, 4),
                ("Revenue per Day by Plan", 0, 12, 8),
                ("Latest Payments", 12, 12, 8),
            ],
        ),
        (
            "Price Feedback",
            [
                ("Price Feedback in Range", 0, 24, 4),
                ("Latest Price Feedback", 0, 24, 10),
            ],
        ),
    ]
    USER_PANELS = {
        "Users",
        "Customers",
        "% Paying",
        "Sign-Ups in Range",
        "Sign-Ups per Day",
        "Sign-Ups (Cumulative)",
        "Users by Plan",
        "Free Users (Cumulative)",
        "Pro Users (Cumulative)",
        "Lifetime Users (Cumulative)",
    }

    def panel(self, title):
        return next(p for p in all_panels(self.dashboard) if p["title"] == title)

    def sql(self, title):
        return " ".join(t["rawSql"] for t in self.panel(title)["targets"])

    def test_environment_variable_is_unchanged(self):
        env = self.dashboard["templating"]["list"][0]
        self.assertEqual(
            (env["name"], env["label"], env["type"], env["query"], env["regex"]),
            ("env", "Environment", "datasource", "grafana-postgresql-datasource", "/^LeetLog /"),
        )
        self.assertEqual(env["current"]["value"], "leetlog-test")
        self.assertEqual(self.dashboard["time"], {"from": "now-30d", "to": "now"})

    def test_seeded_switch_keeps_its_values(self):
        seeded = self.dashboard["templating"]["list"][1]
        self.assertEqual(
            (seeded["name"], seeded["label"], seeded["query"]),
            ("seeded", "Seeded Accounts in Revenue", "Exclude : false,Include : true"),
        )

    def test_every_panel_reads_the_selected_environment(self):
        for panel in all_panels(self.dashboard):
            self.assertEqual(panel["datasource"]["uid"], "${env}", panel["title"])
            for target in panel["targets"]:
                self.assertEqual(target.get("datasource", {"uid": "${env}"})["uid"], "${env}")

    def test_user_numbers_leave_out_seeded_accounts(self):
        for title in self.USER_PANELS:
            self.assertRegex(self.sql(title), r"not (u\.)?seeded", title)
        for title in self.USER_PANELS | {"Logins in Range"}:
            self.assertIn("Seeded accounts (Personas, Demo user) are left out.", self.panel(title)["description"])

    def test_revenue_panels_follow_the_seeded_switch(self):
        for title in ("Revenue in Range", "Revenue per Day by Plan", "Latest Payments"):
            self.assertIn("${seeded:raw}", self.sql(title), title)

    def test_paying_share_is_a_percentage_of_users(self):
        panel = self.panel("% Paying")
        self.assertEqual(panel["fieldConfig"]["defaults"]["unit"], "percentunit")
        self.assertEqual(panel["fieldConfig"]["defaults"]["decimals"], 1)
        self.assertIn("nullif(count(*), 0)", self.sql("% Paying"))

    def test_cumulative_graphs_step_at_each_sign_up_from_before_the_range(self):
        for title, plan in (
            ("Sign-Ups (Cumulative)", None),
            ("Free Users (Cumulative)", "free"),
            ("Pro Users (Cumulative)", "pro"),
            ("Lifetime Users (Cumulative)", "lifetime"),
        ):
            sql = self.sql(title)
            # Points at the range start and end, not per day: a range shorter than a day still
            # gets a line across it (a per-day series left Last 24 hours with one point).
            self.assertIn("select $__timeFrom()::timestamptz", sql, title)
            self.assertIn("select $__timeTo()::timestamptz", sql, title)
            self.assertNotIn("generate_series", sql, title)
            self.assertNotIn("$__timeFilter", sql, title)  # all Sign-ups before the range count
            self.assertIn("m.created_at <= p.t", sql, title)
            panel = self.panel(title)
            self.assertEqual(panel["fieldConfig"]["defaults"]["custom"]["lineInterpolation"], "stepAfter")
            if plan:
                self.assertIn(f"u.plan = '{plan}'", sql, title)
                self.assertIn("current Plan", panel["description"], title)
            else:
                self.assertIn("last_sign_in_at is not null", sql, title)

    def test_price_feedback_reads_the_view_in_the_range(self):
        for title in ("Price Feedback in Range", "Latest Price Feedback"):
            sql = self.sql(title)
            self.assertIn("from insights.price_feedback", sql, title)
            self.assertIn("$__timeFilter(created_at)", sql, title)
        self.assertIn("count(*)", self.sql("Price Feedback in Range"))

    def test_latest_price_feedback_shows_the_50_newest_with_the_price_in_usd(self):
        sql = self.sql("Latest Price Feedback")
        self.assertIn("order by created_at desc", sql)
        self.assertIn("limit 50", sql)
        self.assertIn("price_cents / 100.0", sql)
        for column in ('"Time"', '"Plan"', '"Price"', '"Viewer"', '"Note"'):
            self.assertIn(column, sql)
        for name in ("'Pro'", "'Lifetime'", "'Visitor'", "'Free'"):
            self.assertIn(name, sql)
        price = next(
            o for o in self.panel("Latest Price Feedback")["fieldConfig"]["overrides"]
            if o["matcher"] == {"id": "byName", "options": "Price"}
        )
        self.assertIn({"id": "unit", "value": "currencyUSD"}, price["properties"])
        self.assertIn({"id": "decimals", "value": 2}, price["properties"])

    def test_login_methods_have_readable_names(self):
        sql = self.sql("Logins per Day by Method")
        for name in ("'Google'", "'Dev Form'", "'Persona'"):
            self.assertIn(name, sql)


SITE_PROBE = (
    "Site probe: an anonymous request for the public sign-in page (/login) every 10 minutes from the "
    "agent VM; no account or cookies."
)
NEEDS_PROD_KEY = "Production shows No data until a Production Supabase key is configured for the collector"


class UsersDashboardTest(DashboardContract, unittest.TestCase):
    """LeetLog Users (spec #494, ADR 0026)."""

    FILE = "leetlog-users.json"
    UID = "leetlog-users"
    TITLE = "LeetLog Users"
    EXPECTED = [
        (
            "Overview",
            [
                ("Users", 0, 4, 4),
                ("Active Today", 4, 4, 4),
                ("Active (7 d)", 8, 4, 4),
                ("Active (30 d)", 12, 4, 4),
                ("Stickiness", 16, 4, 4),
                ("Attempts in Range", 20, 4, 4),
            ],
        ),
        (
            "Engagement",
            [
                ("Active Users per Day", 0, 12, 8),
                ("Attempts per Day", 12, 12, 8),
            ],
        ),
        (
            "Distributions",
            [
                ("Attempts per Usage Day", 0, 8, 8),
                ("Usage Days per User in Range", 8, 8, 8),
                ("Minutes in App per Usage Day", 16, 8, 8),
            ],
        ),
        ("Top Users", [("Top Users in Range", 0, 24, 12)]),
        (
            "Needs Attention",
            [
                ("Activation of Sign-Ups in Range", 0, 8, 9),
                ("Slipping Away", 8, 8, 9),
                ("Near the Problem Limit", 16, 8, 9),
            ],
        ),
    ]

    def panel(self, title):
        return next(p for p in all_panels(self.dashboard) if p["title"] == title)

    def sql(self, title):
        return " ".join(t["rawSql"] for t in self.panel(title)["targets"])

    def test_environment_and_seeded_variables(self):
        env, seeded = self.dashboard["templating"]["list"]
        self.assertEqual(
            (env["name"], env["label"], env["type"], env["query"], env["regex"]),
            ("env", "Environment", "datasource", "grafana-postgresql-datasource", "/^LeetLog /"),
        )
        self.assertEqual(env["current"]["value"], "leetlog-test")
        self.assertEqual(
            (seeded["name"], seeded["label"], seeded["query"], seeded["current"]["value"]),
            ("seeded", "Seeded Accounts", "Exclude : false,Include : true", "false"),
        )
        self.assertEqual(self.dashboard["time"], {"from": "now-30d", "to": "now"})

    def test_every_panel_reads_the_selected_environment(self):
        for panel in all_panels(self.dashboard):
            self.assertEqual(panel["datasource"]["uid"], "${env}", panel["title"])
            for target in panel["targets"]:
                self.assertEqual(target["datasource"]["uid"], "${env}", panel["title"])

    def test_every_panel_follows_the_seeded_switch_and_says_so(self):
        for panel in all_panels(self.dashboard):
            self.assertIn("${seeded:raw}", self.sql(panel["title"]), panel["title"])
            self.assertIn('"Seeded Accounts" is set to Include', panel["description"], panel["title"])

    def test_reads_only_the_named_user_views(self):
        for panel in all_panels(self.dashboard):
            views = set(re.findall(r"insights\.(\w+)", self.sql(panel["title"])))
            self.assertTrue(views, panel["title"])
            self.assertLessEqual(views, {"user_days", "user_accounts"}, panel["title"])

    def test_top_users_names_the_25_most_active_with_their_email(self):
        sql = self.sql("Top Users in Range")
        self.assertIn('a.email as "Email"', sql)
        self.assertRegex(sql, r"order by count\(\*\) desc, sum\(d\.attempts\) desc")
        self.assertTrue(sql.rstrip().endswith("limit 25"))
        columns = re.findall(r' as "([^"]+)"', sql)
        self.assertEqual(
            columns,
            [
                "#", "Name", "Email", "Plan", "Joined", "Last Active", "Usage Days", "Visits",
                "Minutes", "Attempts", "Attempts per Usage Day", "Problems", "Submissions",
            ],
        )

    def test_distributions_have_fixed_buckets_in_order(self):
        def labels(title):
            return re.findall(r"\('([^']+)', \d+, \d+, \d+\)", self.sql(title))

        self.assertEqual(labels("Attempts per Usage Day"), ["0", "1", "2", "3", "4–5", "6–10", "11+"])
        self.assertEqual(labels("Usage Days per User in Range"), ["None", "1", "2–3", "4–7", "8–14", "15+"])
        self.assertEqual(labels("Minutes in App per Usage Day"), ["1–5", "6–15", "16–30", "31–60", "61+"])

    def test_needs_attention_uses_the_glossary_definitions(self):
        slipping = self.sql("Slipping Away")
        self.assertIn("d.day > current_date - 44 and d.day <= current_date - 14", slipping)
        self.assertIn("a.last_active_on <= current_date - 14", slipping)
        self.assertIn("having count(*) >= 3", slipping)
        self.assertIn("a.plan = 'free' and a.problems >= 15", self.sql("Near the Problem Limit"))
        activation = self.sql("Activation of Sign-Ups in Range")
        self.assertIn('filter (where attempts > 0) as "Activated"', activation)
        self.assertIn("$__timeFilter(a.created_at)", activation)

    def test_range_end_keeps_today_of_users_ahead_of_utc(self):
        for panel in all_panels(self.dashboard):
            sql = self.sql(panel["title"])
            if "$__timeTo()" in sql:
                self.assertIn("($__timeTo()::timestamptz + interval '14 hours')::date", sql, panel["title"])

    def test_minutes_panels_say_since_when_they_are_recorded(self):
        for title in ("Minutes in App per Usage Day", "Top Users in Range"):
            self.assertIn("recorded since the Users dashboard shipped", self.panel(title)["description"])


class TechnicalDashboardTest(DashboardContract, unittest.TestCase):
    FILE = "leetlog-technical.json"
    UID = "leetlog-technical"
    TITLE = "LeetLog Technical"
    EXPECTED = [
        (
            "Availability",
            [
                ("Availability (24 h)", 0, 8, 4),
                ("Last Status Code", 8, 8, 4),
                ("Downtime in Range", 16, 8, 4),
                ("Site Probe Results", 0, 24, 5),
            ],
        ),
        (
            "Performance",
            [
                ("Response Time p95", 0, 6, 4),
                ("LCP p75", 6, 6, 4),
                ("INP p75", 12, 6, 4),
                ("CLS p75", 18, 6, 4),
                ("Response Time", 0, 12, 8),
                ("Web Vitals p75 (LCP, INP, FCP, TTFB)", 12, 12, 8),
            ],
        ),
        (
            "Errors",
            [
                ("App Errors in Range", 0, 6, 8),
                ("App Errors per Hour by Source", 6, 18, 8),
                ("Auth Responses by Status Class", 0, 12, 8),
                ("Auth Sign-In Responses", 12, 12, 8),
                ("Latest App Errors", 0, 24, 10),
            ],
        ),
        (
            "Database",
            [
                # two symmetric groups of three, one line each (8 wide, so the titles fit at 1440 px):
                # the Disk, then the Database against its limit
                ("Disk Used", 0, 8, 4),
                ("Disk Available", 8, 8, 4),
                ("Disk Used (%)", 16, 8, 4),
                ("Database Size", 0, 8, 4),
                ("Database Space Remaining", 8, 8, 4),
                ("Database Size Used (%)", 16, 8, 4),
                ("Disk Usage", 0, 12, 8),
                ("Database Size", 12, 12, 8),
                ("Connections", 0, 12, 8),
                ("CPU", 12, 12, 8),
            ],
        ),
        ("Collector", [("Collector Data Age", 0, 24, 8)]),
    ]
    PROBE_PANELS = {
        "Availability (24 h)",
        "Last Status Code",
        "Downtime in Range",
        "Site Probe Results",
        "Response Time p95",
        "Response Time",
    }

    def panel(self, title, type_=None):
        """The panel with this title (and type, for the two "Database Size" panels)."""
        found = [
            p for p in all_panels(self.dashboard) if p["title"] == title and type_ in (None, p["type"])
        ]
        self.assertTrue(found, (title, type_))
        return found[0]

    def exprs(self, panel):
        return [t["expr"] for t in panel["targets"] if "expr" in t]

    def test_environment_variable_is_unchanged(self):
        env = self.dashboard["templating"]["list"][0]
        self.assertEqual(
            (env["name"], env["label"], env["type"], env["query"]),
            ("env", "Environment", "custom", "Test : test,Production : prod"),
        )
        self.assertEqual(env["current"]["value"], "test")
        self.assertEqual(self.dashboard["time"], {"from": "now-24h", "to": "now"})

    def test_collector_row_is_collapsed_and_the_others_are_not(self):
        rows = {p["title"]: p["collapsed"] for p in self.dashboard["panels"] if p["type"] == "row"}
        self.assertEqual(
            rows,
            {"Availability": False, "Performance": False, "Errors": False, "Database": False, "Collector": True},
        )

    def test_one_environment_switch_drives_every_panel(self):
        for panel in all_panels(self.dashboard):
            uid = panel["datasource"]["uid"]
            self.assertIn(uid, {"victoriametrics", "leetlog-${env}"}, panel["title"])
            for target in panel["targets"]:
                self.assertEqual(target["datasource"]["uid"], uid, panel["title"])
                if "expr" in target:
                    # every metric (bare or with a selector) must be scoped to the Environment;
                    # label lists in by (...) are not metrics
                    expr = re.sub(r"\bby\s*\([^)]*\)", "", target["expr"])
                    for name, selector in re.findall(
                        r"\b((?:leetlog|pg|node|http|pgbouncer|max)_[A-Za-z0-9_:]*)(\{[^}]*\})?", expr
                    ):
                        self.assertIn('env="$env"', selector, (panel["title"], name))

    def test_site_probe_panels_share_one_description(self):
        for title in self.PROBE_PANELS:
            self.assertTrue(self.panel(title)["description"].startswith(SITE_PROBE), title)
        for panel in all_panels(self.dashboard):
            self.assertNotRegex(panel["title"], r"(?i)probe latency|/login")

    def value_texts(self, panel):
        """{value: text} of a panel's value mappings."""
        return {
            value: result.get("text")
            for mapping in panel["fieldConfig"]["defaults"]["mappings"]
            if mapping["type"] == "value"
            for value, result in mapping["options"].items()
        }

    def test_last_status_code_names_a_timeout(self):
        self.assertEqual(self.value_texts(self.panel("Last Status Code"))["0"], "Timeout or No Answer")

    def test_disk_panels_read_the_data_volume(self):
        for title in ("Disk Used", "Disk Available", "Disk Used (%)", "Disk Usage"):
            exprs = self.exprs(self.panel(title))
            self.assertTrue(exprs, title)
            for expr in exprs:
                self.assertIn('mountpoint="/data"', expr, title)
                self.assertIn('service_type="db"', expr, title)

    def test_disk_and_limit_gauges_warn_before_read_only(self):
        for title in ("Disk Used (%)", "Database Size Used (%)"):
            panel = self.panel(title)
            self.assertEqual(panel["type"], "gauge", title)
            steps = panel["fieldConfig"]["defaults"]["thresholds"]["steps"]
            self.assertEqual([(s["color"], s["value"]) for s in steps], [("green", None), ("orange", 0.8), ("red", 0.9)])

    def test_database_size_counts_every_database(self):
        for type_ in ("stat", "timeseries"):
            expr = self.exprs(self.panel("Database Size", type_))[0]
            self.assertIn('sum(pg_database_size_bytes{env="$env"})', expr)
            self.assertNotIn("datname", expr)

    def test_limit_comes_from_the_collector_setting(self):
        no_limit = r"\) or \(sum\(pg_database_size_bytes\{env=\"\$env\"\}\) \* 0 - 1\)$"
        gauge = self.panel("Database Size Used (%)")
        expr = " ".join(self.exprs(gauge))
        self.assertIn("/ max(leetlog_database_size_limit_bytes", expr)
        # without a limit the expression falls back to -1, which the mapping names
        self.assertRegex(expr, no_limit)
        self.assertEqual(self.value_texts(gauge)["-1"], "No Limit on This Plan")
        remaining = self.panel("Database Space Remaining")
        self.assertEqual((remaining["type"], remaining["fieldConfig"]["defaults"]["unit"]), ("stat", "bytes"))
        expr = " ".join(self.exprs(remaining))
        self.assertIn(
            '(max(leetlog_database_size_limit_bytes{env="$env"}) - sum(pg_database_size_bytes{env="$env"}))',
            expr,
        )
        self.assertRegex(expr, no_limit)
        self.assertEqual(self.value_texts(remaining)["-1"], "No Limit on This Plan")
        line = self.panel("Database Size", "timeseries")
        self.assertIn("leetlog_database_size_limit_bytes", " ".join(self.exprs(line)))
        self.assertIn('"dash"', json.dumps(line["fieldConfig"]["overrides"]))

    def test_database_and_auth_panels_say_they_need_a_production_key(self):
        database = dict(self.EXPECTED)["Database"]
        for title in {title for title, *_ in database} | {"Auth Responses by Status Class", "Auth Sign-In Responses"}:
            self.assertIn(NEEDS_PROD_KEY, self.panel(title)["description"], title)


# The spec's metric contract (#401): the Code Insights dashboard queries nothing else.
CODE_METRICS = {
    "leetlog_code_deployments",
    "leetlog_code_releases_deployed_30d",
    "leetlog_code_lead_time_seconds_30d",
    "leetlog_code_change_failure_ratio_30d",
    "leetlog_code_recovery_time_seconds_30d",
    "leetlog_code_failed_deployments_30d",
    "leetlog_code_lines",
    "leetlog_code_prs_merged",
    "leetlog_code_prs_merged_30d",
    "leetlog_code_pr_size_lines_30d",
    "leetlog_code_prs_by_size_30d",
    "leetlog_code_pr_cycle_time_seconds_30d",
    "leetlog_code_prs_open",
    "leetlog_code_pr_oldest_open_age_seconds",
    "leetlog_code_pipeline_success_ratio_30d",
    "leetlog_code_pipeline_duration_seconds_30d",
    "leetlog_collector_last_success_timestamp",
}


class CodeInsightsDashboardTest(DashboardContract, unittest.TestCase):
    FILE = "leetlog-code-insights.json"
    UID = "leetlog-code"
    TITLE = "LeetLog Code Insights"
    EXPECTED = [
        (
            "DORA (Last 30 d)",
            [
                ("Deployment Frequency", 0, 6, 5),
                ("Lead Time for Changes", 6, 6, 5),
                ("Change Failure Rate", 12, 6, 5),
                ("Recovery Time", 18, 6, 5),
                # each tile's trend right below it
                ("Deployment Trend", 0, 6, 8),
                ("Lead Time Trend", 6, 6, 8),
                ("Failure Rate Trend", 12, 6, 8),
                ("Recovery Time Trend", 18, 6, 8),
                ("Production Deployments per Day", 0, 24, 7),
            ],
        ),
        (
            "Delivery",
            [
                ("PRs Merged (30 d)", 0, 6, 5),
                ("PR Cycle Time (30 d)", 6, 6, 5),
                ("Open PRs", 12, 6, 5),
                ("Oldest Open PR", 18, 6, 5),
                # each tile's trend right below it; open PRs and the oldest one's age share one
                ("PRs Merged per Day", 0, 6, 8),
                ("PR Cycle Time (Trailing 30 d)", 6, 6, 8),
                ("Open PRs Over Time", 12, 12, 8),
            ],
        ),
        (
            "Codebase",
            [
                # tiles on the DORA row's columns
                ("Lines of Code", 0, 6, 5),
                ("Main Pipeline Success (30 d)", 6, 6, 5),
                ("Main Pipeline Duration (30 d)", 12, 6, 5),
                ("PR Size (30 d)", 18, 6, 5),
                ("Lines of Code by Area", 0, 18, 8),
                ("PRs by Size (30 d)", 18, 6, 8),
            ],
        ),
        ("Collector", [("How It Runs", 0, 24, 7), ("Code Data Age", 0, 24, 8)]),
    ]
    # Title -> (metric, unit, threshold steps from the grill doc's DORA tiers, no-data text)
    TILES = {
        "Deployment Frequency": (
            "leetlog_code_releases_deployed_30d",
            "short",
            [("red", None), ("orange", 1), ("blue", 4), ("green", 30)],
            "No Deployments",
        ),
        "Lead Time for Changes": (
            "leetlog_code_lead_time_seconds_30d",
            "s",
            [("green", None), ("blue", 86400), ("orange", 7 * 86400), ("red", 30 * 86400)],
            "No Deployments",
        ),
        # <= 5 % is Elite: the next tier starts just above it
        "Change Failure Rate": (
            "leetlog_code_change_failure_ratio_30d",
            "percentunit",
            [("green", None), ("blue", 0.0501), ("orange", 0.1001), ("red", 0.1501)],
            "No Deployments",
        ),
        "Recovery Time": (
            "leetlog_code_recovery_time_seconds_30d",
            "s",
            [("green", None), ("blue", 3600), ("orange", 86400), ("red", 7 * 86400)],
            "No Failures",
        ),
    }

    def panel(self, title):
        return next(p for p in all_panels(self.dashboard) if p["title"] == title)

    def exprs(self, panel):
        return [t["expr"] for t in panel.get("targets", [])]

    def test_defaults_to_30_days_refreshing_every_15_minutes(self):
        self.assertEqual(self.dashboard["time"], {"from": "now-30d", "to": "now"})
        self.assertEqual(self.dashboard["refresh"], "15m")
        self.assertEqual(self.dashboard["tags"], ["leetlog", "insights"])

    def test_collector_row_is_collapsed_and_dora_is_not(self):
        rows = {p["title"]: p["collapsed"] for p in self.dashboard["panels"] if p["type"] == "row"}
        self.assertEqual(rows, {"DORA (Last 30 d)": False, "Delivery": False, "Codebase": False, "Collector": True})

    def test_every_panel_reads_victoriametrics_and_only_contract_metrics(self):
        for panel in all_panels(self.dashboard):
            if panel["type"] == "text":  # How It Runs: no query
                continue
            self.assertEqual(panel["datasource"]["uid"], "victoriametrics", panel["title"])
            for target in panel["targets"]:
                self.assertEqual(target["datasource"]["uid"], "victoriametrics", panel["title"])
                for name in re.findall(r"\bleetlog_[a-z0-9_]+", target["expr"]):
                    self.assertIn(name, CODE_METRICS, panel["title"])

    def test_says_where_its_data_comes_from(self):
        # the collector is a systemd timer on the VM: the dashboard must point at it, not leave it to memory
        links = {link["title"]: link["url"] for link in self.dashboard["links"]}
        self.assertTrue(links["How It Runs"].endswith("ops/insights/README.md#the-code-insights-collector"))
        self.assertTrue(links["Definitions"].endswith("docs/specs/code-insights-grill.md"))
        self.assertIn("labels=incident", links["Record an Incident"])
        content = self.panel("How It Runs")["options"]["content"]
        for needle in ("leetlog-code-insights.timer", "journalctl -u leetlog-code-insights", "disable --now", "ops/insights"):
            self.assertIn(needle, content)

    def test_dora_tiles_show_the_last_value_coloured_by_tier(self):
        for title, (metric, unit, steps, no_value) in self.TILES.items():
            panel = self.panel(title)
            defaults = panel["fieldConfig"]["defaults"]
            self.assertEqual(panel["type"], "stat", title)
            # 2 h, not days: when the 30-day window empties, the tile shows its no-data text, not an
            # older day's value (the collector writes the value at "now" every 15 minutes)
            self.assertEqual(self.exprs(panel), [f"max without (gen) (last_over_time({metric}[2h]))"], title)
            self.assertTrue(panel["targets"][0]["instant"], title)
            self.assertEqual(defaults["unit"], unit, title)
            self.assertEqual([(s["color"], s["value"]) for s in defaults["thresholds"]["steps"]], steps, title)
            self.assertEqual(defaults["noValue"], no_value, title)
            self.assertRegex(panel["description"], r"DORA tiers: Elite .+, High .+, Medium .+, Low .+\.$", title)
            self.assertIn("last 30 days", panel["description"], title)

    def test_deployments_per_day_are_stacked_daily_bars_by_result(self):
        panel = self.panel("Production Deployments per Day")
        custom = panel["fieldConfig"]["defaults"]["custom"]
        self.assertEqual((custom["drawStyle"], custom["stacking"]["mode"], panel["interval"]), ("bars", "normal", "1d"))
        self.assertEqual(
            self.exprs(panel),
            [
                'max without (gen) (leetlog_code_deployments{result="success"})',
                'max without (gen) (leetlog_code_deployments{result="failure"})',
            ],
        )

    # Title -> (metric, unit, no-data text); trailing-30 d tiles say so in their description
    DELIVERY_TILES = {
        "PRs Merged (30 d)": ("leetlog_code_prs_merged_30d", "short", "No PRs Merged"),
        "PR Cycle Time (30 d)": ("leetlog_code_pr_cycle_time_seconds_30d", "s", "No PRs Merged"),
        "Open PRs": ("leetlog_code_prs_open", "short", "No data"),
        "Oldest Open PR": ("leetlog_code_pr_oldest_open_age_seconds", "s", "No data"),
    }

    def test_delivery_tiles_show_the_last_value_without_tier_colours(self):
        for title, (metric, unit, no_value) in self.DELIVERY_TILES.items():
            panel = self.panel(title)
            defaults = panel["fieldConfig"]["defaults"]
            self.assertEqual(panel["type"], "stat", title)
            self.assertEqual(self.exprs(panel), [f"max without (gen) (last_over_time({metric}[2h]))"], title)
            self.assertTrue(panel["targets"][0]["instant"], title)
            self.assertEqual((defaults["unit"], defaults["noValue"]), (unit, no_value), title)
            self.assertEqual(panel["options"]["colorMode"], "none", title)  # no tiers: no judgement colour
            if title.endswith("(30 d)"):
                self.assertIn("last 30 days", panel["description"], title)

    def test_oldest_open_pr_reads_no_open_prs_at_zero(self):
        mappings = self.panel("Oldest Open PR")["fieldConfig"]["defaults"]["mappings"]
        self.assertEqual(mappings[0]["options"]["0"]["text"], "No Open PRs")

    def test_prs_merged_per_day_are_stacked_daily_bars_with_a_fixed_colour_per_author_kind(self):
        panel = self.panel("PRs Merged per Day")
        custom = panel["fieldConfig"]["defaults"]["custom"]
        self.assertEqual((custom["drawStyle"], custom["stacking"]["mode"], panel["interval"]), ("bars", "normal", "1d"))
        kinds = ["owner", "agent", "renovate", "other"]
        self.assertEqual(self.exprs(panel), [f'max without (gen) (leetlog_code_prs_merged{{author="{k}"}})' for k in kinds])
        legends = [t["legendFormat"] for t in panel["targets"]]
        self.assertEqual(legends, ["Owner", "Agent", "Renovate", "Other"])
        colours = {
            o["matcher"]["options"]: o["properties"][0]["value"]["fixedColor"] for o in panel["fieldConfig"]["overrides"]
        }
        self.assertEqual(set(colours), set(legends))
        self.assertEqual(len(set(colours.values())), 4)  # distinct

    def test_open_prs_over_time_puts_the_oldest_age_on_the_right_axis(self):
        panel = self.panel("Open PRs Over Time")
        self.assertEqual(
            self.exprs(panel),
            [
                "max without (gen) (leetlog_code_prs_open)",
                "max without (gen) (leetlog_code_pr_oldest_open_age_seconds)",
            ],
        )
        age = next(o for o in panel["fieldConfig"]["overrides"] if o["matcher"]["options"] == "Oldest Open PR Age")
        self.assertIn({"id": "custom.axisPlacement", "value": "right"}, age["properties"])
        self.assertIn({"id": "unit", "value": "s"}, age["properties"])

    def test_code_metrics_are_read_across_generations(self):
        # The collector writes each changed history under a new gen label and deletes the
        # older ones right after; max without (gen) hides the moment both exist.
        for panel in all_panels(self.dashboard):
            for expr in self.exprs(panel):
                if "leetlog_code_" in expr:
                    self.assertTrue(expr.startswith("max without (gen) ("), (panel["title"], expr))

    # Title -> (query, unit, threshold steps or None for a plain value, no-data text)
    CODEBASE_TILES = {
        "Lines of Code": (
            "max without (gen) (sum by (gen) (last_over_time(leetlog_code_lines[2h])))",
            "short",
            None,
            "No data",
        ),
        "Main Pipeline Success (30 d)": (
            "max without (gen) (last_over_time(leetlog_code_pipeline_success_ratio_30d[2h]))",
            "percentunit",
            [("red", None), ("orange", 0.75), ("green", 0.9)],
            "No Runs",
        ),
        "Main Pipeline Duration (30 d)": (
            "max without (gen) (last_over_time(leetlog_code_pipeline_duration_seconds_30d[2h]))",
            "s",
            None,
            "No Successful Runs",
        ),
        "PR Size (30 d)": (
            "max without (gen) (last_over_time(leetlog_code_pr_size_lines_30d[2h]))",
            "suffix: lines",
            None,
            "No PRs Merged",
        ),
    }

    def test_codebase_tiles_show_the_last_value(self):
        for title, (expr, unit, steps, no_value) in self.CODEBASE_TILES.items():
            panel = self.panel(title)
            defaults = panel["fieldConfig"]["defaults"]
            self.assertEqual(panel["type"], "stat", title)
            self.assertEqual(self.exprs(panel), [expr], title)
            self.assertTrue(panel["targets"][0]["instant"], title)
            self.assertEqual((defaults["unit"], defaults["noValue"]), (unit, no_value), title)
            if steps:
                self.assertEqual([(s["color"], s["value"]) for s in defaults["thresholds"]["steps"]], steps, title)
                self.assertEqual(panel["options"]["colorMode"], "background", title)
            else:
                self.assertEqual(panel["options"]["colorMode"], "none", title)
        for title in ("Main Pipeline Success (30 d)", "Main Pipeline Duration (30 d)"):
            self.assertIn("Deploy to Test runs on main", self.panel(title)["description"], title)

    def test_lines_of_code_are_stacked_by_area_in_distinct_colours(self):
        panel = self.panel("Lines of Code by Area")
        custom = panel["fieldConfig"]["defaults"]["custom"]
        self.assertEqual((custom["stacking"]["mode"], panel["interval"]), ("normal", "1d"))
        areas = ["app", "tests", "database", "extension", "ops", "docs"]
        self.assertEqual(self.exprs(panel), [f'max without (gen) (leetlog_code_lines{{area="{a}"}})' for a in areas])
        legends = [t["legendFormat"] for t in panel["targets"]]
        self.assertEqual(legends, ["App", "Tests", "Database", "Extension", "Ops & Scripts", "Docs"])
        colours = {o["matcher"]["options"]: o["properties"][0]["value"]["fixedColor"] for o in panel["fieldConfig"]["overrides"]}
        self.assertEqual(set(colours), set(legends))
        self.assertEqual(len(set(colours.values())), len(legends))

    def test_prs_by_size_are_bars_from_xs_to_xl(self):
        panel = self.panel("PRs by Size (30 d)")
        self.assertEqual(panel["type"], "bargauge")
        sizes = ["XS", "S", "M", "L", "XL"]
        self.assertEqual(
            self.exprs(panel),
            [f'max without (gen) (last_over_time(leetlog_code_prs_by_size_30d{{size="{s}"}}[2h]))' for s in sizes],
        )
        self.assertEqual(
            [t["legendFormat"] for t in panel["targets"]],
            ["XS (≤ 10)", "S (≤ 100)", "M (≤ 400)", "L (≤ 1,000)", "XL (> 1,000)"],
        )
        self.assertIn("XS ≤ 10, S ≤ 100, M ≤ 400, L ≤ 1,000, XL > 1,000", panel["description"])

    def test_data_age_reads_the_code_job(self):
        self.assertEqual(
            self.exprs(self.panel("Code Data Age")),
            ['time() - max(leetlog_collector_last_success_timestamp{job="code"})'],
        )


if __name__ == "__main__":
    unittest.main()
