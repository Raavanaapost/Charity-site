-- Pussellawa places (SURESH 14-15 Dec 2026, thread "Gather Pussellawa schools, temples and churches").
-- Public facts only: official names and the places' own public pages. Listed is not endorsed: these links help
-- Pussellawa people find and follow their home town (SURESH 30 Nov), they are not checks of any organisation.
-- Sources: Wikipedia "Pussellawa", India High Commission Colombo, Claude web search, and the hub Places inbox
-- (Gemini + Google Search, every link opened by Claude). Shown on the DRAFT; live only on "post villages".
INSERT INTO village_links (village_id, kind, name, url, note, status, added_by, checked_by)
SELECT v.id, x.kind, x.name, x.url, x.note, 'shown', 'claude', 'claude'
FROM villages v, (VALUES
  ('school',     'Hindu National College',          'https://www.facebook.com/profile.php?id=202505516459987', 'K/Hindu National College, Pussellawa.'),
  ('school',     'Saraswathy Central College',      'https://www.hcicolombo.gov.in/section/press-releases/india-helps-renovate-saraswathy-central-college-pusselawa-kandy-foundation-stone-for-new-buildings-laid/', 'Tamil-medium school. New science labs and classrooms built with help from India (2018).'),
  ('school',     'Delta Gemunupura College',        'https://www.deltagemunupuracollege.lk', 'Delta Gamunupura Maha Vidyalaya, since 1962. Also on Facebook.'),
  ('school',     'Holy Trinity College',            '', 'Holy Trinity National College, Pussellawa.'),
  ('school',     'Buddhist Junior School',          '', ''),
  ('school',     'Hindu Primary School',            '', ''),
  ('preschool',  'Holy Trinity Pre-School',         '', 'Run by Holy Trinity Church since 1976.'),
  ('temple',     'Sri Kathiresan Kovil',            '', 'Murugan temple, first built around 1885. Kumbhabhishekam March 2016.'),
  ('temple',     'Sri Mathindaramaya',              '', 'Buddhist temple.'),
  ('temple',     'Sri Bodirajaramaya',              '', 'Buddhist temple.'),
  ('temple',     'Sri Bhakta Hanuman Temple, Ramboda', '', 'Nearby, on the road to Nuwara Eliya. Built by the Chinmaya Mission.'),
  ('church',     'Holy Trinity Church',             '', 'Anglican church, built in 1859.'),
  ('church',     'St Hilda''s Church, Delta Estate', '', 'Daughter church of Holy Trinity, built in 1902.'),
  ('church',     'St Benedict''s Church',           'https://www.facebook.com/people/St-Benedict-church-pussellawa/100087231556501/', ''),
  ('church',     'Church of God Ministries',        'https://www.facebook.com/churchofGodministriespussellawasrilanka', ''),
  ('mosque',     'Jumma Masjid',                    '', 'Pussellawa mosque.'),
  ('business',   'Pussellawa Plantations',          'https://www.facebook.com/p/Pussellawa-Plantation-Ltd-100063744283131/', 'The tea company for estates around the town: Rothschild, Delta, Sogama, Kaloogala, Sanquhar, Helboda and more.'),
  ('sports',     'Master Sri Karate Academy',       'https://mastersrikarate.lk', 'Shotokan karate in Pussellawa and Galaha.'),
  ('government', 'Udapalatha Divisional Secretariat', 'http://udapalatha.ds.gov.lk', 'Government office for Pussellawa (Udapalatha division, Kandy).')
) AS x(kind, name, url, note)
WHERE v.slug = 'pussellawa'
  AND NOT EXISTS (SELECT 1 FROM village_links l WHERE l.village_id = v.id AND lower(l.name) = lower(x.name));
