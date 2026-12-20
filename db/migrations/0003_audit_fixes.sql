-- BELA — migrasi perbaikan audit P1 (L02-01, L04-02).
-- Menghubungkan outbox + cache tool ke insiden agar retensi/penghapusan
-- membersihkan data turunan, dan menegakkan idempotensi outbox per approval.
-- Idempoten; aman dijalankan ulang. Semua data sintetis; tidak ada secret.

BEGIN;

-- Tool cache dapat ditandai milik insiden (untuk purge saat hapus/retensi).
ALTER TABLE tool_cache
  ADD COLUMN IF NOT EXISTS incident_id uuid;

CREATE INDEX IF NOT EXISTS tool_cache_incident_id_idx
  ON tool_cache (incident_id);

-- Bersihkan outbox lama yang tidak punya insiden / duplikat approval
-- sebelum memasang FK + indeks unik.
DELETE FROM outbox_messages
WHERE incident_id IS NULL
   OR NOT EXISTS (
     SELECT 1 FROM incidents i WHERE i.id = outbox_messages.incident_id
   );

DELETE FROM outbox_messages a
USING outbox_messages b
WHERE a.incident_id = b.incident_id
  AND a.approval_id = b.approval_id
  AND a.approval_id IS NOT NULL
  AND (a.created_at > b.created_at OR (a.created_at = b.created_at AND a.id > b.id));

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'outbox_messages_incident_id_fkey'
  ) THEN
    ALTER TABLE outbox_messages
      ADD CONSTRAINT outbox_messages_incident_id_fkey
      FOREIGN KEY (incident_id) REFERENCES incidents (id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS outbox_messages_incident_approval_uidx
  ON outbox_messages (incident_id, approval_id)
  WHERE approval_id IS NOT NULL;

COMMIT;
