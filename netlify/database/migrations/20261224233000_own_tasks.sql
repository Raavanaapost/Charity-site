-- Organiser's tools on /consent (SURESH 24 Dec 2026: "I agree, rebuild that"): the organiser adds his own tasks to the
-- day's list and can hand one to someone in the crew. Opened only with his phone link for the day (day_links token),
-- /consent?p=<slug>&role=organiser&d=<token>. Ticks go in project_tasks with key own-<id>.
CREATE TABLE IF NOT EXISTS project_own_tasks (
  id           SERIAL PRIMARY KEY,
  slug         TEXT NOT NULL,
  label        TEXT NOT NULL,
  assigned_to  TEXT NOT NULL DEFAULT '',
  added_by     TEXT NOT NULL DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  removed      BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS project_own_tasks_slug_idx ON project_own_tasks (slug, created_at);
