-- Raavanaa Community Inaippu (SURESH, 4 Dec 2026): a free hub where Tamil organisations worldwide find each other,
-- claim the page we already made for them, publish events and work together. Built with ChatGPT (shared plan v1 in
-- the private project hub). No money moves through Inaippu. Listed never means endorsed.
--   org_directory   one row per organisation. Public facts only in the plain columns (name, place, kind, website,
--                   source). study = the private research notes (contacts, strengths, gaps, offer); never public.
--                   status listed (public) | held (team only: political, banned-list match, review) | removed.
--                   trust: web (found on the web) | register (official charity register) | claimed | known (known to Raavanaa).
--   org_claims      a request to manage a page. A code goes to the office contact on record; the team can also approve.
--                   Up to two managers (admins) per organisation once claimed.
--   org_events      events an organisation publishes (public once its page is claimed or the team adds them).
--   org_event_rsvps signed-in people who said they are coming (count public, list private to the organisation).
--   org_board       "We need" / "We can offer" / "Seeking partners" posts by claimed organisations. open | closed | hidden.
--   org_rooms       topic rooms (by service or by country) and joint project rooms. Moderated: only managers of claimed
--                   organisations post; the team can hide a post.
--   org_room_posts  posts in a room.
--   org_removals    "correct or remove this listing" requests. No sign-in needed. Answered by the team within a week.
--   org_outreach    the team's private record of contact with each organisation (never public, never in the repo).
CREATE TABLE IF NOT EXISTS org_directory (
  id            TEXT PRIMARY KEY,                       -- stable id: md5(lower(name)|country) first 10 hex (research id)
  slug          TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  name_ta       TEXT NOT NULL DEFAULT '',
  other_names   TEXT NOT NULL DEFAULT '',
  country       TEXT NOT NULL,
  region        TEXT NOT NULL DEFAULT '',
  city          TEXT NOT NULL DEFAULT '',
  world         TEXT NOT NULL DEFAULT '',                -- part of the world (Europe, North America, ...)
  kind          TEXT NOT NULL DEFAULT 'sangam',
  website       TEXT NOT NULL DEFAULT '',
  facebook      TEXT NOT NULL DEFAULT '',
  about         TEXT NOT NULL DEFAULT '',                -- one public line on what they do
  activity      TEXT NOT NULL DEFAULT 'unknown' CHECK (activity IN ('active', 'quiet', 'closed', 'unknown')),
  last_seen     TEXT NOT NULL DEFAULT '',
  source        TEXT NOT NULL DEFAULT '',
  source_url    TEXT NOT NULL DEFAULT '',
  trust         TEXT NOT NULL DEFAULT 'web' CHECK (trust IN ('web', 'register', 'claimed', 'known')),
  status        TEXT NOT NULL DEFAULT 'listed' CHECK (status IN ('listed', 'held', 'removed')),
  study         JSONB NOT NULL DEFAULT '{}'::jsonb,       -- private research notes
  managers      TEXT[] NOT NULL DEFAULT '{}',             -- sign-in emails (max 2) once claimed
  claimed_at    TIMESTAMPTZ,
  group_id      INTEGER,                                  -- optional link to community_groups when it also runs projects
  studied_at    DATE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS org_directory_place_idx ON org_directory (status, world, country, region, city);
CREATE INDEX IF NOT EXISTS org_directory_kind_idx ON org_directory (status, kind);

CREATE TABLE IF NOT EXISTS org_claims (
  id          SERIAL PRIMARY KEY,
  org_id      TEXT NOT NULL REFERENCES org_directory(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  name        TEXT NOT NULL DEFAULT '',
  role        TEXT NOT NULL DEFAULT '',                 -- e.g. secretary, president
  method      TEXT NOT NULL DEFAULT 'team' CHECK (method IN ('office_email', 'facebook', 'website', 'team')),
  code_hash   TEXT NOT NULL DEFAULT '',
  tries       INTEGER NOT NULL DEFAULT 0,
  status      TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'approved', 'refused')),
  decided_by  TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  decided_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS org_claims_org_idx ON org_claims (org_id, status);

CREATE TABLE IF NOT EXISTS org_events (
  id          SERIAL PRIMARY KEY,
  org_id      TEXT NOT NULL REFERENCES org_directory(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  about       TEXT NOT NULL DEFAULT '',
  starts_at   TIMESTAMPTZ NOT NULL,
  ends_at     TIMESTAMPTZ,
  place       TEXT NOT NULL DEFAULT '',                 -- a hall or park, never a home
  online_url  TEXT NOT NULL DEFAULT '',
  kind        TEXT NOT NULL DEFAULT 'event',
  status      TEXT NOT NULL DEFAULT 'shown' CHECK (status IN ('shown', 'hidden')),
  added_by    TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS org_events_when_idx ON org_events (status, starts_at);

CREATE TABLE IF NOT EXISTS org_event_rsvps (
  event_id    INTEGER NOT NULL REFERENCES org_events(id) ON DELETE CASCADE,
  email       TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (event_id, email)
);

CREATE TABLE IF NOT EXISTS org_board (
  id          SERIAL PRIMARY KEY,
  org_id      TEXT NOT NULL REFERENCES org_directory(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('need', 'offer', 'partner')),
  title       TEXT NOT NULL,
  body        TEXT NOT NULL DEFAULT '',
  topic       TEXT NOT NULL DEFAULT '',
  raavanaa_slug TEXT NOT NULL DEFAULT '',               -- link to a raavanaa.org project, if any
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'hidden')),
  added_by    TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS org_board_open_idx ON org_board (status, type, created_at DESC);

CREATE TABLE IF NOT EXISTS org_rooms (
  id          SERIAL PRIMARY KEY,
  key         TEXT NOT NULL UNIQUE,                     -- e.g. service-schools, country-canada, project-<n>
  title       TEXT NOT NULL,
  scope       TEXT NOT NULL DEFAULT 'service' CHECK (scope IN ('service', 'country', 'project')),
  about       TEXT NOT NULL DEFAULT '',
  members     TEXT[] NOT NULL DEFAULT '{}',             -- org ids; empty = open to every claimed organisation
  status      TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_by  TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS org_room_posts (
  id          SERIAL PRIMARY KEY,
  room_id     INTEGER NOT NULL REFERENCES org_rooms(id) ON DELETE CASCADE,
  org_id      TEXT NOT NULL REFERENCES org_directory(id) ON DELETE CASCADE,
  author      TEXT NOT NULL,                            -- sign-in email (never shown; the organisation name is shown)
  body        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'shown' CHECK (status IN ('shown', 'hidden')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS org_room_posts_idx ON org_room_posts (room_id, created_at);

CREATE TABLE IF NOT EXISTS org_removals (
  id          SERIAL PRIMARY KEY,
  org_id      TEXT,
  org_name    TEXT NOT NULL DEFAULT '',
  request     TEXT NOT NULL DEFAULT 'correct' CHECK (request IN ('correct', 'remove')),
  details     TEXT NOT NULL DEFAULT '',
  contact     TEXT NOT NULL DEFAULT '',                 -- email of the person asking (private)
  status      TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'done', 'refused')),
  done_by     TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  done_at     TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS org_outreach (
  id          SERIAL PRIMARY KEY,
  org_id      TEXT NOT NULL REFERENCES org_directory(id) ON DELETE CASCADE,
  channel     TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'facebook', 'phone', 'in_person', 'umbrella', 'other')),
  status      TEXT NOT NULL DEFAULT 'messaged' CHECK (status IN ('not_contacted', 'messaged', 'replied', 'claimed', 'said_no', 'remove')),
  note        TEXT NOT NULL DEFAULT '',
  by_email    TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS org_outreach_org_idx ON org_outreach (org_id, created_at DESC);

-- Starting rooms (moderated; posts only from managers of claimed organisations).
INSERT INTO org_rooms (key, title, scope, about, created_by) VALUES
  ('service-schools', 'Tamil schools', 'service', 'Books, teachers, exams and term plans.', 'setup'),
  ('service-temples', 'Temples', 'service', 'Festivals, volunteers, annadhanam and shared resources.', 'setup'),
  ('service-old-students', 'Old students', 'service', 'Old students'' groups helping home schools.', 'setup'),
  ('service-welfare', 'Welfare and relief', 'service', 'Coat drives, food banks, seniors and relief work.', 'setup'),
  ('service-sport', 'Sport', 'service', 'Tournaments, coaching and kit.', 'setup'),
  ('service-arts', 'Arts and music', 'service', 'Dance, music, drama and halls.', 'setup')
ON CONFLICT (key) DO NOTHING;
