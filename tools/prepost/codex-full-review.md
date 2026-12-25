# Prompt for a whole-site review by Codex

Paste this into a new Codex task (chatgpt.com/codex, repository Raavanaapost/Charity-site, branch `draft`), in
**Ask** mode so it reports and changes nothing. Ask it to put the report in the task, not in a pull request.

---

Review this whole repository as an independent senior reviewer. It is raavanaa.org, a small charity site built mostly
by an AI assistant for an owner who is not a developer. Read `AGENTS.md` first and apply its Code Review Rules.

Report only real problems, most serious first, each with: file and line, what goes wrong for a real visitor (a concrete
example), and the smallest fix. Group them:

1. **Safety and privacy**: anything that can show a child's name/photo/personal detail publicly; private links that can
   be guessed or shared further than meant; server functions that trust the browser for who someone is.
2. **Sign-in**: anything that is not the standard auth service's own features (Netlify Identity now; Supabase Auth code
   prepared behind a switch).
3. **Data that disagrees**: the same count, status or amount computed in two places (site.js vs netlify/functions/*,
   top row vs lower sections, project page vs money page vs share pictures vs portal).
4. **Things that break after a refresh, on a second device, or when signed in** (localStorage vs server state).
5. **Database migrations**: order (each must be later than what `main` already has), re-run safety, data loss.
6. **Money**: pledged vs received, the 99.5% funded rule, currencies.
7. **Abuse**: public POST endpoints without rate limits, spam, oversized input.
8. **Missing tests**: the three highest-value tests to add to `tests/` (look at `tests/likes/test.mjs` and
   `tests/site/rounds.mjs` for the style).

Skip wording, colours, and test pages kept on purpose. Say "not sure" where you are not sure. End with the five fixes you
would do first.
