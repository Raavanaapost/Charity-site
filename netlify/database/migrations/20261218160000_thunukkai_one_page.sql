-- Thunukkai (S-1015, Pradeep) had two live pages on 18 Dec 2026: the checked hand-made page /projects/thunukkai-learning-help
-- (projects.json, live since 10 Dec) and a second one made by pressing Approve and post in the portal. Keep the checked one:
-- hide the second (kept in the database, not deleted) and let the request point at the hand-made page (portal works that out
-- from projects.json from_request). To undo: hidden = FALSE and the request back to status 'project' with that slug.
UPDATE site_projects SET hidden = TRUE WHERE slug = 'educational-support-for-two-sisters-in-alankulam';
UPDATE suggestions SET status = 'approved', project_slug = '', updated_at = NOW()
WHERE ref = 'S-1015' AND project_slug = 'educational-support-for-two-sisters-in-alankulam';
