-- Kannaki Gramam village page (SURESH, 30 Nov 2026: "I want to build the village page for Kannaki, as we planned").
-- Adds its picture (a paddy field near Akkaraipattu, free to reuse, with credit) and opens the page. Village pages
-- answer only on the draft preview until Raavanaa Villages is released (VILLAGES_ON), so this shows on the draft only.
UPDATE villages SET image = '/img/villages/kannaki-gramam.jpg',
       image_credit = 'Paddy field near Akkaraipattu. Photo: Yoursjt123, CC BY-SA 4.0',
       image_source = 'https://commons.wikimedia.org/wiki/File:Paddyfield01.jpg',
       about = 'A farming village near Akkaraipattu, in the Alayadivembu division of Ampara. It has two parts, Kannaki Gramam 1 and 2, and one school for grades 1 to 11.',
       updated_at = NOW()
WHERE slug = 'kannaki-gramam' AND image = '';
-- Pussellawa is opened too (SURESH: "give me draft link to Pussellawa").
UPDATE villages SET status = 'listed', updated_at = NOW() WHERE slug IN ('kannaki-gramam', 'pussellawa') AND status = 'waiting';
