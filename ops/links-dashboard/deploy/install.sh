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

  log "Building $IMAGE"
  (cd "$TARGET" && docker compose build)

  log "Installing $UNIT"
  sudo install -m 0644 "$TARGET/deploy/$NAME.service" "$UNIT"
  sudo systemctl daemon-reload
  sudo systemctl enable "$NAME"
  # restart also starts a stopped service and picks up a new image or .env.
  sudo systemctl restart "$NAME"

  # Same values the service sees: unit defaults, overridden by .env.
  local bind_host=100.92.170.15 port=3910 key value
  while IFS='=' read -r key value; do
    case $key in
      BIND_HOST) bind_host=$value ;;
      PORT) port=$value ;;
    esac
  done <"$TARGET/.env"

  local url="http://$bind_host:$port"
  log "Waiting for $url/health"
  for _ in {1..60}; do
    if curl -fsS --max-time 2 "$url/health" >/dev/null 2>&1; then
      log "Healthy: $url"
      return 0
    fi
    sleep 1
  done
  echo "$NAME did not become healthy. Check: journalctl -u $NAME -n 50" >&2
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
