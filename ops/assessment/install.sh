#!/usr/bin/env bash
# Install (or remove) LeetLog's Assessment worker on the agent VM: the bundled worker in
# /opt/leetlog-assessment, its settings in /etc/leetlog-assessment/worker.env (root only) and
# leetlog-assessment.{service,timer} (every minute, as the user that holds the Claude login).
#
#   sudo ops/assessment/install.sh              build, install or update; safe to re-run
#   sudo ops/assessment/install.sh --uninstall  remove the units and /opt/leetlog-assessment
#
# Run it with sudo as the VM user that holds the Claude login (claude-agent), or set
# ASSESSMENT_USER. The database logins come first: ops/assessment/README.md.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
ETC=/etc/leetlog-assessment
ENV_FILE="$ETC/worker.env"
OPT=/opt/leetlog-assessment
SERVICE=leetlog-assessment.service
TIMER=leetlog-assessment.timer
WORKER_USER="${ASSESSMENT_USER:-${SUDO_USER:-}}"

log() { printf '==> %s\n' "$*"; }
die() {
  echo "$*" >&2
  exit 1
}

[[ $EUID -eq 0 ]] || die "Run as root: sudo $0 $*"

as_worker() { sudo -H -u "$WORKER_USER" bash -lc "$1"; }

do_install() {
  [[ -n "$WORKER_USER" && "$WORKER_USER" != root ]] ||
    die "Run with sudo as the user that holds the Claude login, or set ASSESSMENT_USER"
  local home
  home="$(getent passwd "$WORKER_USER" | cut -d: -f6)"
  [[ -d "$home/.claude" ]] || die "$WORKER_USER has no ~/.claude: log in to Claude Code first"

  log "Building the worker as $WORKER_USER"
  as_worker "cd '$REPO' && if command -v devbox >/dev/null; then devbox run -- pnpm assessment:build; else pnpm assessment:build; fi"

  local node claude
  node="$(as_worker "cd '$REPO' && (mise which node 2>/dev/null || command -v node)")"
  claude="$(as_worker 'command -v claude')" || die "claude is not on $WORKER_USER's PATH"
  [[ -x "$node" ]] || die "No node binary for $WORKER_USER"
  "$node" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)' ||
    die "$node is older than Node 22"
  log "node: $node, claude: $claude"

  log "Settings in $ENV_FILE (from $home/leetlog-secrets.env)"
  install -d -m 700 -o root -g root "$ETC"
  python3 -I "$HERE/assessment_ops.py" worker-env "$ENV_FILE" \
    --from "$home/leetlog-secrets.env" --claude "$claude"
  chown root:root "$ENV_FILE"
  chmod 600 "$ENV_FILE"

  log "Worker into $OPT"
  install -d -m 755 -o root -g root "$OPT"
  install -m 644 -o root -g root "$HERE/dist/worker.mjs" "$HERE/dist/prompt.md" "$OPT/"

  log "Units $SERVICE and $TIMER (as $WORKER_USER)"
  sed -e "s|@USER@|$WORKER_USER|g" -e "s|@HOME@|$home|g" -e "s|@NODE@|$node|g" \
    -e "s|@NODE_DIR@|$(dirname "$node")|g" "$HERE/systemd/$SERVICE" \
    >"/etc/systemd/system/$SERVICE"
  install -m 644 -o root -g root "$HERE/systemd/$TIMER" "/etc/systemd/system/$TIMER"
  chmod 644 "/etc/systemd/system/$SERVICE"
  systemctl daemon-reload
  systemctl enable --quiet --now "$TIMER"

  if ! grep -qE '^ASSESSMENT_ENVIRONMENTS=.+' "$ENV_FILE"; then
    log "No environment yet: create a login (README, 'Going live') and the timer picks it up"
    return 0
  fi
  log "First run"
  if systemctl start "$SERVICE"; then
    log "$SERVICE ran (journalctl -u $SERVICE); the timer repeats it every minute"
  else
    echo "$SERVICE failed: journalctl -u $SERVICE" >&2
    return 1
  fi
}

do_uninstall() {
  log "Removing $TIMER, $SERVICE and $OPT"
  systemctl disable --now --quiet "$TIMER" 2>/dev/null || true
  systemctl stop "$SERVICE" 2>/dev/null || true
  rm -f "/etc/systemd/system/$TIMER" "/etc/systemd/system/$SERVICE"
  systemctl daemon-reload
  rm -rf "$OPT"
  log "Done. $ENV_FILE is kept (database logins); delete it if you no longer need it."
}

case "${1:-}" in
  "") do_install ;;
  --uninstall) do_uninstall ;;
  *)
    echo "Usage: sudo $0 [--uninstall]" >&2
    exit 2
    ;;
esac
