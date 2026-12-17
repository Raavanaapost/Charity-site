-- Who sent what (SURESH 17 Dec 2026): the portal groups every request and project under the person who sent it.
-- Most of the grouping is automatic (same phone, email or name). This private table keeps what an admin adds by hand:
-- the person's proper name, phone, email and a note, and which requests (s:S-1015) and projects (p:<slug>) belong
-- together. Admins only; never shown on a public page.
CREATE TABLE IF NOT EXISTS requester_people (
  id          SERIAL PRIMARY KEY,
  name        TEXT NOT NULL DEFAULT '',
  phone       TEXT NOT NULL DEFAULT '',
  email       TEXT NOT NULL DEFAULT '',
  note        TEXT NOT NULL DEFAULT '',
  members     TEXT[] NOT NULL DEFAULT '{}',
  updated_by  TEXT NOT NULL DEFAULT '',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
