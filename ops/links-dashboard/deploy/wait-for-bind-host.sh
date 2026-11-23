#!/usr/bin/env bash
# Wait until BIND_HOST is assigned to an interface (Tailscale comes up after boot).
# Docker cannot publish a port on an address the host does not have yet.
set -euo pipefail

host="${BIND_HOST:?BIND_HOST is not set}"
timeout="${WAIT_SECONDS:-60}"

for ((i = 0; i < timeout; i++)); do
  if ip -o addr show | grep -qF " ${host}/"; then
    exit 0
  fi
  sleep 1
done

echo "wait-for-bind-host: ${host} not assigned after ${timeout}s" >&2
exit 1
