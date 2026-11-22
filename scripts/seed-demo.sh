#!/usr/bin/env bash
# Creates (or updates) the demo user and resets its data. See docs/specs/demo-mode.md.
#
# Local: `pnpm seed:local` already runs this when .env.development.local has DEMO_USER_*.
# Production (once, then the nightly workflow keeps it fresh): export
#   NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, SUPABASE_DB_URL,
#   DEMO_USER_EMAIL, DEMO_USER_PASSWORD   (a long random password; never print it)
# and run ./scripts/seed-demo.sh. Re-running is safe: it also resets the password to the env value.
set -euo pipefail
cd "$(dirname "$0")/.."
exec pnpm seed:demo "$@"
