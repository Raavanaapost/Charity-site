-- Eyrie Tamil Maha Vidyalaya, Ramboda (Nuwara Eliya) joins the schools network (SURESH 21 Dec 2026: write to the
-- schools that sent us letters, each with its own join link). Its page is in schools.json (key eyrie).
INSERT INTO schools (key, name, name_ta, place, district, zone, census_id, grades, community, confirmed, status, has_page, contacted_at, notes)
VALUES ('eyrie', 'Eyrie Tamil Maha Vidyalaya', 'அயரி தமிழ் மகா வித்தியாலயம்', 'Ramboda', 'Nuwara Eliya', 'Kotmale', 5419, '6-13', 'T', TRUE, 'contacted', TRUE, NOW(),
  'Letter 23 Nov 2026 from Mrs K. Rajaramany, Deputy principal. School email on the letterhead.')
ON CONFLICT (key) DO NOTHING;

-- Contacts from letters and calls (SURESH 21 Dec 2026: "any letter that we receive... if we have any contact information
-- regarding email, phone number, we have to keep it in a database under their stuff"). Team only, never on a page.
-- Values are typed in the portal, never written in the code (the code is public). source = where it came from.
CREATE TABLE IF NOT EXISTS school_contacts (
  id          SERIAL PRIMARY KEY,
  school_id   INTEGER NOT NULL REFERENCES schools(id),
  kind        TEXT NOT NULL CHECK (kind IN ('email','phone','whatsapp','address','other')),
  value       TEXT NOT NULL,
  person      TEXT NOT NULL DEFAULT '',
  role        TEXT NOT NULL DEFAULT '',
  source      TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','old','removed')),
  created_by  TEXT NOT NULL DEFAULT '',
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS school_contacts_school_idx ON school_contacts (school_id);
