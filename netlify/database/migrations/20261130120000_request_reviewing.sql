-- "Being reviewed by Raavanaa" (SURESH 30 Nov 2026): once a request looks worth taking forward, an admin marks it,
-- and the sender is told. Empty = not marked yet. The request's own status steps are not changed.
ALTER TABLE suggestions ADD COLUMN IF NOT EXISTS reviewing_at TIMESTAMPTZ;
ALTER TABLE suggestions ADD COLUMN IF NOT EXISTS reviewing_by TEXT NOT NULL DEFAULT '';
