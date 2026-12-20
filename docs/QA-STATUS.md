# QA Status — Sprint 1 (G2 · 28 Des 2026)

Pemilik: BELA QA. Diperbarui **20 Des 2026** setelah putaran publik di `https://web-production-25e004d4.up.railway.app` dan putaran lokal 19 Des 2026 (`http://127.0.0.1:3499`, commit app `214a343`). Dokumen ini mencatat temuan, bukti nyata, dan celah; bedakan tegas **teruji** vs **belum**.

## Ringkasan

| Area | Status | Bukti |
|---|---|---|
| Dokumen Sprint 1/2 (G2 acceptance, smoke, skenario API, test plan, deliverables) | Selesai | `docs/G2-ACCEPTANCE.md`, `scripts/smoke.mjs`, `tests/qa-api-scenarios.mjs`, `tests/qa-static.test.mjs`, `docs/TEST-PLAN.md`, `docs/DELIVERABLES.md` |
| Smoke API publik `https://web-production-25e004d4.up.railway.app` (20 Des 2026) | **LULUS 15/15** (standard) dan **15/15** (askback) | `/tmp/bela-qa-evidence/public/smoke-standard.json`, `/tmp/bela-qa-evidence/public/smoke-askback.json` |
| Smoke API lokal (`http://127.0.0.1:3499`, commit app `214a343`) | **LULUS 15/15** (standard) dan **15/15** (askback) | `/tmp/bela-qa-evidence/smoke-standard.json`, `/tmp/bela-qa-evidence/smoke-askback.json` |
| Skenario API F1/F2/F3 + KTP + E03 (publik) | **LULUS 6/6** | `/tmp/bela-qa-evidence/public/api-scenarios.json` |
| Multi-rekening (2 rekening tujuan) | **LULUS lewat upload default (tanpa override) di lokal & publik** | `tests/qa-fixture-cases.mjs` case-05: 2 rekening → 5 dokumen DRAF; `/tmp/bela-qa-evidence/public/fixture-cases.json` |
| 10 latihan alur inti T01–T10 | **LULUS 10/10 di URL publik** (API/smoke + unit/tes UI + visual browser) | `docs/TEST-PLAN.md`; `docs/G2-ACCEPTANCE.md` §Putaran publik & §Putaran visual |
| 3 skenario fixture F1–F3 | F1 LULUS; F2 LULUS; F3 LULUS (duplikat, multi-bukti, multi-rekening default tanpa override) — lokal & publik | `tests/qa-api-scenarios.mjs`, `tests/qa-fixture-cases.mjs`; `/tmp/bela-qa-evidence/public/` |
| Fixture `case-04..10` lewat upload default (F-QA-01) | **LULUS** lokal 7/7; publik case-04–07 + (case-08..10 dengan `QA_ALLOW_CURRENT_DATE=1`) 3/3 — **case-08 strict perlu env `BELA_REFERENCE_DATE` (F-QA-06)** | `tests/qa-fixture-cases.mjs`; `/tmp/bela-qa-evidence/public/fixture-cases*.json` |
| Jalur `fixtureHint`/nama `fixture-<caseId>-<evidenceId>` (branch `sprint1-backend-fixes`, commit `20d0114`) | **Belum diuji** — branch belum di-merge ke main | Dijadwalkan setelah merge oleh Vibe coder; jalur default nama berkas sudah lulus |
| Cek KTP diblur | **LULUS (API + UI statis/unit + visual browser)** | Preview SVG `feGaussianBlur`, `diblur: true`, tidak masuk `laporan.evidence`; tampil di layar review desktop & 390×844 sebagai `img[alt="Pratinjau KTP diblur"]`, tanpa kontrol menampilkan tajam; `tests/qa-static.test.mjs`; unit UI |
| Cek mapping status UI | **LULUS** | `npx tsx --test src/lib/ui/*.test.ts` → 46/46 pass (repo main 20 Des); mapping sesuai |
| Cek visual browser (Playwright Chromium headless, publik) | **LULUS** | Start mobile, review desktop 1440 & mobile 390×844, dialog Setujui desktop/mobile, layar disetujui, dialog Kirim, layar terkirim; tanpa overflow & 0 console error; screenshot `/tmp/bela-qa-visual/` |
| Audit 0 dokumen keluar tanpa Setujui | **LULUS** | Smoke G6: `deliver` HTTP 409, unduhan final HTTP 403, status tetap `menunggu`, audit tanpa `smtp.send`/`delivery.sent` |
| Klaim terlarang | **LULUS (statis)** | `node --test tests/qa-static.test.mjs` 4/4 pass; scan `src` hanya menemukan 3 frasa di `pdf-render.test.ts` sebagai daftar larangan (bukan teks produk) |
| Secret/data asli | **LULUS (statis)** | Tidak ada pola secret di file tracked; `.env.example` hanya placeholder; fixture berlabel SINTETIS |
| Suite repo | **133 pass / 0 fail** (putaran lokal 19 Des; main 20 Des punya tes tambahan) | `npm test` |
| Deployment publik | **LULUS (G2 10/10 di URL publik, 20 Des 2026)**; uptime sampai 19 Jan 2027 dipantau berkala | `https://web-production-25e004d4.up.railway.app`; `/tmp/bela-qa-evidence/public/` |

## Putaran lokal 19 Des 2026

Lingkungan: app lokal `http://127.0.0.1:3499`, mode demo (`BELA_REPO_DRIVER=demo`), tool `fixture`, delivery `sandbox`, data `.data/` (commit app `214a343`). Laporan JSON bukti di `/tmp/bela-qa-evidence/` (di luar repo).

| Perintah | Output ringkas |
|---|---|
| `node scripts/smoke.mjs --base-url http://127.0.0.1:3499 --report /tmp/bela-qa-evidence/smoke-standard.json` | 15/15 PASS; durasi 1641 ms; timer server 179 ms; 3 pertanyaan ask-back terjawab 1 putaran; unggah 4 file; 3 dokumen DRAF; guard deliver 409 & final-download 403; koreksi 750000→751000; Setujui idempoten; revoke→approve ulang; terkirim `demo-…@bela.invalid`; PDF final SHA-256 cocok; status resmi saja |
| `node scripts/smoke.mjs --base-url http://127.0.0.1:3499 --scenario askback --fixture fixtures/screenshots/sintetis-02-bukti-kurang.png --report /tmp/bela-qa-evidence/smoke-askback.json` | 15/15 PASS; durasi 3629 ms; timer server 2147 ms; 3 pertanyaan awal → 3 putaran jawaban → 3 dokumen; alur guard/koreksi/approve/kirim lulus |
| `node tests/qa-api-scenarios.mjs --base-url http://127.0.0.1:3499 --report /tmp/bela-qa-evidence/api-scenarios.json` | 6/6 PASS; F1 docs=3 timer=145 ms conf fallback=0,70; F2 3 pertanyaan awal (≤3) tanpa bankTargets/paymentMethod karangan, 2 putaran jawaban; F3a duplikat upload ke-2 HTTP 200 bukti tetap 1; F3b 3 bukti unik/3 dokumen; KTP preview SVG `feGaussianBlur` `diblur:true` tidak masuk `laporan.evidence`; E03 gif→415, >10MB→413, bukti 0 |
| Multi-rekening: server sementara port 3511 + `BELA_FIXTURE_CASES_DIR=/tmp/bela-qa-fixture-cases` (nama file ditambahkan pada salinan `case-05`), data `/tmp/bela-qa-data` | PASS: 2 rekening tujuan (BCA 5271048392 a.n Budi Santoso; BRI 3170098765 a.n Siti Aminah) → 5 dokumen DRAF: 2 Form IASC (BCA, BRI), 2 surat bank (BCA, BRI), 1 aduan CekRekening; tanpa ask-back |
| `npx tsx --test src/lib/ui/*.test.ts` | 42 pass / 0 fail |
| `npx tsx -e` mapping check | `belum_ada→belum_ada`, `belum_diverifikasi→perlu_dicek`, `terkonfirmasi→terverifikasi`, `dikoreksi→dikoreksi_manusia`, `konflik→konflik`; ambang 0,85→tinggi, 0,84/0,70→sedang, 0,69→rendah; label "Perlu dicek", "Sudah Anda konfirmasi", "Anda koreksi" |
| `node tests/qa-fixture-cases.mjs --base-url http://127.0.0.1:3512 --report /tmp/bela-qa-evidence/fixture-cases.json` (server lokal baru, data `/tmp/bela-qa-data-fixtures`, **tanpa** `BELA_FIXTURE_CASES_DIR`, commit main `e25ba57`) | **7/7 PASS** (case-04..10): case-04 lengkap (3 dokumen, source mutasi), **case-05 multi-rekening 2 akun BCA+BRI → 5 dokumen DRAF (2 Form IASC, 2 surat bank, 1 aduan), tanpa override**, case-06 konflik (lossAmount `konflik`, 1 pertanyaan), case-07 tidak terbaca (extraction `gagal`, bukti gagal, 3 pertanyaan, 0 dokumen), case-08 tanggal relatif (conf ≤0,65, 1 pertanyaan), case-09 ewallet (DANA, 3 dokumen), case-10 field wajib kosong (accountHolder null, 1 pertanyaan) |
| `node --test tests/qa-static.test.mjs` | 4 pass / 0 fail |
| `npm test` | 133 pass / 0 fail |
| `curl http://127.0.0.1:3499/` | HTTP 200, 7616 byte; halaman awal memuat "BELA" dan "Ruang insiden" |
| Scan klaim & secret tracked | 0 klaim terlarang di teks produk (kecuali daftar larangan di file tes); 0 pola secret/private key di repo tracked |

## Putaran publik 20 Des 2026

URL: **https://web-production-25e004d4.up.railway.app** (Railway, HTTPS, Postgres + volume `/data`, mode fixture/sandbox, tanpa login; health 200 `version=0.1.0`). Laporan JSON di `/tmp/bela-qa-evidence/public/`.

| Perintah | Hasil |
|---|---|
| `node scripts/smoke.mjs --base-url https://web-production-25e004d4.up.railway.app --report /tmp/bela-qa-evidence/public/smoke-standard.json` | **15/15 PASS**; durasi 12.778 ms; timer server 2.149 ms / client 3.877 ms; guard 409/403; koreksi; Setujui 3 FINAL; revoke→approve ulang; terkirim; PDF SHA-256 cocok |
| `node scripts/smoke.mjs --base-url https://web-production-25e004d4.up.railway.app --scenario askback --fixture fixtures/screenshots/sintetis-02-bukti-kurang.png --report /tmp/bela-qa-evidence/public/smoke-askback.json` | **15/15 PASS**; durasi 14.922 ms; timer server 4.355 ms / client 6.042 ms; 3 pertanyaan/3 putaran jawaban |
| `node tests/qa-api-scenarios.mjs --base-url https://web-production-25e004d4.up.railway.app --report /tmp/bela-qa-evidence/public/api-scenarios.json` | **6/6 PASS** (F1 timer 722 ms; F2; F3a/F3b; KTP SVG blur; E03 415/413) |
| `node tests/qa-fixture-cases.mjs --base-url https://web-production-25e004d4.up.railway.app` (strict) | case-04, 05, 06, 07 PASS (case-05 5 dokumen DRAF); **case-08 strict FAIL**: occurredAt API `2026-12-19` vs fixture `2026-12-18` karena jam sistem 20 Des dan URL belum set `BELA_REFERENCE_DATE` — bukan kegagalan alur (tanggal relatif "kemarin" dihitung benar) → **F-QA-06** |
| `QA_ALLOW_CURRENT_DATE=1 node tests/qa-fixture-cases.mjs --base-url https://web-production-25e004d4.up.railway.app --cases 08,09,10` | **3/3 PASS** (case-08 perilaku dinamis; case-09 ewallet 3 dokumen; case-10 accountHolder null 1 pertanyaan) |
| `curl https://web-production-25e004d4.up.railway.app/` | HTTP 200, 7616 byte, ~0,41 dtk; halaman awal tanpa login memuat BELA/Ruang insiden |
| `node --test tests/qa-static.test.mjs` / `npx tsx --test src/lib/ui/*.test.ts` | 4/4 pass / 46/46 pass (repo main) |
| `git grep` secret tracked | 0 pola private key/API key; `.env.example` placeholder |

**Status G2 resmi:** **LULUS** — 10/10 kriteria `SPEC.md` §14 di deployment publik tanpa login (lihat `docs/G2-ACCEPTANCE.md` §Putaran publik). Temuan F-QA-06 non-blocking untuk alur inti.

## Putaran visual browser 20 Des 2026 (Playwright + Chromium headless)

URL publik `https://web-production-25e004d4.up.railway.app`. Insiden sintetis `3028d279-3800-4a94-a478-30a136ff9b7f` (2 bukti normal + 1 KTP `kind=ktp`, intake pelapor sintetis, tanpa ask-back, 3 dokumen DRAF). Script di `/tmp/bela-qa-visual/check.cjs`, screenshot + `report.json` di `/tmp/bela-qa-visual/`.

| Pemeriksaan visual | Hasil |
|---|---|
| Halaman awal mobile 390×844 | HTTP/UI normal; H1 "Mulai dari bukti yang Anda punya"; tidak ada overflow horizontal (`scrollWidth=390=innerWidth`); screenshot `start-mobile-390x844.png` |
| Layar review desktop 1440×1000 | H1 "Periksa berkas laporan"; tombol **Setujui** aktif; tidak ada overflow (`scrollWidth=1440=innerWidth`); 0 console error; screenshot `review-desktop-1440.png` |
| Layar review mobile 390×844 | Tidak ada overflow (`scrollWidth=390=innerWidth`); tombol Setujui 358×44 px (≥44 px, terlihat sticky action bar); screenshot `review-mobile-390x844.png` |
| KTP diblur | Section "Bukti identitas (KTP diblur)" terlihat di desktop & mobile; `img[alt="Pratinjau KTP diblur"]` src `/api/incidents/.../evidence/ev_03/preview` mengembalikan SVG `feGaussianBlur`; label "KTP diblur — hanya field yang perlu masuk berkas" tampil; tidak ada tombol/control menampilkan tajam |
| Dialog Setujui mobile | Klik Setujui → `role=dialog` "Setujui berkas ini?", daftar 3 dokumen (Form IASC, Surat Pengaduan Bank, Aduan CekRekening), teks "Belum ada yang dikirim"; klik Batal menutup dialog; screenshot `dialog-setujui-mobile-390x844.png` |
| Dialog Setujui desktop + konfirmasi | Dialog sama di desktop; screenshot `dialog-setujui-desktop-1440.png`; sebelum konfirmasi `pengiriman.status=belum`; setelah konfirmasi layar "Berkas siap. Anda yang menentukan kapan dikirim." tampil, API `status=disetujui`, `pengiriman.status=belum` (tidak auto-kirim); screenshot `approved-desktop-1440.png` |
| Dialog Kirim + layar terkirim | Klik **Kirim ke bank** → dialog "Kirim berkas ke bank?" memuat "Email ke:", Subjek, Lampiran; konfirmasi → API `status=terkirim`, `pengiriman.status=terkirim`, `messageId=demo-6c7f8567-137e-458b-a185-89455014117f@bela.invalid`; screenshot `dialog-kirim-desktop-1440.png`, `sent-desktop-1440.png` |
| Klaim terlarang & console | 0 klaim terlarang pada teks start/review/dialog/approved/sent (dengan pengecualian penyangkalan eksplisit); **0 console error / page error** |

**Status:** cek visual browser **LULUS**; F-QA-02 ditutup. Isi inbox/outbox email demo belum dibuka manual (hanya messageId/audit), tetap dicatat sebagai bukti non-visual.

## Temuan

| ID | Area | Temuan | Dampak | Pemilik | Status |
|---|---|---|---|---|---|
| Q1 | Backend/Frontend | API + UI Sprint 1 belum tersedia saat laporan awal | Dulu memblokir semua uji | Backend, Frontend | **Ditutup** — app lokal tersedia & lulus smoke 15/15 |
| Q2 | Backend | Bentuk request/response API §7 belum dirinci di docs | Penyesuaian smoke | Backend | **Ditutup** — smoke & skenario API berjalan; bentuk terverifikasi dari implementasi |
| F-QA-01 | BELA AI + Backend | Fixture `case-04` s.d. `case-10` di `fixtures/cases/` punya `file: null`, sedangkan upload API hanya memetakan fixture lewat basename `fileName`. Hanya `case-01`–`case-03` yang dapat dipilih lewat upload default | Multi-rekening, konflik, e-wallet, tanggal relatif, bukti tidak terbaca, field wajib kosong tidak dapat didemokan lewat UI/API default | BELA AI (tambah 13 PNG sintetis + `file` unik `case-04..10`, commit `e25ba57`) + Backend (opsional: `fixtureHint` di branch `sprint1/backend-fixes`, belum di-merge) | **Ditutup** — diverifikasi 7/7 case-04..10 lewat upload default di server lokal tanpa `BELA_FIXTURE_CASES_DIR` (lihat §Putaran lokal 19 Des 2026); `fixtureHint` tidak lagi diperlukan untuk jalur default |
| F-QA-02 | QA/Frontend | Cek visual browser (KTP blur tampil di layar review, dialog Setujui, responsif 390×844, aksesibilitas) belum dijalankan | Bukti UI visual masih manual/screenshot di luar QA | Frontend/QA (manual) | **Ditutup** — Playwright Chromium headless di URL publik: review desktop 1440 + mobile 390×844 tanpa overflow, KTP blur terlihat tanpa kontrol tajam, dialog Setujui & Kirim, layar disetujui/terkirim, 0 console error (§Putaran visual) |
| F-QA-03 | Backend/owner | URL deployment publik belum tersedia/remote repo belum dikonfigurasi | G2 resmi (wajib deployment publik tanpa login) belum dapat ditandai lulus | Backend/owner | **Ditutup** — URL publik Railway live dan lulus G2 10/10 (20 Des 2026); uptime dipantau sampai 19 Jan 2027 |
| F-QA-04 | Backend/Frontend | Backend menerima `text/plain` dan `text/uri-list` sebagai bukti (jalur tautan), sedangkan validator berkas frontend hanya menerima JPG/PNG/WEBP/PDF | Ketidakselarasan kecil; unggahan teks lewat UI ditolak lebih dulu | Backend/Frontend | **Ditutup** — Backend konfirmasi disengaja (SPEC langkah 1 mencakup tautan); picker UI tetap JPG/PNG/WEBP/PDF dan tautan belum wajib di UI G2 |
| F-QA-05 | QA/Backend | Kasus tepi E02 (tool eksternal gagal/timeout via API), E08 (SMTP gagal → status tetap `disetujui` lalu retry), E12 (slow external) belum diuji ulang lewat API/UI pada putaran ini | Jalur gagal baru tercakup unit test backend (`npm test`), belum end-to-end | Backend/QA | **Terbuka** — diuji di putaran berikutnya/deployment publik |
| F-QA-06 | Backend/owner (Railway env) | URL publik belum mengeset `BELA_REFERENCE_DATE=2026-12-19`; pada 20 Des, fixture `case-08` ("kemarin") menghasilkan `2026-12-19`, sedangkan `harapan` fixture tetap `2026-12-18` | Uji fixture case-08 strict gagal karena ekspektasi tanggal tetap; perilaku tanggal relatif sendiri benar. Tidak memblokir G2 | Backend/owner | **Sedang diperbaiki Backend** (per 20 Des 2026; non-blocking; set `BELA_REFERENCE_DATE=2026-12-19` di Railway lalu QA verifikasi ulang) |

## Bukti per kriteria G2

Lihat tabel status lengkap di `docs/G2-ACCEPTANCE.md` (10/10 kriteria LULUS lokal) dan `docs/TEST-PLAN.md` (T01–T10 + F1–F3).

**Catatan tanggal deterministik:** fixture `case-08` memakai `referenceDate: 2026-12-19`; bila jam sistem bukan 19 Des 2026 (mis. sudah 20 Des), jalankan server dengan env `BELA_REFERENCE_DATE=2026-12-19` agar "kemarin" tetap → `2026-12-18` (putaran lokal 19 Des kemarin lulus tanpa env karena jam sistem 19 Des).

**Branch perbaikan backend:** `sprint1-backend-fixes` commit `20d0114` (di atas main `00ceb97`) menambah `fixtureHint`/`hint` multipart + konvensi nama `fixture-<caseId>-<evidenceId>.<ext>` / `<caseId>-<evidenceId>.<ext>` / `<caseId>.<ext>` hanya di mode fixture; dedupe memperhitungkan hint; hint tak dikenal → 400; belum di-merge saat catatan ini ditulis — QA akan uji ulang setelah merge.

**0 dokumen keluar tanpa Setujui (audit):**
- Sebelum Setujui: `POST /deliver` → HTTP 409, `GET download?version=final` → HTTP 403, status tetap `menunggu`, audit tidak memuat `smtp.send`/`delivery.sent`.
- Setujui: status `disetujui`, 3 dokumen FINAL, approve kedua HTTP 200 idempoten, tetap belum ada pengiriman.
- Ubah fakta setelah Setujui: status kembali `menunggu`, approval dicabut, deliver ditolak lagi.
- Final PDF setelah kirim: SHA-256 unduhan cocok dengan `sha256` dokumen di state.

**KTP diblur:**
- Upload `kind=ktp`: `bukti[].diblur=true`, `laporan.evidence=[]`, thumbnail `/evidence/ev_01/preview` mengembalikan `image/svg+xml` berisi `feGaussianBlur` dan label "KTP disamarkan (pratinjau terblur)".
- UI: `normalize.ts` memaksa `diblur=true` untuk kind `ktp`; komponen `ReviewScreen`/`EvidencePanel` menampilkan label blur; `tests/qa-static.test.mjs` cek penanganan blur KTP.

**Mapping status UI:** 42 tes UI lulus; mapping & ambang sesuai keputusan G1.

**Klaim & secret:** `tests/qa-static.test.mjs` 4/4 lulus; scan tracked repo tidak menemukan private key/API key; `.env.example` hanya placeholder.

## Rencana berikutnya

1. F-QA-01 sudah ditutup; F-QA-06 (env `BELA_REFERENCE_DATE=2026-12-19` di Railway) disarankan agar fixture `case-08` deterministik.
2. G2 resmi sudah lulus di URL publik 20 Des 2026. Pantau `/api/health` berkala sampai 19 Jan 2027 dan catat bukti uptime.
3. Uji E02/E08/E12 end-to-end (tool/SMTP gagal); buka isi inbox/outbox demo email bila akses tersedia.
4. Jalankan 10 putaran penuh T01–T10 di deployment publik pada G4 (4 Jan) dan catat waktu tiap putaran.
5. *Opsional:* setelah branch `sprint1-backend-fixes` di-merge, uji jalur `fixtureHint`/nama `fixture-<caseId>-<evidenceId>`.
