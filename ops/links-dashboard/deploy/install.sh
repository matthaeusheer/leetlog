#!/usr/bin/env bash
# Deploy or update LeetLog Links on the agent VM as a systemd service.
#
#   ops/links-dashboard/deploy/install.sh              install or update
#   ops/links-dashboard/deploy/install.sh --uninstall  stop and remove everything
#
# Run as a user in the docker group with sudo. Safe to rerun.
set -euo pipefail

NAME=leetlog-links-dashboard
TARGET=/opt/$NAME
UNIT=/etc/systemd/system/$NAME.service
IMAGE=$NAME:local
SRC=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)

log() { printf '==> %s\n' "$*"; }

do_uninstall() {
  log "Stopping and removing $NAME"
  if [[ -f $UNIT ]]; then
    sudo systemctl disable --now "$NAME" || true
    sudo rm -f "$UNIT"
    sudo systemctl daemon-reload
    sudo systemctl reset-failed "$NAME" 2>/dev/null || true
  fi
  if [[ -d $TARGET ]]; then
    (cd "$TARGET" && docker compose down --remove-orphans) || true
    sudo rm -rf "$TARGET"
  fi
  docker image rm "$IMAGE" 2>/dev/null || true
  log "Uninstalled"
}

do_install() {
  log "Syncing $SRC to $TARGET"
  sudo mkdir -p "$TARGET"
  sudo rsync -a --delete --chown=root:root --chmod=go-w \
    --exclude .env --exclude tests --exclude docs --exclude .venv \
    --exclude __pycache__ --exclude .pytest_cache --exclude .ruff_cache \
    "$SRC/" "$TARGET/"

  if [[ ! -f $TARGET/.env ]]; then
    log "Creating $TARGET/.env from .env.example"
    sudo install -m 0644 "$TARGET/.env.example" "$TARGET/.env"
  fi
  if sudo grep -qx 'BIND_HOST=' "$TARGET/.env"; then
    local ip
    ip=$(tailscale ip -4 | head -n1 || true)
    [[ -n $ip ]] || { log "No Tailscale IP: start Tailscale, then rerun"; exit 1; }
    log "Binding to the Tailscale IP $ip"
    sudo sed -i "s/^BIND_HOST=.*/BIND_HOST=$ip/" "$TARGET/.env"
  fi

  log "Building $IMAGE"
  (cd "$TARGET" && docker compose build)

  log "Installing $UNIT"
  sudo install -m 0644 "$TARGET/deploy/$NAME.service" "$UNIT"
  sudo systemctl daemon-reload
  sudo systemctl enable "$NAME"
  # restart also starts a stopped service and picks up a new image or .env.
  sudo systemctl restart "$NAME"

  # The address the service binds: BIND_HOST from .env, PORT with the compose default.
  local url
  # shellcheck disable=SC1091
  url=$(
    . "$TARGET/.env"
    echo "http://${BIND_HOST:?BIND_HOST is not set in $TARGET/.env}:${PORT:-3910}"
  )
  # 90 s covers the unit's 60 s wait for the Tailscale IP plus startup.
  log "Waiting for $url/health"
  for _ in {1..90}; do
    if curl -fsS --max-time 2 "$url/health" >/dev/null 2>&1; then
      log "Healthy: $url"
      return 0
    fi
    sleep 1
  done
  echo "$NAME did not become healthy. Check: sudo journalctl -u $NAME -n 50" >&2
  return 1
}

case ${1:-} in
  "") do_install ;;
  --uninstall) do_uninstall ;;
  *)
    echo "usage: $0 [--uninstall]" >&2
    exit 2
    ;;
esac
