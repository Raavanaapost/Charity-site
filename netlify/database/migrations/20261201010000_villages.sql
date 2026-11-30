-- Villages and local news for RaavanaaPost (SURESH, 30 Nov 2026). The aim is people: "as many people as possible
-- sign into our portal. That's the success." A village page gathers what people search for (the old school, old
-- students' groups, temples, churches, associations, local news) so people from there, at home and abroad, find it,
-- follow the village (sign in) and come back. Trusted local people send the village's news; the team approves it.
-- Trust comes from people SURESH's circle knows directly, never from web checks (SURESH 30 Nov 2026).
--   villages        one row per place: Province > District > Division (DS) > Village (GN area). Public pages stop at the
--                   village: never a street or a home. status waiting (team only) | listed (public) | hidden.
--   village_links   the links around a village. Added by the team (shown at once) or suggested by a signed-in person
--                   (waits for the team). kind is one of the kinds in netlify/functions/villages.mts.
--   village_follows signed-in accounts that follow a village (count is public, the list is private).
--   village_reporters trusted local people (signed-in accounts) who may send news for the villages listed against them.
--   village_news    news sent by a reporter (or written by the team). received (waits) | approved (public) | hidden.
CREATE TABLE IF NOT EXISTS villages (
  id           SERIAL PRIMARY KEY,
  slug         TEXT NOT NULL UNIQUE,
  name         TEXT NOT NULL,
  name_ta      TEXT NOT NULL DEFAULT '',
  other_names  TEXT NOT NULL DEFAULT '',
  division     TEXT NOT NULL DEFAULT '',
  district     TEXT NOT NULL DEFAULT '',
  province     TEXT NOT NULL DEFAULT '',
  about        TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'listed', 'hidden')),
  created_by   TEXT NOT NULL DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS villages_place_idx ON villages (district, division, name);

CREATE TABLE IF NOT EXISTS village_links (
  id           SERIAL PRIMARY KEY,
  village_id   INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  kind         TEXT NOT NULL DEFAULT 'other',
  name         TEXT NOT NULL,
  url          TEXT NOT NULL DEFAULT '',
  note         TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'suggested' CHECK (status IN ('suggested', 'shown', 'hidden')),
  added_by     TEXT NOT NULL DEFAULT '',
  checked_by   TEXT NOT NULL DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS village_links_village_idx ON village_links (village_id, status);

CREATE TABLE IF NOT EXISTS village_follows (
  village_id   INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  email        TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (village_id, email)
);
CREATE INDEX IF NOT EXISTS village_follows_email_idx ON village_follows (email);

CREATE TABLE IF NOT EXISTS village_reporters (
  email        TEXT PRIMARY KEY,
  name         TEXT NOT NULL DEFAULT '',
  village_ids  INTEGER[] NOT NULL DEFAULT '{}',
  active       BOOLEAN NOT NULL DEFAULT TRUE,
  added_by     TEXT NOT NULL DEFAULT '',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS village_news (
  id             SERIAL PRIMARY KEY,
  village_id     INTEGER NOT NULL REFERENCES villages(id) ON DELETE CASCADE,
  title          TEXT NOT NULL,
  body           TEXT NOT NULL DEFAULT '',
  reporter_email TEXT NOT NULL DEFAULT '',
  reporter_name  TEXT NOT NULL DEFAULT '',
  status         TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'approved', 'hidden')),
  team_note      TEXT NOT NULL DEFAULT '',
  approved_by    TEXT NOT NULL DEFAULT '',
  approved_at    TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS village_news_village_idx ON village_news (village_id, status, created_at DESC);

-- First village (30 Nov 2026 by-hand trial, project files raavanaa-org/around-this-project/kannaki-links-trial.md).
-- Left "waiting": nothing is public until the team presses List it.
INSERT INTO villages (slug, name, name_ta, other_names, division, district, province, about, created_by)
VALUES ('kannaki-gramam', 'Kannaki Gramam', 'கண்ணகி கிராமம்', 'Kannakipuram, Kannagi village',
        'Alayadivembu', 'Ampara', 'Eastern',
        'A farming village near Akkaraipattu in the Alayadivembu division of Ampara, in two Grama Niladhari areas (Kannaki Gramam 1 and 2).',
        'seed')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO village_links (village_id, kind, name, url, note, status, added_by, checked_by)
SELECT v.id, x.kind, x.name, x.url, x.note, 'shown', 'seed', 'seed'
FROM villages v, (VALUES
  ('school',     'Kannaki Vidyalayam',                     'https://dmb.moe.gov.lk/2024/01/01_PDF/Tbl20240106.pdf', 'Grades 1 to 11, Thirukkovil education zone (Ministry of Education school list, school 15303).'),
  ('preschool',  'Mothers'' Society pre-school',           'https://www.importmirror.com/2024/07/blog-post_462.html', 'News, July 2024.'),
  ('temple',     'Pillaiyar kovil, Kannaki Gramam 1',      'https://www.ceylon24.com/2026/10/blog-post_403.html', 'Where the village meets (news, October 2026).'),
  ('news',       'Alayadivembu Web (local news)',          'https://www.alayadivembuweb.lk/', ''),
  ('government', 'Alayadivembu Divisional Secretariat',    'http://www.alayadivembu.ds.gov.lk/', '')
) AS x(kind, name, url, note)
WHERE v.slug = 'kannaki-gramam'
  AND NOT EXISTS (SELECT 1 FROM village_links l WHERE l.village_id = v.id);
