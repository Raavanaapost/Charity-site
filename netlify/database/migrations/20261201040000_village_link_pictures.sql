-- Pictures on the place cards (SURESH, 30 Nov 2026: "We can insert related images. Even village schools or anything
-- you mention, and if there is any associated image place it here"). A place may carry one picture, kept in this site
-- (/img/villages/...), free to reuse, with its credit and source. Never children. A place without a picture shows a
-- simple drawing for its kind (drawn by the page), never a picture of some other place.
ALTER TABLE village_links ADD COLUMN IF NOT EXISTS image TEXT NOT NULL DEFAULT '';
ALTER TABLE village_links ADD COLUMN IF NOT EXISTS image_credit TEXT NOT NULL DEFAULT '';
ALTER TABLE village_links ADD COLUMN IF NOT EXISTS image_source TEXT NOT NULL DEFAULT '';

UPDATE village_links l SET image = '/img/villages/pussellawa-tea-factory.jpg',
       image_credit = 'Tea factory, Melfort estate. Photo: Michael Gunther, CC BY-SA 4.0',
       image_source = 'https://commons.wikimedia.org/wiki/File:Melfort_Tea_Estate_0624.jpg'
FROM villages v WHERE v.id = l.village_id AND v.slug = 'pussellawa' AND l.name = 'Melfort tea estate' AND l.image = '';
