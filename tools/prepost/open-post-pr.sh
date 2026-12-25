#!/usr/bin/env bash
# Opens a post as a pull request into main (SURESH 25 Dec 2026: every post goes as a proposed change with tests and
# review; he still just says "post").
#   bash tools/prepost/open-post-pr.sh "<title>" <commit> [<commit> ...]
# Run from a clone that has the draft's tools. Makes branch post/<date>-<time> from live (origin/main) in a separate work
# tree, cherry-picks the commits in order, gives the database changes live's names, runs the before-post review, pushes
# and opens the pull request with the review in its description. Codex reviews it automatically and the GitHub Action
# "Site checks" runs. Merge and deploy only after SURESH says "post".
set -euo pipefail
TITLE="$1"; shift
REPO="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$REPO"
TOOLS="$REPO/tools/prepost"
git fetch -q origin main draft
BR="post/$(date -u +%Y%m%d-%H%M)"
WT="/tmp/raav-post-$$"
git worktree add -q -b "$BR" "$WT" origin/main
trap 'git -C "$REPO" worktree remove --force "$WT" 2>/dev/null || true' EXIT
for c in "$@"; do git -C "$WT" cherry-pick -x "$c"; done
# Database change names as live has them (draft and live ran some under other names; see fix-migrations.mjs).
node "$TOOLS/fix-migrations.mjs" --dir "$WT"
if [ -n "$(git -C "$WT" status --porcelain)" ]; then
  git -C "$WT" add -A && git -C "$WT" commit -qm "Post: database change names as live has them [skip netlify]"
fi
OUT="/mnt/project-files/raavanaa-org/prepost/${BR#post/}"
node "$TOOLS/review.mjs" --commits "$(IFS=,; echo "$*")" --out "$OUT" || echo "REVIEW FOUND FAILURES: see $OUT/review.md (the pull request is opened anyway so they can be seen; do not post)"
git -C "$WT" push -q -u origin "$BR"
BODY=$(printf '%s\n\n%s\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)' "Post for SURESH's \"post\". Live only after he says so." "$(cat "$OUT/review.md")")
gh api repos/Raavanaapost/Charity-site/pulls -f title="$TITLE" -f head="$BR" -f base=main -f body="$BODY" --jq .html_url
# fix-migrations.mjs added any new draft name -> live name pairs to tools/prepost/migration-names.json in this clone:
# keep that on the draft, so the next post knows them too.
if ! git diff --quiet -- tools/prepost/migration-names.json; then
  git commit -qm "Post: remember draft -> live database change names [skip netlify]" -- tools/prepost/migration-names.json
  git push -q origin HEAD:draft
fi
