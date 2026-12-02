#!/usr/bin/env bash
# Run the database tests against the local Supabase stack (`supabase start`
# first). Exports the stack's URL and keys, then runs vitest.
set -euo pipefail
cd "$(dirname "$0")/.."

status="$(supabase status -o env 2>/dev/null)" || {
  echo "Local Supabase stack is not running. Start it with: devbox run db" >&2
  exit 1
}
get() { printf '%s\n' "$status" | grep -E "^$1=" | head -1 | cut -d= -f2- | tr -d '"'; }

SUPABASE_TEST_URL="$(get API_URL)"
SUPABASE_TEST_PUBLISHABLE_KEY="$(get PUBLISHABLE_KEY)"
SUPABASE_TEST_SECRET_KEY="$(get SECRET_KEY)"
SUPABASE_TEST_DB_URL="$(get DB_URL)"
# Mailpit (Email code tests); empty if the stack runs without it.
MAILPIT_URL="${MAILPIT_URL:-$(get MAILPIT_URL || true)}"
export SUPABASE_TEST_DB_URL SUPABASE_TEST_URL SUPABASE_TEST_PUBLISHABLE_KEY SUPABASE_TEST_SECRET_KEY MAILPIT_URL

exec vitest run --config vitest.db.config.ts "$@"
