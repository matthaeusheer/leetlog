#!/usr/bin/env bash
# `pnpm e2e [playwright args]`: the E2E suite (docs/testing/e2e.md) against the local Supabase
# stack (`supabase start` first, Mailpit included) and a production build. Exports the stack's
# URL and keys, builds (skip with E2E_SKIP_BUILD=1), then runs Playwright, which starts
# `next start` itself.
set -euo pipefail
cd "$(dirname "$0")/.."

status="$(supabase status -o env 2>/dev/null)" || {
  echo "Local Supabase stack is not running. Start it with: devbox run db" >&2
  exit 1
}
get() { printf '%s\n' "$status" | grep -E "^$1=" | head -1 | cut -d= -f2- | tr -d '"'; }

# Set here, they beat any .env file Next loads, so the build and the server only see the local stack.
NEXT_PUBLIC_SUPABASE_URL="$(get API_URL)"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$(get PUBLISHABLE_KEY)"
SUPABASE_SECRET_KEY="$(get SECRET_KEY)"
E2E_DB_URL="$(get DB_URL)"
MAILPIT_URL="${MAILPIT_URL:-$(get MAILPIT_URL || true)}"
if [ -z "$MAILPIT_URL" ]; then
  echo "Mailpit is not running: start the stack without excluding mailpit." >&2
  exit 1
fi
# The suite's own Demo user gets a new password every run (e2e/global-setup.ts sets it).
E2E_DEMO_PASSWORD="${E2E_DEMO_PASSWORD:-$(node -e 'process.stdout.write(require("node:crypto").randomBytes(24).toString("hex"))')}"
export NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY SUPABASE_SECRET_KEY E2E_DB_URL \
  MAILPIT_URL E2E_DEMO_PASSWORD

if [ "${E2E_SKIP_BUILD:-}" != "1" ]; then
  # NEXT_PUBLIC_* values are baked into the build: always this stack's.
  next build
fi

exec playwright test "$@"
