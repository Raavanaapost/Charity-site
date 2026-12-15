-- SURESH 15 Dec 2026: places that already have their own website get no Raavanaa page; their card links there.
-- Study (otonus-hub places/found/pussellawa/study.md, checked by hand 15 Dec): Saraswathy Central College has
-- saraswathycc.sch.lk (last updated 2021), Holy Trinity College has htcp.sch.lk (working).
UPDATE village_links SET url = 'http://saraswathycc.sch.lk/'
 WHERE name = 'Saraswathy Central College' AND village_id = (SELECT id FROM villages WHERE slug = 'pussellawa');
UPDATE village_links SET url = 'http://www.htcp.sch.lk/'
 WHERE name = 'Holy Trinity College' AND village_id = (SELECT id FROM villages WHERE slug = 'pussellawa');
-- Kept, not deleted: the team can put it back with "Make private" if SURESH wants a page for them anyway.
UPDATE place_sites SET status = 'hidden', updated_at = NOW() WHERE key = 'pussellawa-saraswathy-central-college';
