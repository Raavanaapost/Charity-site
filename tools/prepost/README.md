# How a change gets checked before it goes live (25 Dec 2026)

The owner's rule stays: nothing goes live until he says "post". These steps run first, every time.

1. **Tests on the draft.** `bash tests/unit/run.sh` (server code against an in-memory database) and
   `node tests/site/rounds.mjs` (a phone opens every project page, taps Like, checks the number at the top and lower
   down, refreshes, checks again, and with the test account rates and checks again). The GitHub Action
   "Site checks" runs the same on every push to `draft` and on every pull request.
2. **Diff review.** `node tools/prepost/review.mjs --commits <the commits to post>` writes `review.md`: what changes,
   what it can break, warnings (database order, sign-in, redirects, secrets, phone numbers), before/after pictures,
   and the test results. It exits non-zero when a test fails: then there is no post.
3. **Code review by Claude** of `changes.diff` (correctness), and **by Codex** on GitHub. DECIDED 25 Dec 2026 (SURESH):
   every post goes as a pull request: `bash tools/prepost/open-post-pr.sh "<title>" <commits…>` makes `post/<date>`
   from live, cherry-picks, runs the review and opens the pull request; Codex reviews it (rules in `/AGENTS.md`).
4. **The owner** looks at review.md and the pictures, says "post"; the pull request is merged and deployed once.

Test account: a normal member account (never an admin). Its email and password are in the GitHub secrets
`RAAV_TEST_EMAIL` / `RAAV_TEST_PASSWORD`, and for Claude threads in the project's private files. Signed-in rounds write
only on the draft (separate database).

Whole-site review by Codex: see `codex-full-review.md` (the prompt to paste into a Codex task).
