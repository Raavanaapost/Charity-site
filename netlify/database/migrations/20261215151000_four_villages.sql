-- Four more Raavanaa Kingdom pages for project villages (SURESH 15 Dec 2026: "do for Poonakary ... look for all 4"):
-- Poonakary (Maha Arivagam pre-school trip + Valaippadu prefect uniforms), Attabage (Child Development Centre),
-- Ramboda (Eyrie Tamil Maha Vidyalaya study trip) and Alayadivembu (Thai Pongal). Same layout as Kannaki Gramam.
-- Facts from public pages only (census 2024 via citypopulation.de, Ministry of Education school lists, news); no
-- person's name, no pictures of children. Found by Claude web search + hub Gemini robot (otonus-hub places/found/).
INSERT INTO villages (slug, name, name_ta, other_names, division, district, province, about, status, created_by, image, image_credit, image_source, project_slugs, profile)
VALUES
('poonakary', 'Poonakary', 'பூநகரி', 'Pooneryn, Poonakari, Poonagari', 'Poonakary', 'Kilinochchi', 'Northern',
 'A Tamil farming and fishing area on the Jaffna Lagoon, across the water from the Jaffna peninsula. About 24,000 people live in the division. Valaippadu, one of its fishing villages, has a Tamil school for grades 1 to 11.',
 'listed', 'claude', '', '', '', '{prefect-uniforms-for-students-in-valaippadu,maha-arivagam-joy-trip-2026}',
 '{"facts": [
   ["Official name", "Poonakary (பூநகரி)"],
   ["Also written", "Pooneryn, Poonakari, Poonagari"],
   ["Division", "Poonakary Divisional Secretariat"],
   ["District", "Kilinochchi District, Northern Province"],
   ["People", "About 24,100 (2024 census)"],
   ["Where", "On the Jaffna Lagoon, across from the Jaffna peninsula"],
   ["How people live", "Paddy farming and fishing; also palmyra and salt"],
   ["Villages in our projects", "Valaippadu (fishing village, near Veravil)"],
   ["School in Valaippadu", "Valaippadu R.C. Tamil Mixed School, grades 1 to 11; its first 9A O/L result came in 2025"],
   ["Pre-school", "Maha Arivagam pre-school (asked for a joy trip, December 2026)"],
   ["History", "Ruins of the old Poonakary fort"]
  ],
  "sources": [
   {"name": "Census 2024 (citypopulation.de)", "url": "https://www.citypopulation.de/en/srilanka/admin/kilinochchi/4512__poonakary"},
   {"name": "IMPACT factsheet, 2024", "url": "https://repository.impact-initiatives.org/document/impact/6d18ba3f/AGORA_LKA2302_Factsheet_LRA_Kilinochci_Poonakary.pdf"},
   {"name": "A7TV, July 2025", "url": "https://a7tv.com/kilinochchi-webpage-roman-catholic-tamil-kalavan-school/"},
   {"name": "Wikipedia: Pooneryn", "url": "https://en.wikipedia.org/wiki/Pooneryn"}
  ],
  "checked": "15 December 2026"}'::jsonb),
('attabage', 'Attabage', '', 'Atabage, Athabage', 'Udapalatha', 'Kandy', 'Central',
 'A tea-estate village near Gampola in Kandy District. Tamil estate families live here beside the Sinhala village; the estate school teaches grades 1 to 5 in Tamil, and the Child Development Centre cares for 23 small children.',
 'listed', 'claude', '', '', '', '{attabage-child-development-centre}',
 '{"facts": [
   ["Official name", "Atabage (also written Attabage)"],
   ["District", "Kandy District, Central Province"],
   ["Division", "Udapalatha (Gampola area)"],
   ["Nearest town", "Gampola"],
   ["Estate", "Atabage tea estate"],
   ["Language", "Tamil (estate) and Sinhala (village)"],
   ["Tamil school", "Atabage Tamil Vidyalayam, grades 1 to 5, Gampola education zone"],
   ["Child Development Centre", "Attabage Child Development Centre, 23 children (2026)"]
  ],
  "sources": [
   {"name": "Ministry of Education school list, 2020", "url": "https://dmb.moe.gov.lk/2020/01/01_PDF/Tbl20200103.pdf"},
   {"name": "Raavanaa request, 2026", "url": "/projects/attabage-child-development-centre"}
  ],
  "checked": "15 December 2026"}'::jsonb),
('ramboda', 'Ramboda', 'இறம்பொடை', 'Rambodai, Irambodai', 'Kotmale', 'Nuwara Eliya', 'Central',
 'A hill village on the road to Nuwara Eliya, among tea estates, known for its waterfalls and the Hanuman kovil. Children from eight estates walk up to 15 km to Eyrie Tamil Maha Vidyalaya.',
 'listed', 'claude', '', '', '', '{eyrie-ramboda-study-trip}',
 '{"facts": [
   ["Official name", "Ramboda (இறம்பொடை)"],
   ["Also written", "Rambodai, Irambodai"],
   ["Division", "Kotmale Divisional Secretariat"],
   ["District", "Nuwara Eliya District, Central Province"],
   ["People", "About 2,000 in Ramboda Grama Niladhari area (2024 census)"],
   ["How people live", "Work on the tea estates around the village"],
   ["Tamil school", "Eyrie Tamil Maha Vidyalayam, grades 6 to 13, about 480 students, Kotmale zone"],
   ["Kovil", "Sri Bhakta Hanuman (Anjaneyar) kovil"],
   ["Known for", "Ramboda Falls, on the Kandy to Nuwara Eliya road"],
   ["Hard times", "A landslide struck the Rambodagama hamlet in late 2025"]
  ],
  "sources": [
   {"name": "Census 2024 (citypopulation.de)", "url": "https://www.citypopulation.de/en/srilanka/nuwaraeliya/admin/"},
   {"name": "List of schools in Central Province", "url": "https://en.wikipedia.org/wiki/List_of_schools_in_Central_Province,_Sri_Lanka"},
   {"name": "Virakesari, December 2025", "url": "https://www.virakesari.lk/article/233670"}
  ],
  "checked": "15 December 2026"}'::jsonb),
('alayadivembu', 'Alayadivembu', 'ஆலையடிவேம்பு', 'Alaiyadivembu, Alayadiwembu', 'Alayadivembu', 'Ampara', 'Eastern',
 'A Tamil division next to Akkaraipattu in Ampara District, home to about 24,800 people, most of them Hindu, with a Christian community. Kannaki Gramam is one of its villages.',
 'listed', 'claude', '/img/villages/kannaki-gramam.jpg', 'Paddy field near Akkaraipattu. Photo: Yoursjt123, CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Paddyfield01.jpg', '{alaiyadivembu-thai-pongal}',
 '{"facts": [
   ["Official name", "Alayadivembu (ஆலையடிவேம்பு)"],
   ["Also written", "Alaiyadivembu, Alayadiwembu"],
   ["Division", "Alayadivembu Divisional Secretariat"],
   ["Local council", "Alayadivembu Pradeshiya Sabha"],
   ["District", "Ampara District, Eastern Province"],
   ["Nearest town", "Akkaraipattu"],
   ["People", "About 24,800 (2024 census), mostly Tamil; about 21,300 Hindu and 3,300 Christian"],
   ["Villages", "Kannaki Gramam has its own Raavanaa Kingdom page"]
  ],
  "sources": [
   {"name": "Census 2024 (citypopulation.de)", "url": "https://www.citypopulation.de/en/srilanka/admin/ampara/5239__alayadiwembu"},
   {"name": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Alayadiwembu_Divisional_Secretariat"}
  ],
  "checked": "15 December 2026"}'::jsonb)
ON CONFLICT (slug) DO NOTHING;

-- Places: Tamil ones shown, everything else kept for the team's area study.
INSERT INTO village_links (village_id, kind, name, url, note, status, added_by, checked_by, tamil)
SELECT v.id, x.kind, x.name, x.url, x.note, x.status, 'claude', 'claude', x.tamil
FROM villages v, (VALUES
  ('poonakary', 'school', 'Valaippadu R.C. Tamil Mixed School', 'https://a7tv.com/kilinochchi-webpage-roman-catholic-tamil-kalavan-school/', 'Grades 1 to 11, Veravil. First 9A O/L result in 2025 (A7TV).', 'shown', TRUE),
  ('poonakary', 'school', 'Kn/Poonakary Sri Vikneswara Vidyalayam', 'https://www.facebook.com/srivigneswara.vidyalayam.9', 'Tamil school in Poonakary. Found by Gemini.', 'shown', TRUE),
  ('poonakary', 'preschool', 'Maha Arivagam pre-school', '/projects/maha-arivagam-joy-trip-2026', 'Asked Raavanaa for a joy trip, December 2026.', 'shown', TRUE),
  ('poonakary', 'association', 'Kili People', 'https://www.facebook.com/kilipeopleorg', 'Kilinochchi group that has helped families in Veravil and Poonakary. Found by Gemini.', 'shown', TRUE),
  ('poonakary', 'other', 'The Next Tamil Generation', 'https://www.facebook.com/TheNextTamilGeneration', 'Diaspora group; food relief in Poonakary in 2021. Found by Gemini.', 'area', TRUE),
  ('poonakary', 'other', 'World Vision Lanka', 'https://www.facebook.com/WVLanka', 'NGO working in Poonakary. Found by Gemini.', 'area', FALSE),
  ('attabage', 'school', 'Atabage Tamil Vidyalayam', 'https://dmb.moe.gov.lk/2020/01/01_PDF/Tbl20200103.pdf', 'Grades 1 to 5, Tamil medium, Gampola education zone (Ministry of Education list).', 'shown', TRUE),
  ('attabage', 'preschool', 'Attabage Child Development Centre', '/projects/attabage-child-development-centre', '23 children. Asked Raavanaa for help in 2026.', 'shown', TRUE),
  ('attabage', 'other', 'Atabage tea estate (JEDB)', 'https://www.jedb.lk/estate/atabage-estate/', 'State estate. Found by Gemini.', 'area', TRUE),
  ('attabage', 'school', 'Wimaladharma National School, Atabage', 'https://www.facebook.com/wimaladharmans/', 'Sinhala school. Found by Gemini.', 'area', FALSE),
  ('attabage', 'government', 'Udapalatha Divisional Secretariat', 'https://udapalatha.ds.gov.lk/', '', 'area', FALSE),
  ('ramboda', 'school', 'Eyrie Tamil Maha Vidyalayam', 'https://en.wikipedia.org/wiki/List_of_schools_in_Central_Province,_Sri_Lanka', 'Grades 6 to 13, about 480 students from eight estates. Kotmale zone.', 'shown', TRUE),
  ('ramboda', 'temple', 'Sri Bhakta Hanuman (Anjaneyar) kovil', 'https://ta.wikipedia.org/wiki/%E0%AE%87%E0%AE%B1%E0%AE%AE%E0%AF%8D%E0%AE%AA%E0%AF%8A%E0%AE%9F%E0%AF%88_%E0%AE%86%E0%AE%9E%E0%AF%8D%E0%AE%9A%E0%AE%A8%E0%AF%87%E0%AE%AF%E0%AE%B0%E0%AF%8D_%E0%AE%95%E0%AF%8B%E0%AE%B5%E0%AE%BF%E0%AE%B2%E0%AF%8D', 'Built by the Chinmaya Mission, on the road to Nuwara Eliya (Tamil Wikipedia).', 'shown', TRUE),
  ('ramboda', 'business', 'Ramboda Falls Hotel', 'https://www.rambodafalls.com/', 'Found by Gemini.', 'area', FALSE),
  ('ramboda', 'business', 'Oak Ray Tea Bush, Ramboda', 'https://www.oakrayhotels.com/oak-ray-tea-bush-ramboda/', 'Found by Gemini.', 'area', FALSE),
  ('ramboda', 'government', 'Kotmale Divisional Secretariat', 'http://www.kotmale.ds.gov.lk/', '', 'area', FALSE),
  ('alayadivembu', 'website', 'Kannaki Gramam', '/village/kannaki-gramam', 'Village page: profile, news and three Raavanaa projects.', 'shown', TRUE),
  ('alayadivembu', 'news', 'Alayadivembu Web', 'https://www.alayadivembuweb.lk/', 'Local Tamil news for the division.', 'shown', TRUE),
  ('alayadivembu', 'news', 'Alayadivembu Web Team (Facebook)', 'https://www.facebook.com/alayadivembuwebteam.alayadivembu/', '', 'shown', TRUE),
  ('alayadivembu', 'sports', 'Dharmasankari Ground (தர்மசங்கரி மைதானம்)', 'https://www.facebook.com/209174573217972', 'Where Tamil youth sports festivals are held. Found by Gemini.', 'shown', TRUE),
  ('alayadivembu', 'association', 'Vanni Hope', 'https://www.facebook.com/vannihopeaus/', 'Australian Tamil charity that has worked in Alaiyadivembu. Found by Gemini.', 'area', TRUE),
  ('alayadivembu', 'government', 'Alayadivembu Divisional Secretariat', 'http://www.alayadivembu.ds.gov.lk/', '', 'area', TRUE),
  ('alayadivembu', 'government', 'Alayadivembu Pradeshiya Sabha', 'https://alayadivembups.blogspot.com/', '', 'area', TRUE)
) AS x(slug, kind, name, url, note, status, tamil)
WHERE v.slug = x.slug
  AND NOT EXISTS (SELECT 1 FROM village_links l WHERE l.village_id = v.id AND lower(l.url) = lower(x.url));

-- News: the Valaippadu school's first 9A result (Tamil headline as published; no student named, no picture).
INSERT INTO village_news (village_id, title, body, url, source, reporter_name, status, approved_by, approved_at, created_at, title_orig, body_orig)
SELECT v.id, 'Valaippadu school gets its first 9A O/L result', 'In the 2025 O/L results, Valaippadu R.C. Tamil Mixed School, one of the least served schools in Kilinochchi District, had its first student with nine A passes.',
  'https://a7tv.com/kilinochchi-webpage-roman-catholic-tamil-kalavan-school/', 'A7TV', 'A7TV', 'approved', 'seed', '2025-07-12', '2025-07-12',
  'முதல்தடவையாக 9A சித்தி பெற்று சாதனை படைத்த கிளிநொச்சி வலைப்பாடு ரோமன் கத்தோலிக்க தமிழ் கலவன் பாடசாலை!',
  'கிளிநொச்சி மாவட்டத்தின் மிகவும் பின் தங்கிய பாடசாலைகள் பல வரலாற்றுச்சாதனை பெற்ற நிலையில் வலைப்பாடு ரோமன் கத்தோலிக்க தமிழ் கலவன் பாடசாலையானது சாதனை பெற்றுள்ளது.'
FROM villages v WHERE v.slug = 'poonakary'
  AND NOT EXISTS (SELECT 1 FROM village_news n WHERE n.village_id = v.id AND n.url = 'https://a7tv.com/kilinochchi-webpage-roman-catholic-tamil-kalavan-school/');
