-- Village profile + news from the papers (SURESH 15 Dec 2026: "put a profile ... we have to do that for each village").
--   villages.profile  JSON {facts: [[label, value], ...], needs: "...", sources: [{name, url}], checked: "15 Dec 2026"}
--                     Public facts only (official names, divisions, school, how people live, what the village asks for
--                     in the news). Never a person's name, phone or home, never anything about a child.
--   village_news.url / source   a news item the team summarised from a public newspaper page, with a link to it.
ALTER TABLE villages ADD COLUMN IF NOT EXISTS profile JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE village_news ADD COLUMN IF NOT EXISTS url TEXT NOT NULL DEFAULT '';
ALTER TABLE village_news ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT '';

-- Kannaki Gramam (Ampara): the first profile, from Tamil news pages of 2024-2026 and the Ministry of Education school list.
UPDATE villages SET
  name = 'Kannaki Gramam',
  other_names = 'Kannakipuram, Kannagi Gramam, Kannaki village',
  about = 'A Tamil village near Akkaraipattu, in the Alayadivembu division of Ampara. Its families came back to rebuild after the war, and live by farming, fishing and breaking stone. It has two parts, Kannaki Gramam 1 and 2, one school for grades 1 to 11 and a pre-school.',
  profile = '{
    "facts": [
      ["Official name", "Kannaki Gramam (கண்ணகி கிராமம்)"],
      ["Also written", "Kannakipuram, Kannagi Gramam, Kannaki village"],
      ["Parts", "Two Grama Niladhari divisions: Kannaki Gramam 1 and Kannaki Gramam 2"],
      ["Division", "Alayadivembu Divisional Secretariat"],
      ["Local council", "Alayadivembu Pradeshiya Sabha"],
      ["District", "Ampara District, Eastern Province"],
      ["Nearest town", "Akkaraipattu"],
      ["Villages nearby", "Puliyampaththai, Kapadappiddy, Alikkambai, Santhipuram"],
      ["Language", "Tamil"],
      ["Homes", "About 245 house plots (2026)"],
      ["Its story", "Families resettled here after the war; new houses are still being opened (2026)"],
      ["How people live", "Farming, fishing and breaking stone"],
      ["School", "Kannaki Vidyalayam, grades 1 to 11, Thirukkovil education zone. Its hall is where the village meets"],
      ["Pre-school", "Mothers'' Society (Mathar Sangam) pre-school, about 20 children (2024)"],
      ["Kovil", "Pillaiyar kovil, Kannaki Gramam 1"]
    ],
    "needs": "In 2026 the village asked for land deeds for its homes, a fence against wild elephants, clean drinking water, and rubbish collection to start again.",
    "sources": [
      {"name": "Ceylon24, July 2026", "url": "https://www.ceylon24.com/2026/07/blog-post_978.html"},
      {"name": "Ceylon24, May 2026", "url": "https://www.ceylon24.com/2026/05/4.html"},
      {"name": "Vettri News, April 2026", "url": "https://www.vettrinews.com/2026/04/blog-post_92.html"},
      {"name": "Maddu News, August 2026", "url": "http://www.maddunews.com/2026/08/blog-post_925.html"},
      {"name": "Import Mirror, July 2024", "url": "https://www.importmirror.com/2024/07/blog-post_462.html"},
      {"name": "Ministry of Education school list", "url": "https://dmb.moe.gov.lk/2024/01/01_PDF/Tbl20240106.pdf"}
    ],
    "checked": "15 December 2026"
  }'::jsonb,
  project_slugs = '{kannaki-christmas-new-year-pongal,kannaki-exercise-books-2027,kannaki-sigiriya-polonnaruwa-trip}',
  updated_at = NOW()
WHERE slug = 'kannaki-gramam';

-- News room: what the papers said about the village (summaries in plain English, link to the Tamil article).
INSERT INTO village_news (village_id, title, body, url, source, reporter_name, status, approved_by, approved_at, created_at)
SELECT v.id, x.title, x.body, x.url, x.source, x.source, 'approved', 'seed', x.at::timestamptz, x.at::timestamptz
FROM villages v, (VALUES
  ('Village clean-up under Clean Sri Lanka', 'People from Kannaki Gramam 1 and 2 met at the Pillaiyar kovil and cleaned the main canal in Kannaki Gramam 2 and the streets around it.', 'https://www.ceylon24.com/2026/10/blog-post_403.html', 'Ceylon24', '2026-10-31'),
  ('Planning how the village''s land is used', 'A meeting on a village land-use plan for Kannaki Gramam 1 and 2 looked at the village''s long-standing land problems.', 'http://www.maddunews.com/2026/08/blog-post_925.html', 'Maddu News', '2026-08-15'),
  ('Petition for land deeds, an elephant fence and water', 'Villagers handed petitions to officials: deeds for about 245 house plots still not given after more than 45 years, a fence against wild elephants that also hit nearby villages, and clean drinking water.', 'https://www.ceylon24.com/2026/07/blog-post_978.html', 'Ceylon24', '2026-07-22'),
  ('Four more new houses opened', 'Four more houses built by the Resettlement Ministry were opened in Kannaki Gramam, one of the least served villages of Alayadivembu.', 'https://www.ceylon24.com/2026/05/4.html', 'Ceylon24', '2026-05-08'),
  ('Talks on restarting rubbish collection', 'A meeting in the hall of Kannaki Vidyalayam discussed restarting the rubbish collection that ran from 2010 to 2016. A village committee will watch over it.', 'https://www.vettrinews.com/2026/04/blog-post_92.html', 'Vettri News', '2026-04-17'),
  ('Pre-school gets a name board and learning materials', 'The Mothers'' Society pre-school got a name board, help with two teachers'' pay and learning materials for its 20 children from Inaintha Karangal.', 'https://www.importmirror.com/2024/07/blog-post_462.html', 'Import Mirror', '2024-07-15')
) AS x(title, body, url, source, at)
WHERE v.slug = 'kannaki-gramam'
  AND NOT EXISTS (SELECT 1 FROM village_news n WHERE n.village_id = v.id AND n.url = x.url);

-- Kannaki Gramam places (15 Dec 2026 search: Claude web search + hub Gemini robot; Muse not connected yet).
-- Public = Tamil places only; government offices go to the team's area study.
UPDATE village_links l SET status = 'area', tamil = TRUE
FROM villages v WHERE v.id = l.village_id AND v.slug = 'kannaki-gramam' AND l.kind = 'government' AND l.status = 'shown';
UPDATE village_links l SET tamil = TRUE
FROM villages v WHERE v.id = l.village_id AND v.slug = 'kannaki-gramam' AND l.status = 'shown';
UPDATE village_links l SET note = 'Grades 1 to 11, Thirukkovil education zone (school 15303). Village meetings are held in its hall.'
FROM villages v WHERE v.id = l.village_id AND v.slug = 'kannaki-gramam' AND l.name = 'Kannaki Vidyalayam';
UPDATE village_links l SET note = 'About 20 children (2024). Run by the village Mothers'' Society.'
FROM villages v WHERE v.id = l.village_id AND v.slug = 'kannaki-gramam' AND l.kind = 'preschool';
UPDATE village_links l SET note = 'In Kannaki Gramam 1. Where people gather for village work (October 2026).'
FROM villages v WHERE v.id = l.village_id AND v.slug = 'kannaki-gramam' AND l.kind = 'temple';
INSERT INTO village_links (village_id, kind, name, url, note, status, added_by, checked_by, tamil)
SELECT v.id, x.kind, x.name, x.url, x.note, x.status, 'claude', 'claude', TRUE
FROM villages v, (VALUES
  ('news', 'Alayadivembu Web Team (Facebook)', 'https://www.facebook.com/alayadivembuwebteam.alayadivembu/', 'Tamil news page for the Alayadivembu area.', 'shown'),
  ('government', 'Alayadivembu Pradeshiya Sabha', 'https://alayadivembups.blogspot.com/', 'Local council for Kannaki Gramam (blog, last post 2023). Found by Gemini 15 Dec.', 'area')
) AS x(kind, name, url, note, status)
WHERE v.slug = 'kannaki-gramam'
  AND NOT EXISTS (SELECT 1 FROM village_links l WHERE l.village_id = v.id AND lower(l.url) = lower(x.url));
