-- SURESH ticked "Funds received" for the Maha Arivagam trip from his team account on 25 Dec 2026 at 20:31 UTC,
-- and it was recorded under the organiser's name. Say who really ticked it (only that one tick is changed).
UPDATE project_tasks SET done_by = 'Raavanaa team'
WHERE slug = 'maha-arivagam-joy-trip-2026' AND task_key = 'funds' AND done
  AND done_by = 'K. Piratheep' AND done_at BETWEEN '2026-12-25 20:31:00+00' AND '2026-12-25 20:31:10+00';
