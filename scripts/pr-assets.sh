#!/usr/bin/env bash
# Uploads screenshots and GIFs for a PR body to the `pr-assets` branch (images only, never merged,
# no Vercel deploys) and prints Markdown for them. See AGENTS.md, "Proof of work in PRs".
#
#   scripts/pr-assets.sh <pr-number> <file>...
#
# Git plumbing only: no checkout, no worktree, no hooks to run. URLs name the commit, so an image
# never changes under a PR body that shows it.
set -euo pipefail

pr="${1:-}"
shift || true
if [[ ! "$pr" =~ ^[0-9]+$ || $# -eq 0 ]]; then
  echo "usage: $0 <pr-number> <file>..." >&2
  exit 1
fi
for file in "$@"; do
  [[ -f "$file" ]] || { echo "not a file: $file" >&2; exit 1; }
  [[ "$file" =~ \.(png|jpg|jpeg|gif|webp)$ ]] || { echo "not an image: $file" >&2; exit 1; }
done

repo="$(gh repo view --json nameWithOwner --jq .nameWithOwner)"
branch="pr-assets"
parent=""
# Fetch before the scratch index exists: git refuses to run on an empty index file.
if [[ -n "$(git ls-remote --heads origin "$branch")" ]]; then
  git fetch -q origin "+refs/heads/$branch:refs/remotes/origin/$branch"
  parent="$(git rev-parse "refs/remotes/origin/$branch")"
fi

scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
export GIT_INDEX_FILE="$scratch/index"

if [[ -n "$parent" ]]; then
  git read-tree "$parent"
else
  # First upload: the branch starts with a note and a Vercel config that skips its deploys.
  git read-tree --empty
  vercel="$(printf '%s\n' '{ "git": { "deploymentEnabled": false } }' | git hash-object -w --stdin)"
  readme="$(printf '%s\n' "Screenshots for PR bodies (scripts/pr-assets.sh). Not code; never merged." \
    | git hash-object -w --stdin)"
  git update-index --add --cacheinfo "100644,$vercel,vercel.json"
  git update-index --add --cacheinfo "100644,$readme,README.md"
fi

names=()
for file in "$@"; do
  name="$(basename "$file")"
  blob="$(git hash-object -w "$file")"
  git update-index --add --cacheinfo "100644,$blob,pr-$pr/$name"
  names+=("$name")
done

tree="$(git write-tree)"
commit="$(git commit-tree "$tree" ${parent:+-p "$parent"} -m "chore: assets for #$pr")"
git push -q origin "$commit:refs/heads/$branch"

for name in "${names[@]}"; do
  echo "![${name%.*}](https://raw.githubusercontent.com/$repo/$commit/pr-$pr/$name)"
done
