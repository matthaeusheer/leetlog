#!/usr/bin/env bash
# Local dev data: knowledge seed, NeetCode 150 catalog, and your own sheet
# export if LEETLOG_SEED_CSV points to it (set in .env.development.local,
# which is git-ignored, so personal data never lands in the repo).
set -euo pipefail
pnpm seed:knowledge
pnpm seed:neetcode
csv="${LEETLOG_SEED_CSV:-$(grep -E '^LEETLOG_SEED_CSV=' .env.development.local 2>/dev/null | cut -d= -f2- || true)}"
if [[ -n "$csv" && -f "$csv" ]]; then
  pnpm import:sheet "$csv"
else
  echo "No LEETLOG_SEED_CSV set: skipping your sheet import."
fi
