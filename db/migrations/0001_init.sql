-- BELA — skema awal Postgres 15+ (Sprint 0, selaras docs/ARCHITECTURE.md §5
-- dan ReportDraft v1.0 docs/EXTRACTION-CONTRACT.md).
-- Jalankan: psql "$DATABASE_URL" -f db/migrations/0001_init.sql
-- Idempoten: aman dijalankan ulang (CREATE ... IF NOT EXISTS, trigger di-drop
-- lalu dibuat ulang). Runner db/migrate.mjs juga membungkus tiap migrasi dalam transaksi.
-- Tidak memerlukan ekstensi (gen_random_uuid() bawaan Postgres 13+).
-- Semua data di repo ini sintetis; jangan menaruh PII/data pribadi asli.

BEGIN;

CREATE OR REPLACE FUNCTION bela_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Insiden: satu kasus korban, status mengikuti state machine 4 status.
CREATE TABLE IF NOT EXISTS incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id text NOT NULL UNIQUE CHECK (length(trim(case_id)) > 0),
  status text NOT NULL DEFAULT 'menunggu'
    CHECK (status IN ('menunggu', 'memeriksa', 'disetujui', 'terkirim')),
  session_hash text NOT NULL CHECK (length(trim(session_hash)) > 0),
  consent_at timestamptz NOT NULL DEFAULT now(),
  title text,
  channel text,
  modus text,
  occurred_at timestamptz,
  loss_amount numeric(15, 2)
    CHECK (loss_amount IS NULL OR loss_amount >= 0),
  route_plan jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_error jsonb,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS incidents_set_updated_at ON incidents;
CREATE TRIGGER incidents_set_updated_at
  BEFORE UPDATE ON incidents
  FOR EACH ROW EXECUTE FUNCTION bela_set_updated_at();

CREATE INDEX IF NOT EXISTS incidents_status_expires_at_idx ON incidents (status, expires_at);
CREATE INDEX IF NOT EXISTS incidents_created_at_idx ON incidents (created_at DESC);

-- Bukti unggahan korban (screenshot chat, bukti transfer, mutasi, tautan).
CREATE TABLE IF NOT EXISTS evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  kind text NOT NULL
    CHECK (kind IN ('screenshot_chat', 'bukti_transfer', 'mutasi', 'tautan')),
  file_name text NOT NULL CHECK (length(trim(file_name)) > 0),
  mime_type text,
  size_bytes bigint CHECK (size_bytes IS NULL OR size_bytes >= 0),
  sha256 text NOT NULL CHECK (length(trim(sha256)) > 0),
  storage_key text NOT NULL CHECK (length(trim(storage_key)) > 0),
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT evidence_incident_sha256_key UNIQUE (incident_id, sha256)
);

CREATE INDEX IF NOT EXISTS evidence_incident_id_idx ON evidence (incident_id);

-- Field hasil ekstraksi: path, nilai, sumber, confidence, verifikasi, koreksi.
CREATE TABLE IF NOT EXISTS facts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  path text NOT NULL CHECK (length(trim(path)) > 0),
  value jsonb,
  raw text,
  confidence numeric(4, 3) NOT NULL
    CHECK (confidence >= 0 AND confidence <= 1),
  -- Kontrak v1.0: source null hanya saat value null; agent_inference dihapus.
  source text
    CHECK (source IS NULL OR source IN (
      'screenshot_chat',
      'bukti_transfer',
      'mutasi',
      'user_input'
    )),
  evidence_id uuid REFERENCES evidence (id) ON DELETE SET NULL,
  evidence_ids text[] NOT NULL DEFAULT '{}'::text[],
  -- Default 'belum_ada' untuk field kosong (value null), sesuai kontrak v1.0.
  verification text NOT NULL DEFAULT 'belum_ada'
    CHECK (verification IN (
      'belum_ada',
      'belum_diverifikasi',
      'terkonfirmasi',
      'dikoreksi',
      'konflik'
    )),
  warning text,
  note text,
  -- Opsi konflik; hanya sah saat verification = 'konflik'.
  options jsonb,
  corrected_by text,
  corrected_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT facts_value_source_pair_chk
    CHECK ((value IS NULL AND source IS NULL) OR (value IS NOT NULL AND source IS NOT NULL)),
  CONSTRAINT facts_options_conflict_chk
    CHECK (options IS NULL OR verification = 'konflik'),
  CONSTRAINT facts_correction_pair_chk
    CHECK ((corrected_by IS NULL) = (corrected_at IS NULL))
);

DROP TRIGGER IF EXISTS facts_set_updated_at ON facts;
CREATE TRIGGER facts_set_updated_at
  BEFORE UPDATE ON facts
  FOR EACH ROW EXECUTE FUNCTION bela_set_updated_at();

CREATE INDEX IF NOT EXISTS facts_incident_id_idx ON facts (incident_id);
CREATE INDEX IF NOT EXISTS facts_incident_path_idx ON facts (incident_id, path);

-- Pertanyaan terbuka agen ke korban (ask-back).
CREATE TABLE IF NOT EXISTS open_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  field text NOT NULL CHECK (length(trim(field)) > 0),
  question text NOT NULL CHECK (length(trim(question)) > 0),
  reason text,
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'answered', 'skipped')),
  answer_value jsonb,
  asked_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz
);

CREATE INDEX IF NOT EXISTS open_questions_incident_status_idx
  ON open_questions (incident_id, status);

-- Jejak eksekusi agen (audit). Satu run mengeksekusi langkah 1–6.
CREATE TABLE IF NOT EXISTS agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'waiting_user', 'done', 'failed')),
  current_step smallint CHECK (current_step BETWEEN 1 AND 6),
  started_at timestamptz,
  finished_at timestamptz,
  error jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS agent_runs_status_idx ON agent_runs (status);
CREATE INDEX IF NOT EXISTS agent_runs_incident_created_idx
  ON agent_runs (incident_id, created_at DESC);

CREATE TABLE IF NOT EXISTS agent_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES agent_runs (id) ON DELETE CASCADE,
  incident_id uuid NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  step_no smallint NOT NULL CHECK (step_no BETWEEN 1 AND 6),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'running', 'completed', 'failed', 'skipped')),
  summary text,
  input jsonb,
  output jsonb,
  started_at timestamptz,
  finished_at timestamptz,
  CONSTRAINT agent_steps_run_step_key UNIQUE (run_id, step_no)
);

CREATE INDEX IF NOT EXISTS agent_steps_incident_id_idx ON agent_steps (incident_id);

-- Panggilan tool deterministik (7 tool Sprint 0).
CREATE TABLE IF NOT EXISTS tool_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  run_id uuid REFERENCES agent_runs (id) ON DELETE SET NULL,
  step_no smallint,
  tool text NOT NULL
    CHECK (tool IN (
      'vision.extract',
      'rdap.lookup',
      'webrisk.lookup',
      'laporan.search',
      'pdf.render',
      'smtp.send',
      'calendar.schedule'
    )),
  input_redacted jsonb,
  output jsonb,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'running', 'ok', 'error', 'unavailable')),
  error_code text,
  duration_ms integer CHECK (duration_ms IS NULL OR duration_ms >= 0),
  cached boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tool_calls_incident_created_idx
  ON tool_calls (incident_id, created_at DESC);
CREATE INDEX IF NOT EXISTS tool_calls_tool_idx ON tool_calls (tool);

-- Cache deterministik hasil tool (audit + penghematan panggilan).
CREATE TABLE IF NOT EXISTS tool_cache (
  key text PRIMARY KEY CHECK (length(trim(key)) > 0),
  tool text NOT NULL,
  payload jsonb NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tool_cache_expires_at_idx ON tool_cache (expires_at);

-- Persetujuan manusia: Gerbang 1 (validasi fakta) dan Gerbang 2 (setujui kirim).
CREATE TABLE IF NOT EXISTS approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  gate smallint NOT NULL CHECK (gate IN (1, 2)),
  actor_session text NOT NULL CHECK (length(trim(actor_session)) > 0),
  document_hashes text[] NOT NULL DEFAULT '{}'::text[],
  facts_snapshot_hash text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  revoke_reason text,
  -- Gerbang 2 wajib menyebut minimal satu hash dokumen yang dirender/disetujui.
  CONSTRAINT approvals_gate2_hashes_chk
    CHECK (gate <> 2 OR cardinality(document_hashes) >= 1)
);

CREATE INDEX IF NOT EXISTS approvals_incident_gate_created_idx
  ON approvals (incident_id, gate, created_at DESC);

-- Dokumen hasil render (Form IASC, surat bank, aduan CekRekening).
CREATE TABLE IF NOT EXISTS documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  doc_type text NOT NULL
    CHECK (doc_type IN ('form_iasc', 'surat_bank', 'aduan_cekrekening')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  watermark text NOT NULL DEFAULT 'DRAFT'
    CHECK (watermark IN ('DRAFT', 'FINAL')),
  file_name text NOT NULL CHECK (length(trim(file_name)) > 0),
  sha256 text NOT NULL CHECK (length(trim(sha256)) > 0),
  storage_key text,
  template_version text,
  snapshot_hash text,
  page_count integer CHECK (page_count IS NULL OR page_count > 0),
  rendered_at timestamptz NOT NULL DEFAULT now(),
  approval_id uuid REFERENCES approvals (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT documents_incident_type_version_watermark_key
    UNIQUE (incident_id, doc_type, version, watermark)
);

DROP TRIGGER IF EXISTS documents_set_updated_at ON documents;
CREATE TRIGGER documents_set_updated_at
  BEFORE UPDATE ON documents
  FOR EACH ROW EXECUTE FUNCTION bela_set_updated_at();

CREATE INDEX IF NOT EXISTS documents_incident_id_idx ON documents (incident_id);
CREATE INDEX IF NOT EXISTS documents_sha256_idx ON documents (sha256);

-- Pengiriman dokumen yang sudah disetujui Gerbang 2 (hanya kanal smtp_bank).
-- Catatan: penegakan bahwa approval adalah gate 2 yang belum dicabut dilakukan
-- di application layer Sprint 1; di sini approval_id NOT NULL + RESTRICT.
CREATE TABLE IF NOT EXISTS deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  approval_id uuid NOT NULL REFERENCES approvals (id) ON DELETE RESTRICT,
  tool_call_id uuid REFERENCES tool_calls (id) ON DELETE SET NULL,
  channel text NOT NULL CHECK (channel IN ('smtp_bank')),
  to_addresses text[] NOT NULL DEFAULT '{}'::text[],
  subject text,
  document_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  idempotency_key text NOT NULL UNIQUE CHECK (length(trim(idempotency_key)) > 0),
  status text NOT NULL CHECK (status IN ('sent', 'failed')),
  message_id text,
  error text,
  attempt integer NOT NULL DEFAULT 1 CHECK (attempt >= 1),
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS deliveries_incident_id_idx ON deliveries (incident_id);
CREATE INDEX IF NOT EXISTS deliveries_approval_id_idx ON deliveries (approval_id);

-- Tindak lanjut terjadwal (pengingat email atau unduhan .ics).
CREATE TABLE IF NOT EXISTS followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id uuid NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  approval_id uuid NOT NULL REFERENCES approvals (id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (length(trim(title)) > 0),
  scheduled_for timestamptz NOT NULL,
  channel text NOT NULL
    CHECK (channel IN ('email_reminder', 'ics_download')),
  status text NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'sent', 'cancelled')),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS followups_incident_scheduled_idx
  ON followups (incident_id, scheduled_for);
CREATE INDEX IF NOT EXISTS followups_status_idx ON followups (status);

-- Jejak audit per insiden (manusia, agen, tool, sistem).
CREATE TABLE IF NOT EXISTS audit_events (
  id bigserial PRIMARY KEY,
  incident_id uuid NOT NULL REFERENCES incidents (id) ON DELETE CASCADE,
  actor_type text NOT NULL
    CHECK (actor_type IN ('human', 'agent', 'tool', 'system')),
  actor_ref text,
  event_type text NOT NULL CHECK (length(trim(event_type)) > 0),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS audit_events_incident_created_idx
  ON audit_events (incident_id, created_at DESC);

-- Basis data riwayat laporan rekening/telepon — KHUSUS DATA SINTETIS/DEMO.
-- Bukan data asli lembaga mana pun dan tidak boleh diisi PII/data asli.
CREATE TABLE IF NOT EXISTS laporan (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'account'
    CHECK (kind IN ('account', 'phone')),
  bank text,
  account_number text,
  phone text,
  report_count integer NOT NULL CHECK (report_count >= 1),
  first_reported_at timestamptz,
  last_reported_at timestamptz,
  categories text[] NOT NULL DEFAULT '{}'::text[],
  source text NOT NULL DEFAULT 'synthetic_demo_db',
  is_synthetic boolean NOT NULL DEFAULT true CHECK (is_synthetic = true),
  note text NOT NULL DEFAULT 'SINTETIS/DEMO — data palsu untuk demo, bukan laporan asli',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT laporan_kind_fields_chk
    CHECK (
      (kind = 'account' AND bank IS NOT NULL AND account_number IS NOT NULL)
      OR (kind = 'phone' AND phone IS NOT NULL)
    ),
  CONSTRAINT laporan_date_order_chk
    CHECK (
      first_reported_at IS NULL
      OR last_reported_at IS NULL
      OR last_reported_at >= first_reported_at
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS laporan_account_unique_idx
  ON laporan (bank, account_number)
  WHERE kind = 'account';
CREATE UNIQUE INDEX IF NOT EXISTS laporan_phone_unique_idx
  ON laporan (phone)
  WHERE kind = 'phone';
CREATE INDEX IF NOT EXISTS laporan_account_number_idx ON laporan (account_number);
CREATE INDEX IF NOT EXISTS laporan_phone_idx ON laporan (phone);

COMMIT;
