-- BELA — migrasi Sprint 1: state agregat insiden, kolom timer/sub_status,
-- dan tabel outbox email demo.
-- Jalankan setelah 0001_init.sql:
--   psql "$DATABASE_URL" -f db/migrations/0002_sprint1.sql
-- Semua data sintetis; tidak ada secret.

BEGIN;

ALTER TABLE incidents
  ADD COLUMN IF NOT EXISTS state jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS sub_status text,
  ADD COLUMN IF NOT EXISTS timer_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS timer_stopped_at timestamptz;

ALTER TABLE followups
  ADD COLUMN IF NOT EXISTS ics_storage_key text;

CREATE TABLE IF NOT EXISTS outbox_messages (
  id text PRIMARY KEY,
  incident_id uuid,
  approval_id text,
  to_addresses text[] NOT NULL DEFAULT '{}'::text[],
  subject text,
  body_text text,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  message_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS outbox_messages_created_at_idx
  ON outbox_messages (created_at);

COMMIT;
