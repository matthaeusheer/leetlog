"""Every link on the dashboard. Edit this file to add, remove or change links.

Each tile is a title and a list of links. Each link has:
    name: short label shown on the row
    url:  where it opens (http or https)
    icon: an SVG file name in static/icons/

The platform links point at top-level dashboards on purpose, so they work for any
account. To deep-link into one project, replace the URL, for example:
    Supabase  https://supabase.com/dashboard/project/<project ref>
    Vercel    https://vercel.com/<team>/<project>
    Google    https://console.cloud.google.com/auth/overview?project=<project id>

The Ops links are deep links on purpose: Hetzner opens the agent VM's own server,
and the Grafana links open dashboards on the agent VM (VM).
"""

import os

REPO = "https://github.com/matthaeusheer/leetlog"
# Grafana on the agent VM: same host the dashboard binds to (BIND_HOST, set by compose).
# Loopback when unset, e.g. a plain `docker run` on a laptop.
VM = f"http://{os.environ.get('BIND_HOST') or '127.0.0.1'}:3900"

TILES = [
    {
        "title": "App",
        "links": [
            {"name": "Test", "url": "https://leetlog-test.vercel.app", "icon": "leetlog.svg"},
            {"name": "Prod", "url": "https://leetlog-prod.vercel.app", "icon": "leetlog.svg"},
        ],
    },
    {
        "title": "Platforms",
        "links": [
            {
                "name": "Supabase",
                "url": "https://supabase.com/dashboard/projects",
                "icon": "supabase.svg",
            },
            {"name": "Vercel", "url": "https://vercel.com/dashboard", "icon": "vercel.svg"},
            {
                "name": "Stripe (test)",
                "url": "https://dashboard.stripe.com/test/dashboard",
                "icon": "stripe.svg",
            },
            {
                "name": "Stripe (live)",
                "url": "https://dashboard.stripe.com/dashboard",
                "icon": "stripe.svg",
            },
            {
                "name": "Google Auth Platform",
                "url": "https://console.cloud.google.com/auth/overview",
                "icon": "googlecloud.svg",
            },
        ],
    },
    {
        "title": "Ops",
        "links": [
            {
                "name": "Hetzner",
                "url": "https://console.hetzner.com/projects/16881219/servers/177099967/graphs",
                "icon": "hetzner.svg",
            },
            # The Grafana links keep the dashboards' default time range; only the
            # Environment variable (`env`) is set. Its values differ per dashboard:
            # Business's `env` is a data source variable (uids leetlog-test /
            # leetlog-prod), Technical's a custom variable (test / prod). Code
            # Insights has no variables.
            {
                "name": "Business Dashboard",
                "url": f"{VM}/d/leetlog-business/leetlog-business?var-env=leetlog-prod",
                "icon": "grafana.svg",
            },
            {
                "name": "App Insights (Test)",
                "url": f"{VM}/d/leetlog-technical/leetlog-technical?var-env=test",
                "icon": "grafana.svg",
            },
            {
                "name": "App Insights (Prod)",
                "url": f"{VM}/d/leetlog-technical/leetlog-technical?var-env=prod",
                "icon": "grafana.svg",
            },
            {
                "name": "Code Insights",
                "url": f"{VM}/d/leetlog-code/leetlog-code-insights",
                "icon": "grafana.svg",
            },
            {
                "name": "Agent VM",
                "url": f"{VM}/d/agent-vm/agent-vm?from=now-6h&to=now&timezone=browser&refresh=30s",
                "icon": "grafana.svg",
            },
            {
                "name": "Renovate",
                "url": "https://developer.mend.io/github/matthaeusheer/leetlog",
                "icon": "renovate.svg",
            },
            {
                "name": "GoDaddy",
                "url": "https://dcc.godaddy.com/control/portfolio/leetlog.dev/settings?tab=dns",
                "icon": "godaddy.svg",
            },
            {"name": "ImprovMX", "url": "https://app.improvmx.com/", "icon": "improvmx.svg"},
            {"name": "Resend", "url": "https://resend.com/domains", "icon": "resend.svg"},
        ],
    },
    {
        "title": "GitHub",
        "links": [
            {"name": "Repository", "url": REPO, "icon": "github.svg"},
            {"name": "Pull requests", "url": f"{REPO}/pulls", "icon": "github.svg"},
            {"name": "Issues", "url": f"{REPO}/issues", "icon": "github.svg"},
            {"name": "Actions", "url": f"{REPO}/actions", "icon": "github.svg"},
            {"name": "Releases", "url": f"{REPO}/releases", "icon": "github.svg"},
        ],
    },
]
