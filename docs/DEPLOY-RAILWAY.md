# BELA — Instruksi Deploy Railway (G2 & operasi sampai 19 Jan 2027)

> Pemilik: BELA Backend · Target: **Railway** (keputusan owner, Sprint 1) · Tanpa secret di repo.
> Arsitektur & variabel: [ARCHITECTURE.md](ARCHITECTURE.md) §10 · Smoke QA: `scripts/smoke.mjs`.
> **Target utama deploy:** Postgres via plugin Railway (`BELA_STORE=postgres` + `DATABASE_URL`) + volume Railway untuk berkas (`/data/uploads`). **Fallback teruji:** mode demo tanpa Postgres (`BELA_STORE=demo` + volume `/data`).

---

## Status deploy aktual (20 Des 2026) — LIVE

- **URL publik G2 (rute 21 Des 2026):** Landing: https://web-production-25e004d4.up.railway.app/ · Demo aplikasi: https://web-production-25e004d4.up.railway.app/ruang-insiden · Alias lama `/landing` → `/` (308) dan `/demo` → `/ruang-insiden` (308) · health `GET /api/health` → 200, readiness `GET /api/health?deep=1` → 200 `{checks:{db:"ok",storage:"ok"}}` (dicek QA read-only 20 Des 2026; sebelum pemindahan rute UI aplikasi ada di `/`). **Live rute baru (21 Des 2026):** deploy `da91388f-cde9-48be-9e16-3a857ea92945` SUCCESS (main `47a5c64`, rebase di atas `43afe0f`), CI `50887029529` success, `/api/health?deep=1` live 200, `GET /` landing 200, `/ruang-insiden` 200, `/landing` 308 → `/`, `/demo` 308 → `/ruang-insiden`; backdrop hero kontur teal `43afe0f` aktif.
- **Stack aktif:** service aplikasi (builder **Railpack**) + plugin **PostgreSQL** Railway (`BELA_STORE=postgres`, `DATABASE_URL` referensi variabel Postgres) + **volume `/data`** (`BELA_STORAGE_DIR=/data/uploads`, `BELA_DATA_DIR=/data/bela`).
- **StartCommand service** `npm run start` (sama dengan `start:railway`); **Healthcheck Path: `/api/health`** diset di Settings service. Deploy log menunjukkan `db/migrate.mjs` menerapkan `0001_init.sql`–`0004_audit_normalized.sql` + seed saat start, lalu Next.js start; `src/instrumentation.ts` menyalakan penjadwal retensi in-process (log `[retention] penjadwal in-process aktif`).
- **Pelajaran penting:** builder default **Railpack tidak otomatis memakai `railway.json`** (`deploy.startCommand` / `healthcheckPath`); karena itu Start Command dan Healthcheck Path **wajib ada di Settings service** (atau pakai `railpack.json` + `npm start` yang sekarang sudah menjalankan migrasi). `railway.json` dipertahankan hanya untuk referensi/backward-compat dan **tidak lagi diandalkan (deprecated)**.
- **Reproducible di repo:** ditambahkan `railpack.json` (`deploy.startCommand: "npm run start"`) dan `npm start` sekarang menjalankan `node db/migrate.mjs` lalu `next start -H 0.0.0.0 -p ${PORT:-3000}`; `start:railway` = `npm start`. Migrasi idempoten (mode demo = no-op walau `DATABASE_URL` terpasang). Healthcheck path tetap perlu di-set di Settings service Railway karena bukan bagian dari Railpack.
- **Verifikasi live:** pada putaran 20 Des 2026 sebelum remediasi, Vibe coder melaporkan `scripts/smoke.mjs` **standard 15/15 PASS** dan **askback 15/15 PASS** di URL publik. Setelah merge remediasi Wave 1/2/2A/2B/Frontend ke `main` `2d40b79`, Vibe coder melaporkan deployment Railway **SUCCESS** dan smoke standard live **15/15**; deploy kode pasca-fix mirror Postgres + logging (`5e9b4295…`, 21 Des 2026) juga **SUCCESS** dengan `tests/qa-api-scenarios.mjs` live **6/6 PASS** dan `/api/health?deep=1` 200. QA memverifikasi read-only 20 Des 2026: `GET /api/health` 200, `GET /api/health?deep=1` 200 (`db=ok`, `storage=ok`), `GET /` 200. Smoke askback/fixture/visual publik pasca-remediasi belum dijalankan ulang; Deploy final `da91388f…` (main `47a5c64`) SUCCESS 21 Des 2026, `/api/health?deep=1` 200 live; CI `50887029529` success.
- **Tanpa secret/ID sensitif** di dokumen ini: tidak ada token, service ID, volume ID, atau connection string.

---

## 0. Ringkas

| Item | Nilai |
|---|---|
| Build | `npm run build` (Railpack default; `railway.json` Nixpacks dipertahankan sebagai referensi) |
| Start | **Settings service:** `npm run start:railway` (= `npm start` → `node db/migrate.mjs && next start -H 0.0.0.0 -p ${PORT:-3000}`); `railpack.json` menyediakan default `npm run start` |
| Listen | `next start -H 0.0.0.0 -p ${PORT:-3000}` (menghormati `PORT` Railway) |
| Healthcheck | Liveness `GET /api/health` → 200 `{"status":"ok","service":"bela","version":"0.1.0","time":"…"}`; **Healthcheck Path `/api/health` diset di Settings service Railway**. Readiness `GET /api/health?deep=1` menjalankan `repo.ping()` + `storage.checkWritable()` → 200 `{status:"ok",checks:{db,storage}}` atau 503 `{status:"degraded",checks}`; pakai untuk monitoring/readiness, bukan path healthcheck Railway |
| Migrasi + seed | `db/migrate.mjs` idempoten: advisory lock `hashtext('bela:migrations')`, transaksi per migrasi + insert `schema_migrations` (rollback saat gagal), migrasi 0001–0004, seed `laporan_demo.sql` dalam transaksi; otomatis jalan di `npm start`/`start:railway`; mode demo = no-op walau `DATABASE_URL` ada |
| Volume | Mount `/data` di service aplikasi (`BELA_STORAGE_DIR=/data/uploads`, `BELA_DATA_DIR=/data/bela`) |
| Database | Plugin **Postgres** Railway; app service memakai referensi variabel `${{Postgres.DATABASE_URL}}` |
| Tool/vision/kirim | Default `fixture` / `fixture` / `sandbox` (deterministik, tanpa jaringan, email hanya ke outbox demo) |

---

## 1. Langkah deploy (owner/Vibe coder setelah login Railway)

1. **Repo GitHub** — pastikan `main` berisi kode deploy terbaru. Railway membangun dengan **Railpack** (`npm run build`); `railpack.json` di repo menetapkan `deploy.startCommand: npm run start` (yang selalu menjalankan migrasi lalu start). `railway.json` tetap ada sebagai referensi, tetapi **tidak diandalkan** pada builder Railpack.
2. **Buat project Railway** → *Deploy from GitHub repo* → pilih repo BELA → branch `main`. Service aplikasi akan dibuat.
2b. **Settings service → Deploy**: set **Start Command** = `npm run start` (atau `npm run start:railway`; keduanya sama) dan **Healthcheck Path** = `/api/health`. Ini wajib dicek karena builder Railpack tidak membaca `healthcheckPath` dari `railway.json`. Untuk uptime monitor, tambahkan probe readiness `GET /api/health?deep=1` (200/503) terpisah.
3. **Tambah database**: di project → *New* → *Database* → **PostgreSQL**. Tunggu siap; plugin menyediakan variabel `DATABASE_URL` / `PGHOST` dll.
4. **Variabel service aplikasi** (Settings → Variables): tambahkan variabel di §2. Untuk `DATABASE_URL`, gunakan *Add Reference* ke variabel plugin Postgres (`${{Postgres.DATABASE_URL}}`, koneksi internal `*.railway.internal` — tidak perlu SSL publik). Jangan menyalin connection string ke repo/log.
5. **Volume**: service aplikasi → *Settings* → *Volumes* → *Add Volume* → mount path **`/data`**. Pastikan env `BELA_DATA_DIR=/data/bela` dan `BELA_STORAGE_DIR=/data/uploads`.
6. **Generate domain**: Settings → Networking → *Generate Domain* (HTTPS otomatis). Opsional: set `NEXT_PUBLIC_SITE_URL` ke URL domain agar canonical/OG landing di root `/` menunjuk host yang benar (tidak dipakai untuk auth).
7. **Deploy** (otomatis saat push/variabel berubah, atau *Deploy* manual). Pantau *Deploy Logs*: harus terlihat
   ```
   migrasi 0001_init.sql: diterapkan
   migrasi 0002_sprint1.sql: diterapkan
   migrasi 0003_audit_fixes.sql: diterapkan
   migrasi 0004_audit_normalized.sql: diterapkan
   seed laporan_demo.sql: selesai (idempoten)
   migrasi selesai
   ▲ Next.js 16.5.3
   ✓ Ready in …
   ```
   Deploy berikutnya akan mencetak `sudah diterapkan (skip)` untuk migrasi (idempoten).
8. **Verifikasi pasca-deploy** (§3), lalu beri tahu QA/Vibe coder URL publik.

---

## 2. Environment final (service aplikasi Railway)

Salin sebagai *Raw Editor* di Railway; semua nilai contoh/placeholder, **tanpa secret asli**. `.env.example` di repo memuat daftar yang sama (catatan sinkronisasi 20 Des 2026 pasca-remediasi: `BELA_STORAGE_DRIVER` diabaikan karena config meng-hardcode storage lokal; `APP_BASE_URL` dipakai untuk validasi Origin/Referer permintaan mutasi (CSRF) — isi dengan origin publik, mis. `https://<domain>.up.railway.app`; `NEXT_PUBLIC_SITE_URL` untuk canonical/OG landing; `RDAP_URL`, `BELA_CWD`, `BELA_SMTP_FORCE_FAIL`, `BELA_RETENTION_DISABLED`, `BELA_RETENTION_INTERVAL_MS` opsional).

### Wajib (target Postgres + fixture + sandbox)

```env
BELA_STORE=postgres
BELA_REPO_DRIVER=postgres
DATABASE_URL=${{Postgres.DATABASE_URL}}
BELA_DATA_DIR=/data/bela
BELA_STORAGE_DRIVER=local
BELA_STORAGE_DIR=/data/uploads
BELA_TOOL_MODE=fixture
BELA_VISION_MODE=fixture
BELA_DELIVERY_MODE=sandbox
BELA_DEMO_BANK_EMAIL=bank-demo@bela.example.invalid
MAIL_FROM=bela-demo@bela.example.invalid
BELA_FOLLOWUP_CHANNEL=email_reminder
BELA_RATE_LIMIT=on
APP_BASE_URL=https://<domain-anda>.up.railway.app
NEXT_TELEMETRY_DISABLED=1
# Opsional: canonical/OG landing di root `/` (tanpa nilai = default URL Railway produksi)
# NEXT_PUBLIC_SITE_URL=https://<domain-anda>.up.railway.app
# Opsional: retensi in-process (default aktif tiap 15 menit; sweep pertama ~250 ms)
# BELA_RETENTION_DISABLED=1
# BELA_RETENTION_INTERVAL_MS=900000
# Opsional: tanggal acuan tetap untuk demo sintetis yang deterministik
# BELA_REFERENCE_DATE=2026-12-19
```

Catatan:
- `PORT` diisi otomatis oleh Railway — **jangan** set manual; script start memakai `${PORT:-3000}` dan listen `0.0.0.0`.
- `BELA_STORE` adalah alias `BELA_REPO_DRIVER` (`postgres|demo`). Bila `BELA_STORE=postgres` tetapi `DATABASE_URL` kosong, migrasi gagal dengan pesan jelas (exit non-zero).
- `BELA_FIXTURE_CASES_DIR` biarkan kosong (default `<cwd>/fixtures/cases` yang ikut ter-deploy).
- `BELA_FOLLOWUP_CHANNEL`: `email_reminder` (default) atau `ics_download`. **Catatan jujur:** pada `email_reminder` email pengingat belum benar-benar dikirim (`reminderEmailSent: false`, `catatan` di envelope menyatakannya); berkas `.ics` tetap tersedia lewat `GET /api/incidents/:id/follow-up.ics` (wajib cookie sesi) dan tombol **Unduh kalender (.ics)** di layar terkirim.
- `APP_BASE_URL`: isi dengan origin publik (tanpa path) agar mutasi lintas-origin ditolak 403 (CSRF). Bila kosong, validasi Origin/Referer dilewati; cookie tetap `SameSite=Lax`.
- `BELA_RETENTION_DISABLED=1` / `BELA_RETENTION_INTERVAL_MS` (ms, min. 1000; default 900000): hanya untuk operasional/test; biarkan default agar penjadwal in-process hidup.
- `BELA_VISION_ENDPOINT`, `BELA_VISION_API_KEY`, `BELA_VISION_MODEL`, `BELA_VISION_TIMEOUT_MS`, `WEBRISK_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` **biarkan kosong** untuk G2 (mode fixture/sandbox). Isi hanya bila ingin mode live; kredensial disimpan di Railway Variables, bukan repo.

### Fallback mode demo (tanpa Postgres; sudah teruji penuh)

```env
BELA_STORE=demo
BELA_REPO_DRIVER=demo
# DATABASE_URL boleh tidak diset (atau tetap ada tetapi diabaikan oleh driver demo)
BELA_DATA_DIR=/data/bela
BELA_STORAGE_DIR=/data/uploads
BELA_TOOL_MODE=fixture
BELA_VISION_MODE=fixture
BELA_DELIVERY_MODE=sandbox
BELA_DEMO_BANK_EMAIL=bank-demo@bela.example.invalid
MAIL_FROM=bela-demo@bela.example.invalid
BELA_FOLLOWUP_CHANNEL=email_reminder
BELA_RATE_LIMIT=on
APP_BASE_URL=https://<domain-anda>.up.railway.app
NEXT_TELEMETRY_DISABLED=1
```

Pada mode demo, `npm run db:migrate` mencetak `lewati migrasi: mode demo` lalu lanjut start; data insiden/bukti/dokumen/outbox disimpan di volume `/data`. Volume wajib terpasang agar data tidak hilang saat redeploy/restart.

### Variabel opsional (live/operasional)

| Variabel | Keterangan |
|---|---|
| `BELA_TOOL_MODE` | `fixture` (default) · `live` · `auto` (live lalu fallback fixture) |
| `BELA_VISION_MODE` | `fixture` (default) · `live` · `auto`; endpoint & key via `BELA_VISION_ENDPOINT`/`BELA_VISION_API_KEY`/`BELA_VISION_MODEL` |
| `WEBRISK_API_KEY` | Hanya untuk `webrisk.lookup` live |
| `BELA_DELIVERY_MODE` | `sandbox` (default) · `live` (SMTP sungguhan; jangan aktifkan ke alamat bank asli saat demo) |
| `SMTP_HOST/PORT/USER/PASSWORD` | Kredensial SMTP mode live |
| `BELA_DEMO_BANK_EMAIL` | Penerima demo default di dialog Kirim & allowlist sandbox |
| `BELA_RATE_LIMIT` | `on` (default) · `off` untuk uji lokal; batas in-memory: create 10/jam per IP, upload 60/jam per sesi/IP, umum 300/menit per sesi/IP |
| `BELA_FOLLOWUP_CHANNEL` | `email_reminder` (default) · `ics_download`; email pengingat belum dikirim otomatis, `.ics` dapat diunduh lewat endpoint ber-sesi |
| `APP_BASE_URL` | Origin publik untuk validasi Origin/Referer mutasi (CSRF); opsional tetapi dianjurkan di produksi |
| `BELA_RETENTION_DISABLED` / `BELA_RETENTION_INTERVAL_MS` | Opsional; matikan/hitung ulang interval penjadwal retensi in-process (default 15 menit) |
| `BELA_SMTP_FORCE_FAIL` | `1` hanya untuk menguji kegagalan SMTP (E08); jangan diset di produksi |

---

## 3. Verifikasi pasca-deploy (jalankan dari mesin tim)

```bash
# 1) Healthcheck liveness publik
curl -s https://<domain>/api/health
# → {"status":"ok","service":"bela","version":"0.1.0","time":"..."}

# 1b) Readiness dalam (db + storage) — untuk monitoring/alert
curl -s https://<domain>/api/health?deep=1
# → 200 {"status":"ok",...,"checks":{"db":"ok","storage":"ok"}} atau 503 {"status":"degraded",...}

# 2) Rute UI: landing di root `/`, ruang insiden di `/ruang-insiden`
curl -s -o /dev/null -w "%{http_code}\n" https://<domain>/                 # → 200 (landing)
curl -s -o /dev/null -w "%{http_code}\n" https://<domain>/ruang-insiden    # → 200 (ruang insiden)
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" https://<domain>/landing  # → 308 ke /
curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" https://<domain>/demo     # → 308 ke /ruang-insiden
# Aset publik tetap di /landing/... (redirect exact-path saja, bukan prefix)
curl -s -o /dev/null -w "%{http_code}\n" https://<domain>/landing/brand/bela-logo-tile.svg  # → 200

# 3) Smoke end-to-end QA (standard + askback)
node scripts/smoke.mjs --base-url https://<domain>
node scripts/smoke.mjs --base-url https://<domain> --scenario askback \
  --fixture fixtures/screenshots/sintetis-02-bukti-kurang.png
# → lulus=15 gagal=0 untuk keduanya
```

Checklist manual (bila perlu, dari UI):
- Buat insiden (consent) → unggah fixture sintetis → **POST /run** → ask-back dijawab / review 3 dokumen DRAF.
- Sebelum **Setujui**: `POST /deliver` ditolak, unduh `?version=final` → 403.
- **Setujui** → 3 dokumen FINAL, tidak ada email terkirim otomatis; **Koreksi** fakta → approval dicabut → wajib Setujui ulang.
- **Kirim ke bank** (sandbox) → status `terkirim`, pesan tercatat di outbox, audit memuat `smtp.send` + `calendar.schedule`; layar terkirim menampilkan **Unduh kalender (.ics)** yang mengunduh berkas lewat cookie sesi.
- Refresh halaman → data tetap ada (Postgres/volume persisten); bila refresh saat `sedang_mengirim`, UI polling 1,5 dtk sampai status final.

Untuk cek database (opsional, di Railway Postgres *Connect* / Query):
```sql
select count(*) from incidents;
select name from schema_migrations order by 1;   -- 0001_init.sql, 0002_sprint1.sql, 0003_audit_fixes.sql, 0004_audit_normalized.sql
select count(*) from laporan;                    -- 6 baris SINTETIS/DEMO
```

---

## 4. Operasi sampai 19 Jan 2027

- **Ketersediaan & monitoring**: `railway.json` (referensi backward-compatible) memakai `restartPolicyType: ON_FAILURE` (max 3) dan healthcheck `/api/health`; builder aktif adalah Railpack dengan Healthcheck Path `/api/health` di Settings service. Uptime monitor eksternal: cek liveness `/api/health` tiap 5 menit + readiness `/api/health?deep=1` (200 `checks.db/storage ok`; 503 `degraded` → alert ke tim).
- **Retensi 24 jam**: penjadwal in-process aktif otomatis saat server start (`src/instrumentation.ts` → `retention-scheduler.ts`; sweep pertama ~250 ms lalu tiap 15 menit; `BELA_RETENTION_INTERVAL_MS`, `BELA_RETENTION_DISABLED`), ditambah cek kedaluwarsa lazy di setiap `GET /api/incidents/:id` dan `npm run worker` opsional. Sweep menghapus record DB + prefix storage + baris terkait per insiden termasuk `audit_events`, `outbox_messages`, `tool_cache` (L04-02). Tombol Hapus seketika memanggil `DELETE /api/incidents/:id` yang menghapus record + prefix storage. Bila log `[retention] penjadwal in-process aktif` tidak muncul di deploy log, periksa env `BELA_RETENTION_DISABLED`.
- **Hapus seketika**: tombol hapus di UI memanggil `DELETE /api/incidents/:id` (menghapus record + prefix storage `incidents/<id>/`).
- **Reset data demo**: hapus insiden lewat UI/endpoint, atau di Postgres `TRUNCATE incidents CASCADE;` (jangan hapus `laporan`); untuk mode demo, hapus isi `/data/bela` dan `/data/uploads`.
- **Rahasia**: hanya di Railway Variables; rotasi kredensial via dashboard. Jangan pernah commit `.env` atau log berisi `DATABASE_URL`.
- **Enkripsi & privasi (jujur, J-10)**: TLS melindungi in-transit; berkas berada di volume privat dan hanya diakses lewat route ber-sesi (bukan S3/signed URL); **byte mentah KTP tidak disimpan** (hanya metadata/hash + pratinjau SVG terblur); payload audit/`toolCalls`/log diredaksi dan mirror audit append-only. **Tidak ada enkripsi at-rest aplikasi**; bila Railway menyediakan enkripsi disk terkelola, itu fitur platform yang belum diverifikasi independen dan tidak boleh diklaim sebagai fitur aplikasi. Lihat `docs/MEMO-ADDENDUM.md` §5.
- **Biaya & kuota**: pantau usage Railway; default fixture/sandbox tidak memanggil API eksternal. Mode live hanya bila perlu dan kredensial tersedia.
- **Batas jujur**: pada G2 tool vision mode fixture membaca transkrip sintetis (bukan OCR piksel); email bank mode sandbox tidak mengirim ke alamat bank asli; tidak ada auto-submit ke IASC/CekRekening.

---

## 5. Bukti verifikasi yang sudah dilakukan (19–20 Des 2026)

- **PostgreSQL hidup (uji lokal dengan PostgreSQL 17 embedded)**: `db/migrate.mjs` diterapkan pada database kosong → tabel `0001`+`0002` + 6 baris `laporan`; dijalankan ulang → semua migrasi `skip` (idempoten). Aplikasi dijalankan dengan `BELA_STORE=postgres` + `DATABASE_URL` (port 3494) → `GET /api/health` 200; `scripts/smoke.mjs` **15/15 PASS** standard dan **15/15 PASS** askback (termasuk Setujui, koreksi+revoke, kirim sandbox, unduh FINAL sha256 cocok, audit).
- **Mode demo** (`BELA_STORE=demo`, storage lokal): smoke **15/15 PASS** standard & askback; `db:migrate` no-op exit 0.
- **Build/start**: `npm run build` sukses; `npm start`/`start:railway` lokal jalan (`db/migrate.mjs` lalu `next start -H 0.0.0.0 -p ${PORT:-3000}`), `/` 200 (UI), `/api/health` 200.
- **Deploy Railway LIVE (20 Des 2026)**: Postgres plugin + volume `/data` aktif; startCommand service `npm run start` & healthcheckPath `/api/health` diset di Settings service; migrasi 0001–0004 + seed diterapkan saat start. Putaran sebelum remediasi: smoke standard **15/15 PASS** dan askback **15/15 PASS** di URL publik; Backend cek ulang `GET /api/health` 200 & `GET /` 200. Pasca-merge remediasi (`main` `2d40b79`): Vibe coder melaporkan deployment SUCCESS + smoke standard live 15/15. Deploy kode pasca-fix mirror Postgres (`scopedUuid`) + logging detail error Postgres (`5e9b4295…`, 21 Des 2026): SUCCESS; `tests/qa-api-scenarios.mjs` live **6/6 PASS**; `/api/health?deep=1` 200. QA read-only 20 Des 2026: `/api/health` 200, `/api/health?deep=1` 200 (`db=ok`, `storage=ok`), `/` 200. Smoke askback pasca-remediasi di URL publik belum dijalankan ulang; Deploy final `da91388f…` (main `47a5c64`) SUCCESS 21 Des 2026, `/api/health?deep=1` 200 live; CI `50887029529` success.
- **Verifikasi lokal pasca-remediasi (QA, 20 Des 2026, build `main` `2d40b79`)**: `npm run typecheck`, `npm run lint` (0 error, 3 warning `no-img-element`), `npm run build` lulus; smoke standard/askback lokal **15/15** masing-masing; dry-run `verify-demo-script.mjs` lulus (2 bukti case-03 → 3 dokumen DRAF). Suite tes terkini **223/223** (lihat baris Wave 3b).
- **Verifikasi lokal Wave 3b (QA, 21 Des 2026, main `a979175`)**: `npm test` **223/223** (tes `L04-03b` scope UUID mirror), `npm run typecheck`, `npm run lint` (0 error, 3 warning: `no-img-element` di komponen landing), `npm run build`, `tests/qa-static.test.mjs` 4/4 lulus.
- **Verifikasi lokal perubahan rute (QA, 21 Des 2026, main `47a5c64` (21 Des 2026; rebase di atas `43afe0f`; live deploy `da91388f…`))**: `npm run lint` 0 error/3 warning (`no-img-element` di komponen landing), `npm run typecheck`, `npm test` **226/226** (ekstraksi 44/44, UI 79/79, statis 4/4; termasuk 3 tes regresi rute), `npm run build` lulus. Server produksi lokal port 3216 (mode demo/fixture/sandbox): `GET /` 200 (landing "Bukti jadi berkas." + CTA "Mulai buat laporan" → `/ruang-insiden`), `GET /landing` 308 → `/`, `GET /landing?x=1` 308 → `/?x=1`, `GET /ruang-insiden` 200 ("Mulai dari bukti yang Anda punya", title `Ruang Insiden — BELA`), `GET /demo` 308 → `/ruang-insiden`, aset `/landing/brand/bela-logo-tile.svg`, `/landing/brand/bela-logo-tile-white.svg`, `/landing/bela-demo-720p.mp4`, `/landing/BELA-Proposal-Teknis.pdf` 200, `/api/health` + `?deep=1` 200; smoke standard 15/15, askback 15/15, dry-run demo lulus; Playwright 6 viewport (1920×959, 1366×768, 1280×720, 768×1024, 390×844, 320×720) tanpa overflow horizontal / console error, CTA dalam viewport tanpa scroll.
- **Verifikasi live rute baru (Vibe coder, 21 Des 2026 20:04–20:08 UTC, main `47a5c64`):** deploy Railway `da91388f-cde9-48be-9e16-3a857ea92945` **SUCCESS**; CI `50887029529` **success**; `GET /` 200 landing, `/ruang-insiden` 200, `/landing` 308 → `/`, `/landing?x=1` 308 → `/?x=1`, `/demo` 308 → `/ruang-insiden`, aset `/landing/**` 200, `/api/health?deep=1` 200 (`db/storage ok`), PDF live sha256 `06b8ef9e…f307e5`; Playwright live 6 viewport 0 overflow/0 console error, CTA above-the-fold, dialog video + Escape.
- **Sisa operasional**: pastikan setiap perubahan backend yang di-merge ke `main` di-redeploy lalu smoke ulang; bila membuat project Railway baru, ikuti poin 2b (set Start Command & Healthcheck Path di Settings).
