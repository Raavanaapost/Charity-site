-- People add their own pages to a village (SURESH 15 Dec 2026, picked "Robot checks, team approves").
-- A signed-in person may add their own Facebook / Instagram / other page (kind 'person') only with a consent tick;
-- the server's robot checks every suggestion at once and writes what it found; the team still presses Show.
-- Phone numbers and emails are never stored in the name or note (the robot refuses them).
ALTER TABLE village_links ADD COLUMN IF NOT EXISTS own_page BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE village_links ADD COLUMN IF NOT EXISTS consent_at TIMESTAMPTZ;
ALTER TABLE village_links ADD COLUMN IF NOT EXISTS robot TEXT NOT NULL DEFAULT '';
ALTER TABLE village_links ADD COLUMN IF NOT EXISTS robot_ok BOOLEAN;
