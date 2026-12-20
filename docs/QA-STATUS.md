# QA Status — BELA (G2 · pembaruan 20 Des 2026)

Pemilik: BELA QA. **Status kanonik per 20 Des 2026** setelah putaran publik di `https://web-production-25e004d4.up.railway.app`, putaran lokal 19 Des 2026, putaran visual browser, dan audit Red Team/Jury. Dokumen ini mencatat temuan, bukti nyata, dan celah; bedakan tegas **teruji** vs **belum**.

> **Catatan tanggal & versi:** angka tes di bawah diukur pada worktree `fix-docs` (base `main` `d06f734`) tanggal **20 Des 2026**: `npm test` **141/141 lulus**, tes ekstraksi **31/31 lulus**, UI **46/46 lulus**. Jumlah tes dapat bertambah setelah perbaikan kode Wave 1/2 di-merge; perbarui angka dan tanggal saat menjalankan ulang. Jangan mengutip angka 133 (19 Des 2026) sebagai status terkini.

## Ringkasan status terkini (20 Des 2026)

| Area | Status | Bukti (repo) |
|---|---|---|
| Dokumen Sprint 1/2 (G2 acceptance, smoke, skenario API, test plan, deliverables) | Selesai | `docs/G2-ACCEPTANCE.md`, `scripts/smoke.mjs`, `tests/qa-api-scenarios.mjs`, `tests/qa-static.test.mjs`, `docs/TEST-PLAN.md`, `docs/DELIVERABLES.md` |
| Smoke API publik (20 Des 2026) | **LULUS 15/15** (standard) dan **15/15** (askback) | `docs/qa-evidence/public/smoke-standard.json`, `docs/qa-evidence/public/smoke-askback.json` |
| Smoke API lokal (19 Des 2026, app `214a343`) | **LULUS 15/15** (standard) dan **15/15** (askback) | ringkasan historis di §Putaran lokal; bukti publik kanonik di `docs/qa-evidence/public/` |
| Skenario API F1/F2/F3 + KTP + E03 (publik) | **LULUS 6/6** | `docs/qa-evidence/public/api-scenarios-final.json` |
| Fixture `case-04..10` lewat upload default (F-QA-01) | **LULUS 7/7** (publik, 20 Des 2026 07:59 UTC), termasuk case-05 multi-rekening 2 akun → 5 dokumen DRAF dan **case-08 strict PASS** | `docs/qa-evidence/public/fixture-cases-final.json` |
| Multi-rekening (2 rekening tujuan) | **LULUS lewat upload default (tanpa override)** di lokal & publik | `fixture-cases-final.json` case-05; `tests/qa-fixture-cases.mjs` |
| **F-QA-06** (determinisme case-08) | **DITUTUP 20 Des 2026** — `BELA_REFERENCE_DATE=2026-12-19` diset di Railway; `fixture-cases-final.json` 7/7 PASS; verifikasi fresh case-08 strict PASS 20 Des 2026 18:00 UTC | `docs/qa-evidence/public/fixture-case08-fresh-2026-12-20.json`, `fixture-cases-final.json` |
| Jalur `fixtureHint`/nama `fixture-<caseId>-<evidenceId>` | **Tidak diperlukan untuk jalur default** — upload default (basename unik) sudah lulus 7/7; branch lama tidak dirujuk lagi | `docs/qa-evidence/public/fixture-cases-final.json` |
| KTP diblur | **LULUS (API + UI statis/unit + visual browser)** — preview SVG `feGaussianBlur`, `diblur: true`, tidak masuk `laporan.evidence`; tampil di layar review desktop & 390×844 tanpa kontrol menampilkan tajam. **Batas jujur:** blur adalah proteksi tampilan; berkas asli tetap tersimpan di storage privat (SEC-06, Wave 2) | `tests/qa-static.test.mjs`; unit UI; `docs/qa-evidence/visual/` |
| Cek mapping status UI | **LULUS** — `npx tsx --test src/lib/ui/*.test.ts` → **46/46 pass** (20 Des 2026) | 46/46 pass |
| Cek visual browser (Playwright Chromium headless, publik) | **LULUS** — start mobile, review desktop 1440 & mobile 390×844, dialog Setujui desktop/mobile, layar disetujui, dialog Kirim, layar terkirim; tanpa overflow & 0 console error | `docs/qa-evidence/visual/report.json` + screenshot `docs/qa-evidence/visual/*.png`; ringkasan `docs/assets/review-*.png` |
| Audit 0 dokumen keluar tanpa Setujui | **LULUS** — Smoke G6: `deliver` HTTP 409, unduhan final HTTP 403, status tetap `menunggu`, audit tanpa `smtp.send`/`delivery.sent` | `smoke-standard.json`; `docs/G2-ACCEPTANCE.md` |
| Klaim terlarang | **LULUS (statis)** — `node --test tests/qa-static.test.mjs` 4/4 pass; scan `src` hanya menemukan frasa larangan di file tes, bukan teks produk | `tests/qa-static.test.mjs`; laporan audit `docs/landing/QA-REPORT.md` untuk landing |
| Secret/data asli | **LULUS (statis)** — tidak ada pola secret di file tracked; `.env.example` hanya placeholder; fixture berlabel SINTETIS | `tests/qa-static.test.mjs` |
| Suite repo | **141 pass / 0 fail** (20 Des 2026, base `d06f734`); tes ekstraksi **31/31**; UI **46/46**; statis **4/4**. Angka dapat bertambah setelah fix kode | `npm test`; `npx tsx --test src/lib/extraction/*.test.ts` |
| Cakupan T01–T10 | **10/10 kriteria cakupan T01–T10 terverifikasi** melalui smoke API/unit/tes UI/visual browser di URL publik. **10 putaran penuh T01–T10 belum dijalankan** — dijadwalkan sebelum 4 Jan 2027; log template di `docs/FINAL-DEMO-RUNBOOK.md` §5 | `docs/TEST-PLAN.md`, `docs/G2-ACCEPTANCE.md`, `docs/qa-evidence/public/` |
| Video demo | **Berkas ada (110 dtk, 720p, satu take, tanpa audio), tetapi belum final:** ±12 detik terakhir menampilkan halaman "Laporan tidak ditemukan atau tautan sudah kedaluwarsa" dan klik Setujui/Kirim belum terekam. Skrip revisi + dry-run tersedia; **rekaman ulang diperlukan sebelum submit** (aset tidak diubah QA) | `docs/VIDEO-SCRIPT.md`, `docs/qa-evidence/verify-demo-script.json`, `docs/FINAL-DEMO-RUNBOOK.md` |
| Deployment publik | **LULUS (G2 10/10 di URL publik, 20 Des 2026)**; uptime sampai 19 Jan 2027 dipantau berkala (belum selesai) | `https://web-production-25e004d4.up.railway.app`; `docs/qa-evidence/public/` |

## Putaran lokal 19 Des 2026 (historis)

Lingkungan: app lokal `http://127.0.0.1:3499`, mode demo (`BELA_REPO_DRIVER=demo`), tool `fixture`, delivery `sandbox`, data `.data/` (commit app `214a343`).

| Perintah | Output ringkas saat itu |
|---|---|
| `smoke.mjs` standard / askback | 15/15 PASS keduanya; timer server 179 ms (standard) / 2147 ms (askback) |
| `tests/qa-api-scenarios.mjs` | 6/6 PASS (F1 fallback 0,70 docs 3; F2 3 pertanyaan awal ≤3; F3a/F3b duplikat & multi-bukti; KTP blur; E03 415/413) |
| Multi-rekening via override sementara | 2 rekening (BCA + BRI) → 5 dokumen DRAF |
| `tests/qa-fixture-cases.mjs` server lokal baru tanpa override | **7/7 PASS** case-04..10 (case-05 5 dokumen; case-06 konflik; case-07 tidak terbaca; case-08 tanggal relatif; case-09 ewallet; case-10 field wajib kosong) — commit main `e25ba57` |
| `npx tsx --test src/lib/ui/*.test.ts` | 42/42 pass saat itu (suite terkini 46/46) |
| `node --test tests/qa-static.test.mjs` | 4/4 pass |
| `npm test` | 133 pass / 0 fail saat itu (suite terkini **141/141** per 20 Des 2026) |

## Putaran publik 20 Des 2026

URL: **https://web-production-25e004d4.up.railway.app** (Railway, HTTPS, Postgres + volume `/data`, mode fixture/sandbox, tanpa login; health 200 `version=0.1.0`). Bukti JSON di `docs/qa-evidence/public/` (file lama berlabel `superseded/`).

| Perintah | Hasil |
|---|---|
| `node scripts/smoke.mjs --base-url https://web-production-25e004d4.up.railway.app --report docs/qa-evidence/public/smoke-standard.json` | **15/15 PASS**; durasi 12.778 ms; timer server 2.149 ms / client 3.877 ms; guard 409/403; koreksi; Setujui 3 FINAL; revoke→approve ulang; terkirim; PDF SHA-256 cocok |
| `node scripts/smoke.mjs --base-url ... --scenario askback --fixture fixtures/screenshots/sintetis-02-bukti-kurang.png --report docs/qa-evidence/public/smoke-askback.json` | **15/15 PASS**; durasi 14.922 ms; timer server 4.355 ms / client 6.042 ms; 3 pertanyaan/3 putaran jawaban |
| `node tests/qa-api-scenarios.mjs --base-url ... --report docs/qa-evidence/public/api-scenarios-final.json` | **6/6 PASS** (F1 timer 703 ms, F2, F3a/F3b, KTP SVG blur, E03 415/413) |
| `node tests/qa-fixture-cases.mjs --base-url ... --report docs/qa-evidence/public/fixture-cases-final.json` | **7/7 PASS** case-04..10 termasuk **case-08 strict PASS** (strict; `BELA_REFERENCE_DATE=2026-12-19` aktif di Railway) |
| Verifikasi ulang case-08 fresh (20 Des 2026 18:00 UTC) | **1/1 PASS** (`fixture-case08-fresh-2026-12-20.json`) → F-QA-06 ditutup |
| `curl https://web-production-25e004d4.up.railway.app/` | HTTP 200, 7616 byte, tanpa login; halaman awal memuat BELA/Ruang insiden |
| `node --test tests/qa-static.test.mjs` / `npx tsx --test src/lib/ui/*.test.ts` | 4/4 pass / 46/46 pass |
| `git grep` secret tracked | 0 pola private key/API key; `.env.example` placeholder |

**Status G2 resmi:** **LULUS** — 10/10 kriteria `SPEC.md` §14 di deployment publik tanpa login (lihat `docs/G2-ACCEPTANCE.md`). Catatan non-blocking yang tersisa: F-QA-05 (E02/E08/E12 end-to-end) dan video demo perlu rekaman ulang.

## Putaran visual browser 20 Des 2026 (Playwright + Chromium headless)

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

**Status:** cek visual browser **LULUS**; F-QA-02 ditutup. Isi inbox/outbox email demo belum dibuka manual (hanya messageId/audit).

## Temuan

| ID | Area | Temuan | Dampak | Pemilik | Status |
|---|---|---|---|---|---|
| Q1 | Backend/Frontend | API + UI Sprint 1 belum tersedia saat laporan awal | Dulu memblokir semua uji | Backend, Frontend | **Ditutup** — app tersedia & lulus smoke 15/15 |
| Q2 | Backend | Bentuk request/response API §7 belum dirinci di docs | Penyesuaian smoke | Backend | **Ditutup** — terverifikasi dari implementasi |
| F-QA-01 | BELA AI + Backend | Fixture `case-04..10` dulu `file: null`; upload default hanya memetakan basename | Kasus multi-rekening/konflik/ewallet tidak bisa didemokan default | BELA AI + Backend | **Ditutup** — 7/7 PASS lewat upload default (lokal & publik, `fixture-cases-final.json`); `fixtureHint` tidak lagi diperlukan |
| F-QA-02 | QA/Frontend | Cek visual browser belum dijalankan | Bukti UI visual minim | Frontend/QA | **Ditutup** — Playwright Chromium publik; bukti `docs/qa-evidence/visual/` |
| F-QA-03 | Backend/owner | URL deployment publik belum tersedia | G2 resmi belum bisa lulus | Backend/owner | **Ditutup** — URL publik Railway live dan lulus G2 10/10 (20 Des 2026); uptime dipantau sampai 19 Jan 2027 |
| F-QA-04 | Backend/Frontend | Backend menerima `text/plain`/`text/uri-list` (tautan), picker UI hanya JPG/PNG/WEBP/PDF | Ketidakselarasan kecil | Backend/Frontend | **Ditutup** — disengaja (SPEC langkah 1 mencakup tautan); tautan belum wajib di UI G2 |
| F-QA-05 | QA/Backend | Kasus tepi E02 (tool eksternal gagal/timeout via API), E08 (SMTP gagal → status tetap `disetujui` + retry), E12 (slow external) belum diuji end-to-end | Jalur gagal baru tercakup unit test | Backend/QA | **Terbuka** — dijadwalkan sebelum final |
| F-QA-06 | Backend/owner (Railway env) | URL publik belum menyetel `BELA_REFERENCE_DATE=2026-12-19`; case-08 strict gagal karena ekspektasi tanggal tetap | Tidak memblokir G2; konsistensi bukti | Backend/owner | **DITUTUP 20 Des 2026** — env aktif; `fixture-cases-final.json` 7/7 PASS (case-08 strict PASS); fresh case-08 PASS `fixture-case08-fresh-2026-12-20.json` |
| **F-QA-07** | QA/video | Rekaman `docs/assets/BELA-demo-720p.mp4` (110 dtk, 4 file lama) ±12 detik terakhir menampilkan halaman "Laporan tidak ditemukan atau tautan sudah kedaluwarsa"; klik Setujui/Kirim belum terlihat | Video deliverable belum lengkap; risiko klaim menyesatkan | QA/pemilik (operator rekam) | **Terbuka** — skrip revisi + dry-run siap; rekaman ulang sebelum submit; dokumen sudah dikoreksi jujur |

## Bukti per kriteria G2

Lihat `docs/G2-ACCEPTANCE.md` (10/10 kriteria LULUS) dan `docs/TEST-PLAN.md` (T01–T10 + F1–F3). Ringkasan 0 dokumen keluar tanpa Setujui dan KTP diblur ada di `docs/G2-ACCEPTANCE.md` §Putaran publik.

**Catatan retensi & keamanan (jujur, 20 Des 2026):**
- Retensi 24 jam: hapus lazy saat `GET` insiden kedaluwarsa + `npm run worker` tersedia; worker belum dijadwalkan oleh start command/deploy saat ini dan pembersihan `outbox_messages`/`tool_cache` sedang diperbaiki Backend (L04-02/J-06). Jangan mengklaim penghapusan otomatis terjamin untuk insiden yang tidak pernah diakses sampai perbaikan terverifikasi.
- Enkripsi: TLS in-transit + penyimpanan lokal privat di volume dengan akses route ber-sesi; **tidak ada enkripsi at-rest aplikasi** (lihat `docs/MEMO-ADDENDUM.md` §5).
- Jejak audit: ikut terhapus bersama insiden; payload audit/toolCalls masih dapat memuat PII sampai perbaikan L04-04.

## Rencana berikutnya

1. Jalankan **10 putaran penuh T01–T10** di URL publik sebelum 4 Jan 2027 dan isi log `docs/FINAL-DEMO-RUNBOOK.md` §5 (jangan klaim sebelum dijalankan).
2. Rekam ulang video demo memakai skrip revisi (`docs/VIDEO-SCRIPT.md`; 2 file case-03 chat+transfer) dan verifikasi tidak ada halaman error; perbarui `README.md`/`DELIVERABLES.md` setelah file final ada.
3. Uji end-to-end E02/E08/E12 (F-QA-05); buka isi inbox/outbox demo bila akses tersedia.
4. Pantau `/api/health` berkala sampai 19 Jan 2027 dan catat bukti uptime.
5. Setelah perbaikan Backend Wave 1/2 (retensi/outbox/PII audit/magic bytes/headers), jalankan ulang tes dan perbarui angka + status di dokumen QA.
