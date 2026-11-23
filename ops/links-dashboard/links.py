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
"""

REPO = "https://github.com/matthaeusheer/leetlog"
VM = "http://100.92.170.15:3900"

TILES = [
    {
        "title": "Live",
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
            # Port 3900 serves Grafana today; update once ArgoCD runs elsewhere.
            {"name": "ArgoCD", "url": f"{VM}/", "icon": "argo.svg"},
            {
                "name": "Grafana",
                "url": f"{VM}/d/default-home-dashboard/home"
                "?from=now-6h&to=now&timezone=browser&refresh=30s",
                "icon": "grafana.svg",
            },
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
