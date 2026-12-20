-- Schools network batch 3 (SURESH 20 Dec 2026): a school's wish list and its old students.
-- Wish list: small needs the school has (books, sports kit, uniforms). Givers press "I'd like to help", which reaches
-- the team as a message; a bigger need becomes a normal Raavanaa project (project_slug).
CREATE TABLE IF NOT EXISTS school_needs (
  id           SERIAL PRIMARY KEY,
  school_id    INTEGER NOT NULL REFERENCES schools(id),
  title        TEXT NOT NULL,
  title_ta     TEXT NOT NULL DEFAULT '',
  details      TEXT NOT NULL DEFAULT '',
  cost_lkr     INTEGER,                          -- rough cost in rupees, as the school said; never a promise
  status       TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','promised','done','hidden')),
  project_slug TEXT NOT NULL DEFAULT '',
  created_by   TEXT NOT NULL DEFAULT '',
  version      INTEGER NOT NULL DEFAULT 1,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS school_needs_school_idx ON school_needs (school_id);

-- Old students who follow their old school (SURESH 30 Nov: school batches and reunions are the number one audience).
-- Name + batch show on the page only after the team approves and only if they agreed; contact is team only.
CREATE TABLE IF NOT EXISTS school_followers (
  id          SERIAL PRIMARY KEY,
  school_id   INTEGER NOT NULL REFERENCES schools(id),
  name        TEXT NOT NULL,
  batch       TEXT NOT NULL DEFAULT '',           -- e.g. "1998 O/L" or "Grade 5, 2004"
  country     TEXT NOT NULL DEFAULT '',
  reach       TEXT NOT NULL DEFAULT '',           -- WhatsApp or email, team only
  show_name   BOOLEAN NOT NULL DEFAULT TRUE,
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','approved','removed')),
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS school_followers_school_idx ON school_followers (school_id);
