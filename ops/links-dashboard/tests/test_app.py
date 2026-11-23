import re
from pathlib import Path
from urllib.parse import urlparse

import pytest
from markupsafe import escape

from app import app
from links import TILES

ICONS = Path(__file__).resolve().parent.parent / "static" / "icons"

REPO = "https://github.com/matthaeusheer/leetlog"
GRAFANA = (
    "http://100.92.170.15:3900/d/default-home-dashboard/home"
    "?from=now-6h&to=now&timezone=browser&refresh=30s"
)

# The spec's tiles and links (issues #183, #184), written out independently of links.py.
EXPECTED = {
    "Live": [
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
        ("ArgoCD", "http://100.92.170.15:3900/"),
        ("Grafana", GRAFANA),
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


def test_index_shows_every_tile_and_link(page):
    for tile, links in EXPECTED.items():
        assert f">{tile}</h2>" in page
        for name, url in links:
            assert f">{escape(name)}</span>" in page
            assert f'href="{escape(url)}"' in page
