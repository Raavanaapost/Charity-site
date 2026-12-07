-- SURESH 7 Dec 2026: "We have to delete all the tests." Removes the four clear test requests from the live portal
-- Suggestions list. Each one is matched on its number AND its own test words, so nothing else can be touched (the
-- draft database numbers its rows differently). Notes, vouches and file rows go with them (ON DELETE CASCADE).
-- Full backup before deleting: project files raavanaa-org/backups/suggestions-2026-12-07/.
DELETE FROM suggestions WHERE
     (ref = 'S-1016' AND description = 'TEST by Claude - checking the neat email, please close')
  OR (ref = 'S-1008' AND description = 'Test that requests without sign-in now save. Please close.')
  OR (ref = 'S-1002' AND title = 'Test' AND description = 'Test' AND village = 'Kantale')
  OR (ref = 'S-1003' AND title = 'Meal' AND description = 'Meal' AND village = 'Arayampathy');
