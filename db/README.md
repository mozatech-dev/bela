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
