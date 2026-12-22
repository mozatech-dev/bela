# Checklist 6 Deliverable Resmi BELA

Tenggat submit: **6 Jan 2027, 23:59 WIB** (target unggah 5 Jan, submit sebelum 6 Jan 15.00 WIB). Deployment publik wajib hidup sampai **19 Jan 2027**. Status per **21 Des 2026 (finalisasi Sprint 2/3 + remediasi audit Wave 1/2/2A/2B/Frontend + video final + fix mirror Postgres, main `47a5c64` (21 Des 2026) memindahkan landing ke `/` dan ruang insiden ke `/ruang-insiden`; live deploy `da91388f…` SUCCESS, CI `50887029529` success)**: deployment publik **LIVE dan lulus QA G2 10/10** (putaran sebelum remediasi; deploy kode pasca-fix `5e9b4295…` SUCCESS dengan health/deep 200 dan `qa-api-scenarios` live 6/6; deploy final `da91388f…` SUCCESS 21 Des 2026, `/api/health?deep=1` 200, rute baru terverifikasi live); poster final PNG+PDF komposit 2 kolom; video final 151 dtk tersedia; sumber proposal & README final diperbarui dengan hasil publik. Repo publik sudah tersedia di https://github.com/mozatech-dev/bela (CI hijau). Yang masih berupa langkah manusia/akun: nama/NIM di README & poster (PDF sudah memuat identitas MTD), tanda tangan surat + deklarasi AI, unggah video ke kanal resmi, uji pindai QR di perangkat, serta pemantauan uptime sampai 19 Jan 2027. Sudah ada di repo: PDF proposal `docs/BELA-Proposal-Teknis.pdf` (9 halaman versi MTD owner 21 Des 2026 dengan identitas tim terisi; salinan sinkron `public/landing/BELA-Proposal-Teknis.pdf`; sha256 `06b8ef9e…f307e5`, 233.105 B), `README.md` final, `LICENSE` MIT, video demo final `docs/assets/BELA-demo-720p.mp4` (151,367 dtk / 2:31, satu take, 1280×720, 30 fps, H.264 yuv420p, faststart, 5.159.459 B, tanpa audio dengan takarir Indonesia terbakar; identik dengan `public/landing/bela-demo-720p.mp4`; **F-QA-07 ditutup 21 Des 2026**: alur lengkap termasuk Setujui/Kirim/terkirim, tanpa halaman error; direkam dari server lokal mode demo/fixture/sandbox build main yang sama, URL publik tampil di penutup), poster final PNG+PDF dengan QR terdekode ke URL publik (matriks QR 41×41 ECC Q terverifikasi piksel; metadata PDF final). Status 21 Des 2026 (main `47a5c64`): suite tes **226/226** lulus, uji regresi sintetis, bukan klaim bebas bug/100%; ekstraksi 44/44, UI 79/79, statis 4/4; typecheck/build bersih, lint 0 error/3 warning (`no-img-element` di komponen landing); F-QA-06 ditutup dengan bukti fresh case-08 strict PASS.

Catatan Sprint 1 (19 Des 2026): repo lokal sudah punya scaffold Sprint 0 + CI workflow, tetapi repo publik/remote belum dikonfigurasi; API/UI Sprint 1 belum tersedia sehingga status deliverable di bawah belum berubah dari Sprint 0. Bukti QA: `docs/G2-ACCEPTANCE.md`, `scripts/smoke.mjs`, `tests/qa-static.test.mjs`, `docs/QA-STATUS.md`.

Catatan Sprint 2 (19 Des 2026): draf konten versi pertama tersedia, `docs/PROPOSAL.md` (siap diekspor PDF ≤10 halaman; sudah memuat hasil evaluasi ekstraksi 10 kasus + batas klaim mock vs live), `docs/README-FINAL-DRAFT.md` (9 bagian, sudah memuat bagian ekstraksi & evaluasi + hasil 10 kasus, belum disalin ke `README.md`), `docs/VIDEO-SCRIPT.md` (skrip 160–175 dtk satu take), `docs/ORIGINALITY-AI.md` (template surat + deklarasi AI). Laporan evaluasi BELA AI tersedia: `docs/EVALUATION-REPORT.md` (10/10 kasus sintetis, 123 pemeriksaan field: 107 benar / 0 salah / 16 kosong sesuai; `mock_vision`, provider live belum diuji ke produksi, bukan klaim akurasi lapangan). Belum ada PDF, video, poster final, repo publik, deployment live, atau tanda tangan.

Catatan QA Sprint 1 lokal (19 Des 2026, app commit `214a343`, `http://127.0.0.1:3499`): **smoke standard 15/15 PASS, smoke askback 15/15 PASS, skenario API F1/F2/F3+KTP+E03 6/6 PASS, 10/10 kriteria G2 LULUS pada API lokal**, unit/tes UI 42/42, suite repo 133/133, klaim terlarang & secret statis lulus, 0 dokumen keluar tanpa Setujui. F-QA-01 **ditutup**: fixture `case-04..10` kini punya 13 PNG sintetis + `file` unik dan lulus 7/7 lewat upload default tanpa override (termasuk multi-rekening 2 akun → 5 dokumen DRAF).

Catatan QA putaran publik (20 Des 2026, `https://web-production-25e004d4.up.railway.app`): **G2 resmi LULUS, 10/10 kriteria di deployment publik tanpa login**: smoke standard 15/15 (timer server 2.149 ms), askback 15/15 (4.355 ms), skenario API F1/F2/F3+KTP+E03 6/6 (`api-scenarios-final.json`), fixture `case-04..10` **7/7 PASS** (`fixture-cases-final.json`, termasuk **case-08 strict PASS**; **F-QA-06 ditutup 20 Des 2026** dengan `fixture-case08-fresh-2026-12-20.json`), static 4/4, UI tests 46/46 saat itu (terkini 76/76), 0 secret tracked, halaman publik HTTP 200 tanpa login. **Visual browser (Playwright Chromium headless) LULUS 20 Des 2026**: start mobile 390×844, review desktop 1440/mobile tanpa overflow, KTP blur terlihat tanpa kontrol tajam, dialog Setujui + layar disetujui (belum terkirim), dialog Kirim → layar terkirim, 0 console error; bukti `docs/qa-evidence/visual/`. **Cakupan 10/10 kriteria T01–T10 terverifikasi via smoke/API/UI/visual; 10 putaran penuh T01–T10 belum dijalankan (dijadwalkan sebelum 4 Jan 2027; log di `docs/FINAL-DEMO-RUNBOOK.md`).** Uptime sampai 19 Jan 2027 masih perlu dipantau berkala. Bukti: `docs/QA-STATUS.md`, `docs/G2-ACCEPTANCE.md`, `docs/TEST-PLAN.md`.

## Status bukti Sprint 2

| Deliverable | File nyata yang ada | Belum ada / blocker |
|---|---|---|
| 1. Proposal teknis | `docs/PROPOSAL.md` (draf markdown) + **PDF final `docs/BELA-Proposal-Teknis.pdf` versi MTD owner 9 halaman (≤10), 21 Des 2026**: identitas tim terisi (MozaTech-Dev (MTD): Jasson 4342611015, Shalahuddin Al-Ayyubi/Awang 4332311020, Zhafran An-Nawawi 4342611001, Ammar 4342611026); link deployment root `https://web-production-25e004d4.up.railway.app` (kini landing), rute demo `/ruang-insiden` di README & landing; sha256 `06b8ef9e09df2f0c0ef3e16b9ff4abf2d88a32c36e65b3e76c55fdbf1af307e5` (233.105 B), salinan `public/landing/BELA-Proposal-Teknis.pdf` identik | Nama/NIM di README & poster masih identitas sementara; tanggal/kota & tanda tangan surat owner-bound (J-02/J-03 sisa) |
| 2. Poster 4:5 + QR | **Final PNG+PDF ada:** `poster/bela-poster-4x5.png` (1080×1350), `poster/bela-poster-4x5.pdf`; identitas `Tim BELA · Tech League 2026` (dapat diganti pemilik); komposit layar review 2 kolom (Gerbang 1/2 + tombol Setujui, tanpa baris field terpotong; J-08/J-19 sudah diperbaiki); QR 41×41 ECC Q terdekode ke `https://web-production-25e004d4.up.railway.app` & terverifikasi piksel; metadata PDF final; lihat `poster/README.md` | Uji pindai QR di perangkat iOS/Android belum dilakukan |
| 3. Repo publik + README | `README.md` final 9 bagian (URL publik, atribusi GASA/IASC, hasil QA publik, lisensi MIT, atribusi AI, data tim) + `LICENSE` MIT + `docs/README-FINAL-DRAFT.md` (arsip superseded); CI workflow ada; suite **226/226 lulus** (21 Des 2026, main `47a5c64`; sebelumnya 223/223 di main `a979175`; uji regresi sintetis, bukan klaim bebas bug/100%) | Repo publik https://github.com/mozatech-dev/bela; CI remote hijau (`50887029529`, 21 Des 2026); sisa: nama/NIM di README & poster (PDF sudah MTD) |
| 4. Deployment publik | **LIVE 20 Des 2026:** Landing: https://web-production-25e004d4.up.railway.app/ · Demo aplikasi: https://web-production-25e004d4.up.railway.app/ruang-insiden (Railway, Postgres + `/data`, tanpa login; health 200, readiness `?deep=1` 200 `db/storage ok`; alias `/landing` → `/` dan `/demo` → `/ruang-insiden` **live dan terverifikasi 21 Des 2026** (deploy `da91388f…` SUCCESS, CI `50887029529` success)); lulus QA G2 **10/10** di URL publik (putaran sebelum remediasi), smoke 15/15 ×2, skenario 6/6, visual browser lulus; F-QA-06 ditutup (env `BELA_REFERENCE_DATE=2026-12-19`, case-08 strict lulus). Pasca-merge `main` `2d40b79`: Vibe coder melaporkan deployment SUCCESS + smoke standard live 15/15; deploy kode pasca-fix `5e9b4295…` SUCCESS: `qa-api-scenarios` live 6/6 PASS, `/api/health?deep=1` 200; QA read-only 20 Des 2026 health/deep/root 200 | Cek uptime berkala sampai 19 Jan 2027; verifikasi ulang QA publik pasca-remediasi (smoke askback/API/fixture/visual); buka isi inbox demo manual |
| 5. Video demo | **Final tersedia (F-QA-07 ditutup 21 Des 2026):** `docs/assets/BELA-demo-720p.mp4` (151,367 dtk / 2:31, satu take, 1280×720, 30 fps, H.264 yuv420p, faststart, 5.159.459 B, tanpa audio + takarir Indonesia terbakar 29 caption; identik dengan `public/landing/bela-demo-720p.mp4`; sha256 `82068366…f16e4`) memperlihatkan alur lengkap sampai Setujui → Kirim → terkirim tanpa halaman error. Direkam dari server lokal mode demo/fixture/sandbox (build main sama), URL publik tampil di penutup; bukti `docs/qa-evidence/video/report.json` + 31 frame | Unggah video final ke kanal resmi (owner-bound); verifikasi akhir setelah deploy dokumen |
| 6. Surat orisinalitas + AI | `docs/ORIGINALITY-AI.md` (template surat orisinalitas + deklarasi AI) | Isi nama/NIM/ketua, daftar alat AI faktual, tanda tangan semua anggota, tanggal sebelum tenggat, unggah ke kanal resmi |
| Laporan evaluasi ekstraksi (pendukung G3) | `docs/EVALUATION-REPORT.md`, `fixtures/cases/**` | Provider live belum diuji ke layanan produksi; hasil adalah uji regresi sintetis (mock vision), bukan akurasi lapangan |

## Ringkasan

| # | Deliverable | Kriteria lulus | Pemilik | Tenggat internal | Status awal |
|---|---|---|---|---|---|
| 1 | Proposal teknis | PDF, **maks. 10 halaman**; masalah + angka bersumber, solusi 6 langkah/2 gerbang, arsitektur, metrik < 5 menit, batas & etika, tim | D (QA) dengan review Vibe coder & A/B/C | G3 · 2 Jan (versi 1) | **PDF final 9 halaman versi MTD ada** (`docs/BELA-Proposal-Teknis.pdf`, sha256 `06b8ef9e…f307e5`, identitas tim terisi); sisa: tanggal/kota & tanda tangan surat |
| 2 | Poster 4:5 + QR | **1080×1350** (rasio 4:5), QR mengarah ke deployment publik dan sudah dipindai, pesan utama jelas, tanpa klaim terlarang | B (Frontend/Desain), review Vibe coder & QA | G3 · 2 Jan (versi 1) | **Final PNG+PDF ada** (`poster/bela-poster-4x5.png` 1080×1350, `.pdf`); komposit 2 kolom + QR 41×41 ECC Q terverifikasi piksel (J-08/J-19 fixed); identitas `Tim BELA · Tech League 2026`; tinggal uji pindai perangkat |
| 3 | Repo publik + README | Repo bisa diakses publik; README **9 bagian wajib**; CI lulus; fixture sintetis berlabel; tanpa secret/data pribadi asli | A (Backend) + D (README) + Vibe coder | G1 · 21 Des (repo + CI), G3 · 2 Jan (README lengkap) | `README.md` final + `LICENSE` MIT ada; repo publik https://github.com/mozatech-dev/bela + CI hijau (`50887029529`); suite 226/226 (uji regresi sintetis); sisa nama/NIM di README/poster |
| 4 | Deployment publik tanpa login | URL publik bisa dibuka tanpa akun; alur inti jalan; hidup sampai **19 Jan 2027**; dicek berkala | A (Backend), cek oleh QA | G2 · 28 Des (end-to-end) | **LIVE** https://web-production-25e004d4.up.railway.app/ (landing) + `/ruang-insiden` (demo aplikasi), 20 Des 2026; rute baru **live dan terverifikasi 21 Des 2026** (deploy `da91388f…` SUCCESS, CI `50887029529` success); QA G2 10/10 di URL publik lulus (putaran sebelum remediasi); deployment pasca-remediasi health/deep 200; uptime sampai 19 Jan dipantau |
| 5 | Video demo | **90–180 detik**, **satu take**, resolusi **720p+**, memperlihatkan unggah → 6 langkah → 2 gerbang → 3 dokumen; tanpa klaim terlarang | D (QA) + operator demo | G3 · 2 Jan (draft), G4 · 4 Jan (final) | **Final tersedia (F-QA-07 ditutup 21 Des 2026):** 151,367 dtk, 1280×720, 30 fps, satu take, tanpa audio + takarir Indonesia terbakar; alur lengkap sampai Setujui/Kirim/terkirim; direkam dari server lokal mode demo/fixture/sandbox (build sama); tinggal unggah ke kanal resmi |
| 6 | Surat orisinalitas + deklarasi AI | Dokumen resmi bertanda tangan seluruh anggota; deklarasi penggunaan AI jujur; karya asli; tanggal sebelum tenggat | D (QA) + semua anggota | G3 · 2 Jan (draft), unggah 5 Jan | Template siap (`docs/ORIGINALITY-AI.md`); menunggu nama/NIM, daftar alat AI faktual & tanda tangan |

## 1. Proposal teknis (PDF, ≤ 10 halaman)

- [ ] Format PDF, jumlah halaman ≤ 10 (dihitung termasuk lampiran).
- [ ] Judul, ringkasan solusi, dan nama tim.
- [ ] Masalah dengan angka dan atribusi benar: Rp104,3 T & 112% (GASA State of Scams in Indonesia 2026); 80% lapor >12 jam (IASC/OJK via Kontan 17 Nov 2026); 3% korban lapor otoritas & 12% pelapor terima uang kembali (GASA 2026); jendela emas 30–60 menit (Kepala Sekretariat Satgas PASTI OJK via Kontan 17 Nov 2026); 135 ribu laporan/Rp1,39 T (IASC per 31 Okt 2026 via Radar Banyumas 14 Des 2026).
- [ ] Solusi: 3 fitur utama, 6 langkah agen, 2 gerbang manusia, 4 status insiden.
- [ ] Arsitektur & stack: Next.js, orkestrator agen (`runAgent` sinkron), Postgres/demo repo, penyimpanan lokal privat volume, **7 tool** (`vision.extract`, `rdap.lookup`, `webrisk.lookup`, `laporan.search`, `pdf.render`, `smtp.send`, `calendar.schedule`) + parser deterministik, jejak audit per insiden.
- [ ] Metrik: dari rata-rata 12 jam → target < 5 menit; definisi selesai (3 dokumen siap, 0 kirim tanpa Setujui, 10/10 latihan, cakupan T01–T10 terverifikasi via smoke/API/UI; 10 putaran penuh dijadwalkan sebelum 4 Jan, hidup sampai 19 Jan).
- [ ] Batas produk & etika: draft untuk diperiksa, user yang mengirim, bukan pengganti kuasa hukum, data sintetis, daftar yang sengaja tidak dibangun.
- [ ] Tim & pembagian peran.
- [ ] Audit klaim: tidak ada kalimat terlarang.

## 2. Poster 4:5 + QR (1080×1350)

- [ ] Ukuran tepat 1080×1350 piksel, rasio 4:5.
- [ ] Pesan utama terbaca dalam 3 detik: masalah + solusi ("Satu ruang insiden. Enam langkah agen. Satu tombol manusia.").
- [ ] QR terlihat dan terbukti mengarah ke URL deployment publik (diuji dengan ponsel).
- [ ] Tidak ada login yang diperlukan setelah QR dipindai.
- [ ] Tidak ada klaim terlarang; satu baris draft disclaimer.
- [ ] Kualitas ekspor final (tidak buram/terpotong); file sumber tersimpan di repo atau folder deliverable.

## 3. Repo publik + README (9 bagian wajib)

Daftar 9 bagian wajib (disetujui Vibe coder; memo tidak menyebut daftar lain):

- [ ] 1. Ringkasan produk & tautan deployment/video.
- [ ] 2. Masalah (angka bersumber).
- [ ] 3. Solusi & tiga fitur utama.
- [ ] 4. Alur agen 6 langkah, 4 status, dan 2 gerbang manusia.
- [ ] 5. Arsitektur & stack (Next.js, orkestrator, Postgres/demo repo, penyimpanan lokal privat, daftar tool).
- [ ] 6. Struktur repo singkat + cara menjalankan lokal + fixture demo sintetis.
- [ ] 7. Deployment publik tanpa login & status hidup sampai 19 Jan 2027.
- [ ] 8. Metrik, rubrik, QA, dan status latihan (cakupan T01–T10 vs 10 putaran penuh).
- [ ] 9. Batasan, etika, larangan klaim, atribusi AI, lisensi, data sintetis, tim.

Cek repo:
- [ ] Repo publik bisa dibuka tanpa login.
- [ ] CI (build + test) hijau atau bukti status terakhir jelas.
- [ ] Tidak ada secret, kunci, data pribadi asli, atau rekening asli di riwayat.
- [ ] Semua fixture diberi label sintetis.
- [ ] Lisensi/atribusi aset pihak ketiga ada.

## 4. Deployment publik tanpa login (hidup sampai 19 Jan 2027)

- [ ] URL publik HTTPS dapat diakses tanpa akun.
- [ ] Ruang insiden, unggah bukti, review, Setujui, dan 3 dokumen berfungsi end-to-end.
- [ ] Health check tersedia dan dipantau.
- [ ] Tidak ada dokumen terkirim tanpa Setujui.
- [ ] Biaya/kuota/token cukup sampai 19 Jan; ada cadangan bila layanan eksternal gagal.
- [ ] Jadwal cek QA: harian 7–19 Jan; catat tanggal, status, dan bukti.
- [ ] Rencana bila down: dicatat, diperbaiki, dan dilaporkan ke Vibe coder.

## 5. Video demo (90–180 detik, satu take, 720p+)

- [ ] Durasi 90–180 detik (cek file final).
- [ ] Satu take tanpa potongan; resolusi minimal 1280×720, 30 fps.
- [ ] Suara jelas atau subtitle akurat.
- [ ] Menampilkan: unggah bukti sintetis → 6 langkah agen → Gerbang 1 review/koreksi → 3 dokumen siap → Gerbang 2 **Setujui** → 0 dokumen terkirim sebelum Setujui.
- [ ] Waktu unggah → 3 dokumen < 5 menit ditampilkan/disampaikan.
- [ ] Tidak ada klaim terlarang (cek audio dan teks).
- [ ] File video diunggah ke kanal yang diminta dan tersedia untuk ditonton.

## 6. Surat orisinalitas + deklarasi AI

- [ ] Surat orisinalitas: pernyataan karya asli, tidak plagiat, sesuai ketentuan lomba, tanda tangan semua anggota.
- [ ] Deklarasi AI: daftar alat AI yang dipakai, bagian pekerjaan yang dibantu AI, dan pernyataan tanggung jawab manusia.
- [ ] Nama tim, judul proyek, dan tanggal benar.
- [ ] Format dan kanal pengumpulan sesuai ketentuan lomba.
- [ ] Draf siap G3 (2 Jan); tanda tangan lengkap sebelum unggah 5 Jan.

## Checklist final G3 (2 Jan 2027)

Status per 20 Des 2026. Centang hanya bila artefak/bukti nyata sudah ada dan diverifikasi.

### Deliverable
- [x] **Proposal PDF ≤ 10 halaman** final (`docs/BELA-Proposal-Teknis.pdf`, versi MTD owner 9 halaman, 21 Des 2026; identitas tim terisi), *Pemilik: QA + Vibe coder/pemilik*; sisa tanggal/kota & tanda tangan surat (owner-bound)
  - [x] Sumber proposal diperbarui: identitas sementara "Tim BELA · Tech League 2026", URL publik `https://web-production-25e004d4.up.railway.app`, G2 publik 10/10, smoke 15/15, waktu, evaluasi ekstraksi mock vs live
  - [x] PDF final 21 Des 2026: versi MTD owner 9 halaman (≤10) dengan identitas tim terisi, disalin identik ke `docs/BELA-Proposal-Teknis.pdf` + `public/landing/BELA-Proposal-Teknis.pdf`, sha256 `06b8ef9e09df2f0c0ef3e16b9ff4abf2d88a32c36e65b3e76c55fdbf1af307e5` (233.105 B), metadata Title `BELA - Proposal Teknis | MozaTech-Dev (MTD)`; regenerasi 6 halaman worker dibuang saat rebase menjadi main `47a5c64`
- [ ] **Poster 4:5 + QR final**: *Pemilik: Frontend + pemilik* (J-08/J-19 sudah diperbaiki: komposit layar review 2 kolom tanpa baris field terpotong, QR 41×41 ECC Q terverifikasi piksel, metadata PDF final; tinggal uji pindai perangkat & identitas owner)
  - [x] PNG 1080×1350 & PDF ada (`poster/bela-poster-4x5.png`, `poster/bela-poster-4x5.pdf`); QR mengarah ke URL publik; screenshot asli; tanpa klaim terlarang
  - [ ] Identitas tim (`team_identity`) diisi pemilik; regenerate bila berubah
  - [ ] Uji pindai QR di perangkat iOS + Android; simpan bukti tanggal & tangkapan layar halaman yang terbuka
- [ ] **Repo publik + README 9 bagian**: *Pemilik: Backend + QA + Vibe coder*
  - [x] Sumber README final 9 bagian diperbarui (`README.md`: URL publik, hasil QA publik, lisensi MIT, atribusi AI, data tim; `docs/README-FINAL-DRAFT.md` ditandai arsip superseded)
  - [x] Salin `docs/README-FINAL-DRAFT.md` → `README.md` (oleh Vibe coder); tambah file `LICENSE` MIT
  - [ ] Repo publik/remote dapat diakses tanpa login; CI hijau terbukti; secret & data asli 0 di tracked/history; fixture berlabel SINTETIS
- [x] **Deployment publik tanpa login** live di `https://web-production-25e004d4.up.railway.app` (20 Des 2026, Railway/Postgres/`/data`), *Pemilik: Backend/owner; QA memantau*
  - [x] Healthcheck `/api/health` 200; halaman publik HTTP 200 tanpa login
  - [ ] Cek uptime berkala tercatat sampai 19 Jan 2027
- [x] **Video demo final** 151,367 dtk (2:31), satu take, 1280×720 30 fps, H.264 yuv420p, faststart, tanpa audio + takarir Indonesia terbakar, *Pemilik: QA + operator/pemilik*
  - [x] Skrip revisi per detik (`docs/VIDEO-SCRIPT.md`, 2 file case-03, dry-run `scripts/verify-demo-script.mjs` lulus; urutan unggah→ask-back→6 langkah→Gerbang 1→3 dokumen→Setujui→Kirim→terkirim)
  - [x] Berkas final terekam satu take 21 Des 2026 (5.159.459 B, sha256 `82068366…f16e4`, identik `docs/assets/` dan `public/landing/`), alur lengkap tanpa halaman error; bukti `docs/qa-evidence/video/report.json`, 29 caption, 31 frame; direkam dari server lokal mode demo/fixture/sandbox (build main sama) dan URL publik tampil di penutup, **F-QA-07 ditutup**
  - [ ] Unggah video final ke kanal resmi (owner-bound)
- [ ] **Surat orisinalitas + deklarasi AI** bertanda tangan, *Pemilik: pemilik/ketua + semua anggota*
  - [x] Template lengkap siap (`docs/ORIGINALITY-AI.md`)
  - [ ] Nama/NIM/ketua diisi; daftar alat AI faktual; tanda tangan seluruh anggota; tanggal sebelum tenggat; siap unggah
- [x] **Laporan evaluasi 10 kasus** (`docs/EVALUATION-REPORT.md`: 10/10 kasus, 107 benar/0 salah/16 kosong sesuai, `mock_vision`, batas klaim jujur), *Pemilik: BELA AI*

### QA & gerbang
- [x] G2 resmi: 10/10 kriteria `SPEC.md` §14 lulus di URL publik (`docs/G2-ACCEPTANCE.md`, `docs/QA-STATUS.md`)
- [x] Smoke publik standard 15/15, askback 15/15, skenario API F1/F2/F3+KTP+E03 6/6, fixture case-04..10 terverifikasi, visual browser lulus
- [x] 0 dokumen keluar tanpa Setujui; guard approval/hash/revoke lulus; KTP tidak menyimpan byte mentah (pratinjau SVG terblur); mapping status UI 79/79; klaim & secret statis bersih; suite 226/226 (uji regresi sintetis)
- [x] F-QA-06 (`BELA_REFERENCE_DATE=2026-12-19` untuk determinisme fixture `case-08`) **ditutup 20 Des 2026**: `fixture-cases-final.json` 7/7 + `fixture-case08-fresh-2026-12-20.json` fresh PASS
- [ ] Semua deliverable versi pertama di atas ada di kanal/lokasi resmi G3 (2 Jan)

## Checklist final G4 (4 Jan 2027)

Status per 20 Des 2026, **belum dijalankan; isi saat G4**. Gerbang G4 = latihan 10 kali, freeze fitur 4 Jan, semua deliverable final.

### Kunci & latihan
- [ ] **Freeze fitur 4 Jan**: tidak ada fitur baru setelah 4 Jan; hanya perbaikan bug kritis/klaim/teks, *semua + Vibe coder*
- [ ] **10 putaran penuh T01–T10** di URL publik lulus **10/10**; catat durasi tiap putaran (unggah → 3 dokumen siap) & rata-rata/maksimum **< 5 menit**; simpan log/tangkapan layar, *QA*
- [ ] **F1–F3** lulus di URL publik; error state jujur (E02 tool gagal, E08 SMTP gagal → status tetap `disetujui` + retry, E12 slow external) diuji end-to-end, *QA + Backend*
- [ ] **0 dokumen keluar tanpa Setujui** terbukti ulang di putaran final; guard approval/hash/revoke lulus; tidak ada auto-submit, *QA*
- [ ] **Deployment publik** `/api/health` 200, alur inti lulus, tanpa login; F-QA-06 selesai; log uptime tercatat, *Backend + QA*
- [ ] **KTP diblur** & mapping status UI & responsif 390×844 dicek ulang pada versi final, *QA/Frontend*
- [ ] **Klaim terlarang & secret** scan ulang final repo + UI + dokumen + video (0 temuan); data sintetis berlabel, *QA*

### Deliverable final
- [ ] **Proposal PDF final** ≤ 10 halaman, isi konsisten dengan produk yang didemokan (URL, hasil G2, evaluasi, tim); nama/NIM/tanggal final, *QA + Vibe coder*
- [ ] **Poster final** 1080×1350 + QR teruji pindai ke URL publik; identitas tim benar; tanpa klaim terlarang, *Frontend + pemilik*
- [ ] **Repo publik + README final** 9 bagian (URL, hasil 10/10, lisensi MIT + `LICENSE`, atribusi AI, data tim, fixture sintetis, tanpa secret), *Backend + QA + Vibe coder*
- [ ] **Video demo final** 90–180 detik, satu take, 720p+, memperlihatkan unggah → 6 langkah → 2 gerbang → 3 dokumen → Setujui → kirim; tanpa halaman error; tanpa klaim terlarang; diunggah & ditautkan, *QA + pemilik*
- [ ] **Surat orisinalitas + deklarasi AI final** bertanda tangan seluruh anggota, nama/NIM/ketua benar, tanggal sebelum tenggat, *pemilik/ketua + semua*
- [ ] **Unggah 5 Jan** semua berkas final ke kanal resmi; verifikasi berkas dapat dibuka benar
- [ ] **Submit 6 Jan sebelum 15.00 WIB**; simpan konfirmasi submit, hash/commit final, URL, screenshot, log smoke, *Vibe coder + QA*
- [ ] **Keberlanjutan:** deployment publik tetap hidup & dicek sampai **19 Jan 2027**: *Backend + QA*

## Gerbang & tenggat

| Tanggal | Gerbang | Syarat lulus |
|---|---|---|
| 21 Des | G1 | Demo internal 60 detik; spesifikasi & wireframe terkunci; repo + CI; spike screenshot → JSON laporan jalan |
| 28 Des | G2 | End-to-end lulus di deployment publik tanpa login |
| 2 Jan | G3 | Semua 6 deliverable versi pertama ada |
| 4 Jan | G4 | Latihan 10 kali lulus; freeze fitur |
| 5 Jan | Unggah | Semua file final terunggah di kanal resmi |
| 6 Jan · sebelum 15.00 WIB | Submit | Konfirmasi submit tersimpan |
| 19 Jan | Keberlanjutan | Deployment publik masih hidup (target sampai 19 Jan 2027) |

## Status perubahan

| Tanggal | Perubahan | Oleh |
|---|---|---|
| 19 Des 2026 | Checklist awal dibuat dari README & SPRINT-0 | BELA QA |
| 19 Des 2026 | Sprint 1: tambah G2 acceptance, smoke, QA status, update TEST-PLAN & DELIVERABLES | BELA QA |
| 19 Des 2026 | Sprint 2: draf PROPOSAL.md, README-FINAL-DRAFT.md, VIDEO-SCRIPT.md, ORIGINALITY-AI.md; update status DELIVERABLES | BELA QA |
| 19 Des 2026 | Sprint 2: integrasikan hasil docs/EVALUATION-REPORT.md §8 ke PROPOSAL.md & README-FINAL-DRAFT.md (dengan batas mock vs live, tanpa klaim akurasi lapangan); update DELIVERABLES | BELA QA |
| 19 Des 2026 | QA putaran lokal G2: smoke standard/askback 15/15, F1–F3+KTP+E03 6/6, T01–T10 lulus API lokal, mapping UI 42/42, statis 4/4, 0 dokumen keluar; update G2-ACCEPTANCE, QA-STATUS, TEST-PLAN, DELIVERABLES; temuan F-QA-01 | BELA QA |
| 20 Des 2026 | QA putaran publik G2 di URL Railway: smoke standard 15/15, askback 15/15, skenario API 6/6, fixture case-04..10, 10/10 kriteria lulus; update G2-ACCEPTANCE, QA-STATUS, TEST-PLAN, DELIVERABLES; temuan F-QA-06 (env reference date) | BELA QA |
| 20 Des 2026 | QA visual browser publik (Playwright Chromium): start mobile, review desktop/mobile, KTP blur, dialog Setujui, layar disetujui/terkirim, 0 console error, tanpa overflow; F-QA-02 ditutup | BELA QA |
| 20 Des 2026 | Finalisasi Sprint 2/3: PROPOSAL.md & README-FINAL-DRAFT.md diisi URL publik `https://web-production-25e004d4.up.railway.app`, hasil G2 publik, lisensi MIT, atribusi AI, data tim; checklist final G3/G4 ditambahkan; F-QA-06 dicatat sedang diperbaiki Backend | BELA QA |
| 20 Des 2026 | Tindak lanjut audit Wave 1.5: F-QA-06 ditutup dengan bukti fresh case-08; PROPOSAL/PDF 6 hal diekspor ulang bersih + sumber GASA/IASC; README-FINAL-DRAFT diarsipkan; video dicatat F-QA-07 (perlu rekam ulang); 10/10 latihan dirumuskan ulang sebagai cakupan T01–T10; suite 141/141 | BELA QA |
| 20 Des 2026 | Sinkronisasi Wave 3 pasca-remediasi (main `2d40b79`): suite regresi sintetis lulus (ekstraksi 44/44, UI 76/76); poster J-08/J-19 fixed; KTP tanpa byte mentah, retensi in-process, audit redaksi/append-only, follow-up `.ics` ber-sesi (email reminder jujur false), readiness `?deep=1`; video tetap F-QA-07 (status tidak diubah) | BELA QA |
| 21 Des 2026 | Wave 3b: video final 151,367 dtk + takarir Indonesia (F-QA-07 ditutup), suite 223/223, fix mirror Postgres `scopedUuid` + logging detail error Postgres; deploy kode pasca-fix `5e9b4295…` SUCCESS, `qa-api-scenarios` live 6/6 PASS; dokumen disinkronkan | BELA QA |
| 21 Des 2026 | main `47a5c64` (rebase di atas `43afe0f` = backdrop hero kontur teal + proposal MTD 9 hal owner): landing pindah ke `/`, ruang insiden ke `/ruang-insiden`, redirect `/landing` → `/` + `/demo` → `/ruang-insiden`, CTA landing diperbarui, 3 tes regresi rute (suite 226/226); live deploy `da91388f…` SUCCESS + CI `50887029529` success; verifikasi live HTTP + Playwright 6 viewport lulus | Vibe coder/worker |
| 21 Des 2026 | main `9aea563` (di atas `628a91f`): corak artistik + gradien seluruh landing (header sampai footer): `LandingDecor` SVG kontur, gradien seafoam/teal/pasir, pola titik/ledger, watermark langkah, kartu, footer teal gelap + logo tile putih; 226/226 tes; live deploy `f549afc1-1930-454f-8cdd-0d3a9fd754f2` SUCCESS + CI `50904736369` success; Playwright live 6 viewport 0 overflow/0 console error, kontras min 4,87:1; pembersihan sisa penanda konflik docs `628a91f` | Vibe coder/worker |
| 22 Des 2026 | main `bef5075`: restyle `/ruang-insiden` setara landing (font Plus Jakarta Sans lokal, latar gradien + kontur SVG, header logo tile + menu + CTA, kartu berlapis, footer teal gelap, 4 layar error + loading bermerek); 226/226 tes; smoke 15/15 ×2; live deploy `6e02163f-152a-4755-a9a1-115c60b84e7c` SUCCESS + CI `51086575621` success; alur UI sintetis penuh live 20 screenshot/12 check/0 error; landing tidak berubah | Vibe coder/worker |
