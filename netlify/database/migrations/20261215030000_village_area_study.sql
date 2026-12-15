-- Area study (SURESH 15 Dec 2026): keep EVERY place found around a village for the team (to understand the area and
-- for visits), but show the public only the Tamil places and groups. New link status 'area' = kept, team only.
ALTER TABLE village_links DROP CONSTRAINT IF EXISTS village_links_status_check;
ALTER TABLE village_links ADD CONSTRAINT village_links_status_check CHECK (status IN ('suggested', 'shown', 'hidden', 'area'));
ALTER TABLE village_links ADD COLUMN IF NOT EXISTS tamil BOOLEAN;

-- Pussellawa: the clearly Tamil places stay shown; everything else moves to the team-only area study
-- (mixed or unknown ones wait for SURESH's call and can be shown from the portal).
UPDATE village_links l SET status = 'area', tamil = FALSE
FROM villages v WHERE v.id = l.village_id AND v.slug = 'pussellawa' AND l.status = 'shown'
  AND l.name IN ('Delta Gemunupura College', 'Buddhist Junior School', 'Sri Mathindaramaya', 'Sri Bodirajaramaya',
                 'Pussellawa Plantations', 'Master Sri Karate Academy', 'Udapalatha Divisional Secretariat');
UPDATE village_links l SET status = 'area'
FROM villages v WHERE v.id = l.village_id AND v.slug = 'pussellawa' AND l.status = 'shown'
  AND l.name IN ('Holy Trinity College', 'Holy Trinity Pre-School', 'Holy Trinity Church', 'St Hilda''s Church, Delta Estate',
                 'St Benedict''s Church', 'Jumma Masjid', 'Melfort tea estate', 'Pussellawa on Wikipedia');
UPDATE village_links l SET tamil = TRUE
FROM villages v WHERE v.id = l.village_id AND v.slug = 'pussellawa' AND l.status = 'shown';

INSERT INTO village_links (village_id, kind, name, url, note, status, added_by, checked_by, tamil)
SELECT v.id, x.kind, x.name, x.url, x.note, 'area', 'claude', 'claude', TRUE
FROM villages v, (VALUES
  ('school', 'Hindu National College (second Facebook page)', 'https://www.facebook.com/459630374423210', 'K/Hindu National School, Pussellawa. Found by Gemini 15 Dec.'),
  ('church', 'Church of God Ministries (YouTube)', 'https://www.youtube.com/@churchofgodpussellawasrila5218', 'Tamil congregation. Found by Gemini 15 Dec.')
) AS x(kind, name, url, note)
WHERE v.slug = 'pussellawa'
  AND NOT EXISTS (SELECT 1 FROM village_links l WHERE l.village_id = v.id AND lower(l.url) = lower(x.url));
