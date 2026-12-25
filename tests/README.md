# Tests

- `bash tests/unit/run.sh`: every server test (`tests/*/test.mjs`) on an in-memory database.
- `node tests/site/rounds.mjs [--base URL]`: phone click-through rounds on the draft (or live, read-only).
- `node tools/prepost/review.mjs`: before-post review (diff, what can break, before/after pictures, both test sets).

See `tools/prepost/README.md` and the review rules in `/AGENTS.md`.
