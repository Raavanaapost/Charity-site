# raavanaa.org: notes for AI coding agents and reviewers (Codex, Claude)

Static site (plain HTML, `site.js`, `style.css`) plus Netlify Functions (`netlify/functions/*.mts`), Netlify Database
(Postgres, `netlify/database/migrations/`) and Netlify Identity sign-in (a move to Supabase Auth is prepared but off).
Work goes to the `draft` branch (preview https://draft--charity-projects-draft.netlify.app); live (`main`, raavanaa.org)
changes only when the owner says "post". The draft and live databases are separate; sign-in accounts are shared.

## Before calling a change ready
- `bash tests/unit/run.sh` (server tests, in-memory database) and `node tests/site/rounds.mjs` (phone-size click-through
  rounds on the draft) must both pass.
- `node tools/prepost/review.mjs` lists what a post changes, what it can break, and takes before/after pictures.

## Code Review Rules

### Children's privacy and dignity
- Flag any change that can put a child's name, face photo, school record, phone number or home detail on a public page,
  share picture, link preview or API response. School names are allowed; children's names never.
- Flag text that shows pity, says "we" for Raavanaa in funded-project shares, or names a sponsor where it was not meant to.

### Sign-in and private links
- Flag any home-made sign-in or login workaround (emailed links built by hand, passwords set for people, tokens we mint
  to stand in for a login). Only the standard auth service's own features are allowed.
- Every server function that changes data on behalf of a person must check the sign-in on the server
  (`netlify/lib/auth.mts` / `team-access.mts`), not trust a name, email or role sent by the browser.
- Private link codes must come from a secure random source (`gen_random_uuid()`, `crypto.randomUUID()`), never `md5(random())` or `Math.random()`.
- Public POST endpoints need a `rateLimit` in their `config`.

### The same number in two places
- When a count or state (likes, stars, ratings, followers, comments, funded %) is shown in more than one place on a page,
  flag a change that updates one place and not the other, or that computes the two differently (for example a different
  stage, or counting ratings without words in one place only). Both must also survive a page refresh.

### Database changes
- A new migration must be dated later than the newest migration already on `main`, or live refuses it.
- Migrations must be safe to run where they already ran (`IF NOT EXISTS`, `ON CONFLICT`), and must not drop or rewrite live data without saying so in the commit.

### Money
- A project is fully funded at 99.5% of its budget. Pledged money and received money are different and must not be added together unless the page says so.
- Flag any change to amounts, currencies or funded % that is not reflected on the project page, money page, share pictures and portal alike.

### Out of scope for review
- Wording and colour choices (the owner decides those), test pages kept on purpose (`people-a`, `people-b`, `everyone`, `front-*`, `welcome-*`).
