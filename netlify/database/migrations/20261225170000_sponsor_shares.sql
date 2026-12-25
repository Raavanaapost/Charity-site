-- "Share with family" on the sponsor's private page (SURESH 25 Dec 2026): the sponsor makes a link for a sister or
-- another relative. The person who opens it signs in, and the link is then kept to that one account. They see the same
-- page, view only. The sponsor or the team can stop a link at any time.
CREATE TABLE IF NOT EXISTS project_sponsor_shares (
  token          TEXT PRIMARY KEY DEFAULT replace(gen_random_uuid()::text, '-', ''),
  sponsor_token  TEXT NOT NULL,
  label          TEXT NOT NULL DEFAULT '',
  created_by     TEXT NOT NULL DEFAULT '',
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  claimed_email  TEXT NOT NULL DEFAULT '',
  claimed_at     TIMESTAMPTZ,
  stopped_at     TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS project_sponsor_shares_sponsor_idx ON project_sponsor_shares (sponsor_token);
