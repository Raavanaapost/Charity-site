-- Login review (SURESH 25 Dec 2026): private link codes were made with md5(random()), and Postgres random() is not a
-- secure random generator. New codes now come from gen_random_uuid(), which is (same 32-letter shape, so nothing else
-- changes). Links already sent keep working. IF EXISTS: some tables are only on the draft database.
ALTER TABLE IF EXISTS project_follows       ALTER COLUMN token SET DEFAULT replace(gen_random_uuid()::text, '-', '');
ALTER TABLE IF EXISTS day_links             ALTER COLUMN token SET DEFAULT replace(gen_random_uuid()::text, '-', '');
ALTER TABLE IF EXISTS sponsor_thanks        ALTER COLUMN token SET DEFAULT replace(gen_random_uuid()::text, '-', '');
ALTER TABLE IF EXISTS money_handovers       ALTER COLUMN token SET DEFAULT replace(gen_random_uuid()::text, '-', '');
ALTER TABLE IF EXISTS agreement_people      ALTER COLUMN token SET DEFAULT replace(gen_random_uuid()::text, '-', '');
ALTER TABLE IF EXISTS album_links           ALTER COLUMN token SET DEFAULT replace(gen_random_uuid()::text, '-', '');
ALTER TABLE IF EXISTS project_sponsor_links ALTER COLUMN token SET DEFAULT replace(gen_random_uuid()::text, '-', '');
