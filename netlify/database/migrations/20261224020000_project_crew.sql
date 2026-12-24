-- The crew for the day (SURESH 24 Dec 2026, Maha Arivagam joy trip 26 Dec): below the agreement on /agree,
-- the people in charge can add the organisers, teachers, parents and helpers who come on the day, each with an
-- optional phone and email, plus how many children and adults are going. Team only, except the first names of
-- the adults who ticked "show my first name" (public crew list at /crew?p=<slug>). Never any child's name.
CREATE TABLE IF NOT EXISTS project_crew (
  id            SERIAL PRIMARY KEY,
  slug          TEXT NOT NULL,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT '',
  phone         TEXT NOT NULL DEFAULT '',
  email         TEXT NOT NULL DEFAULT '',
  keep_in_touch BOOLEAN NOT NULL DEFAULT FALSE,
  show_name     BOOLEAN NOT NULL DEFAULT FALSE,
  added_by      TEXT NOT NULL DEFAULT '',
  signature_id  INTEGER,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hidden        BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS project_crew_slug_idx ON project_crew (slug, created_at);

CREATE TABLE IF NOT EXISTS project_headcount (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL,
  children    INTEGER NOT NULL DEFAULT 0,
  parents     INTEGER NOT NULL DEFAULT 0,
  adults      INTEGER NOT NULL DEFAULT 0,
  given_by    TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS project_headcount_slug_idx ON project_headcount (slug, created_at);

ALTER TABLE agreement_signatures ADD COLUMN IF NOT EXISTS email TEXT NOT NULL DEFAULT '';

-- The day's task list on /consent (SURESH 24 Dec 2026): "Funds received" (the requester ticks it when the money
-- arrives), one task per budget line (bus booked, food arranged, gifts bought) and a few fixed steps. Ticks are
-- open on the page with the ticker's name; the team can untick in the portal. task_key is stable per project.
CREATE TABLE IF NOT EXISTS project_tasks (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL,
  task_key    TEXT NOT NULL,
  done        BOOLEAN NOT NULL DEFAULT TRUE,
  done_by     TEXT NOT NULL DEFAULT '',
  done_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (slug, task_key)
);
