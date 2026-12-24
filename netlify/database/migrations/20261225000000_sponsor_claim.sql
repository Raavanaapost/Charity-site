-- "Keep this in my Raavanaa account" on a sponsor's own page (SURESH 24 Dec 2026): after signing in (Google or emailed
-- link) the sponsor link is tied to their account email, so their gifts collect there.
ALTER TABLE project_sponsor_links ADD COLUMN IF NOT EXISTS claimed_email TEXT NOT NULL DEFAULT '';
ALTER TABLE project_sponsor_links ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;
