#!/usr/bin/env bash
# Design-system guard: no arbitrary Tailwind values (e.g. `p-[13px]`, `text-[#fff]`)
# outside src/styles/tokens.css. See docs/design.md.
set -euo pipefail
matches=$(grep -rnE '(^|[[:space:]"'"'"'`])-?[a-z][a-z0-9-]*-\[[^]]+\]' src --include='*.tsx' --include='*.ts' || true)
if [[ -n "$matches" ]]; then
  echo "Arbitrary Tailwind values are not allowed (use tokens):"
  echo "$matches"
  exit 1
fi
echo "No arbitrary Tailwind values."
