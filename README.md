# BELA — agen tanggap darurat penipuan belanja online

> **Tim BELA · Tech League 2026** — Tech League 2026 · Software Development. Lisensi kode: MIT (`LICENSE`). Data demo sintetis berlabel.
>
> Proyek ini untuk **Tech League 2026 — Software Development**. Deadline submit: **6 Jan 2027, 23:59 WIB** (target unggah 5 Jan, submit sebelum 6 Jan 15.00 WIB).

## 1. Ringkasan produk & tautan deployment/video

BELA membantu korban penipuan belanja online mengubah bukti yang berserak (screenshot chat, bukti transfer, mutasi, tautan) menjadi paket laporan siap kirim dalam hitungan menit. Agen bekerja sampai titik keputusan; manusia yang memeriksa dan menekan **Setujui**.

**Satu ruang insiden. Enam langkah agen. Satu tombol manusia.**

- **Rute deployment publik (tanpa login, live 20 Des 2026):** Landing: https://web-production-25e004d4.up.railway.app/ · Demo aplikasi: https://web-production-25e004d4.up.railway.app/ruang-insiden · Alias lama `/landing` → `/` dan `/demo` → `/ruang-insiden` berupa redirect permanen (308); aset publik tetap di `/landing/...`
- **Landing page (arah "Meja Periksa" + logo brand):** https://web-production-25e004d4.up.railway.app/ · sumber: [`docs/landing/CONCEPT.md`](docs/landing/CONCEPT.md), [`docs/landing/COPY.md`](docs/landing/COPY.md), [`docs/landing/QA-REPORT.md`](docs/landing/QA-REPORT.md), [`brand/LOGO-CONCEPT.md`](brand/LOGO-CONCEPT.md) · ruang insiden di `/ruang-insiden` (rute landing di root diperbarui 21 Des 2026; `src/app/page.tsx` = landing, `src/app/ruang-insiden/page.tsx` = aplikasi)
- **Video demo final (151 detik / 2:31, satu take, 720p, tanpa audio dengan takarir Bahasa Indonesia terbakar):** [`docs/assets/BELA-demo-720p.mp4`](docs/assets/BELA-demo-720p.mp4) — identik dengan `public/landing/bela-demo-720p.mp4`; 1280×720, 30 fps, H.264 yuv420p, faststart, 5.159.459 B (≈5,0 MB), sha256 `82068366…f16e4`; 29 caption (`docs/qa-evidence/video/captions.ass` + `.srt`), 31 frame bukti, skrip: [`docs/VIDEO-SCRIPT.md`](docs/VIDEO-SCRIPT.md). **Catatan jujur (QA 21 Des 2026, F-QA-07 ditutup):** take final satu kali jalan tanpa potongan memperlihatkan alur UI lengkap — landing → mulai + consent → unggah tepat 2 file case-03 (rute saat ini: `/` → `/ruang-insiden`; take final direkam sebelum pemindahan rute, alur visualnya tetap sama) (`sintetis-03-chat.png` + `sintetis-03-bukti-transfer.png`) → 2 ask-back identitas (Rina Kartika, 0812-0000-0001) → review 3 DRAF → koreksi 1 field Gerbang 1 → pratinjau DRAF → terkunci sebelum Setujui → dialog Setujui ("Belum ada yang dikirim") → `disetujui` → dialog Kirim → `terkirim` + message ID → layar hasil/follow-up → penutup URL publik + tagline + disclaimer; tidak ada halaman error/kedaluwarsa. **Take final direkam dari server lokal mode demo/fixture/sandbox** (`http://127.0.0.1:4011`, 21 Des 2026 00:41 UTC, build main yang sama), **bukan langsung dari URL publik**; URL publik `https://web-production-25e004d4.up.railway.app` tampil di penutup dan skrip perekam mendukung `BASE_URL` untuk merekam ulang ke URL publik. **Tidak ada audio/voice-over** — hanya takarir Indonesia terbakar.
- **Proposal teknis (9 halaman PDF, versi MTD):** [`docs/BELA-Proposal-Teknis.pdf`](docs/BELA-Proposal-Teknis.pdf) (salinan identik `public/landing/BELA-Proposal-Teknis.pdf`) · sumber: [`docs/PROPOSAL.md`](docs/PROPOSAL.md)
- **Poster 4:5 + QR:** [`poster/bela-poster-4x5.png`](poster/bela-poster-4x5.png) (1080×1350) & [`poster/bela-poster-4x5.pdf`](poster/bela-poster-4x5.pdf); komposit layar review 2 kolom (Gerbang 1/2 + tombol Setujui), QR 41×41 ECC Q terverifikasi piksel mengarah ke URL publik
- **Catatan status:** semua data demo **sintetis dan berlabel**; tidak ada data pribadi asli.

## 2. Masalah

- Kerugian penipuan digital nasional: **Rp104,3 T** setahun, naik **112%** dari 2025 (GASA, *State of Scams in Indonesia 2026*, rilis 17 Nov 2026; liputan Liputan6 17 Nov 2026, Katadata Des 2026, Bisnis.com 22 Nov 2026).
- **80%** korban baru melapor ke IASC setelah **12 jam** (IASC/OJK via Kontan, 17 Nov 2026).
- **3%** korban melapor ke otoritas; hanya **12%** pelapor yang akhirnya menerima uang kembali (GASA, *State of Scams in Indonesia 2026*).
- Jendela emas: uang pindah dalam **30–60 menit** (Kepala Sekretariat Satgas PASTI OJK, dikutip Kontan 17 Nov 2026).
- Korban tidak kekurangan informasi; yang kurang adalah **alat yang mengubah bukti berserakan menjadi laporan siap kirim**.

Sumber primer: GASA, *State of Scams in Indonesia 2026* (rilis 17 Nov 2026); IASC/OJK via Kontan 17 Nov 2026; Radar Banyumas 14 Des 2026 (data IASC per 31 Okt 2026: 135 ribu laporan penipuan jual beli online, kerugian Rp1,39 T). Daftar lengkap ada di `docs/PROPOSAL.md` §10 dan memo keputusan tim hlm. 8. Tidak ada angka yang bersumber dari README ini sendiri.

## 3. Solusi & tiga fitur utama

**Tiga fitur utama:**

1. **Ruang insiden** — consent, unggah bukti, kartu bukti, timeline agen, pertanyaan balik, layar review, tombol Setujui, ringkasan hasil, timer.
2. **Agen enam langkah** — ekstraksi bukti, susun kronologi, periksa lawan transaksi, pilih jalur laporan, rakit dokumen, berhenti untuk manusia.
3. **Paket laporan** — Form IASC per rekening tujuan, surat pengaduan bank, aduan CekRekening; ringkasan 3 poin + salin ke WhatsApp; siap unggah atau kirim.

**Dua gerbang manusia:**

- **Gerbang 1 — validasi fakta:** semua field dapat dikoreksi, confidence per field terlihat (Tinggi ≥ 0,85 · Sedang 0,70–0,84 · Rendah < 0,70), koreksi merender ulang dokumen dan tercatat di audit.
- **Gerbang 2 — persetujuan kirim:** **Setujui** mengunci berkas (hash + snapshot fakta); **tidak mengirim otomatis**. Pengiriman adalah aksi eksplisit kedua: **Kirim ke bank**. Perubahan setelah Setujui mencabut persetujuan dan mewajibkan Setujui ulang.

**0 dokumen keluar tanpa Setujui.** Semua keluaran adalah **draft untuk diperiksa sebelum lapor**.

## 4. Alur agen 6 langkah, 4 status, dan 2 gerbang manusia

**Empat status resmi:** `menunggu` → `memeriksa` → `disetujui` → `terkirim`. Sub-status (menunggu bukti, menunggu jawaban, menunggu persetujuan, terhenti) adalah label bantuan, bukan status kelima.

| # | Langkah | Ringkasan | Tool |
|---|---|---|---|
| 1 | Kumpulkan bukti | Validasi tipe/ukuran, hash, duplikat; ekstraksi field + confidence; parser deterministik untuk nominal/rekening/tanggal | `vision.extract` |
| 2 | Susun kronologi | Gabungkan fakta ke `ReportDraft` v1.0; tandai field kosong/konflik; ajukan pertanyaan spesifik bila perlu | parser, kontrak |
| 3 | Periksa lawan transaksi | Umur domain, verdict URL, riwayat laporan rekening/telepon (basis data demo sintetis); kegagalan jujur | `rdap.lookup`, `webrisk.lookup`, `laporan.search` |
| 4 | Pilih jalur laporan | Form IASC per rekening tujuan unik, surat bank per bank tujuan, aduan CekRekening; tautan resmi tanpa autofill | aturan deterministik |
| 5 | Rakit dokumen | Isi template, render PDF draf ber-watermark `DRAF — BELUM DISETUJUI`, hitung hash | `pdf.render` |
| 6 | Berhenti untuk manusia | Buka Gerbang 1 & 2; agen tidak menekan Setujui/kirim; setelah Setujui + aksi eksplisit baru `smtp.send` & `calendar.schedule` | `smtp.send`, `calendar.schedule` |

### Ekstraksi bukti & evaluasi

- Kode: `src/lib/extraction/**` (TypeScript) — `extractEvidence` untuk tool `vision.extract`, `buildReportDraft` dan `recomputeReportDraft` untuk menyusun/menghitung ulang `ReportDraft` v1.0 (timeline, `missingFields`, `openQuestions`, `kelengkapan`).
- Parser deterministik untuk nominal rupiah, nomor rekening/e-wallet (termasuk DANA), bank, tanggal/waktu (termasuk tanggal relatif terhadap `BELA_REFERENCE_DATE` di zona Asia/Jakarta via `src/lib/extraction/time.ts`), mutasi (debit vs kredit), dan metode pembayaran. Nilai kosong selalu `null`; field wajib `< 0,70` memicu ask-back (maks. 3 pertanyaan prioritas tinggi aktif; sisanya antrean dan dipromosikan otomatis); konflik antar-bukti tidak dipilih otomatis; jawaban penolakan/panik tidak diterima sebagai fakta.
- 10 kasus uji sintetis di `fixtures/cases/**`; laporan evaluasi lengkap: [`docs/EVALUATION-REPORT.md`](docs/EVALUATION-REPORT.md).
- Ringkasan hasil: 10/10 kasus lulus ekspektasi, 123 pemeriksaan field: 107 benar / 0 salah / 16 kosong sesuai ekspektasi / 0 terlewat (9 field wajib: 75 benar, 0 salah, 15 kosong sesuai), 3/3 anti-jebakan lolos, 18 pertanyaan ask-back prioritas tinggi, 1 konflik dengan opsi, fallback OCR dibatasi ≤ 0,70, bukti tidak terbaca ditandai jujur, `validateReportDraft` 10/10 `ok`.
- Jalankan sendiri: `npx tsx src/lib/extraction/evaluation-cli.ts`; tes: `npx tsx --test src/lib/extraction/*.test.ts` (**44/44 lulus** per 21 Des 2026, main `a979175`). Suite repo penuh **226/226** lulus (termasuk 3 tes regresi rute landing di root/redirect).
- **Catatan jujur:** seluruh data sintetis; 10 fixture memakai transkrip `mock_vision`, bukan OCR/LLM asli. Adapter live opsional (`BELA_VISION_MODE=live|auto`) sudah diuji terhadap server HTTP lokal (sukses + gagal/retry/fallback) tetapi belum ke provider vision produksi. Hasil 10/10 dan 226 tes adalah **uji regresi sintetis**, bukan estimasi akurasi lapangan, klaim bebas bug, atau klaim 100%.

## 5. Arsitektur & stack

- **Next.js (App Router, TypeScript)** — UI ruang insiden + route API `/api/...` + orkestrator agen + tool layer dalam satu repo dan satu deploy.
- **Postgres** — data insiden, bukti, fakta, pertanyaan, dokumen, approval, delivery, follow-up, jejak audit per insiden, cache tool (adapter demo lokal tersedia untuk pengembangan).
- **Penyimpanan berkas privat** — bukti dan PDF di volume lokal privat (akses lewat route ber-sesi; adapter lokal; S3 belum diimplementasikan).
- **Tool layer deterministik** — `vision.extract`, `rdap.lookup`, `webrisk.lookup`, `laporan.search`, `pdf.render`, `smtp.send`, `calendar.schedule`; mode `fixture` (default demo), `live`, `auto`; timeout, cache, error jujur, input teredaksi; setiap hasil fallback/fixture diberi label jujur (`modeUsed`, `fallback`, `warning`). RDAP fixture hanya mengenal `toko-style-id.shop` (umur 2 hari); domain lain `not_configured` dengan `ageDays: null` — tidak mengarang umur.
- **Dua gerbang ditegakkan di server** — `smtp.send` dan unduhan final menolak tanpa approval Gerbang 2 valid + hash dokumen cocok; perubahan fakta mencabut approval (`approval.revoked`).
- **Privasi & keamanan** — cookie sesi `HttpOnly`, ID insiden acak, tanpa login/akun, consent eksplisit, **KTP tidak menyimpan byte mentah** (hanya metadata/hash + pratinjau SVG terblur; tidak masuk dokumen), retensi 24 jam (penjadwal in-process via `src/instrumentation.ts` saat server start + cek lazy GET + `npm run worker` opsional; `outbox_messages`/`tool_cache` ikut dibersihkan), hapus seketika, TLS in-transit, tanpa PII di URL, tanpa secret di repo; redaksi PII diterapkan pada payload audit, `toolCalls`, dan log (`src/lib/security/redact.ts`), mirror audit Postgres append-only, header keamanan/CSP/HSTS, validasi magic bytes unggahan, CSRF via content-type JSON + `APP_BASE_URL`; rate limit in-memory (create 10/jam per IP, upload 60/jam per sesi/IP, umum 300/menit). Tidak ada enkripsi aplikasi tambahan di atas disk/volume platform; dokumen tidak mengklaim enkripsi at-rest aplikasi.
- **PDF tanpa browser headless** agar hemat RAM; jejak audit diekspor lewat `GET /api/incidents/:id/audit`.
- **Deployment target:** Railway (liveness `/api/health`, readiness `/api/health?deep=1` yang mengecek `repo.ping()` + `storage.checkWritable()`, migrasi 0001–0004 + seed saat start, volume `/data`, env rahasia di platform).

Detail: [`docs/SPEC.md`](docs/SPEC.md), [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), [`docs/UX-FLOW.md`](docs/UX-FLOW.md), [`docs/EXTRACTION-CONTRACT.md`](docs/EXTRACTION-CONTRACT.md).

## 6. Struktur repo singkat + cara menjalankan lokal + fixture demo sintetis

```text
bela/
├─ src/
│  ├─ app/                    # landing di `/` (page.tsx + landing.css + fonts/), ruang insiden di `/ruang-insiden`, route API /api/*
│  │  ├─ ruang-insiden/       # UI ruang insiden + <noscript> + metadata sendiri
│  │  ├─ api/health/          # health check publik
│  │  └─ api/incidents/       # route insiden (Sprint 1)
│  ├─ components/             # komponen UI
│  └─ lib/                    # kontrak, state machine, orkestrator, tools, db, storage, UI
├─ db/                        # migrasi + seed laporan demo SINTETIS
├─ docs/                      # SPEC, ARCHITECTURE, UX-FLOW, kontrak, QA, deliverable
├─ fixtures/                  # fixture sintetis berlabel (JSON + screenshot)
├─ spikes/chat-to-json/       # spike ekstraksi screenshot → JSON
├─ scripts/smoke.mjs          # smoke API end-to-end (Node stdlib)
├─ tests/                     # tes QA statis/acceptance
└─ .github/workflows/ci.yml   # lint · typecheck · test · build
```

**Menjalankan lokal (setelah dependensi tersedia):**

```bash
npm ci
cp .env.example .env.local        # placeholder; jangan isi secret asli ke repo
npm run dev                       # http://localhost:3000
# atau build produksi:
npm run build && npm run start
```

Mode default pengembangan/demo: driver repo demo lokal + storage lokal + tool mode `fixture` + delivery mode `sandbox` (lihat `.env.example` dan `docs/ARCHITECTURE.md`). Perintah migrasi/seed/deploy ada di `docs/DEPLOY-RAILWAY.md`; repo demo memakai reload tiap operasi, lock file lokal lintas-proses, dan persist atomik (single-host).

**Verifikasi & tes:**

```bash
npm run lint
npm run typecheck
npm test
npm run build
node --test tests/qa-static.test.mjs
node scripts/smoke.mjs --base-url http://localhost:3000 --report docs/qa-evidence/smoke-local.json
```

**Fixture demo sintetis:** semua file di `fixtures/` memiliki `"sintetis": true` dan label `SINTETIS — data buatan untuk uji, bukan data asli`.

- `fixtures/screenshots/sintetis-01-chat.png`, `sintetis-02-bukti-kurang.png`, `sintetis-03-chat.png`, `sintetis-03-bukti-transfer.png` — ilustrasi screenshot chat/transfer sintetis.
- `fixtures/case-01-lengkap.json` — chat lengkap; `fixtures/case-02-bukti-kurang.json` — bukti kurang/ask-back; `fixtures/case-03-fallback-ambigu.json` — fallback deterministik dan jebakan nominal/rekening.
- 10 kasus uji ekstraksi dan laporannya: `fixtures/cases/**`, `docs/EVALUATION-REPORT.md`.

Jangan mengunggah data pribadi asli. Semua nama, nomor, rekening, domain, dan transaksi contoh adalah fiktif.

## 7. Deployment publik tanpa login & status hidup sampai 19 Jan 2027

- **Platform:** Railway (Postgres + volume `/data`); healthcheck `/api/health`.
- **URL publik:** https://web-production-25e004d4.up.railway.app/ (landing) dan https://web-production-25e004d4.up.railway.app/ruang-insiden (demo aplikasi) — **live dan dapat dibuka tanpa login sejak 20 Des 2026** (`GET /api/health` 200, `version: 0.1.0`). Alias `/landing` → `/` (308) dan `/demo` → `/ruang-insiden` (308). Deploy rute baru `da91388f-cde9-48be-9e16-3a857ea92945` **SUCCESS** + CI `50887029529` **success** (21 Des 2026); backdrop hero kontur teal `43afe0f` aktif.
- **Status hidup:** target **hidup sampai 19 Jan 2027**; dicek berkala oleh QA (log tanggal, status, bukti di `docs/QA-STATUS.md`). Uptime sampai 19 Jan masih dalam pemantauan (belum diklaim selesai).
- **Catatan demo:** env `BELA_REFERENCE_DATE=2026-12-19` diset di Railway sehingga fixture `case-08` (tanggal relatif "kemarin") deterministik → `2026-12-18`. **F-QA-06 ditutup (20 Des 2026):** `fixture-cases-final.json` 7/7 PASS termasuk case-08 strict; verifikasi ulang fresh case-08 PASS (`docs/qa-evidence/public/fixture-case08-fresh-2026-12-20.json`).
- **Mode demo:** tool `fixture`, delivery `sandbox` (hanya alamat demo terkendali; alamat bank asli ditolak jujur), banner data sintetis, auto-hapus 24 jam.
- **Operasi:** pemantauan `/api/health` (readiness `?deep=1`), kuota/rate limit, cadangan bila layanan eksternal gagal, retensi 24 jam (penjadwal in-process interval 15 menit saat server start + cek lazy GET + worker opsional; `BELA_RETENTION_DISABLED`/`BELA_RETENTION_INTERVAL_MS` tersedia). Redaksi PII audit/toolCalls/log sudah diterapkan (L04-04); mirror audit append-only. Deployment pasca-remediasi (`fb41688a…`) dilaporkan SUCCESS + smoke standard live 15/15 (Vibe coder, 20 Des 2026); deploy kode pasca-fix mirror Postgres + logging (`5e9b4295…`) juga SUCCESS — `qa-api-scenarios` live **6/6 PASS**, `/api/health?deep=1` 200; Deploy final `da91388f…` (main `47a5c64`) SUCCESS 21 Des 2026, `/api/health?deep=1` 200 live; CI `50887029529` success. QA read-only 20 Des 2026: `/api/health` 200, `/api/health?deep=1` 200 (`db=ok`, `storage=ok`), `/` 200.
- **Tanpa login:** sesi anonim lewat cookie `HttpOnly`; tidak ada halaman akun; ID insiden acak tidak dapat ditebak; tidak ada endpoint daftar insiden.

Langkah deploy dan variabel lingkungan (nama variabel saja, tanpa nilai rahasia): lihat `docs/ARCHITECTURE.md` §10 dan `.env.example`.

## 8. Metrik, rubrik, QA, dan status latihan

- **Metrik utama:** waktu dari unggah bukti sampai tiga dokumen siap **< 5 menit** (dari rata-rata 12 jam). Timer berbasis timestamp server, berhenti saat tiga dokumen siap.
- **Definisi selesai:** < 5 menit dari unggah ke tiga dokumen siap; **0 dokumen terkirim tanpa Setujui**; **10/10 latihan alur inti lulus** (target G4; per 20 Des 2026: 10/10 kriteria cakupan T01–T10 terverifikasi via smoke/API/UI/visual browser, 10 putaran penuh dijadwalkan sebelum 4 Jan 2027); deployment publik tanpa login hidup sampai 19 Jan 2027.

**Rubrik penilaian utama (total 100%):** Implementasi agen & kolaborasi manusia 25% · Fungsi & kualitas teknis 20% · Identifikasi masalah & nilai solusi 20% · Arsitektur & rekayasa 15% · UI/UX & poster 10% · Dampak & keberlanjutan 10%.
**Final:** live demo 30% · penguasaan teknis 25% · stabilitas 20%.

**Status QA — putaran publik 20 Des 2026 (https://web-production-25e004d4.up.railway.app, tanpa login; suite repo **226/226** lulus pada 21 Des 2026 — termasuk 3 tes regresi rute landing di root/redirect; sebelumnya 223/223 di main `a979175` — uji regresi sintetis, bukan klaim bebas bug/100%; tes ekstraksi 44/44, UI 79/79, statis 4/4; `npm run typecheck`/`build` bersih, `npm run lint` 0 error/3 warning (`no-img-element` di komponen landing); tanggal verifikasi 21 Des 2026; deploy live `da91388f…` SUCCESS + CI `50887029529` success; verifikasi live rute baru: `/` landing 200, `/ruang-insiden` 200, `/landing` → `/` 308, `/demo` → `/ruang-insiden` 308, aset `/landing/**` 200, `/api/health?deep=1` 200, Playwright 6 viewport tanpa overflow/console error, hero backdrop kontur teal `43afe0f` tampil):**

| Evaluasi | Status | Bukti |
|---|---|---|
| 10 latihan alur inti T01–T10 | **10/10 kriteria cakupan T01–T10 terverifikasi** melalui smoke API (standard 15/15, askback 15/15), skenario API 6/6, unit/tes UI, dan visual browser di URL publik. **10 putaran penuh T01–T10 dijadwalkan sebelum 4 Jan 2027** (belum dijalankan; log akan dicatat di `docs/FINAL-DEMO-RUNBOOK.md`). | `docs/TEST-PLAN.md`, `docs/QA-STATUS.md`, `docs/G2-ACCEPTANCE.md`, `docs/qa-evidence/public/` |
| 3 skenario fixture F1–F3 | **LULUS** — F1 lengkap/fallback (conf 0,70), F2 bukti kurang/ask-back (tanpa karangan), F3 duplikat + multi-bukti + multi-rekening default (2 akun → 5 dokumen DRAF) | `tests/qa-api-scenarios.mjs`, `tests/qa-fixture-cases.mjs` |
| 0 dokumen keluar tanpa Setujui | **LULUS** — sebelum Setujui `POST /deliver` 409, unduhan final 403, audit tanpa `smtp.send`; Setujui idempoten dan tidak auto-kirim; perubahan fakta mencabut persetujuan dan wajib Setujui ulang; PDF final SHA-256 cocok | Smoke G6/G7/G8/G9, audit |
| Waktu unggah → 3 dokumen siap | **LULUS** — timer server **2.149 ms** (standard) & **4.355 ms** (askback); durasi klien 3,9–6,0 dtk; F1 722 ms — semua < 5 menit | Timer server + laporan `docs/qa-evidence/public/` |
| Audit klaim, secret, data asli | **LULUS** — static QA 4/4, UI tests 79/79, 0 secret tracked, 0 klaim terlarang, halaman publik HTTP 200; visual Playwright: KTP blur (`feGaussianBlur`), dialog Setujui/Kirim, desktop 1440 & mobile 390×844 tanpa overflow, 0 console error | `docs/RUBRIC-AUDIT.md`, `tests/qa-static.test.mjs`, `docs/QA-STATUS.md` §Putaran visual |
| 10 kasus uji ekstraksi | **10/10 kasus lulus ekspektasi; 107 field benar / 0 salah / 16 kosong sesuai / 0 terlewat; 3/3 anti-jebakan; 18 ask-back; 1 konflik; `validateReportDraft` 10/10 ok** — data sintetis, `mock_vision` (bukan OCR/LLM asli); provider live belum diuji ke layanan produksi; uji regresi, bukan akurasi lapangan | `docs/EVALUATION-REPORT.md`, `fixtures/cases/**` |

**Cara menguji ulang:** `node scripts/smoke.mjs --base-url https://web-production-25e004d4.up.railway.app --report docs/qa-evidence/public/smoke-standard.json` (skenario `standard` dan `askback`), `node tests/qa-api-scenarios.mjs --base-url https://web-production-25e004d4.up.railway.app`, `node tests/qa-fixture-cases.mjs --base-url https://web-production-25e004d4.up.railway.app`, lalu ikuti `docs/TEST-PLAN.md` dan matriks G2 `docs/G2-ACCEPTANCE.md`.

## 9. Batasan, etika, larangan klaim, atribusi AI, lisensi, data sintetis, tim

**Yang sengaja tidak dibangun sampai 6 Jan 2027:** auto-submit ke portal IASC/CekRekening/instansi; voice call ke call center bank; aplikasi mobile native; semua modus scam sekaligus; dompet digital/integrasi pembayaran; nasihat hukum, jaminan uang kembali, klaim resmi institusi, atau pengganti kuasa hukum; akun/tim; draft LP lengkap (hanya panduan/tautan); follow-up otomatis tanpa persetujuan.

**Kalimat yang tidak boleh diucapkan/ditulis sebagai klaim produk:**

- Jangan: "BELA mengembalikan uang korban." → Katakan: "BELA mempercepat dan melengkapi laporan."
- Jangan: "Agen kami tersambung ke IASC." → Katakan: "Berkas siap kirim, user yang mengirim."
- Jangan: "Ini menggantikan kuasa hukum." → Katakan: "Ini draft untuk diperiksa sebelum lapor."

Semua dokumen adalah draft untuk diperiksa korban. Tidak ada janji hasil, tidak ada klaim resmi institusi. Temuan RDAP/Web Risk/laporan adalah indikasi, bukan putusan hukum; `unknown`/gagal bukan `safe`.

**Etika data & privasi:** consent eksplisit sebelum unggah; minimisasi data; KTP tidak menyimpan byte mentah (hanya metadata/hash + pratinjau SVG terblur) dan tidak dilampirkan otomatis; retensi 24 jam (penjadwal in-process + cek lazy GET + worker opsional; outbox/tool_cache ikut dibersihkan) + tombol hapus seketika; TLS in-transit dan akses privat lewat sesi; redaksi PII pada audit/toolCalls/log; tidak ada klaim enkripsi at-rest aplikasi; tidak ada data pribadi, rekening, atau nomor asli di repo/demo; data demo **sintetis dan berlabel**.

**Atribusi AI:** pengembangan kode, fixture, tes, dokumen, dan QA dibantu oleh agen AI melalui Orca — bot **Vibe coder** (koordinasi/review), **BELA Backend** (orkestrator/tool/API/deployment), **BELA Frontend** (UI/poster), **BELA AI** (ekstraksi/fixture/evaluasi), dan **BELA QA** (QA/audit/deliverable) — di bawah arahan, verifikasi, dan tanggung jawab manusia. Semua keluaran AI diperiksa, diuji, dan disunting manusia; keputusan arsitektur, keamanan, etika, dan konten final ada di tangan tim. Daftar alat/model dan bagian yang dibantu didokumentasikan jujur di [`docs/ORIGINALITY-AI.md`](docs/ORIGINALITY-AI.md); lengkapi nama model/alat sesuai pemakaian nyata sebelum unggah.

**Lisensi & aset pihak ketiga:** **lisensi kode: MIT** (file [`LICENSE`](LICENSE)). Atribusi aset: ikon **Lucide** (ISC License, https://lucide.dev), font **Plus Jakarta Sans** (SIL Open Font License 1.1, `poster/fonts/OFL.txt`), serta pustaka yang tercantum di `package.json`/`package-lock.json` (Next.js, React, dsb.). Data sintetis berlabel `SINTETIS`.

**Tim & peran:** PDF proposal final 9 halaman versi MTD (21 Des 2026) sudah memuat identitas tim (MozaTech-Dev (MTD): 4 anggota + NIM); README & poster masih memakai identitas sementara **Tim BELA · Tech League 2026** sampai owner memperbarui (J-03).

| Peran | Tanggung jawab | Anggota |
|---|---|---|
| A — Komando + Backend | Orkestrator agen, tool layer, basis data, deployment, integrasi | `[Nama / NIM]` |
| B — Frontend + Desain | Ruang insiden, alur approval, komponen UI, poster 4:5 | `[Nama / NIM]` |
| C — AI + Evaluasi | Ekstraksi vision, prompt, confidence, 10 kasus uji sintetis | `[Nama / NIM]` |
| D — Bukti + Demo | Proposal, README, video satu take, QA, surat orisinalitas | `[Nama / NIM]` |

Semua anggota menulis kode dan wajib bisa menjelaskan alur agen. PDF proposal final MTD sudah memuat nama/NIM; placeholder `[Nama / NIM]` di README/poster diisi owner sebelum unggah final. Referensi lengkap: [`docs/BELA_Memo_Keputusan_Tim.pdf`](docs/BELA_Memo_Keputusan_Tim.pdf), [`docs/Poster_4x5_Brief.pdf`](docs/Poster_4x5_Brief.pdf), [`docs/RUBRIC-AUDIT.md`](docs/RUBRIC-AUDIT.md), [`docs/DELIVERABLES.md`](docs/DELIVERABLES.md).
