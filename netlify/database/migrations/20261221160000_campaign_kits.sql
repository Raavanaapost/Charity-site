-- Campaign kits for the Raavanaa Social Media Studio pilot (SURESH 21 Dec 2026 picked "Kit, then Muse posts"):
-- one kit per project and stage = picture + English and Tamil words + tracked link + safety ticks. The team edits it,
-- SURESH (an admin) approves it, Muse posts it to the Raavanaa Facebook Page, and the post link is recorded here.
-- Only public-safe words live here (the same facts as the public project page). No contacts, no children's names.
CREATE TABLE IF NOT EXISTS campaign_kits (
  id            SERIAL PRIMARY KEY,
  slug          TEXT NOT NULL,
  stage         TEXT NOT NULL CHECK (stage IN ('initiated','activated','impact')),
  en            TEXT NOT NULL DEFAULT '',
  ta            TEXT NOT NULL DEFAULT '',
  checks        JSONB NOT NULL DEFAULT '{}'::jsonb,   -- {children, numbers, donors}: true when ticked
  ta_checked_by TEXT NOT NULL DEFAULT '',             -- the Tamil speaker who read the Tamil
  status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','shared')),
  approved_by   TEXT NOT NULL DEFAULT '',
  approved_at   TIMESTAMPTZ,
  shared        JSONB NOT NULL DEFAULT '[]'::jsonb,   -- [{channel, url, post_id, at, by}]
  version       INTEGER NOT NULL DEFAULT 1,
  created_by    TEXT NOT NULL DEFAULT '',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (slug, stage)
);
CREATE TABLE IF NOT EXISTS campaign_kit_log (
  id      SERIAL PRIMARY KEY,
  kit_id  INTEGER NOT NULL REFERENCES campaign_kits(id),
  at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  who     TEXT NOT NULL DEFAULT '',
  action  TEXT NOT NULL,
  detail  TEXT NOT NULL DEFAULT ''
);
