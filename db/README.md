# BELA — basis data (Sprint 0)

Skema Postgres 15+ ada di `migrations/0001_init.sql` dan data demo sintetis di
`seed/laporan_demo.sql`. Build/test aplikasi **tidak** memerlukan Postgres hidup.

## Menerapkan skema

```bash
psql "$DATABASE_URL" -f db/migrations/0001_init.sql
psql "$DATABASE_URL" -f db/seed/laporan_demo.sql   # opsional: 5 rekening + 1 telepon SINTETIS/DEMO
```

Contoh koneksi lokal (placeholder, bukan secret):

```bash
export DATABASE_URL="postgresql://bela:bela@localhost:5432/bela"
```

## Catatan

- Tidak ada ekstensi wajib; `gen_random_uuid()` sudah bawaan Postgres 13+.
- Tabel mencakup `incidents`, `evidence`, `facts`, `open_questions`,
  `agent_runs`, `agent_steps`, `tool_calls`, `tool_cache`, `approvals`,
  `documents`, `deliveries`, `followups`, `audit_events`, dan `laporan`.
- Semua baris `laporan` adalah **data sintetis/demo** (`is_synthetic = true`,
  `source = 'synthetic_demo_db'`). Jangan pernah mengisi PII/data pribadi asli.
- Status insiden dibatasi CHECK ke `menunggu | memeriksa | disetujui | terkirim`;
  rentang `facts.confidence` dibatasi 0..1.
- Tabel `facts` selaras ReportDraft v1.0: `source` nullable tanpa
  `agent_inference`, `verification` mencakup `belum_ada..konflik`, plus kolom
  `raw`, `evidence_ids`, `warning`, `note`, dan `options` (hanya untuk konflik).

## Migrasi Sprint 1 (`0002_sprint1.sql`)

Jalankan setelah `0001_init.sql`:

```bash
psql "$DATABASE_URL" -f db/migrations/0002_sprint1.sql
```

Isi migrasi:

- `incidents.state jsonb NOT NULL DEFAULT '{}'::jsonb` — menyimpan agregat
  `IncidentRecord` lengkap (sumber kebenaran aplikasi) plus kolom
  `sub_status`, `timer_started_at`, `timer_stopped_at`.
- `followups.ics_storage_key text` — kunci object storage berkas `.ics`.
- Tabel `outbox_messages` (`id`, `incident_id`, `approval_id`, `to_addresses`,
  `subject`, `body_text`, `attachments jsonb`, `message_id UNIQUE`,
  `created_at`) untuk mode pengiriman sandbox/outbox demo.

Repository Postgres (`src/lib/db/postgres-repository.ts`) menulis agregat ke
`incidents.state` dan mencerminkan best-effort ke tabel ternormalisasi
(`evidence`, `facts`, `open_questions`, `agent_runs`, `agent_steps`,
`tool_calls`, `documents`, `approvals`, `deliveries`, `followups`,
`audit_events`) dalam satu transaksi. Pool `pg` dibuat malas; build/test tidak
memerlukan Postgres hidup. Driver default `demo` (file JSON lokal di
`.data/demo-db.json`); set `BELA_REPO_DRIVER=postgres` + `DATABASE_URL` untuk
Postgres.

## Runner migrasi & deployment (Railway)

`npm run db:migrate` (`node db/migrate.mjs`) membuat tabel `schema_migrations`,
menerapkan `0001_init.sql` lalu `0002_sprint1.sql` yang belum tercatat, dan
menjalankan seed `laporan_demo.sql` (idempoten). Bila `DATABASE_URL` kosong dan
mode demo (`BELA_STORE`/`BELA_REPO_DRIVER=demo`), runner mencetak
`lewati migrasi: mode demo` dan selesai dengan exit 0. `BELA_STORE` adalah
alias `BELA_REPO_DRIVER` (`demo|postgres`).

- `npm run start:railway` = `db:migrate && next start` (listen `0.0.0.0:$PORT`).
- `npm run worker` menjalankan pembersih retensi 24 jam tiap 15 menit.
- Untuk volume Railway, set `BELA_DATA_DIR=/data/bela` dan/atau
  `BELA_STORAGE_DIR=/data/uploads`; tanpa env, default lokal tetap
  `.data` dan `.data/storage`. Tidak ada penulisan file saat build/import.
- Postgres live belum diuji otomatis di CI (build/test tidak memerlukan DB
  hidup); jalankan migrasi + smoke terhadap DB nyata saat deploy.
