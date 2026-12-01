-- Raavanaa Villages layout (SURESH, 30 Nov 2026: "build the cities virtually ... get the related images ... the websites
-- that are there and business"). A village gets a picture (free-to-use only, always with its credit and source), the
-- raavanaa.org projects that happen there, and two more kinds of link: business and website.
--   image          path of a picture kept in this site (/img/villages/...), never a hot link, never children
--   image_credit   who made it and the licence, shown under the picture
--   image_source   the page it came from
--   project_slugs  raavanaa.org project slugs shown in the village's Projects room
ALTER TABLE villages ADD COLUMN IF NOT EXISTS image TEXT NOT NULL DEFAULT '';
ALTER TABLE villages ADD COLUMN IF NOT EXISTS image_credit TEXT NOT NULL DEFAULT '';
ALTER TABLE villages ADD COLUMN IF NOT EXISTS image_source TEXT NOT NULL DEFAULT '';
ALTER TABLE villages ADD COLUMN IF NOT EXISTS project_slugs TEXT[] NOT NULL DEFAULT '{}';

UPDATE villages SET project_slugs = '{kannaki-sigiriya-polonnaruwa-trip,kannaki-christmas-new-year-pongal,kannaki-exercise-books-2027}'
WHERE slug = 'kannaki-gramam' AND project_slugs = '{}';

-- Second village: Pussellawa (waiting, like the first: nothing is public until the team presses List it).
INSERT INTO villages (slug, name, name_ta, other_names, division, district, province, about, image, image_credit, image_source, project_slugs, created_by)
VALUES ('pussellawa', 'Pussellawa', 'புசல்லாவை', 'Pusselawa, Pussellawa town',
        'Udapalatha', 'Kandy', 'Central',
        'A hill-country town among the tea estates, on the road from Gampola to Nuwara Eliya.',
        '/img/villages/pussellawa.jpg', 'Melfort tea estate, Pussellawa. Photo: Michael Gunther, CC BY-SA 4.0',
        'https://commons.wikimedia.org/wiki/File:Melfort_Tea_Estate_0616.jpg',
        '{pussellawa-kids-trip,pussellawa-kandy-trip}', 'seed')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO village_links (village_id, kind, name, url, note, status, added_by, checked_by)
SELECT v.id, x.kind, x.name, x.url, x.note, 'shown', 'seed', 'seed'
FROM villages v, (VALUES
  ('school',   'Choughleigh Tamil Vidyalayam', '', 'An estate school.'),
  ('business', 'Melfort tea estate',           'https://commons.wikimedia.org/wiki/Category:Melfort_Tea_Estate', 'A working tea estate in Pussellawa.'),
  ('website',  'Pussellawa on Wikipedia',      'https://en.wikipedia.org/wiki/Pussellawa', '')
) AS x(kind, name, url, note)
WHERE v.slug = 'pussellawa'
  AND NOT EXISTS (SELECT 1 FROM village_links l WHERE l.village_id = v.id);
