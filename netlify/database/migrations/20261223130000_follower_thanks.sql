-- Send thank you to followers (SURESH, 23 Dec 2026: "beside remove, we should have a send thank you ... I want to talk
-- to him"). The team taps Send thank you in the portal (Followers & updates): WhatsApp or email opens with a short
-- personal thank-you already written, and the follower is ticked as thanked so nobody is thanked twice by mistake.
ALTER TABLE project_follows ADD COLUMN IF NOT EXISTS thanked_at TIMESTAMPTZ;
ALTER TABLE project_follows ADD COLUMN IF NOT EXISTS thanked_by TEXT NOT NULL DEFAULT '';
