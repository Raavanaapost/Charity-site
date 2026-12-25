-- The organiser adds names to the crew from the people page (SURESH 25 Dec 2026). A name waits until that person signs
-- with their own link (token). signed_at NULL = waiting, seen only by the organiser and the team.
-- Everyone already on the list counts as signed, as before.
ALTER TABLE project_crew ADD COLUMN IF NOT EXISTS signed_at TIMESTAMPTZ DEFAULT NOW();
UPDATE project_crew SET signed_at = created_at WHERE signed_at IS NOT NULL;
ALTER TABLE project_crew ADD COLUMN IF NOT EXISTS token TEXT NOT NULL DEFAULT replace(gen_random_uuid()::text, '-', '');
CREATE INDEX IF NOT EXISTS project_crew_token_idx ON project_crew (token);
