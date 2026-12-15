-- Analaitivu: SURESH's own home village (15 Dec 2026, thread "Build SURESH's home village page").
-- Public facts only (Census 2024, Ministry of Education school list, Kayts Pradeshiya Sabha papers, news pages, the
-- kovil's own site). No person's names, nothing about children. Other sites are linked, never copied.
INSERT INTO villages (slug, name, name_ta, other_names, division, district, province, about, status, created_by)
VALUES ('analaitivu', 'Analaitivu', 'அனலைதீவு', 'Analaithivu, Analaitheevu, Analativu; Rotterdam in Dutch times',
        'Island North (Kayts)', 'Jaffna', 'Northern',
        'A small Tamil island about 25 km west of Jaffna, reached by ferry from Kayts. About 1,500 people live in its two parts, Analaitivu North and South, and many more Analaitivu families live abroad, in Canada and the UK. It is known for its Iyanar kovil, about 450 years old.',
        'listed', 'claude')
ON CONFLICT (slug) DO NOTHING;

UPDATE villages SET
  profile = '{
    "facts": [
      ["Official name", "Analaitivu (அனலைதீவு)"],
      ["Also written", "Analaithivu, Analaitheevu, Analativu. The Dutch called it Rotterdam"],
      ["Where", "An island about 25 km west of Jaffna city, 4.8 square km"],
      ["Parts", "Two Grama Niladhari divisions: Analaitivu North and Analaitivu South"],
      ["Division", "Island North (Kayts) Divisional Secretariat"],
      ["Local council", "Kayts Pradeshiya Sabha (wards Analaitivu North and South, with an office on the island)"],
      ["District", "Jaffna District, Northern Province"],
      ["Language", "Tamil"],
      ["People", "1,521 (Census 2024: North 718, South 803)"],
      ["Getting there", "Ferry from the Kayts jetty, about 40 minutes. There is no causeway"],
      ["Schools", "Sathasiva Maha Vidyalayam (grades 6 to 11), Analaitivu South GTMS and Vadaloor GTM Vidyalayam (grades 1 to 5)"],
      ["Kovils", "Sri Harihara Puthra Iyanar kovil (about 450 years old, ten-day festival in Aadi) and Manonmani Ambal kovil"],
      ["Electricity", "Not on the national grid. A solar and wind plant paid for by India is being finished (December 2026)"],
      ["Abroad", "Analaitivu Iyanar Temple of Canada (Toronto) and the Analaitivu Cultural Organisation UK (Wembley)"]
    ],
    "needs": "In 2026 the island''s news is about steady electricity: a new solar and wind plant should give it power around the clock.",
    "sources": [
      {"name": "Census 2024 (City Population)", "url": "https://www.citypopulation.de/en/srilanka/jaffna/admin/island_north/4103010__analaitivu_south"},
      {"name": "Ministry of Education school list 2024", "url": "https://dmb.moe.gov.lk/2024/01/01_PDF/Tbl20240105.pdf"},
      {"name": "Iyanar kovil''s own site", "url": "https://www.analaitivuiyanar.org/"},
      {"name": "Daily Mirror, June 2026", "url": "https://www.dailymirror.lk/breaking-news/Delft-Nainativu-and-Analaitivu-set-for-round-the-clock-power/108-343592"},
      {"name": "Lanka Newspapers, December 2026", "url": "https://www.lankanewspapers.com/2026/12/12/indian-firm-set-to-hand-over-analaitivu-hybrid-power-plant-within-two-months-after-trial-success"},
      {"name": "Wikipedia", "url": "https://en.wikipedia.org/wiki/Analaitivu"}
    ],
    "checked": "15 December 2026"
  }'::jsonb,
  updated_at = NOW()
WHERE slug = 'analaitivu';

-- Places (Claude web search EN + Tamil, and the hub Gemini robot; every link opened 15 Dec 2026).
INSERT INTO village_links (village_id, kind, name, url, note, status, added_by, checked_by, tamil)
SELECT v.id, x.kind, x.name, x.url, x.note, x.status, 'claude', 'claude', x.tamil
FROM villages v, (VALUES
  ('temple', 'Sri Harihara Puthra Iyanar kovil', 'https://www.analaitivuiyanar.org/', 'The island''s best-known kovil, about 450 years old. Its own site has its history, the new granite temple and the festival in Aadi.', 'shown', TRUE),
  ('temple', 'Manonmani Ambal kovil (Facebook)', 'https://www.facebook.com/Analai.manonmaniampal', 'On Amman Kovil Road, near Sathasiva Maha Vidyalayam.', 'shown', TRUE),
  ('school', 'Sathasiva Maha Vidyalayam', 'https://dmb.moe.gov.lk/2024/01/01_PDF/Tbl20240105.pdf', 'Grades 6 to 11, Ward 5, Kayts education division (school 9035). Link: Ministry of Education list.', 'shown', TRUE),
  ('association', 'Analaitivu Cultural Organisation UK (Facebook)', 'https://www.facebook.com/people/Analaitivu-Cultural-Organisation-UK/100080031481038/', 'Analaitivu people in the UK, Wembley, London.', 'shown', TRUE),
  ('temple', 'Analaitivu Iyanar Temple of Canada (Facebook)', 'https://www.facebook.com/iyanar.canada/', 'Analaitivu families in Toronto. A registered Canadian charity.', 'shown', TRUE),
  ('association', 'Canadian Analaitivu Iyanar devotees (Facebook)', 'https://www.facebook.com/CANADAIYANARHINDUTEMPLE/', 'Devotees'' page of the Iyanar temple in Canada.', 'shown', TRUE),
  ('government', 'Kayts Pradeshiya Sabha', 'https://en.wikipedia.org/wiki/Kayts_Pradeshiya_Sabha', 'Local council; Analaitivu North and South are two of its wards.', 'area', TRUE)
) AS x(kind, name, url, note, status, tamil)
WHERE v.slug = 'analaitivu'
  AND NOT EXISTS (SELECT 1 FROM village_links l WHERE l.village_id = v.id AND l.url = x.url);

-- News feed: the island's power plant (both public news pages; the Lanka Newspapers picture is AI-made, so none shown).
INSERT INTO village_news (village_id, title, body, url, source, image, title_orig, body_orig, reporter_name, status, approved_by, approved_at, created_at)
SELECT v.id, x.title, x.body, x.url, x.source, x.image, x.t, x.b, x.source, 'approved', 'seed', x.at::timestamptz, x.at::timestamptz
FROM villages v, (VALUES
  ('Power plant to be handed over within two months',
   'The Indian company building the island''s solar and wind power plant says trials went well and it expects to hand it over within two months.',
   'https://www.lankanewspapers.com/2026/12/12/indian-firm-set-to-hand-over-analaitivu-hybrid-power-plant-within-two-months-after-trial-success',
   'Lanka Newspapers', '',
   'Indian Firm Set to Hand Over Analaitivu Hybrid Power Plant Within Two Months After Trial Success',
   'The Indian company behind a hybrid renewable energy plant on Analaitivu island has announced it expects to formally hand the facility over to the Sri Lankan…',
   '2026-12-12'),
  ('Round-the-clock power coming to three islands',
   'The Energy Minister visited the new solar, wind and battery system that will give Analaitivu, Nainativu and Delft electricity 24 hours a day.',
   'https://www.dailymirror.lk/breaking-news/Delft-Nainativu-and-Analaitivu-set-for-round-the-clock-power/108-343592',
   'Daily Mirror',
   'https://bmkltsly13vb.compat.objectstorage.ap-singapore-1.oraclecloud.com/cdn.sg.dailymirror.lk/assets/uploads/image_bc7477b65d.jpg',
   'Delft, Nainativu and Analaitivu set for round-the-clock power',
   'Residents of Nainativu (Nagadeepa), Analaitivu and Delft islands will soon benefit from a 24-hour uninterrupted electricity supply through a new hybrid renewable energy system currently under construction.',
   '2026-06-22')
) AS x(title, body, url, source, image, t, b, at)
WHERE v.slug = 'analaitivu'
  AND NOT EXISTS (SELECT 1 FROM village_news n WHERE n.village_id = v.id AND n.url = x.url);
