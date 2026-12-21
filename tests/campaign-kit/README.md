# Campaign kit tests

23 checks of `netlify/functions/studio.mts` against the real migration on an in-memory Postgres (PGlite): team sign-in,
only admins approve, Tamil reader required, all safety ticks required, refused stale saves (version check), phone numbers
and amounts that are not on the project page refused at approval, edits after approval go back to draft, a draft cannot be
posted, https-only post links, no double post per channel, posted words frozen, hidden projects refused, log.

Same stubs as `tests/schools-network` (`@netlify/database`, `@netlify/identity`, `@netlify/functions`), then:

    node --experimental-strip-types --no-warnings tests/campaign-kit/test.mjs
