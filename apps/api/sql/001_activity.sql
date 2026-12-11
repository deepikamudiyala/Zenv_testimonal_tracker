-- Timeline table for the dashboard (LinkedIn posts, testimonials, referrals)
-- Run this once in the Neon SQL Editor.

CREATE TABLE IF NOT EXISTS activity (
  id          TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id     TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('linkedin', 'testimonial', 'referral')),
  title       TEXT NOT NULL,
  content     TEXT,
  url         TEXT,
  person_name TEXT,
  status      TEXT NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending', 'approved', 'converted', 'published')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS activity_user_created_idx
  ON activity (user_id, created_at DESC);
