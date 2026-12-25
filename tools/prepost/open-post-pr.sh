#!/usr/bin/env bash
# Opens a post as a pull request into main (SURESH 25 Dec 2026: every post goes as a proposed change with tests and
# review; he still just says "post").
#   bash tools/prepost/open-post-pr.sh "<title>" <commit> [<commit> ...]
# Makes branch post/<date>-<time> from live (origin/main), cherry-picks the commits in order, runs the before-post review,
# pushes, and opens the pull request with the review in its description. Codex reviews it automatically (once SURESH has
# turned that on) and the GitHub Action "Site checks" runs. Merge and deploy only after SURESH says "post".
set -euo pipefail
TITLE="$1"; shift
REPO="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$REPO"
git fetch -q origin main draft
BR="post/$(date -u +%Y%m%d-%H%M)"
git checkout -q -B "$BR" origin/main
for c in "$@"; do git cherry-pick -x "$c"; done
OUT="/mnt/project-files/raavanaa-org/prepost/${BR#post/}"
node tools/prepost/review.mjs --commits "$(IFS=,; echo "$*")" --out "$OUT" || echo "REVIEW FOUND FAILURES: see $OUT/review.md (the pull request is opened anyway so they can be seen; do not post)"
git push -u origin "$BR"
BODY=$(printf '%s\n\n%s\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)' "Post for SURESH's \"post\". Live only after he says so." "$(cat "$OUT/review.md")")
gh api repos/Raavanaapost/Charity-site/pulls -f title="$TITLE" -f head="$BR" -f base=main -f body="$BODY" --jq .html_url
