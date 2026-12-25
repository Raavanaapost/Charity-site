-- 25 Dec 2026: the Maha Arivagam page shows Activated (fully funded), but ratings given there were saved as Initiated
-- ("s1"), so they never showed on the page. Move those to Activated ("s2"). Only this project; nothing else changes.
UPDATE project_voices SET relation = 's2', phone_key = regexp_replace(phone_key, ':s1$', ':s2')
WHERE slug = 'maha-arivagam-joy-trip-2026' AND kind = 'rating' AND relation = 's1'
  AND NOT EXISTS (SELECT 1 FROM project_voices v2 WHERE v2.slug = project_voices.slug AND v2.kind = 'rating'
                  AND v2.phone_key = regexp_replace(project_voices.phone_key, ':s1$', ':s2'));
