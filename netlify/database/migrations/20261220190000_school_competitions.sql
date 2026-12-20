-- Competitions with photo entries (SURESH 20 Dec 2026: "build all the features" of the schools network plan).
-- A competition is a school_posts row of kind 'competition'; its event_date is the closing day.
-- open_network = any school on the network may enter (shown on every live school's page), not only the host school.
ALTER TABLE school_posts ADD COLUMN IF NOT EXISTS open_network BOOLEAN NOT NULL DEFAULT FALSE;

-- One entry = one photo of the children's work, sent by a teacher. Never a child's full name or face:
-- entrant is a class or team ("Grade 5", "Team Lotus"). Shown on the page only after the team approves it.
-- The teacher's phone is team-only. The photo sits in Netlify Blobs (store school-entries); photo_key points to it.
CREATE TABLE IF NOT EXISTS school_entries (
  id          SERIAL PRIMARY KEY,
  post_id     INTEGER NOT NULL REFERENCES school_posts(id),
  school_id   INTEGER NOT NULL REFERENCES schools(id),
  entrant     TEXT NOT NULL,
  teacher     TEXT NOT NULL,
  phone       TEXT NOT NULL DEFAULT '',
  note        TEXT NOT NULL DEFAULT '',
  photo_key   TEXT NOT NULL,
  photo_type  TEXT NOT NULL DEFAULT 'image/jpeg',
  photo_size  INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','shown','winner','hidden')),
  place       INTEGER CHECK (place IS NULL OR place BETWEEN 1 AND 3),
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS school_entries_post_idx ON school_entries (post_id);
