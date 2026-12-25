-- Login review (25 Dec 2026): the organiser's day link now needs a Netlify Identity sign-in; the first account keeps it.
ALTER TABLE IF EXISTS day_links ADD COLUMN IF NOT EXISTS claimed_email TEXT NOT NULL DEFAULT '';
ALTER TABLE IF EXISTS day_links ADD COLUMN IF NOT EXISTS claimed_at TIMESTAMPTZ;
