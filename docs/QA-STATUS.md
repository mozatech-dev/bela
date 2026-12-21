# QA Status — BELA (G2 · pembaruan 21 Des 2026: video final, 223 tes, fix mirror Postgres)

Pemilik: BELA QA. **Status kanonik per 21 Des 2026** setelah merge remediasi audit Wave 1/2/2A/2B/Frontend (`2d40b79`), video final (`991b7f6`), landing CTA 151 detik (`a979175`), dan fix mirror Postgres `scopedUuid` + logging detail error Postgres (`dfe75cc`, `7fe18ba`) ke `main` `a979175`, setelah putaran publik di `https://web-production-25e004d4.up.railway.app`, putaran lokal 19 Des 2026, putaran visual browser, dan audit Red Team/Jury. Dokumen ini mencatat temuan, bukti nyata, dan celah; bedakan tegas **teruji** vs **belum**.

> **Catatan tanggal & versi:** angka tes di bawah diukur pada main `a979175` (21 Des 2026): `npm test` **223/223 lulus**, tes ekstraksi **44/44**, tes UI **76/76**, statis **4/4**; `npm run typecheck`, `npm run lint` (0 error, 4 warning: 3 `no-img-element` + 1 variabel tak terpakai di `scripts/record-demo.mjs`), dan `npm run build` lulus. Angka 223 adalah **uji regresi sintetis** (termasuk `L04-03b` scope UUID mirror), bukan klaim bebas bug atau "100%". Jangan mengutip angka lama (133/141) sebagai status terkini.

## Ringkasan status terkini (21 Des 2026)

| Area | Status | Bukti (repo) |
|---|---|---|
| Remediasi audit Wave 1/2/2A/2B/Frontend | **Sudah di-merge ke `main` `2d40b79`** dan tercakup tes regresi: migrasi 0001–0004 + runner advisory lock/transaksi; lock per insiden + `saveIncident` update-only; retensi in-process via `src/instrumentation.ts` + pembersihan outbox/tool_cache; header keamanan/CSP/HSTS; magic bytes + batas unggah; redaksi audit/toolCalls/log; mirror audit append-only; duplikat unggah; follow-up `.ics` ber-sesi (email reminder jujur `false`); cap ask-back 3 + antrean; readiness `?deep=1`; logger terstruktur; perbaikan UI Wave 3 (fokus dialog, status kirim server-driven + polling 1,5 dtk, duplikat/ICS, form pelapor opsional, `<noscript>`, robots/sitemap/metadata) | `db/migrations/0003_audit_fixes.sql`, `0004_audit_normalized.sql`; `src/lib/security/{redact,upload}.ts`; `src/lib/orchestrator/{retention-scheduler,service,field-edit}.ts`; `src/lib/api/http.ts`; `next.config.ts`; `src/lib/logging/logger.ts`; `src/app/api/incidents/[id]/follow-up.ics/route.ts`; `src/app/api/health/route.ts`; `src/lib/ui/*.test.ts`; `npm test` 223/223 |
| **Fix mirror Postgres + logging detail error** | **Sudah di-merge ke `main` `a979175`**: `scopedUuid(incidentId, kind, id)` untuk ID mirror `ev_01`/`q_01` (dan `facts.evidence_id`) agar beberapa insiden tidak bertabrakan di PRIMARY KEY / UNIQUE `(incident_id, sha256)` (L04-03b); logger menyertakan `errorCode`/`errorConstraint`/`errorDetail` Postgres yang disanitasi. Deploy kode pasca-fix `5e9b4295…` **SUCCESS**; `tests/qa-api-scenarios.mjs` live **6/6 PASS**; `/api/health?deep=1` 200. Deploy final setelah merge dokumen akan diverifikasi ulang | `src/lib/db/postgres-repository.ts`, `src/lib/logging/logger.ts`, `src/lib/orchestrator/wave2b.test.ts` (tes `L04-03b`); `npm test` 223/223 |
| **Video demo final** | **SELESAI — F-QA-07 ditutup 21 Des 2026:** `docs/assets/BELA-demo-720p.mp4` = `public/landing/bela-demo-720p.mp4`, **151,367 dtk (2:31), 1280×720, 30 fps, H.264 yuv420p, faststart, 5.159.459 B**, sha256 `820683669269648c31df11c04cd796a390d8e96f2f8db206e07117fa2d3f16e4`, satu take tanpa potongan, tanpa audio + **takarir Bahasa Indonesia terbakar (29 caption)**; alur UI lengkap landing → consent → 2 file case-03 → 2 ask-back → review 3 DRAF → koreksi Gerbang 1 → pratinjau DRAF → terkunci → Setujui → disetujui → Kirim → terkirim → layar hasil/follow-up → penutup URL publik; tidak ada halaman error. **Direkam dari server lokal mode demo/fixture/sandbox** (`http://127.0.0.1:4011`, 21 Des 2026 00:41 UTC, build main sama), bukan langsung dari URL publik; URL publik tampil di penutup; skrip `scripts/record-demo.mjs` mendukung `BASE_URL` | `docs/qa-evidence/video/report.json`, `captions.ass`/`.srt`, 31 `frame-*.jpg`, `scripts/record-demo.mjs`; `docs/VIDEO-SCRIPT.md` |
| Dokumen Sprint 1/2 (G2 acceptance, smoke, skenario API, test plan, deliverables) | Selesai | `docs/G2-ACCEPTANCE.md`, `scripts/smoke.mjs`, `tests/qa-api-scenarios.mjs`, `tests/qa-static.test.mjs`, `docs/TEST-PLAN.md`, `docs/DELIVERABLES.md` |
| Smoke API publik (20 Des 2026, sebelum remediasi) | **LULUS 15/15** (standard) dan **15/15** (askback) | `docs/qa-evidence/public/smoke-standard.json`, `docs/qa-evidence/public/smoke-askback.json` |
| Smoke API lokal pasca-remediasi (20 Des 2026, build `main` `2d40b79`) | **LULUS 15/15** (standard) dan **15/15** (askback); server timer 181 ms / 2.167 ms | dijalankan QA di server build lokal port 3120 (laporan di `/tmp` host QA, tidak di-commit); `scripts/smoke.mjs` |
| Dry-run skrip demo pasca-remediasi | **LULUS 5/5** (D0–D4): 2 bukti case-03 → `menunggu/menunggu_persetujuan`, 2 ask-back identitas terjawab, 3 dokumen DRAF, tanpa konflik | `docs/qa-evidence/verify-demo-script.json` (diperbarui 20 Des 2026); `scripts/verify-demo-script.mjs` |
| Deployment publik pasca-remediasi | Vibe coder melaporkan deployment Railway **SUCCESS** + smoke standard live **15/15**; QA read-only 20 Des 2026: `/api/health` 200, `/api/health?deep=1` 200 (`db=ok`, `storage=ok`), `/` 200. Smoke askback live pasca-remediasi belum dijalankan ulang | `https://web-production-25e004d4.up.railway.app`; `docs/DEPLOY-RAILWAY.md` §Status |
| Skenario API F1/F2/F3 + KTP + E03 (publik, sebelum remediasi) | **LULUS 6/6** | `docs/qa-evidence/public/api-scenarios-final.json` |
| Fixture `case-04..10` lewat upload default (F-QA-01) | **LULUS 7/7** (publik, 20 Des 2026 07:59 UTC), termasuk case-05 multi-rekening 2 akun → 5 dokumen DRAF dan **case-08 strict PASS** | `docs/qa-evidence/public/fixture-cases-final.json` |
| Multi-rekening (2 rekening tujuan) | **LULUS lewat upload default (tanpa override)** di lokal & publik | `fixture-cases-final.json` case-05; `tests/qa-fixture-cases.mjs` |
| **F-QA-06** (determinisme case-08) | **DITUTUP 20 Des 2026** — `BELA_REFERENCE_DATE=2026-12-19` diset di Railway; `fixture-cases-final.json` 7/7 PASS; verifikasi fresh case-08 strict PASS 20 Des 2026 18:00 UTC | `docs/qa-evidence/public/fixture-case08-fresh-2026-12-20.json`, `fixture-cases-final.json` |
| Jalur `fixtureHint`/nama `fixture-<caseId>-<evidenceId>` | **Tidak diperlukan untuk jalur default** — upload default (basename unik) sudah lulus 7/7; branch lama tidak dirujuk lagi | `docs/qa-evidence/public/fixture-cases-final.json` |
| KTP diblur / tidak disimpan mentah | **LULUS (API + UI statis/unit + visual browser)** — byte mentah KTP tidak ditulis ke storage (hanya metadata/hash + pratinjau SVG `feGaussianBlur` generik), `diblur: true`, tidak masuk `laporan.evidence`; tampil di layar review desktop & 390×844 tanpa kontrol menampilkan tajam | `tests/qa-static.test.mjs`; `wave2a.test.ts`; unit UI; `docs/qa-evidence/visual/` |
| Cek mapping status UI | **LULUS** — `npx tsx --test src/lib/ui/*.test.ts` → **76/76 pass** (20 Des 2026, main `2d40b79`) | 76/76 pass |
| Cek visual browser (Playwright Chromium headless, publik, sebelum remediasi) | **LULUS** — start mobile, review desktop 1440 & mobile 390×844, dialog Setujui desktop/mobile, layar disetujui, dialog Kirim, layar terkirim; tanpa overflow & 0 console error. **Catatan:** screenshot diambil sebelum Wave 3; perilaku UI Wave 3 (dialog focus restore, duplikat, tombol ICS, form pelapor) diuji unit (76/76), bukan visual ulang | `docs/qa-evidence/visual/report.json` + screenshot `docs/qa-evidence/visual/*.png`; `docs/assets/review-*.png` |
| Audit 0 dokumen keluar tanpa Setujui | **LULUS** — Smoke G6: `deliver` HTTP 409, unduhan final HTTP 403, status tetap `menunggu`, audit tanpa `smtp.send`/`delivery.sent`; smoke lokal pasca-remediasi juga lulus | `smoke-standard.json`; `docs/G2-ACCEPTANCE.md` |
| Klaim terlarang | **LULUS (statis)** — `node --test tests/qa-static.test.mjs` 4/4 pass; scan `src` hanya menemukan frasa larangan di file tes, bukan teks produk | `tests/qa-static.test.mjs`; laporan audit `docs/landing/QA-REPORT.md` untuk landing |
| Secret/data asli | **LULUS (statis)** — tidak ada pola secret di file tracked; `.env.example` hanya placeholder; fixture berlabel SINTETIS | `tests/qa-static.test.mjs` |
| Suite repo | **223/223 pass** (21 Des 2026, main `a979175`; uji regresi sintetis, bukan klaim bebas bug/100%); tes ekstraksi **44/44**; UI **76/76**; statis **4/4**; typecheck/build bersih; lint 0 error/4 warning (3 `no-img-element` + 1 variabel tak terpakai di `scripts/record-demo.mjs`) | `npm test`; `npx tsx --test src/lib/extraction/*.test.ts`; `npx tsx --test src/lib/ui/*.test.ts` |
| Cakupan T01–T10 | **10/10 kriteria cakupan T01–T10 terverifikasi** melalui smoke API/unit/tes UI/visual browser di URL publik (putaran sebelum remediasi). **10 putaran penuh T01–T10 belum dijalankan** — dijadwalkan sebelum 4 Jan 2027; log template di `docs/FINAL-DEMO-RUNBOOK.md` §5 | `docs/TEST-PLAN.md`, `docs/G2-ACCEPTANCE.md`, `docs/qa-evidence/public/` |
| Video demo | **FINAL (F-QA-07 ditutup 21 Des 2026):** 151,367 dtk (2:31), 1280×720, 30 fps, H.264 yuv420p, faststart, 5.159.459 B, satu take, tanpa audio + takarir Indonesia terbakar (29 caption); alur lengkap termasuk Setujui → Kirim → terkirim, tanpa halaman error. Direkam dari server lokal mode demo/fixture/sandbox (build main sama), URL publik tampil di penutup; bukan rekaman langsung URL publik. Bukti: `docs/qa-evidence/video/report.json` + 31 frame. Sisa: unggah ke kanal resmi (owner-bound) | `docs/qa-evidence/video/`, `docs/VIDEO-SCRIPT.md`, `docs/assets/README.md` |
| Deployment publik | **LULUS (G2 10/10 di URL publik, 20 Des 2026 putaran sebelum remediasi)**; deploy pasca-remediasi dan deploy kode pasca-fix mirror/logging (`5e9b4295…`) live (health/deep 200, `qa-api-scenarios` live 6/6); deploy final setelah merge dokumen akan diverifikasi ulang; uptime sampai 19 Jan 2027 dipantau berkala (belum selesai) | `https://web-production-25e004d4.up.railway.app`; `docs/qa-evidence/public/`; `docs/DEPLOY-RAILWAY.md` |

## Putaran lokal 19 Des 2026 (historis)

Lingkungan: app lokal `http://127.0.0.1:3499`, mode demo (`BELA_REPO_DRIVER=demo`), tool `fixture`, delivery `sandbox`, data `.data/` (commit app `214a343`).

| Perintah | Output ringkas saat itu |
|---|---|
| `smoke.mjs` standard / askback | 15/15 PASS keduanya; timer server 179 ms (standard) / 2147 ms (askback) |
| `tests/qa-api-scenarios.mjs` | 6/6 PASS (F1 fallback 0,70 docs 3; F2 3 pertanyaan awal ≤3; F3a/F3b duplikat & multi-bukti; KTP blur; E03 415/413) |
| Multi-rekening via override sementara | 2 rekening (BCA + BRI) → 5 dokumen DRAF |
| `tests/qa-fixture-cases.mjs` server lokal baru tanpa override | **7/7 PASS** case-04..10 (case-05 5 dokumen; case-06 konflik; case-07 tidak terbaca; case-08 tanggal relatif; case-09 ewallet; case-10 field wajib kosong) — commit main `e25ba57` |
| `npx tsx --test src/lib/ui/*.test.ts` | 42/42 pass saat itu (suite terkini 76/76) |
| `node --test tests/qa-static.test.mjs` | 4/4 pass |
| `npm test` | 133 pass / 0 fail saat itu (suite terkini **223/223** per 21 Des 2026, main `a979175`) |

## Putaran publik 20 Des 2026 (sebelum remediasi — bukti historis kanonik)

URL: **https://web-production-25e004d4.up.railway.app** (Railway, HTTPS, Postgres + volume `/data`, mode fixture/sandbox, tanpa login; health 200 `version=0.1.0`). Bukti JSON di `docs/qa-evidence/public/` (file lama berlabel `superseded/`). Bukti ini diambil **sebelum** merge remediasi Wave 1/2/2A/2B/Frontend; jangan mengklaim sebagai bukti pasca-remediasi.

| Perintah | Hasil |
|---|---|
| `node scripts/smoke.mjs --base-url https://web-production-25e004d4.up.railway.app --report docs/qa-evidence/public/smoke-standard.json` | **15/15 PASS**; durasi 12.778 ms; timer server 2.149 ms / client 3.877 ms; guard 409/403; koreksi; Setujui 3 FINAL; revoke→approve ulang; terkirim; PDF SHA-256 cocok |
| `node scripts/smoke.mjs --base-url ... --scenario askback --fixture fixtures/screenshots/sintetis-02-bukti-kurang.png --report docs/qa-evidence/public/smoke-askback.json` | **15/15 PASS**; durasi 14.922 ms; timer server 4.355 ms / client 6.042 ms; 3 pertanyaan/3 putaran jawaban |
| `node tests/qa-api-scenarios.mjs --base-url ... --report docs/qa-evidence/public/api-scenarios-final.json` | **6/6 PASS** (F1 timer 703 ms, F2, F3a/F3b, KTP SVG blur, E03 415/413) |
| `node tests/qa-fixture-cases.mjs --base-url ... --report docs/qa-evidence/public/fixture-cases-final.json` | **7/7 PASS** case-04..10 termasuk **case-08 strict PASS** (strict; `BELA_REFERENCE_DATE=2026-12-19` aktif di Railway) |
| Verifikasi ulang case-08 fresh (20 Des 2026 18:00 UTC) | **1/1 PASS** (`fixture-case08-fresh-2026-12-20.json`) → F-QA-06 ditutup |
| `curl https://web-production-25e004d4.up.railway.app/` | HTTP 200, 7616 byte, tanpa login; halaman awal memuat BELA/Ruang insiden |
| `node --test tests/qa-static.test.mjs` / `npx tsx --test src/lib/ui/*.test.ts` | 4/4 pass / 46/46 pass (saat itu; terkini 76/76) |
| `git grep` secret tracked | 0 pola private key/API key; `.env.example` placeholder |

**Status G2 resmi (putaran 20 Des 2026):** **LULUS** — 10/10 kriteria `SPEC.md` §14 di deployment publik tanpa login (lihat `docs/G2-ACCEPTANCE.md`). Catatan terbuka: F-QA-05 (E02/E08/E12 end-to-end), 10 putaran penuh T01–T10 belum dijalankan; video final 151 dtk tersedia (F-QA-07 ditutup 21 Des 2026).

## Putaran pasca-remediasi 20 Des 2026 (main `2d40b79`)

- **QA lokal (20 Des 2026, build `2d40b79`):** typecheck, lint, build lulus; smoke standard 15/15 dan askback 15/15 pada server build lokal port 3120 (mode demo/fixture/sandbox); dry-run `verify-demo-script.mjs` 5/5 PASS (2 bukti case-03 → 3 dokumen DRAF) — laporan repo diperbarui di `docs/qa-evidence/verify-demo-script.json`; server memulai `[retention] penjadwal in-process aktif (driver=demo, interval=15 menit)`. Suite tes terkini **223/223** (main `a979175`).
- **QA read-only URL publik (20 Des 2026):** `GET /api/health` 200; `GET /api/health?deep=1` 200 `status=ok`, `checks.db=ok`, `checks.storage=ok`; `GET /` 200.
- **Dilaporkan Vibe coder:** deployment Railway pasca-merge `main` `2d40b79` SUCCESS; smoke standard live 15/15. **Belum dijalankan ulang QA:** smoke askback live, skenario API publik, fixture case-04..10, dan visual browser pada UI pasca-Wave 3.

## Putaran Wave 3b 21 Des 2026 (main `a979175`: video final, 223 tes, fix mirror Postgres)

- **QA lokal (21 Des 2026, main `a979175`):** `npm test` **223/223 pass** (uji regresi sintetis; termasuk `L04-03b` scope UUID mirror), tes ekstraksi 44/44, UI 76/76, statis 4/4; `npm run typecheck`, `npm run lint` (0 error, 4 warning: 3 `no-img-element` + 1 variabel tak terpakai di `scripts/record-demo.mjs`), `npm run build` lulus.
- **Video final (F-QA-07 ditutup, J-09 terjawab):** `docs/assets/BELA-demo-720p.mp4` dan `public/landing/bela-demo-720p.mp4` identik — 151,367 dtk (2:31), 1280×720, 30 fps, H.264 yuv420p, faststart, 5.159.459 B (~5,0 MB), sha256 `820683669269648c31df11c04cd796a390d8e96f2f8db206e07117fa2d3f16e4`; satu take tanpa potongan; tanpa audio, takarir Bahasa Indonesia terbakar (29 caption; `captions.ass`/`.srt`); 31 frame bukti. Alur lengkap: landing → mulai + consent → unggah tepat 2 file `sintetis-03-chat.png` + `sintetis-03-bukti-transfer.png` → 2 ask-back identitas (`Rina Kartika`, `0812-0000-0001`) → review 3 DRAF → koreksi 1 field Gerbang 1 → pratinjau DRAF → terkunci sebelum Setujui → dialog Setujui ("Belum ada yang dikirim") → `disetujui` → dialog Kirim → `terkirim` + message ID → layar hasil/follow-up → penutup URL publik + tagline + disclaimer; tidak ada halaman error/kedaluwarsa.
- **Kejujuran rekaman:** take final direkam pada **server lokal mode demo/fixture/sandbox** (`baseUrl http://127.0.0.1:4011`, `recordedAt 2026-12-21T00:41:07Z`, insiden sintetis `47cee10e-2494-42b8-a1d8-e2c07297f53d`) memakai build main yang sama — **bukan direkam langsung dari URL publik**. URL publik `https://web-production-25e004d4.up.railway.app` ditampilkan di penutup; `scripts/record-demo.mjs` mendukung `BASE_URL` untuk merekam ulang ke URL publik. Jangan menulis "direkam dari URL publik".
- **Fix mirror Postgres + logging (dilaporkan Vibe coder):** deploy kode pasca-fix `5e9b4295-d686-4fe2-a8f5-9f8abf17c732` **SUCCESS** (termasuk `scopedUuid` untuk evidence/question mirror + `errorCode`/`errorConstraint`/`errorDetail` Postgres tersanitasi); `/api/health?deep=1` 200; `tests/qa-api-scenarios.mjs` live **6/6 PASS**; smoke standard live 15/15 sebelumnya (`fb41688a`) tetap PASS. Deploy final setelah merge dokumen QA+video akan diverifikasi ulang — belum ada ID deployment final yang diklaim.
- **Bukti:** `docs/qa-evidence/video/{report.json,captions.ass,captions.srt,frame-*.jpg}`; `docs/QA-STATUS.md` ini; `docs/TEST-PLAN.md` §3e.

## Putaran visual browser 20 Des 2026 (Playwright + Chromium headless, sebelum Wave 3)

URL publik `https://web-production-25e004d4.up.railway.app`; insiden sintetis `3028d279-3800-4a94-a478-30a136ff9b7f` (2 bukti normal + 1 KTP `kind=ktp`, intake pelapor sintetis, tanpa ask-back, 3 dokumen DRAF). **Bukti disalin ke repo:** `docs/qa-evidence/visual/` (`report.json`, `check.cjs`, dan 8 screenshot PNG).

| Pemeriksaan visual | Hasil |
|---|---|
| Halaman awal mobile 390×844 | H1 "Mulai dari bukti yang Anda punya"; tanpa overflow (`scrollWidth=390`); `start-mobile-390x844.png` |
| Layar review desktop 1440×1000 | H1 "Periksa berkas laporan"; tombol **Setujui** aktif; tanpa overflow; 0 console error; `review-desktop-1440.png` |
| Layar review mobile 390×844 | Tanpa overflow; tombol Setujui 358×44 px (≥44 px, sticky action bar); `review-mobile-390x844.png` |
| KTP diblur | Section "Bukti identitas (KTP diblur)" tampil; `img[alt="Pratinjau KTP diblur"]` memuat SVG `feGaussianBlur`; label "KTP diblur — hanya field yang perlu masuk berkas"; tanpa kontrol menampilkan tajam |
| Dialog Setujui mobile & desktop | `role=dialog` "Setujui berkas ini?", daftar 3 dokumen, teks "Belum ada yang dikirim"; konfirmasi → layar "Berkas siap. Anda yang menentukan kapan dikirim.", API `status=disetujui`, `pengiriman.status=belum`; screenshot `dialog-setujui-*.png`, `approved-desktop-1440.png` |
| Dialog Kirim + layar terkirim | Dialog "Kirim berkas ke bank?" memuat "Email ke:", Subjek, Lampiran; konfirmasi → API `status=terkirim`, `pengiriman.status=terkirim`, `messageId=demo-…@bela.invalid`; `dialog-kirim-desktop-1440.png`, `sent-desktop-1440.png` |
| Klaim terlarang & console | 0 klaim terlarang pada teks start/review/dialog/approved/sent (pengecualian penyangkalan eksplisit); **0 console error / page error** |

**Status:** cek visual browser (pra-Wave 3) **LULUS**; F-QA-02 ditutup. Isi inbox/outbox email demo belum dibuka manual (hanya messageId/audit).

## Temuan

| ID | Area | Temuan | Dampak | Pemilik | Status |
|---|---|---|---|---|---|
| Q1 | Backend/Frontend | API + UI Sprint 1 belum tersedia saat laporan awal | Dulu memblokir semua uji | Backend, Frontend | **Ditutup** — app tersedia & lulus smoke 15/15 |
| Q2 | Backend | Bentuk request/response API §7 belum dirinci di docs | Penyesuaian smoke | Backend | **Ditutup** — terverifikasi dari implementasi |
| F-QA-01 | BELA AI + Backend | Fixture `case-04..10` dulu `file: null`; upload default hanya memetakan basename | Kasus multi-rekening/konflik/ewallet tidak bisa didemokan default | BELA AI + Backend | **Ditutup** — 7/7 PASS lewat upload default (lokal & publik, `fixture-cases-final.json`); `fixtureHint` tidak lagi diperlukan |
| F-QA-02 | QA/Frontend | Cek visual browser belum dijalankan | Bukti UI visual minim | Frontend/QA | **Ditutup** — Playwright Chromium publik; bukti `docs/qa-evidence/visual/` |
| F-QA-03 | Backend/owner | URL deployment publik belum tersedia | G2 resmi belum bisa lulus | Backend/owner | **Ditutup** — URL publik Railway live dan lulus G2 10/10 (20 Des 2026); uptime dipantau sampai 19 Jan 2027 |
| F-QA-04 | Backend/Frontend | Backend menerima `text/plain`/`text/uri-list` (tautan), picker UI hanya JPG/PNG/WEBP/PDF | Ketidakselarasan kecil | Backend/Frontend | **Ditutup** — disengaja (SPEC langkah 1 mencakup tautan); tautan belum wajib di UI G2 |
| F-QA-05 | QA/Backend | Kasus tepi E02 (tool eksternal gagal/timeout via API), E08 (SMTP gagal → status tetap `disetujui` + retry), E12 (slow external) belum diuji end-to-end | Jalur gagal baru tercakup unit test | Backend/QA | **Terbuka** — dijadwalkan sebelum final; unit test Wave 2 menambah cakupan tetapi uji end-to-end via API tetap belum dijalankan |
| F-QA-06 | Backend/owner (Railway env) | URL publik belum menyetel `BELA_REFERENCE_DATE=2026-12-19`; case-08 strict gagal karena ekspektasi tanggal tetap | Tidak memblokir G2; konsistensi bukti | Backend/owner | **DITUTUP 20 Des 2026** — env aktif; `fixture-cases-final.json` 7/7 PASS (case-08 strict PASS); fresh case-08 PASS `fixture-case08-fresh-2026-12-20.json` |
| **F-QA-07** | QA/video | Rekaman lama `docs/assets/BELA-demo-720p.mp4` (110 dtk, 4 file lama) ±12 detik terakhir menampilkan halaman "Laporan tidak ditemukan atau tautan sudah kedaluwarsa"; klik Setujui/Kirim belum terlihat | Video deliverable belum lengkap; risiko klaim menyesatkan | QA/pemilik (operator rekam) | **DITUTUP 21 Des 2026** — diganti take final 151,367 dtk (2:31), 1280×720, 30 fps, satu take, tanpa audio + takarir Indonesia terbakar (29 caption), 5.159.459 B, sha256 `82068366…f16e4`; alur lengkap termasuk Setujui/Kirim/terkirim, tanpa halaman error; direkam dari server lokal mode demo/fixture/sandbox (build main sama), URL publik tampil di penutup; bukti `docs/qa-evidence/video/report.json` + 31 frame; J-09 terjawab |

## Bukti per kriteria G2

Lihat `docs/G2-ACCEPTANCE.md` (10/10 kriteria LULUS pada putaran publik 20 Des 2026 sebelum remediasi) dan `docs/TEST-PLAN.md` (T01–T10 + F1–F3). Ringkasan 0 dokumen keluar tanpa Setujui dan KTP tidak tersimpan mentah ada di `docs/G2-ACCEPTANCE.md`.

**Catatan retensi & keamanan (jujur, 20 Des 2026 pasca-remediasi):**
- **Retensi 24 jam:** penjadwal in-process aktif saat server start (`src/instrumentation.ts` → `retention-scheduler.ts`; default 15 menit, sweep pertama ~250 ms; `BELA_RETENTION_DISABLED`/`BELA_RETENTION_INTERVAL_MS`), ditambah cek lazy saat `GET` insiden kedaluwarsa dan `npm run worker` opsional. Sweep menghapus record + prefix storage + baris terkait termasuk `audit_events`, `outbox_messages`, `tool_cache` (migrasi 0003/0004; `saveIncident` update-only).
- **Keamanan:** header CSP/HSTS/frame/nosniff, magic bytes + batas 10 MB/berkas & 25 MB body & 20 bukti total, duplikat dicek sebelum kuota, `Cache-Control: no-store`, rate limit create 10/jam per IP + upload 60/jam per sesi/IP + umum 300/menit, CSRF content-type/`APP_BASE_URL`, KTP tidak menyimpan byte mentah (hanya metadata/hash + pratinjau SVG terblur).
- **Audit & log:** payload audit/`toolCalls` diredaksi saat ditulis & diekspor (`redactAuditPayload`/`redactForAudit`), mirror audit Postgres append-only (`event_id` unik, `ON CONFLICT DO NOTHING`) dengan ID mirror evidence/question ter-scope per insiden (`scopedUuid`, L04-03b), log terstruktur tanpa PII/kredensial (`src/lib/logging/logger.ts`; error Postgres menyertakan `errorCode`/`errorConstraint`/`errorDetail` tersanitasi). Redaksi berbasis pola — bukan jaminan klasifikasi sempurna.
- **Enkripsi:** TLS in-transit + penyimpanan lokal privat di volume dengan akses route ber-sesi; **tidak ada enkripsi at-rest aplikasi** (lihat `docs/MEMO-ADDENDUM.md` §5).
- **Jejak audit setelah hapus:** ikut terhapus bersama insiden (tidak ada metadata audit tersisa).

## Hal yang masih owner-bound / belum selesai

1. **Unggah video final ke kanal resmi** (owner-bound): berkas final 151,367 dtk sudah ada (F-QA-07 ditutup); catat bahwa take direkam dari server lokal mode demo/fixture/sandbox (build main sama), URL publik tampil di penutup, tanpa audio + takarir Indonesia; skrip mendukung `BASE_URL` bila ingin merekam ulang ke URL publik.
2. **Identitas owner:** nama/NIM/ketua, tanda tangan surat orisinalitas + deklarasi AI, kota/tanggal.
3. **Repo GitHub publik & CI remote hijau.**
4. **Uji pindai QR fisik** (iOS/Android) pada poster.
5. **10 putaran penuh T01–T10** di URL publik sebelum 4 Jan 2027 (log `docs/FINAL-DEMO-RUNBOOK.md` §5) + drill Q&A.
6. **F-QA-05:** uji end-to-end E02/E08/E12 via API; buka isi inbox/outbox demo bila akses tersedia.
7. **Deploy final & verifikasi ulang QA di URL publik setelah merge dokumen QA+video:** deploy kode pasca-fix `5e9b4295…` sudah SUCCESS dengan `qa-api-scenarios` live 6/6 dan health/deep 200; smoke askback, fixture case-04..10, dan visual UI Wave 3 belum dijalankan ulang.
8. **Uptime sampai 19 Jan 2027** (pemantauan berkala; belum selesai).

## Rencana berikutnya

1. Jalankan **10 putaran penuh T01–T10** di URL publik sebelum 4 Jan 2027 dan isi log `docs/FINAL-DEMO-RUNBOOK.md` §5 (jangan klaim sebelum dijalankan).
2. Unggah video final 151,367 dtk ke kanal resmi (owner-bound) dan pastikan tautannya tercatat; jangan mengklaim rekaman langsung dari URL publik — take final memakai server lokal mode demo/fixture/sandbox (build main sama), URL publik tampil di penutup.
3. Setelah merge dokumen QA+video, Vibe coder deploy final lalu QA menjalankan ulang verifikasi publik (smoke askback, skenario API, fixture case-04..10, visual Wave 3) dan memperbarui bukti dengan tanggal baru.
4. Uji end-to-end E02/E08/E12 (F-QA-05); buka isi inbox/outbox demo bila akses tersedia.
5. Pantau `/api/health` (liveness) dan `/api/health?deep=1` (readiness) berkala sampai 19 Jan 2027 dan catat bukti uptime.
