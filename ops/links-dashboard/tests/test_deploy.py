"""Deploy files: the dashboard binds to the Tailscale IP only and systemd owns restarts."""

import configparser
from pathlib import Path

import pytest
import yaml

ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture
def service():
    compose = yaml.safe_load((ROOT / "compose.yaml").read_text())
    (service,) = compose["services"].values()
    return service


@pytest.fixture
def unit():
    parser = configparser.ConfigParser(strict=False, interpolation=None)
    parser.optionxform = str
    parser.read_string((ROOT / "deploy" / "leetlog-links-dashboard.service").read_text())
    return parser


@pytest.fixture
def env_example():
    lines = (ROOT / ".env.example").read_text().splitlines()
    pairs = (line.split("=", 1) for line in lines if line and not line.startswith("#"))
    return dict(pairs)


def test_port_requires_bind_host_and_defaults_to_3910(service):
    assert service["ports"] == ["${BIND_HOST:?set BIND_HOST in .env}:${PORT:-3910}:8080"]


def test_container_gets_bind_host_for_the_grafana_links(service):
    assert service["environment"] == {"BIND_HOST": "${BIND_HOST:?set BIND_HOST in .env}"}


def test_env_example_leaves_bind_host_to_the_installer(env_example):
    assert env_example == {"BIND_HOST": "", "PORT": "3910"}


def test_installer_fills_bind_host_from_tailscale():
    script = (ROOT / "deploy" / "install.sh").read_text()
    assert "tailscale ip -4" in script


@pytest.mark.parametrize(
    "path",
    [
        "compose.yaml",
        ".env.example",
        "deploy/leetlog-links-dashboard.service",
        "deploy/install.sh",
        "deploy/wait-for-bind-host.sh",
    ],
)
def test_nothing_binds_to_all_interfaces(path):
    assert "0.0.0.0" not in (ROOT / path).read_text()


def test_docker_does_not_restart_the_container(service):
    assert service["restart"] == "no"


def test_systemd_restarts_the_service_always(unit):
    assert unit["Service"]["Restart"] == "always"
    assert unit["Install"]["WantedBy"] == "multi-user.target"


def test_systemd_starts_after_docker_and_tailscale(unit):
    after = unit["Unit"]["After"].split()
    assert {"docker.service", "tailscaled.service", "network-online.target"} <= set(after)
    assert unit["Unit"]["Requires"] == "docker.service"


def test_systemd_runs_the_prebuilt_image_in_the_foreground(unit):
    start = unit["Service"]["ExecStart"].split()
    assert start[:3] == ["/usr/bin/docker", "compose", "up"]
    assert {"--no-build", "--abort-on-container-exit"} <= set(start)
    assert unit["Service"]["WorkingDirectory"] == "/opt/leetlog-links-dashboard"
