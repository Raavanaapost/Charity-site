-- Children's photos wait for the team (SURESH's standing rule; 25 Dec 2026 check before the Maha Arivagam trip):
-- a photo posted from the organiser's phone link is saved hidden and "waiting" until the team shows it in the portal.
ALTER TABLE project_updates ADD COLUMN IF NOT EXISTS waiting BOOLEAN NOT NULL DEFAULT FALSE;
