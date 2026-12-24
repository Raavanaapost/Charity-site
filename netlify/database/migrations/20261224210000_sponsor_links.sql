-- The sponsor's own link to the project's people page (SURESH 24 Dec 2026: "how can Elankes and his daughter see
-- everything under one link?"). /projects/<slug>/people?s=<token> shows a private sponsor section on top: their name,
-- their gift, the "in the name of" line, where the money and the day are, and the thank-you when it is ready.
-- No sign-in. Never listed; the team makes the link in the portal (People in charge) and sends it.
CREATE TABLE IF NOT EXISTS project_sponsor_links (
  token       TEXT PRIMARY KEY DEFAULT md5(random()::text || clock_timestamp()::text),
  slug        TEXT NOT NULL,
  give_ref    TEXT NOT NULL DEFAULT '',
  to_name     TEXT NOT NULL,
  in_name     TEXT NOT NULL DEFAULT '',
  note        TEXT NOT NULL DEFAULT '',
  created_by  TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  opened_at   TIMESTAMPTZ,
  hidden      BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS project_sponsor_links_slug_idx ON project_sponsor_links (slug);
