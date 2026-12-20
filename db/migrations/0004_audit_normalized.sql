-- BELA — migrasi Wave 2A (L04-06): mirror ternormalisasi aman untuk update
-- incremental/append-only. Idempoten; aman dijalankan ulang.
--  - audit_events mendapat event_id unik per insiden (append-only, ON CONFLICT
--    DO NOTHING mencegah duplikasi saat save berikutnya).
--  - documents mendapat kolom status (draft/siap/usang/final) dan unique
--    (incident_id, doc_type, version, watermark) dilepas agar FINAL baru
--    dengan versi sama setelah revoke/re-approve tidak bertabrakan; baris lama
--    tetap tersimpan dan ditandai status usang.
--  - deliveries.idempotency_key tidak unik global lagi karena percobaan gagal
--    dan sukses dengan key sama boleh tercatat sebagai baris berbeda.

BEGIN;

ALTER TABLE audit_events
  ADD COLUMN IF NOT EXISTS event_id text;

CREATE UNIQUE INDEX IF NOT EXISTS audit_events_incident_event_uidx
  ON audit_events (incident_id, event_id)
  WHERE event_id IS NOT NULL;

ALTER TABLE documents
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'siap';

ALTER TABLE documents
  DROP CONSTRAINT IF EXISTS documents_incident_type_version_watermark_key;

CREATE INDEX IF NOT EXISTS documents_incident_type_version_idx
  ON documents (incident_id, doc_type, version, watermark);

ALTER TABLE deliveries
  DROP CONSTRAINT IF EXISTS deliveries_idempotency_key_key;

CREATE INDEX IF NOT EXISTS deliveries_idempotency_key_idx
  ON deliveries (idempotency_key);

COMMIT;
