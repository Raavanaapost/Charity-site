-- Likes on a project (SURESH 24 Dec 2026: "like and comment and star ... like a Facebook"). One heart per phone or
-- computer, no sign-in, nothing personal: "who" is a random id the browser keeps (dev:<id>), never a name or number.
CREATE TABLE IF NOT EXISTS project_likes (
  slug        TEXT NOT NULL,
  who         TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (slug, who)
);
CREATE INDEX IF NOT EXISTS project_likes_slug_idx ON project_likes (slug);
