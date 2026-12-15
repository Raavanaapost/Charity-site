-- Poonakary: the Maha Arivagam pre-school place opens its own partner page /o/maha-arivagam (built 15 Dec 2026).
UPDATE village_links l SET url = '/o/maha-arivagam', note = 'Its own page: what the pre-school does and needs.'
FROM villages v WHERE v.id = l.village_id AND v.slug = 'poonakary' AND l.name = 'Maha Arivagam pre-school';
