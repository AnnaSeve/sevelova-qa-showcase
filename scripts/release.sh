#!/bin/sh
# Release only the tested revision of the portfolio's protected GitHub main branch.
set -eu
repo=AnnaSeve/sevelova-qa-showcase
sha=$(gh api "repos/$repo/commits/main" --jq .sha)
run=$(gh run list --repo "$repo" --workflow playwright.yml --branch main --event push --commit "$sha" --limit 1 --json databaseId --jq '.[0].databaseId')
test -n "$run" || { echo "No push CI run for $sha" >&2; exit 1; }
gh run watch "$run" --repo "$repo" --exit-status
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
git clone --quiet --single-branch --branch main "https://github.com/$repo.git" "$work"
cd "$work"
test "$(git rev-parse HEAD)" = "$sha" || { echo "main advanced; restart the release" >&2; exit 1; }
corepack pnpm install --frozen-lockfile
corepack pnpm exec wrangler d1 migrations apply sevelova-qa-showcase --remote
corepack pnpm exec wrangler deploy --message "GitHub $sha; CI run $run"
