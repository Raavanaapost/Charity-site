# Schools network tests

96 checks of `netlify/functions/schools-network.mts` against the real migration, on an in-memory Postgres (PGlite):
public page data, registration and message validation, robots, duplicates, privacy (no phones public), team sign-in,
approve / private / removed, refused stale saves (version check), posts, pipeline status, log, wish list, old students, competitions with photo entries, school contacts (team only), staff sign-in rights (principal vs teacher, own school only) (`@netlify/blobs` stub: a Map on globalThis.__blobs).

Run from a folder whose node_modules has `@electric-sql/pglite` and small stubs for `@netlify/database`
(`getDatabase = () => globalThis.__db`), `@netlify/identity` (`getUser = async () => globalThis.__user`) and
`@netlify/functions` (empty), then:

    node --experimental-strip-types --no-warnings tests/schools-network/test.mjs
