-- Schools network (SURESH 20 Dec 2026, thread "Plan Kandy schools network"): a free website and a direct line to
-- Raavanaa for every Tamil school, starting in Kandy. One row per school in the network pipeline
-- (prospect -> contacted -> agreed -> live, or paused). The public page text still comes from schools.json; these tables
-- hold the network: staff who registered, messages from schools, news / events / competitions the team posts, and a
-- log of every change. Staff phones and emails are for the team only, never on a public page.
-- Every editable row carries a version number: a save made from an older screen is refused (hub rule 7, 11 Dec 2026).
CREATE TABLE IF NOT EXISTS schools (
  id          SERIAL PRIMARY KEY,
  key         TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  name_ta     TEXT NOT NULL DEFAULT '',
  place       TEXT NOT NULL DEFAULT '',
  district    TEXT NOT NULL DEFAULT '',
  zone        TEXT NOT NULL DEFAULT '',
  division    TEXT NOT NULL DEFAULT '',
  census_id   INTEGER UNIQUE,
  pupils      INTEGER,
  grades      TEXT NOT NULL DEFAULT '',
  community   TEXT NOT NULL DEFAULT '?',           -- T = likely Tamil (a guess from name and area, the trusted circle confirms)
  confirmed   BOOLEAN NOT NULL DEFAULT FALSE,     -- the trusted circle confirmed it is a Tamil school
  status      TEXT NOT NULL DEFAULT 'prospect' CHECK (status IN ('prospect','contacted','agreed','live','paused')),
  organiser   TEXT NOT NULL DEFAULT '',            -- who from the trusted circle looks after this school
  champion    TEXT NOT NULL DEFAULT '',            -- the teacher who keeps the page fresh
  notes       TEXT NOT NULL DEFAULT '',            -- team only
  has_page    BOOLEAN NOT NULL DEFAULT FALSE,      -- an entry exists in schools.json (/schools/<key>)
  contacted_at TIMESTAMPTZ,
  live_at     TIMESTAMPTZ,
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS schools_status_idx ON schools (status);

-- Principal, teachers and staff who registered on their school's page (or the team added).
CREATE TABLE IF NOT EXISTS school_people (
  id          SERIAL PRIMARY KEY,
  school_id   INTEGER NOT NULL REFERENCES schools(id),
  name        TEXT NOT NULL,
  role        TEXT NOT NULL DEFAULT 'Teacher',
  teaches     TEXT NOT NULL DEFAULT '',
  phone       TEXT NOT NULL DEFAULT '',            -- team only
  email       TEXT NOT NULL DEFAULT '',            -- team only
  show_name   BOOLEAN NOT NULL DEFAULT TRUE,       -- they agreed to show name + role on the page
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','approved','private','removed')),
  source      TEXT NOT NULL DEFAULT 'form',
  champion    BOOLEAN NOT NULL DEFAULT FALSE,
  approved_by TEXT NOT NULL DEFAULT '',
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS school_people_school_idx ON school_people (school_id);

-- "Talk to Raavanaa" messages from a school's page.
CREATE TABLE IF NOT EXISTS school_messages (
  id          SERIAL PRIMARY KEY,
  school_id   INTEGER NOT NULL REFERENCES schools(id),
  name        TEXT NOT NULL DEFAULT '',
  reach       TEXT NOT NULL DEFAULT '',            -- WhatsApp or email, team only
  about       TEXT NOT NULL DEFAULT '',
  message     TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new','replied','closed')),
  reply_note  TEXT NOT NULL DEFAULT '',
  handled_by  TEXT NOT NULL DEFAULT '',
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS school_messages_school_idx ON school_messages (school_id);

-- News, events and competitions shown on a school's page (team posts them, from what the school sends).
CREATE TABLE IF NOT EXISTS school_posts (
  id          SERIAL PRIMARY KEY,
  school_id   INTEGER NOT NULL REFERENCES schools(id),
  kind        TEXT NOT NULL DEFAULT 'news' CHECK (kind IN ('news','event','competition')),
  title       TEXT NOT NULL,
  body        TEXT NOT NULL DEFAULT '',
  event_date  DATE,
  link        TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'shown' CHECK (status IN ('draft','shown','hidden')),
  created_by  TEXT NOT NULL DEFAULT '',
  version     INTEGER NOT NULL DEFAULT 1,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS school_posts_school_idx ON school_posts (school_id);

-- Every change, by whom, before and after (nothing about schools is hard deleted).
CREATE TABLE IF NOT EXISTS school_log (
  id          SERIAL PRIMARY KEY,
  school_id   INTEGER REFERENCES schools(id),
  actor       TEXT NOT NULL DEFAULT '',
  action      TEXT NOT NULL,
  detail      JSONB NOT NULL DEFAULT '{}'::jsonb,
  at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS school_log_school_idx ON school_log (school_id, at DESC);

-- The first school, already live at /schools/choughleigh (29 Nov 2026).
INSERT INTO schools (key, name, name_ta, place, district, zone, division, census_id, pupils, grades, community, confirmed, status, has_page, live_at, organiser)
VALUES ('choughleigh', 'Choughleigh Tamil Vidyalayam', 'சௌலி தமிழ் வித்தியாலயம்', 'Pussellawa', 'Kandy', 'Gampola', 'Udapalatha', 3678, 52, 'G1-5', 'T', TRUE, 'live', TRUE, '2026-11-29', 'Hill-country organiser')
ON CONFLICT (key) DO NOTHING;

-- The Kandy pipeline: the 103 other likely Tamil government schools of Kandy district (Raavanaa's private school
-- records, a copy of the school census). Prospects only: nothing is public, nobody is contacted until the team says so.
INSERT INTO schools (key, name, place, district, zone, division, census_id, pupils, grades, community) VALUES
  ('gonadika-sihala-tamil-v', 'Gonadika Sihala Tamil V.', 'Bambaragahaela', 'Kandy', 'Denuwara', 'Udunuwara', 3478, 231, 'G1-11', 'T'),
  ('kadugannawa-c-c-t-v', 'Kadugannawa C.c.t.v', 'Kadugannawa', 'Kandy', 'Denuwara', 'Yatinuwara', 3643, 84, 'G1-11', 'T'),
  ('kirimatiya-t-v', 'Kirimatiya T.v.', 'Menikdewala', 'Kandy', 'Denuwara', 'Yatinuwara', 3647, 123, 'G1-11', 'T'),
  ('baranagala-tamil-vidyalayam', 'Baranagala Tamil Vidyalayam', 'Nawalapitiya', 'Kandy', 'Gampola', 'Ganga Ihala Korale', 3627, 180, 'G1-11', 'T'),
  ('craighead-no-2-tamil-vidyalayam', 'Craighead No 2 Tamil Vidyalayam', 'Udahentenna', 'Kandy', 'Gampola', 'Ganga Ihala Korale', 3633, 40, 'G1-5', 'T'),
  ('craighead-no-1-tamil-vidyalaya', 'Craighead No-1 Tamil Vidyalaya', 'Udahenthenna', 'Kandy', 'Gampola', 'Ganga Ihala Korale', 3632, 334, 'G6-13', 'T'),
  ('dolosbage-tamil-vidyalayam', 'Dolosbage Tamil Vidyalayam', 'Dolosbage', 'Kandy', 'Gampola', 'Ganga Ihala Korale', 3640, 319, 'G1-11', 'T'),
  ('evalgolla-tamil-vidiyalayam', 'Evalgolla Tamil Vidiyalayam', 'Udahenthenna', 'Kandy', 'Gampola', 'Ganga Ihala Korale', 3686, 40, 'G1-5', 'T'),
  ('galamuduna-tamil-vidyalayam', 'Galamuduna Tamil Vidyalayam', 'Dolosbage', 'Kandy', 'Gampola', 'Ganga Ihala Korale', 3628, 197, 'G1-8', 'T'),
  ('baharanda-tamil-vidyalayam', 'Baharanda Tamil Vidyalayam', 'Kataboola', 'Kandy', 'Gampola', 'Pasbage Korale', 3621, 10, 'G1-5', 'T'),
  ('barcaple-t-v', 'Barcaple T.v', 'Kataboola', 'Kandy', 'Gampola', 'Pasbage Korale', 3626, 206, 'G1-11', 'T'),
  ('bowhil-tamil-vidyalayam', 'Bowhil Tamil Vidyalayam', 'Kataboola', 'Kandy', 'Gampola', 'Pasbage Korale', 3622, 51, 'G1-5', 'T'),
  ('galaboda-t-v', 'Galaboda T.v', 'Galaboda', 'Kandy', 'Gampola', 'Pasbage Korale', 3623, 290, 'G1-11', 'T'),
  ('greenwood-tamil-vidyalayam', 'Greenwood Tamil Vidyalayam', 'Nawalapitiya', 'Kandy', 'Gampola', 'Pasbage Korale', 3692, 255, 'G1-11', 'T'),
  ('kadienlena-t-v', 'Kadienlena T.v.', 'Kataboola', 'Kandy', 'Gampola', 'Pasbage Korale', 3691, 183, 'G1-11', 'T'),
  ('kathiresan-central-college', 'Kathiresan Central College', 'Kotmale Road, Nawalapitiya', 'Kandy', 'Gampola', 'Pasbage Korale', 3613, 965, 'G6-13', 'T'),
  ('kathiresan-hindu-ladies-college', 'Kathiresan Hindu Ladies College', 'Kotmale Road, Nawalapitiya.', 'Kandy', 'Gampola', 'Pasbage Korale', 3618, 855, 'G1-13', 'T'),
  ('kathiresan-model-primary-school', 'Kathiresan Model Primary School', 'Nawalapitiya', 'Kandy', 'Gampola', 'Pasbage Korale', 3736, 428, 'G1-5', 'T'),
  ('montecristo-no-02-tamil-vidyalayam', 'Montecristo No-02 Tamil Vidyalayam', 'Nawalapitiya', 'Kandy', 'Gampola', 'Pasbage Korale', 3635, 21, 'G1-5', 'T'),
  ('montecristo-no-1-tamil-vidyalayam', 'Montecristo No-1 Tamil Vidyalayam', 'Nawalapitiya', 'Kandy', 'Gampola', 'Pasbage Korale', 3634, 45, 'G1-5', 'T'),
  ('penrose-tamil-vidyalayam', 'Penrose Tamil Vidyalayam', 'Galaboda', 'Kandy', 'Gampola', 'Pasbage Korale', 3636, 24, 'G1-5', 'T'),
  ('templestowe-t-v', 'Templestowe T.v', 'Rozella', 'Kandy', 'Gampola', 'Pasbage Korale', 3624, 206, 'G1-11', 'T'),
  ('vevegananthar-tamil-vidyalyam', 'Vevegananthar Tamil Vidyalyam', 'Cholankanda', 'Kandy', 'Gampola', 'Pasbage Korale', 3638, 29, 'G1-5', 'T'),
  ('westhall-tamil-vidyalayam', 'Westhall Tamil Vidyalayam', 'Kataboola', 'Kandy', 'Gampola', 'Pasbage Korale', 3629, 687, 'G1-13', 'T'),
  ('wigton-tamil-vidyalayam', 'Wigton Tamil Vidyalayam', 'Rozella', 'Kandy', 'Gampola', 'Pasbage Korale', 3639, 80, 'G1-5', 'T'),
  ('atabage-tamil-vidyalayam', 'Atabage Tamil Vidyalayam', 'Atabage', 'Kandy', 'Gampola', 'Udapalatha', 3684, 61, 'G1-5', 'T'),
  ('beaumount-tamil-vidyalayam', 'Beaumount Tamil Vidyalayam', 'Pupuressa', 'Kandy', 'Gampola', 'Udapalatha', 3671, 39, 'G1-5', 'T'),
  ('black-forest-tamil-vidyalayam', 'Black Forest Tamil Vidyalayam', 'Pussellawa', 'Kandy', 'Gampola', 'Udapalatha', 3683, 62, 'G1-5', 'T'),
  ('delta-east-tamil-vidylayam', 'Delta East Tamil Vidylayam', 'Pupuressa', 'Kandy', 'Gampola', 'Udapalatha', 3676, 179, 'G1-11', 'T'),
  ('delta-north-tamil-vidiyalayam', 'Delta North Tamil Vidiyalayam', 'Pupuressa', 'Kandy', 'Gampola', 'Udapalatha', 3675, 54, 'G1-5', 'T'),
  ('delta-south-tamil-vidyalaya', 'Delta South Tamil Vidyalaya', 'Pussellawa', 'Kandy', 'Gampola', 'Udapalatha', 3667, 55, 'G1-5', 'T'),
  ('gampola-hindu-college', 'Gampola Hindu College', 'Gampola', 'Kandy', 'Gampola', 'Udapalatha', 3687, 922, 'G1-13', 'T'),
  ('hindu-n-s', 'Hindu N.s.', 'Nuwaraeliya Road, Pussellawa', 'Kandy', 'Gampola', 'Udapalatha', 3617, 1278, 'G6-13', 'T'),
  ('hindu-primary-school-pussellawa', 'Hindu Primary School -pussellawa', 'Pussellawa', 'Kandy', 'Gampola', 'Udapalatha', 3721, 264, 'G1-5', 'T'),
  ('kalaimahal-tamil-vidyalayam', 'Kalaimahal Tamil Vidyalayam', 'Mawathura', 'Kandy', 'Gampola', 'Udapalatha', 3631, 62, 'G1-8', 'T'),
  ('kalaivani-tamil-vidyalayam', 'Kalaivani Tamil Vidyalayam', 'Pupuressa', 'Kandy', 'Gampola', 'Udapalatha', 3668, 420, 'G1-11', 'T'),
  ('kaloogalla-tamil-vidyalayam', 'Kaloogalla Tamil Vidyalayam', 'Pussellawa', 'Kandy', 'Gampola', 'Udapalatha', 3677, 183, 'G1-8', 'T'),
  ('kiriwana-tamil-vidyalayam', 'Kiriwana Tamil Vidyalayam', 'Nillambe', 'Kandy', 'Gampola', 'Udapalatha', 3679, 33, 'G1-5', 'T'),
  ('mahavila-tamil-vidayla', 'Mahavila Tamil Vidayla', 'Ulapane', 'Kandy', 'Gampola', 'Udapalatha', 3620, 35, 'G1-5', 'T'),
  ('melfort-tamil-vidyalayam', 'Melfort Tamil Vidyalayam', 'Pussellawa', 'Kandy', 'Gampola', 'Udapalatha', 3625, 227, 'G1-5', 'T'),
  ('nayapane-tamil-vidyalayam', 'Nayapane Tamil Vidyalayam', 'Pussellawa', 'Kandy', 'Gampola', 'Udapalatha', 3685, 373, 'G1-11', 'T'),
  ('new-peacock-tamil-vidyalayam', 'New Peacock Tamil Vidyalayam', 'Pussellawa', 'Kandy', 'Gampola', 'Udapalatha', 3665, 70, 'G1-5', 'T'),
  ('oldpeacock-tamil-vidyalaya', 'Oldpeacock Tamil Vidyalaya', 'Pussellawa', 'Kandy', 'Gampola', 'Udapalatha', 3666, 182, 'G1-11', 'T'),
  ('pupuressa-tamil-vidyalaya', 'Pupuressa Tamil Vidyalaya', 'Pupuressa', 'Kandy', 'Gampola', 'Udapalatha', 3674, 128, 'G1-11', 'T'),
  ('rothchild-tamil-vidyalayam', 'Rothchild Tamil Vidyalayam', 'Pussellawa', 'Kandy', 'Gampola', 'Udapalatha', 3637, 130, 'G1-5', 'T'),
  ('sanquhar-tamil-vidyalaya', 'Sanquhar Tamil Vidyalaya', 'Paradeka', 'Kandy', 'Gampola', 'Udapalatha', 3664, 109, 'G1-8', 'T'),
  ('saraswathy-central-college', 'Saraswathy Central College', 'Pusselleawa', 'Kandy', 'Gampola', 'Udapalatha', 3614, 1022, 'G1-13', 'T'),
  ('stellenberg-tamil-vidyalayam', 'Stellenberg Tamil Vidyalayam', 'Pupuressa', 'Kandy', 'Gampola', 'Udapalatha', 3670, 250, 'G1-11', 'T'),
  ('upland-tamil-vidyalaya', 'Upland Tamil Vidyalaya', 'Peradeniya', 'Kandy', 'Gampola', 'Udapalatha', 3682, 203, 'G1-11', 'T'),
  ('wariyagala-tamil-vidyalaya', 'Wariyagala Tamil Vidyalaya', 'Wariyagala Tamil Vidiyalaya Nillambe', 'Kandy', 'Gampola', 'Udapalatha', 3680, 110, 'G1-11', 'T'),
  ('yogaletchumi-tamil-vidyalaya', 'Yogaletchumi Tamil Vidyalaya', 'Palle Deltota Galaha', 'Kandy', 'Gampola', 'Udapalatha', 3681, 104, 'G1-8', 'T'),
  ('hindu-senior-school', 'Hindu Senior School', '138,Peradeniya Road, Kandy', 'Kandy', 'Kandy', 'Gangawata Korale', 3586, 344, 'G1-11', 'T'),
  ('kalaimagal-tamil-vidyalayam', 'Kalaimagal Tamil Vidyalayam', 'Kandy', 'Kandy', 'Kandy', 'Gangawata Korale', 3584, 167, 'G1-13', 'T'),
  ('peradeniya-hindu-college', 'Peradeniya Hindu College', 'Peradeniya', 'Kandy', 'Kandy', 'Gangawata Korale', 3589, 236, 'G1-13', 'T'),
  ('sivananda-primary-tamil-school', 'Sivananda Primary Tamil School', 'Hanthana', 'Kandy', 'Kandy', 'Gangawata Korale', 3744, 25, 'G1-5', 'T'),
  ('sivananda-tamil-vidyalaya', 'Sivananda Tamil Vidyalaya', 'Hantana Road, Kandy', 'Kandy', 'Kandy', 'Gangawata Korale', 3610, 94, 'G6-13', 'T'),
  ('vivekananda-tamil-vidyalayam', 'Vivekananda Tamil Vidyalayam', '69, Raja Veediya,  Kandy', 'Kandy', 'Kandy', 'Gangawata Korale', 3585, 389, 'G1-11', 'T'),
  ('ambalamana-tamil-vidyalaya', 'Ambalamana Tamil Vidyalaya', 'Ambalamana, Galaha', 'Kandy', 'Kandy', 'Pathahewaheta', 3600, 47, 'G1-5', 'T'),
  ('bopitiya-tamil-vidyalaya', 'Bopitiya Tamil Vidyalaya', 'Deltota', 'Kandy', 'Kandy', 'Pathahewaheta', 3607, 124, 'G1-11', 'T'),
  ('bowlana-tamil-vidyalaya', 'Bowlana Tamil Vidyalaya', 'Delthota', 'Kandy', 'Kandy', 'Pathahewaheta', 3606, 36, 'G1-5', 'T'),
  ('dunally-tamil-vidyalaya', 'Dunally Tamil Vidyalaya', 'Galaha', 'Kandy', 'Kandy', 'Pathahewaheta', 3598, 33, 'G1-5', 'T'),
  ('greatvalley-tamil-vidyalayam', 'Greatvalley Tamil Vidyalayam', 'Greatvalley Estate, Deltota', 'Kandy', 'Kandy', 'Pathahewaheta', 3602, 72, 'G1-5', 'T'),
  ('kirimetiya-tamil-vidyalaya', 'Kirimetiya Tamil Vidyalaya', 'Nugaliadda', 'Kandy', 'Kandy', 'Pathahewaheta', 3612, 37, 'G1-11', 'T'),
  ('littlevalley-no-ii-tamil-vidyalayam', 'Littlevalley No.ii Tamil Vidyalayam', 'Deltota', 'Kandy', 'Kandy', 'Pathahewaheta', 3604, 160, 'G1-5', 'T'),
  ('loolcondera-tamil-vidyalaya', 'Loolcondera Tamil Vidyalaya', 'Delthota', 'Kandy', 'Kandy', 'Pathahewaheta', 3608, 183, 'G1-11', 'T'),
  ('marassana-tamil-vidyalaya', 'Marassana Tamil Vidyalaya', 'Marassana', 'Kandy', 'Kandy', 'Pathahewaheta', 3595, 93, 'G1-11', 'T'),
  ('naranghena-tamil-vidyalaya', 'Naranghena Tamil Vidyalaya', 'Loolecondera Group, Deltota', 'Kandy', 'Kandy', 'Pathahewaheta', 3609, 55, 'G1-5', 'T'),
  ('sri-gayathri-tamil-vidyalayam', 'Sri Gayathri Tamil Vidyalayam', 'Pattiyagama, Delthota', 'Kandy', 'Kandy', 'Pathahewaheta', 3605, 150, 'G1-5', 'T'),
  ('sri-ramakrishna-central-college', 'Sri Ramakrishna Central College', 'Galaha', 'Kandy', 'Kandy', 'Pathahewaheta', 3578, 1118, 'G6-13', 'T'),
  ('sri-shanmuga-primary-vidyalayam', 'Sri Shanmuga Primary Vidyalayam', 'Galaha', 'Kandy', 'Kandy', 'Pathahewaheta', 3740, 384, 'G1-5', 'T'),
  ('sri-sivashakthi-tamil-vidyalayam', 'Sri Sivashakthi Tamil Vidyalayam', 'Kithulmulla Galaha', 'Kandy', 'Kandy', 'Pathahewaheta', 3597, 24, 'G1-5', 'T'),
  ('sri-vaani-tamil-vidyalayam', 'Sri Vaani Tamil Vidyalayam', 'Post Box 20, Kandy', 'Kandy', 'Kandy', 'Pathahewaheta', 3611, 200, 'G1-11', 'T'),
  ('talatuoya-tamil-maha-vidyalaya', 'Talatuoya Tamil Maha Vidyalaya', 'Talatuoya', 'Kandy', 'Kandy', 'Pathahewaheta', 3580, 195, 'G1-13', 'T'),
  ('thiruvalluvar-vidyalayam', 'Thiruvalluvar Vidyalayam', 'Delthota Group Galaha', 'Kandy', 'Kandy', 'Pathahewaheta', 3601, 185, 'G1-11', 'T'),
  ('kalaimagal-tamil-v', 'Kalaimagal Tamil V.', 'Alawathugoda', 'Kandy', 'Katugastota', 'Akurana', 3702, 320, 'G1-11', 'T'),
  ('kalaimagal-junior-school', 'Kalaimagal Junior School', 'Medamahanuwara', 'Kandy', 'Teldeniya', 'Medadumbara', 3246, 194, 'G1-11', 'T'),
  ('kumaran-tamil-vidyalaya', 'Kumaran Tamil Vidyalaya', 'Rangala', 'Kandy', 'Teldeniya', 'Medadumbara', 3249, 40, 'G1-8', 'T'),
  ('mahaberiyatenna-tamil-maha-vidyalaya', 'Mahaberiyatenna Tamil Maha Vidyalaya', 'Senarathwela, Rajawella', 'Kandy', 'Teldeniya', 'Medadumbara', 3247, 320, 'G1-13', 'T'),
  ('malaimagal-kanishta-tamil-vidyalaya', 'Malaimagal Kanishta Tamil Vidyalaya', 'Rangala', 'Kandy', 'Teldeniya', 'Medadumbara', 3254, 99, 'G1-11', 'T'),
  ('namagal-tamil-vidyalaya', 'Namagal Tamil Vidyalaya', 'Waithalawa, Medamahanuwara', 'Kandy', 'Teldeniya', 'Medadumbara', 3248, 173, 'G1-11', 'T'),
  ('nawalar-tamil-vidyalaya', 'Nawalar Tamil Vidyalaya', 'Bopitiya, Rangala', 'Kandy', 'Teldeniya', 'Medadumbara', 3252, 176, 'G1-11', 'T'),
  ('rangala-primary-tamil-vidyalaya', 'Rangala Primary Tamil Vidyalaya', 'Rangala', 'Kandy', 'Teldeniya', 'Medadumbara', 3700, 140, 'G1-5', 'T'),
  ('rangala-tamil-maha-vidyalaya', 'Rangala Tamil Maha Vidyalaya', 'Rangala', 'Kandy', 'Teldeniya', 'Medadumbara', 3250, 219, 'G6-13', 'T'),
  ('siva-shakthi-tamil-vidyalaya', 'Siva Shakthi Tamil Vidyalaya', 'Cottaganga, Rangala', 'Kandy', 'Teldeniya', 'Medadumbara', 3251, 128, 'G1-8', 'T'),
  ('vibulanandar-tamil-vidyalaya', 'Vibulanandar Tamil Vidyalaya', 'Elagolla, Rangala', 'Kandy', 'Teldeniya', 'Medadumbara', 3253, 463, 'G1-11', 'T'),
  ('nawanagala-tamil-school', 'Nawanagala Tamil School', 'Hunnasgiriya', 'Kandy', 'Teldeniya', 'Udadumbara', 3280, 75, 'G1-11', 'T'),
  ('sivaneshwara-tamil-maha-vidyalaya', 'Sivaneshwara Tamil Maha Vidyalaya', 'Mahiyangana Rd Hunnasgiriya', 'Kandy', 'Teldeniya', 'Udadumbara', 3255, 421, 'G1-13', 'T'),
  ('ambal-t-v', 'Ambal T.v', 'Ambakotte Kengalla', 'Kandy', 'Wathegama', 'Kundasale', 3262, 481, 'G1-11', 'T'),
  ('kengalla-t-v', 'Kengalla T.v', 'Kengalla', 'Kandy', 'Wathegama', 'Kundasale', 3260, 361, 'G1-11', 'T'),
  ('rajawella-hindu-n-c', 'Rajawella Hindu N.c.', 'Rajawella, Digana', 'Kandy', 'Wathegama', 'Kundasale', 3256, 1372, 'G1-13', 'T'),
  ('vaani-t-v', 'Vaani T.v.', 'Pallekella Kundasale', 'Kandy', 'Wathegama', 'Kundasale', 3261, 178, 'G1-11', 'T'),
  ('vigneshwara-t-m-v', 'Vigneshwara.t.m.v.', 'Panwila', 'Kandy', 'Wathegama', 'Kundasale', 3258, 639, 'G1-13', 'T'),
  ('vivekananda-t-m-v', 'Vivekananda T.m.v.', 'Kundasala', 'Kandy', 'Wathegama', 'Kundasale', 3259, 286, 'G1-13', 'T'),
  ('abirami-t-m-v', 'Abirami T.m.v.', 'Kallebokka, Madulkelle', 'Kandy', 'Wathegama', 'Panvila', 3268, 566, 'G1-13', 'T'),
  ('allakolla-t-v', 'Allakolla T.v.', 'Madulkelle', 'Kandy', 'Wathegama', 'Panvila', 3278, 116, 'G1-5', 'T'),
  ('hagalla-t-v', 'Hagalla  T.v.', 'Thawalanthenna', 'Kandy', 'Wathegama', 'Panvila', 3281, 150, 'G1-5', 'T'),
  ('hatale-t-v', 'Hatale T.v.', 'Panvila', 'Kandy', 'Wathegama', 'Panvila', 3277, 58, 'G1-11', 'T'),
  ('kandaketiya-t-v', 'Kandaketiya T.v', 'Thawalanthenna', 'Kandy', 'Wathegama', 'Panvila', 3267, 367, 'G6-13', 'T'),
  ('knuckles-t-v', 'Knuckles T.v', 'Thawalanthenna', 'Kandy', 'Wathegama', 'Panvila', 3279, 363, 'G1-11', 'T'),
  ('parameswara-t-v', 'Parameswara T.v', 'Madulkelle', 'Kandy', 'Wathegama', 'Panvila', 3276, 371, 'G1-11', 'T'),
  ('sivaneswara-t-v', 'Sivaneswara T.v', 'Nellimalai Madulkele', 'Kandy', 'Wathegama', 'Panvila', 3273, 83, 'G1-5', 'T'),
  ('vipulananda-t-v', 'Vipulananda T.v', 'Diyanilaa, Madulkelle', 'Kandy', 'Wathegama', 'Panvila', 3272, 502, 'G1-11', 'T'),
  ('barathi-t-v', 'Barathi T.v.', 'Wattegama', 'Kandy', 'Wathegama', 'Pathadumbara', 3265, 412, 'G1-13', 'T')
ON CONFLICT DO NOTHING;
