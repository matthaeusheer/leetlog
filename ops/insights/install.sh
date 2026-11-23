#!/usr/bin/env bash
# Install (or remove) LeetLog's Insights dashboards in the agent VM's Grafana.
#
#   sudo ops/insights/install.sh              install or update; safe to re-run
#   sudo ops/insights/install.sh --uninstall  remove LeetLog's Grafana files again
#
# Only LeetLog's own files are written: /etc/leetlog-insights/ and
# /etc/grafana/provisioning/{datasources,dashboards}/leetlog.yaml. agent-vm's
# files are read (Grafana's address and admin login) but never changed.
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
  log "Done: open the LeetLog folder in Grafana"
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
  log "Done. $SECRETS is kept (it holds the database logins); delete it if you dropped them."
}

case "${1:-}" in
  "") do_install ;;
  --uninstall) do_uninstall ;;
  *)
    echo "Usage: sudo $0 [--uninstall]" >&2
    exit 2
    ;;
esac
