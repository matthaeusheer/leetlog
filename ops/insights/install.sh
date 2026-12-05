#!/usr/bin/env bash
# Install (or remove) LeetLog's Insights dashboards in the agent VM's Grafana, the
# collector service that feeds the Technical dashboard and the Code Insights collector
# (service + 15-minute timer) that feeds the Code Insights dashboard.
#
#   sudo ops/insights/install.sh              install or update; safe to re-run
#   sudo ops/insights/install.sh --uninstall  remove LeetLog's Grafana files and both collectors
#
# Only LeetLog's own files are written: /etc/leetlog-insights/,
# /etc/grafana/provisioning/{datasources,dashboards}/leetlog.yaml, /opt/leetlog-insights/
# and /etc/systemd/system/leetlog-{insights-collector,code-insights}.*. agent-vm's files are
# read (Grafana's address and admin login) but never changed.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ETC="${LEETLOG_INSIGHTS_ETC:-/etc/leetlog-insights}"
PROVISIONING="${GRAFANA_PROVISIONING:-/etc/grafana/provisioning}"
GRAFANA_ENV="/etc/agent-vm-monitoring/grafana.env"
SECRETS="$ETC/secrets.env"
PASSWORD_DIR="$ETC/grafana"
DASHBOARD_DIR="$ETC/dashboards"
DATASOURCES_YAML="$PROVISIONING/datasources/leetlog.yaml"
DASHBOARDS_YAML="$PROVISIONING/dashboards/leetlog.yaml"
COLLECTOR_ENV="$ETC/collector.env"
COLLECTOR_DIR="${LEETLOG_INSIGHTS_OPT:-/opt/leetlog-insights}"
UNIT=leetlog-insights-collector.service
UNIT_FILE="/etc/systemd/system/$UNIT"
CODE_ENV="$ETC/code-insights.env"
CODE_SERVICE=leetlog-code-insights.service
CODE_TIMER=leetlog-code-insights.timer
# The operator's KEY=VALUE files (parsed, never sourced): those of the sudo user.
OPERATOR_HOME="$(getent passwd "${SUDO_USER:-root}" | cut -d: -f6)"

log() { printf '==> %s\n' "$*"; }

if [[ $EUID -ne 0 ]]; then
  echo "Run as root: sudo $0 $*" >&2
  exit 1
fi
if [[ ! -d "$PROVISIONING" ]]; then
  echo "Grafana provisioning directory $PROVISIONING not found (is agent-vm's Grafana installed?)" >&2
  exit 1
fi

env_value() { # env_value FILE KEY: a KEY=VALUE line's value, without echoing anything else
  [[ -r "$1" ]] || return 0
  grep -E "^$2=" "$1" | tail -1 | cut -d= -f2- | sed -e 's/^"//' -e 's/"$//' || true
}

# POST to Grafana's admin API; the password goes to curl on stdin, never in argv.
grafana_post() {
  local addr port user password
  addr="$(env_value "$GRAFANA_ENV" GF_SERVER_HTTP_ADDR)"
  port="$(env_value "$GRAFANA_ENV" GF_SERVER_HTTP_PORT)"
  user="$(env_value "$GRAFANA_ENV" GF_SECURITY_ADMIN_USER)"
  password="$(env_value "$GRAFANA_ENV" GF_SECURITY_ADMIN_PASSWORD)"
  [[ -n "$password" ]] || return 1
  # curl's config syntax: escape backslashes and double quotes inside the quoted value.
  local credentials="${user:-admin}:$password"
  credentials="${credentials//\\/\\\\}"
  credentials="${credentials//\"/\\\"}"
  printf 'user = "%s"\n' "$credentials" |
    curl --silent --show-error --fail --max-time 20 --config - -X "${2:-POST}" \
      "http://${addr:-127.0.0.1}:${port:-3000}$1" >/dev/null
}

# Reload provisioning; restart Grafana if the admin API is not reachable.
reload_grafana() {
  local kind ok=1
  for kind in "$@"; do
    grafana_post "/api/admin/provisioning/$kind/reload" || ok=0
  done
  if [[ $ok -eq 1 ]]; then
    log "Grafana reloaded its $* provisioning"
  else
    log "Admin API not reachable; restarting grafana-server"
    systemctl restart grafana-server
  fi
}

do_install() {
  log "Directories and secrets file under $ETC"
  install -d -m 755 -o root -g root "$ETC" "$DASHBOARD_DIR"
  install -d -m 750 -o root -g grafana "$PASSWORD_DIR"
  if [[ ! -e "$SECRETS" ]]; then
    install -m 600 -o root -g root /dev/null "$SECRETS"
    cat >"$SECRETS" <<'EOF'
# LeetLog Insights: Grafana's read-only database logins (root only, mode 600).
# Filled in by: sudo --preserve-env=DB_URL python3 -I ops/insights/insights_ops.py create-login <test|prod>
# Per environment (TEST or PROD): INSIGHTS_<ENV>_DB_HOST, _PORT, _NAME, _USER, _PASSWORD
# and optionally _SSLMODE (default require).
EOF
  fi
  chown root:root "$SECRETS"
  chmod 600 "$SECRETS"

  log "Data sources (LeetLog Test, LeetLog Production)"
  python3 -I "$HERE/insights_ops.py" render-datasources "$SECRETS" "$DATASOURCES_YAML" "$PASSWORD_DIR"
  chown root:root "$DATASOURCES_YAML"
  chown root:grafana "$PASSWORD_DIR"/*.password
  chmod 640 "$PASSWORD_DIR"/*.password

  log "Dashboards into $DASHBOARD_DIR (folder LeetLog)"
  find "$DASHBOARD_DIR" -maxdepth 1 -name '*.json' -delete
  install -m 644 -o root -g root "$HERE"/grafana/dashboards/*.json "$DASHBOARD_DIR/"
  install -m 644 -o root -g root "$HERE/grafana/provisioning/dashboards/leetlog.yaml" "$DASHBOARDS_YAML"

  reload_grafana datasources dashboards
  install_collector
  install_code_insights
  log "Done: open the LeetLog folder in Grafana"
}

install_collector() {
  log "Collector settings in $COLLECTOR_ENV (from $OPERATOR_HOME/leetlog-{secrets,derived}.env)"
  python3 -I "$HERE/insights_ops.py" collector-secrets "$COLLECTOR_ENV" \
    --from "$OPERATOR_HOME/leetlog-secrets.env" --from "$OPERATOR_HOME/leetlog-derived.env"
  chown root:root "$COLLECTOR_ENV"
  chmod 600 "$COLLECTOR_ENV"

  log "Collector code into $COLLECTOR_DIR, unit $UNIT"
  install -d -m 755 -o root -g root "$COLLECTOR_DIR"
  install -m 644 -o root -g root "$HERE/collector.py" "$COLLECTOR_DIR/collector.py"
  install -m 644 -o root -g root "$HERE/systemd/$UNIT" "$UNIT_FILE"
  systemctl daemon-reload
  systemctl enable --quiet "$UNIT"
  systemctl restart "$UNIT"
  sleep 2
  if systemctl is-active --quiet "$UNIT"; then
    log "$UNIT is running (journalctl -u $UNIT)"
  else
    echo "$UNIT failed to start: journalctl -u $UNIT" >&2
    return 1
  fi
}

# INSIGHTS_GITHUB_TOKEN for the Code Insights collector: kept when the file has a value
# (e.g. the owner's fine-grained read-only token), else copied from the sudo user's
# `gh auth token`. The token only travels through variables and files, never argv or output.
seed_code_token() {
  if [[ ! -e "$CODE_ENV" ]]; then
    install -m 600 -o root -g root /dev/null "$CODE_ENV"
  fi
  chown root:root "$CODE_ENV"
  chmod 600 "$CODE_ENV"
  if [[ -n "$(env_value "$CODE_ENV" INSIGHTS_GITHUB_TOKEN)" ]]; then
    log "Code Insights token: keeping the value in $CODE_ENV"
    return 0
  fi
  local token=""
  if [[ -n "${SUDO_USER:-}" && "$SUDO_USER" != root ]]; then
    token="$(sudo -H -u "$SUDO_USER" gh auth token 2>/dev/null || true)"
  fi
  if [[ -z "$token" ]]; then
    echo "No GitHub token for Code Insights: run as the operator (sudo) after gh auth login, or put INSIGHTS_GITHUB_TOKEN=<token> into $CODE_ENV" >&2
    return 1
  fi
  local tmp="$CODE_ENV.new"
  install -m 600 -o root -g root /dev/null "$tmp"
  {
    grep -v '^INSIGHTS_GITHUB_TOKEN=' "$CODE_ENV" || true
    printf 'INSIGHTS_GITHUB_TOKEN=%s\n' "$token"
  } >"$tmp"
  mv -f "$tmp" "$CODE_ENV"
  log "Code Insights token: copied ${SUDO_USER}'s gh token into $CODE_ENV"
}

install_code_insights() {
  log "Code Insights collector into $COLLECTOR_DIR, units $CODE_SERVICE and $CODE_TIMER"
  if ! seed_code_token; then
    echo "Skipping the Code Insights collector until it has a token; re-run this script afterwards" >&2
    return 0
  fi
  install -d -m 755 -o root -g root "$COLLECTOR_DIR"
  install -m 644 -o root -g root "$HERE/code_insights.py" "$COLLECTOR_DIR/code_insights.py"
  install -m 644 -o root -g root "$HERE/systemd/$CODE_SERVICE" "/etc/systemd/system/$CODE_SERVICE"
  install -m 644 -o root -g root "$HERE/systemd/$CODE_TIMER" "/etc/systemd/system/$CODE_TIMER"
  systemctl daemon-reload
  systemctl enable --quiet --now "$CODE_TIMER"
  log "First Code Insights run (clones the repository; up to a minute)"
  if systemctl start "$CODE_SERVICE"; then
    log "$CODE_SERVICE ran (journalctl -u $CODE_SERVICE); the timer repeats it every 15 minutes"
  else
    echo "$CODE_SERVICE failed: journalctl -u $CODE_SERVICE (the timer retries in 15 minutes)" >&2
  fi
}

uninstall_code_insights() {
  log "Removing the Code Insights collector (its metrics stay until their retention ends)"
  if [[ -e "/etc/systemd/system/$CODE_TIMER" || -e "/etc/systemd/system/$CODE_SERVICE" ]]; then
    systemctl disable --now --quiet "$CODE_TIMER" || true
    systemctl stop "$CODE_SERVICE" || true
    systemctl clean --what=state "$CODE_SERVICE" || true # the git mirror
    rm -f "/etc/systemd/system/$CODE_TIMER" "/etc/systemd/system/$CODE_SERVICE"
    systemctl daemon-reload
  fi
}

uninstall_collector() {
  log "Removing the collector (metrics already in VictoriaMetrics are kept)"
  if [[ -e "$UNIT_FILE" ]]; then
    systemctl disable --now --quiet "$UNIT" || true
    rm -f "$UNIT_FILE"
    systemctl daemon-reload
  fi
  rm -rf "$COLLECTOR_DIR"
}

do_uninstall() {
  log "Removing LeetLog dashboards"
  if [[ -e "$DASHBOARDS_YAML" ]]; then
    # Empty the folder first: the provider then deletes dashboards whose files are gone.
    install -d -m 755 -o root -g root "$DASHBOARD_DIR"
    find "$DASHBOARD_DIR" -maxdepth 1 -name '*.json' -delete
    reload_grafana dashboards
    rm -f "$DASHBOARDS_YAML"
    reload_grafana dashboards # drops the provider itself
    grafana_post /api/folders/leetlog DELETE || true
  fi
  rm -rf "$DASHBOARD_DIR"

  log "Removing LeetLog data sources"
  cat >"$DATASOURCES_YAML" <<'EOF'
apiVersion: 1
deleteDatasources:
  - name: LeetLog Test
    orgId: 1
  - name: LeetLog Production
    orgId: 1
EOF
  chmod 644 "$DATASOURCES_YAML"
  reload_grafana datasources
  rm -f "$DATASOURCES_YAML"
  rm -rf "$PASSWORD_DIR"
  uninstall_code_insights
  uninstall_collector
  log "Done. $SECRETS, $COLLECTOR_ENV and $CODE_ENV are kept (logins, keys, token); delete them if you no longer need them."
}

case "${1:-}" in
  "") do_install ;;
  --uninstall) do_uninstall ;;
  *)
    echo "Usage: sudo $0 [--uninstall]" >&2
    exit 2
    ;;
esac
