import re
from pathlib import Path
from urllib.parse import urlparse

import pytest
from markupsafe import escape

from app import app
from links import TILES

ICONS = Path(__file__).resolve().parent.parent / "static" / "icons"

REPO = "https://github.com/matthaeusheer/leetlog"
VM = "http://192.0.2.10:3900"  # BIND_HOST from conftest.py

# The spec's tiles and links (issues #183, #184, #202), written out independently of links.py.
EXPECTED = {
    "App": [
        ("Test", "https://leetlog-test.vercel.app"),
        ("Prod", "https://leetlog-prod.vercel.app"),
    ],
    "Platforms": [
        ("Supabase", "https://supabase.com/dashboard/projects"),
        ("Vercel", "https://vercel.com/dashboard"),
        ("Stripe (test)", "https://dashboard.stripe.com/test/dashboard"),
        ("Stripe (live)", "https://dashboard.stripe.com/dashboard"),
        ("Google Auth Platform", "https://console.cloud.google.com/auth/overview"),
    ],
    "Ops": [
        ("Hetzner", "https://console.hetzner.com/projects/16881219/servers/177099967/graphs"),
        (
            "Business Dashboard",
            f"{VM}/d/leetlog-business/leetlog-business?var-env=leetlog-prod",
        ),
        ("App Insights (Test)", f"{VM}/d/leetlog-technical/leetlog-technical?var-env=test"),
        ("App Insights (Prod)", f"{VM}/d/leetlog-technical/leetlog-technical?var-env=prod"),
        ("Code Insights", f"{VM}/d/leetlog-code/leetlog-code-insights"),
        (
            "Agent VM",
            f"{VM}/d/agent-vm/agent-vm?from=now-6h&to=now&timezone=browser&refresh=30s",
        ),
        ("Renovate", "https://developer.mend.io/github/matthaeusheer/leetlog"),
        ("GoDaddy", "https://dcc.godaddy.com/control/portfolio/leetlog.dev/settings?tab=dns"),
        ("ImprovMX", "https://app.improvmx.com/"),
        ("Resend", "https://resend.com/domains"),
    ],
    "GitHub": [
        ("Repository", REPO),
        ("Pull requests", f"{REPO}/pulls"),
        ("Issues", f"{REPO}/issues"),
        ("Actions", f"{REPO}/actions"),
        ("Releases", f"{REPO}/releases"),
    ],
}


@pytest.fixture
def client():
    app.config["TESTING"] = True
    return app.test_client()


@pytest.fixture
def page(client):
    response = client.get("/")
    assert response.status_code == 200
    return response.get_data(as_text=True)


def test_health_reports_healthy(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.get_json() == {"status": "healthy"}


def configured_links():
    return [link for tile in TILES for link in tile["links"]]


def test_every_configured_link_is_rendered(page):
    for link in configured_links():
        assert f">{escape(link['name'])}</span>" in page
        assert f'href="{escape(link["url"])}"' in page


def test_every_configured_url_is_http_or_https():
    for link in configured_links():
        assert urlparse(link["url"]).scheme in {"http", "https"}, link


def test_every_configured_icon_exists():
    for link in configured_links():
        assert (ICONS / link["icon"]).is_file(), link["icon"]


def test_every_rendered_icon_is_served(client, page):
    for link in configured_links():
        src = f"/static/icons/{link['icon']}"
        assert f'src="{src}"' in page
        response = client.get(src)
        assert response.status_code == 200, src
        assert response.mimetype == "image/svg+xml", src


def test_page_has_search_export_copy_and_source(page):
    assert 'id="search"' in page
    assert "Ctrl+K" in page
    assert 'id="export-bookmarks"' in page
    assert page.count('class="copy"') == len(configured_links())
    assert 'href="https://github.com/matthaeusheer/leetlog/tree/main/ops/links-dashboard"' in page


def test_links_open_in_a_new_tab_without_opener(page):
    assert page.count('target="_blank" rel="noopener noreferrer"') >= len(configured_links())


def test_page_loads_nothing_from_a_cdn(client, page):
    # Every stylesheet and script is served by the app itself.
    for asset in re.findall(r'<(?:script|link)[^>]+(?:src|href)="([^"]+)"', page):
        assert asset.startswith("/static/"), asset
        assert client.get(asset).status_code == 200, asset


def test_tiles_and_links_match_the_spec_in_order():
    assert [tile["title"] for tile in TILES] == list(EXPECTED)
    for tile in TILES:
        assert [(link["name"], link["url"]) for link in tile["links"]] == EXPECTED[tile["title"]]


def test_ops_links_show_their_brand_icons():
    ops = next(tile for tile in TILES if tile["title"] == "Ops")
    assert {link["name"]: link["icon"] for link in ops["links"]} == {
        "Hetzner": "hetzner.svg",
        "Business Dashboard": "grafana.svg",
        "App Insights (Test)": "grafana.svg",
        "App Insights (Prod)": "grafana.svg",
        "Code Insights": "grafana.svg",
        "Agent VM": "grafana.svg",
        "Renovate": "renovate.svg",
        "GoDaddy": "godaddy.svg",
        "ImprovMX": "improvmx.svg",
        "Resend": "resend.svg",
    }


def test_argocd_is_gone(page):
    assert not (ICONS / "argo.svg").exists()
    assert "argocd" not in page.lower()
    assert "argo.svg" not in page


def test_index_shows_every_tile_and_link(page):
    for tile, links in EXPECTED.items():
        assert f">{tile}</h2>" in page
        for name, url in links:
            assert f">{escape(name)}</span>" in page
            assert f'href="{escape(url)}"' in page
