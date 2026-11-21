#!/usr/bin/env bash
# Writes .env.development.local for the local Supabase stack (idempotent).
# Values come from `supabase status`; nothing is printed.
set -euo pipefail
target=".env.development.local"
if [[ -f "$target" ]]; then
  echo "$target exists, leaving it as is."
  exit 0
fi
eval "$(supabase status -o env 2>/dev/null | sed 's/^/LOCAL_/')"
allowed=""
if [[ -f .env.local ]]; then
  allowed="$(grep -E '^ALLOWED_EMAILS=' .env.local | cut -d= -f2- | tr -d '"' || true)"
fi
cat > "$target" <<ENV
# Local Supabase stack (supabase start). Overrides .env.local during \`next dev\`.
NEXT_PUBLIC_SUPABASE_URL=${LOCAL_API_URL}
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${LOCAL_PUBLISHABLE_KEY}
SUPABASE_SECRET_KEY=${LOCAL_SECRET_KEY}
ALLOWED_EMAILS=${allowed:+${allowed},}dev@leetlog.test
NEXT_PUBLIC_DEV_LOGIN=true
LEETLOG_USER_EMAIL=dev@leetlog.test
# Optional: your Google Sheet export, imported by pnpm seed:local
# LEETLOG_SEED_CSV=/path/to/tracker.csv
ENV
echo "Wrote $target."
