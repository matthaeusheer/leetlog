#!/usr/bin/env bash
# Local dev data: knowledge seed, NeetCode 150 catalog, and your own sheet
# export if LEETLOG_SEED_CSV points to it (set in .env.development.local,
# which is git-ignored, so personal data never lands in the repo).
set -euo pipefail
pnpm seed:knowledge
pnpm seed:neetcode
# The demo user and its data (see docs/specs/demo-mode.md); needs DEMO_USER_* in .env.development.local.
if grep -qs '^DEMO_USER_EMAIL=' .env.development.local; then
  pnpm seed:demo
else
  echo "No DEMO_USER_EMAIL set: skipping the demo seed."
fi
csv="${LEETLOG_SEED_CSV:-$(grep -E '^LEETLOG_SEED_CSV=' .env.development.local 2>/dev/null | cut -d= -f2- || true)}"
if [[ -n "$csv" && -f "$csv" ]]; then
  pnpm import:sheet "$csv"
else
  echo "No LEETLOG_SEED_CSV set: skipping your sheet import."
fi
