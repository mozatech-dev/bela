# BELA — basis data (Sprint 0)

Skema Postgres 15+ ada di `migrations/0001_init.sql` dan data demo sintetis di
`seed/laporan_demo.sql`. Build/test aplikasi **tidak** memerlukan Postgres hidup.

## Menerapkan skema

```bash
psql "$DATABASE_URL" -f db/migrations/0001_init.sql
psql "$DATABASE_URL" -f db/seed/laporan_demo.sql   # opsional: 5 baris laporan SINTETIS/DEMO
```

Contoh koneksi lokal (placeholder, bukan secret):

```bash
export DATABASE_URL="postgresql://bela:bela@localhost:5432/bela"
```

## Catatan

- Tidak ada ekstensi wajib; `gen_random_uuid()` sudah bawaan Postgres 13+.
- Semua baris `laporan` adalah **data sintetis/demo** (`is_synthetic = true`).
  Jangan pernah mengisi data pribadi asli.
- Status insiden dibatasi CHECK ke `menunggu | memeriksa | disetujui | terkirim`;
  rentang `facts.confidence` dibatasi 0..1.
