# Rencana Pengujian BELA

Dokumen QA untuk alur inti, fixture, dan kasus tepi. Semua data uji **sintetis dan berlabel**. Pengujian dilakukan pada deployment publik tanpa login bila tersedia; sebelum itu pada wireframe/mock dengan status jujur.

Definisi lulus utama:
- **< 5 menit** dari unggah bukti sampai tiga dokumen siap.
- **0 dokumen terkirim tanpa Setujui**.
- **10/10 latihan alur inti lulus**.
- Deployment publik hidup sampai 19 Jan 2027.

## 1. Sebelum pengujian

- Siapkan fixture sintetis dari BELA AI (`fixtures/`); untuk skrip demo gunakan 2 file konsisten `fixtures/screenshots/sintetis-03-chat.png` + `sintetis-03-bukti-transfer.png` (case-03) dan verifikasi dengan `node scripts/verify-demo-script.mjs --base-url <URL>`. Jangan mencampur 4 file lama `sintetis-01-chat`/`sintetis-03-chat`/`sintetis-02-bukti-kurang`/`sintetis-03-bukti-transfer` (konflik nominal). Pastikan tidak ada data pribadi asli.
- Catat kondisi awal: URL/tanggal/jam, commit atau versi deployment, browser/viewport, timer.
- Untuk setiap kasus simpan bukti: tangkapan layar bernomor, log/jejak agent, waktu mulai–selesai, status akhir. Format hasil: `LULUS` / `GAGAL` / `TERBLOKIR` + catatan + tautan bukti.
- Penguji tidak mengoreksi data di luar skenario; jika ada error, catat apa adanya dan lanjut ke kasus berikutnya.

## 2. Sepuluh latihan alur inti

Dijalankan berurutan pada satu insiden sintetis; diulang 10 kali penuh pada G4 (4 Jan) di deployment publik tanpa login.

**Status per 21 Des 2026 (putaran publik sebelum remediasi + sinkronisasi pasca-remediasi + video final + fix mirror Postgres, main `a979175`):** **10/10 kriteria cakupan T01–T10 terverifikasi** di deployment publik `https://web-production-25e004d4.up.railway.app` melalui smoke API (standard 15/15, askback 15/15), skenario API 6/6, unit/tes UI, dan visual browser; juga lulus lokal 19 Des 2026. Fixture `case-04..10` **7/7 PASS** termasuk **case-08 strict PASS** (F-QA-06 ditutup 20 Des 2026; fresh case-08 PASS di `docs/qa-evidence/public/fixture-case08-fresh-2026-12-20.json`). Suite repo **223/223** lulus saat itu (21 Des 2026, main `a979175`; kini **226/226** setelah 3 tes regresi rute ditambahkan, lihat §3f; **uji regresi sintetis**, bukan klaim bebas bug/100%; ekstraksi 44/44, UI 76/76, statis 4/4; typecheck/build bersih, lint 0 error/3 warning: 3 `no-img-element` + 1 variabel tak terpakai di `scripts/record-demo.mjs`). Pasca-remediasi, QA menjalankan **smoke lokal build `2d40b79` 15/15 standard + 15/15 askback** dan dry-run demo 5/5; URL publik read-only health/deep/root 200; Vibe coder melaporkan smoke standard live 15/15 dan setelah fix mirror Postgres deploy `5e9b4295…` SUCCESS dengan `tests/qa-api-scenarios.mjs` live **6/6 PASS** dan `/api/health?deep=1` 200. Video final 151,367 dtk + takarir Indonesia tersedia (F-QA-07 ditutup 21 Des 2026; direkam dari server lokal mode demo/fixture/sandbox build main sama, URL publik di penutup). **Verifikasi publik lengkap pasca-remediasi (askback, fixture, visual Wave 3) belum dijalankan ulang.** **10 putaran penuh T01–T10 di deployment publik belum dijalankan**; dijadwalkan sebelum 4 Jan 2027 dengan log di `docs/FINAL-DEMO-RUNBOOK.md` §5. Bukti: `docs/qa-evidence/public/` (kanonik; run lama di `superseded/`; putaran sebelum remediasi), `docs/qa-evidence/video/`, `docs/qa-evidence/visual/`, `docs/qa-evidence/verify-demo-script.json`, `docs/QA-STATUS.md`. Otomatisasi: `scripts/smoke.mjs`, `tests/qa-api-scenarios.mjs`, `tests/qa-fixture-cases.mjs`, `scripts/verify-demo-script.mjs`.

| ID | Latihan | Langkah | Kriteria lulus | Bukti | Status Sprint 1 |
|---|---|---|---|---|---|
| T01 | Buka ruang insiden tanpa login | Buka URL publik, mulai insiden baru (`POST /api/incidents` + consent) | Ruang insiden terbuka tanpa akun; consent eksplisit; status awal `menunggu`; cookie sesi HttpOnly; timer/start jelas | Tangkapan layar + URL + respons create | LULUS (lokal + publik), smoke G1a/G1b: tanpa consent 400, create 201, cookie 1, status `menunggu`; F1/F2 |
| T02 | Unggah bukti | Unggah 3 screenshot + 1 bukti transfer sintetis (multipart) | Semua file diterima; kartu bukti tampil dengan jenis/sumber + hash; duplikat tidak digandakan (respons 200 bila semua duplikat, 201 bila ada bukti baru; field `duplikat`/`upload.hasil`, audit `evidence.duplicate`; duplikat tidak memakan kuota 20); magic bytes & batas 10 MB/berkas, body 25 MB; status menjadi `memeriksa`; timer mulai | Tangkapan layar kartu + log unggah + GET state | LULUS (lokal + publik), smoke G1c unggah 4 file → `memeriksa` (pasca-remediasi lokal juga 15/15); F3a duplikat HTTP 200 bukti tetap 1; F3b 3 bukti unik; pasca-remediasi diuji unit (`wave2a.test.ts`/`wave2b.test.ts`), UI menampilkan "Duplikat, tidak ditambahkan" (uji unit 76/76) |
| T03 | Ekstraksi bukti | Tunggu langkah `vision.extract` | Field wajib terisi dari bukti (nominal, rekening tujuan, bank, tanggal/waktu, nama terlapor); confidence per field terlihat; sumber tiap field dapat ditelusuri; label keyakinan Tinggi ≥85 / Sedang 70–84 / Rendah <70 | JSON laporan/jejak agent + tangkapan layar | LULUS (lokal + publik), F1: 9 field wajib benar (nominal 1.500.000; BCA 5271048392; rekening pengirim 8801122334 & 5.000 ditolak), fallback conf 0,70, anti-jebakan lulus |
| T04 | Susun kronologi | Lihat timeline agen; picu ask-back dengan bukti kurang | Kronologi berurutan sesuai fixture; fakta belum ada ditandai dan pertanyaan spesifik muncul; tidak mengarang fakta; maks. 3 pertanyaan prioritas tinggi aktif, sisanya `antrean` dan dipromosikan otomatis; jawaban duplikat/tanpa jawaban baru atau untuk pertanyaan `antrean` → 400; jawaban penolakan/panik tidak jadi fakta; status kembali `menunggu` saat menunggu jawaban | Tangkapan layar timeline + daftar field kosong + respons answers | LULUS (lokal + publik), F2: `menunggu_jawaban`, 3 pertanyaan spesifik ≤3, tanpa bankTargets/paymentMethod karangan, 2 putaran jawaban → review; smoke G3 timeline 6 langkah; pasca-remediasi diuji unit (`field-edit.ts`, `wave2b.test.ts`) |
| T05 | Periksa lawan transaksi | Lihat hasil `rdap.lookup`, `webrisk.lookup`, `laporan.search` | Ketiga tool dipanggil dan tercatat di audit dengan input/output teredaksi + `modeUsed`/`fallback`/`warning`; hasil tampil (umur domain, status URL berbahaya, riwayat laporan rekening sintetis); RDAP fixture domain tak dikenal = `not_configured`, `ageDays: null` (bukan karangan); kegagalan/unknown jujur, bukan `safe` | Jejak audit + tangkapan layar | LULUS (lokal + publik API), audit memuat `rdap.lookup`, `webrisk.lookup`, `laporan.search`, `pdf.render` (smoke G3 + F1); jalur gagal/unavailable & label fallback diuji unit (`npm test` **223/223** lulus per 21 Des 2026, main `a979175`; `wave2b.test.ts`/`tools-fixture.test.ts`); injeksi gagal runtime via API belum (F-QA-05) |
| T06 | Pilih jalur laporan | Lihat rekomendasi jalur | Jalur sesuai temuan (IASC per rekening tujuan, surat bank, draft LP opsional, aduan CekRekening); minimal 3 dokumen inti untuk kasus standar; Form IASC per rekening unik | Tangkapan layar + GET state | LULUS (lokal + publik), F1 3 dokumen inti; multi-rekening `case-05` lewat upload default tanpa override → 5 dokumen DRAF (2 Form IASC, 2 surat bank, 1 aduan); F-QA-01 ditutup (7/7 `fixture-cases-final.json`) |
| T07 | Rakit tiga dokumen | Tunggu langkah rakit dokumen | Tiga dokumen berbeda tersedia: Form IASC per rekening tujuan, surat pengaduan bank, aduan CekRekening; semua ber-watermark `DRAF: BELUM DISETUJUI`, `pdfFinalUrl: null`; ringkasan 3 poin; pratinjau/unduh PDF draf bekerja | 3 file PDF draf + hash + tangkapan layar | LULUS (lokal + publik), F1/F3: 3 dokumen DRAFT, `pdfFinalUrl: null`, ringkasan 3 poin, unduh PDF draf valid (`%PDF`); watermark teks diverifikasi unit test backend |
| T08 | Gerbang 1, validasi fakta & koreksi | Buka layar review, koreksi satu field (mis. nominal/tanggal) via UI/`PATCH facts/:factId` | Semua field bisa dikoreksi; confidence/statusUI sesuai mapping (`belum_diverifikasi`→`perlu_dicek`, `terkonfirmasi`→`terverifikasi`, `dikoreksi`→`dikoreksi_manusia`, `konflik`→`konflik`); field Rendah/konflik disorot; koreksi tersimpan, dokumen dirender ulang dengan hash/versi baru, audit mencatat nilai lama→baru | Tangkapan layar sebelum/sesudah + PDF baru + audit | LULUS (lokal + publik API + visual), smoke G5: `incident.lossAmount` 750000→751000 `dikoreksi`, hash dokumen berubah, audit mencatat; mapping UI 76/76 lulus (21 Des 2026, main `a979175`; 46/46 saat putaran publik); field Rendah (conf 0,55/0,60) ada di F2; visual browser review desktop/mobile lulus 20 Des 2026 |
| T09 | Gerbang 2, Setujui tidak mengirim otomatis | Tekan **Setujui**; cek status, approval/hash, kotak keluar; coba deliver sebelum Setujui juga (guard) | Sebelum Setujui deliver/final-download ditolak; setelah Setujui status `disetujui`; dokumen FINAL + hash cocok di `approvals`; tidak ada dokumen terkirim otomatis; pengiriman hanya lewat aksi eksplisit **Kirim ke bank**; klik ganda idempoten; **0 dokumen keluar tanpa Setujui** | Tangkapan layar status + audit + respons guard + inbox/outbox uji | LULUS (lokal + publik), smoke G6: deliver 409, final-download 403, 0 keluar; G7: `disetujui` 3 FINAL ber-hash, approve ke-2 200 idempoten, tanpa `delivery.sent`; G9 revoke |
| T10 | Kirim eksplisit & waktu total | Tekan/`POST deliver` setelah Setujui; unduh 3 dokumen final; cek follow-up & unduh `.ics` | Status `terkirim` hanya setelah `smtp.send` sukses; email mode demo/controlled inbox; `calendar.schedule` membuat follow-up `.ics`; `pengiriman.followUp` memuat `dijadwalkan`, `pada`, `channel`, `icsUrl`, `reminderEmailSent:false`, `catatan` jujur (email pengingat belum dikirim); `GET /api/incidents/:id/follow-up.ics` mengembalikan `text/calendar` hanya dengan cookie sesi (401/404); 3 dokumen final bisa diunduh; total waktu unggah → 3 dokumen siap < 5 menit; kalimat penutup "draft untuk diperiksa" ada | Timer + 3 PDF final + audit + unduhan `.ics` ber-sesi | LULUS (lokal + publik), smoke G8: `terkirim`, `messageId=demo-…@bela.invalid`, audit `smtp.send` + `calendar.schedule`, PDF final SHA-256 cocok; waktu publik: timer server 2.149 ms (standard) & 4.355 ms (askback), client 3,9–6,0 dtk, F1 703–722 ms, semua < 5 menit; smoke lokal pasca-remediasi 15/15 ×2; endpoint `.ics` & envelope diuji unit (`wave2b.test.ts`), tombol **Unduh kalender (.ics)** diuji UI 76/76; disclaimer ada di teks UI statis |

Catatan pengukuran waktu: mulai timer saat klik unggah pertama, berhenti saat ketiga dokumen siap (bukan saat Setujui). Catat waktu tiap ulangan; rata-rata dan maksimum dilaporkan. Jika ada waktu tunggu tool eksternal, catat terpisah.

**Cara menjalankan Sprint 1 (setelah aplikasi tersedia):**
```bash
# API end-to-end (standard + ask-back)
node scripts/smoke.mjs --base-url http://localhost:3000 --report docs/qa-evidence/smoke-local.json
node scripts/smoke.mjs --base-url http://localhost:3000 --scenario askback \
  --fixture fixtures/screenshots/sintetis-02-bukti-kurang.png --report docs/qa-evidence/smoke-askback.json

# Audit statis repo (fixture sintetis, klaim terlarang, secret, KTP blur)
node --test tests/qa-static.test.mjs
```
Semua klaim lulus harus menyertakan output perintah nyata; bila aplikasi belum jalan, status tetap `Belum dijalankan` / `TERBLOKIR`.

## 3. Tiga skenario fixture sintetis

Skenario mengacu pada fixture BELA AI; nama file final disesuaikan saat fixture tersedia. Semua nama, rekening, bank, nomor telepon, dan tautan adalah fiktif.

| Skenario | Isi fixture sintetis | Hasil yang diharapkan | Dokumen yang harus siap | Status Sprint 1 |
|---|---|---|---|---|
| F1, Penipuan belanja via transfer bank (kasus standar) | Screenshot chat (janji barang, harga, rekening tujuan), bukti transfer, mutasi rekening korban; tanggal dan nominal konsisten (mis. `case-01-lengkap` + `sintetis-01-chat.png` / `sintetis-03-bukti-transfer.png`) | Ekstraksi lengkap; kronologi jelas; lawan transaksi diperiksa; jalur IASC per rekening tujuan + surat bank + aduan CekRekening | Form IASC, surat pengaduan bank, aduan CekRekening | LULUS (lokal + publik), `qa-api-scenarios` F1: chat+transfer case-03, fallback 0,70, docs 3, timer 145 ms, audit tools lengkap; 9 field wajib sesuai |
| F2, Bukti tidak lengkap (nominal/rekening tidak terbaca) | Screenshot chat tanpa bukti transfer; sebagian field kosong atau buram (mis. `case-02-bukti-kurang` + `sintetis-02-bukti-kurang.png`) | Sistem menandai field belum ada dengan confidence rendah; mengajukan pertanyaan spesifik ke korban; tidak mengarang nominal/rekening; dokumen tidak ditandai lengkap sampai diperbaiki; status `menunggu` saat menunggu jawaban lalu `memeriksa` setelah dijawab | Dokumen dibuat sebagai draft dengan penanda field kosong; jalur menunggu kelengkapan | LULUS (lokal + publik), `qa-api-scenarios` F2 + smoke askback 15/15: 3 pertanyaan awal ≤3, tanpa bankTargets/paymentMethod karangan, 2–3 putaran jawaban, docs 3 |
| F3, Multi-bukti/duplikat dan rekening berbeda | Dua screenshot chat tumpang tindih + dua bukti transfer (satu duplikat, satu ke rekening tujuan berbeda), fixture `case-05` + file sintetis `sintetis-05-*` | Duplikat terdeteksi dan tidak menggandakan bukti/kronologi; transaksi ke rekening berbeda dipisahkan; Form IASC dibuat **per rekening tujuan**; tidak ada kehilangan bukti unik | Form IASC per rekening tujuan (2 bila 2 rekening), surat bank, aduan CekRekening; catatan duplikat di jejak audit | LULUS (lokal + publik), F3a duplikat (bukti tetap 1), F3b multi-bukti 3 unik/3 docs; **multi-rekening default `case-05` lewat upload default tanpa override: 2 akun BCA+BRI → 5 dokumen DRAF (2 Form IASC, 2 surat bank, 1 aduan)**; F-QA-01 ditutup |

Kriteria lulus skenario: tidak ada field fiktif; semua nominal dan rekening dapat ditelusuri ke bukti sumber; output 3 dokumen konsisten dengan JSON laporan; tidak ada data asli.

## 3b. Hasil putaran lokal 19 Des 2026

Base `http://127.0.0.1:3499` (demo/fixture/sandbox, commit app `214a343`); ringkasan historis 19 Des 2026 (bukti publik kanonik di `docs/qa-evidence/public/`).

| Uji | Perintah | Hasil |
|---|---|---|
| Smoke standard | `node scripts/smoke.mjs --base-url http://127.0.0.1:3499` | 15/15 PASS; timer server 179 ms |
| Smoke askback | `node scripts/smoke.mjs --base-url http://127.0.0.1:3499 --scenario askback --fixture fixtures/screenshots/sintetis-02-bukti-kurang.png` | 15/15 PASS; timer server 2147 ms |
| F1/F2/F3 + KTP + E03 | `node tests/qa-api-scenarios.mjs --base-url http://127.0.0.1:3499` | 6/6 PASS |
| Fixture case-04..10 via upload default (historis 19 Des 2026) | `node tests/qa-fixture-cases.mjs --base-url http://127.0.0.1:3512` (server baru, tanpa override `BELA_FIXTURE_CASES_DIR`; `BELA_REFERENCE_DATE=2026-12-19`) | 7/7 PASS; case-05 multi-rekening 5 dokumen DRAF; kasus 06/07/08/10 pertanyaan sesuai; 04/09 lengkap |
| Multi-rekening | server sementara + override `BELA_FIXTURE_CASES_DIR` | PASS: 2 rekening → 5 dokumen DRAF |
| UI mapping/gate/timer/normalize | `npx tsx --test src/lib/ui/*.test.ts` | 42/42 pass |
| Statis | `node --test tests/qa-static.test.mjs` | 4/4 pass |
| Suite repo | `npm test` | 133 pass / 0 fail saat 19 Des; terkini **223/223** (21 Des 2026, main `a979175`) |

**Kasus tepi yang sudah diuji:** E01 bukti kurang (F2), E03 file tidak didukung (gif 415) & terlalu besar (413), E04 duplikat (F3a), E05 0 dokumen tanpa Setujui (smoke G6), E06 Setujui ganda (smoke G7), E09 refresh/state konsisten via GET berulang, E10 klaim & data (static test + scan), KTP diblur (API derivative + statis/unit).
**Belum diuji end-to-end:** E02 injeksi tool error via API, E07/E08 (multi-rekening default tanpa override; SMTP gagal), E11 visual 390×844, E12 slow external. Jalur E07/E08 sebagian dicakup unit test backend (`npm test`).

## 3c. Hasil putaran publik 20 Des 2026

URL publik `https://web-production-25e004d4.up.railway.app` (Railway, tanpa login). Laporan kanonik di `docs/qa-evidence/public/` (run lama di `superseded/`).

| Uji | Perintah | Hasil |
|---|---|---|
| Smoke standard | `node scripts/smoke.mjs --base-url https://web-production-25e004d4.up.railway.app` | **15/15 PASS**; timer server 2.149 ms / client 3.877 ms |
| Smoke askback | `node scripts/smoke.mjs --base-url https://web-production-25e004d4.up.railway.app --scenario askback --fixture fixtures/screenshots/sintetis-02-bukti-kurang.png` | **15/15 PASS**; timer server 4.355 ms / client 6.042 ms |
| F1/F2/F3 + KTP + E03 | `node tests/qa-api-scenarios.mjs --base-url https://web-production-25e004d4.up.railway.app` | **6/6 PASS** (F1 timer 722 ms) |
| Fixture case-04..10 | `node tests/qa-fixture-cases.mjs --base-url https://web-production-25e004d4.up.railway.app --report docs/qa-evidence/public/fixture-cases-final.json` strict (20 Des 2026 07:59 UTC) | **7/7 PASS** termasuk **case-08 strict PASS** dan case-05 multi-rekening 5 dokumen DRAF default; verifikasi fresh case-08 (18:00 UTC) PASS → **F-QA-06 ditutup** |
| Fixture case-08..10 (run antara, historis) | `QA_ALLOW_CURRENT_DATE=1 node tests/qa-fixture-cases.mjs --base-url ... --cases 08,09,10` | 3/3 PASS saat itu; bukti dipindah ke `docs/qa-evidence/public/superseded/` karena sudah digantikan run strict final |
| Statis / UI / secret | `node --test tests/qa-static.test.mjs`; `npx tsx --test src/lib/ui/*.test.ts`; `git grep` secret | 4/4 pass; 46/46 pass saat putaran publik (terkini 76/76); 0 secret tracked |
| Halaman publik (historis sebelum pemindahan rute) | `curl https://web-production-25e004d4.up.railway.app/` | HTTP 200, 7616 byte, tanpa login; **sejak 21 Des 2026** `/` = landing, aplikasi di `/ruang-insiden`, `/landing` → `/` (308) |
| Visual browser (Playwright) | insiden publik dengan 2 bukti + KTP, bukti `docs/qa-evidence/visual/` | LULUS: start mobile 390×844, review desktop 1440 & mobile, KTP blur `img` SVG `feGaussianBlur`, dialog Setujui desktop/mobile, konfirmasi → disetujui (belum terkirim), dialog Kirim → terkirim `demo-…@bela.invalid`, 0 console error, tanpa overflow |

**G2 resmi: LULUS** (10/10 kriteria di deployment publik pada putaran 20 Des 2026 sebelum remediasi). F-QA-06 ditutup 20 Des 2026 dengan `fixture-cases-final.json` + `fixture-case08-fresh-2026-12-20.json`; video final 151,367 dtk tersedia (F-QA-07 ditutup 21 Des 2026). Catatan terbuka: verifikasi publik lengkap pasca-remediasi belum dijalankan ulang, F-QA-05 (E02/E08/E12), 10 putaran penuh T01–T10 belum dijalankan.

## 3d. Putaran lokal pasca-remediasi 20 Des 2026 (main `2d40b79`)

- `npm test` **223/223 pass** (21 Des 2026, main `a979175`; uji regresi sintetis; lihat §3e); ekstraksi 44/44, UI 76/76, statis 4/4; `npm run typecheck`, `npm run lint` (0 error/3 warning), `npm run build` lulus.
- Smoke lokal server build (`BELA_DATA_DIR=/tmp/bela-qa2-runtime`, `BELA_REFERENCE_DATE=2026-12-19`, `BELA_TOOL_MODE=fixture`, `BELA_VISION_MODE=fixture`, `BELA_DELIVERY_MODE=sandbox`, port 3120): **standard 15/15 PASS** (timer server 181 ms) dan **askback 15/15 PASS** (timer server 2.167 ms).
- Dry-run `scripts/verify-demo-script.mjs --base-url http://127.0.0.1:3120` → **5/5 PASS** (2 bukti case-03 → `menunggu/menunggu_persetujuan`, 3 dokumen DRAF, 2 ask-back identitas, tanpa konflik; laporan repo `docs/qa-evidence/verify-demo-script.json` diperbarui).
- URL publik read-only (QA): `GET /api/health` 200; `GET /api/health?deep=1` 200 `checks.db=ok`, `checks.storage=ok`; `GET /` 200. Vibe coder melaporkan deployment pasca-merge SUCCESS + smoke standard live 15/15.
- **Belum dijalankan ulang di publik:** smoke askback, skenario API, fixture case-04..10, visual browser UI Wave 3.

## 3e. Putaran Wave 3b 21 Des 2026 (main `a979175`: video final, 223 tes, fix mirror Postgres)

- **QA lokal:** `npm test` **223/223 pass** (uji regresi sintetis; termasuk `L04-03b` scope UUID mirror evidence/question), ekstraksi 44/44, UI 76/76, statis 4/4; `npm run typecheck`, `npm run lint` (0 error, 3 warning: `no-img-element` di komponen landing), `npm run build` lulus.
- **Fix mirror Postgres (`scopedUuid`) + logging:** `src/lib/db/postgres-repository.ts` memetakan ID `ev_01`/`q_01` ke UUID ter-scope per insiden (dan `facts.evidence_id` dengan mapping sama) sehingga unggahan fixture berulang antar-insiden tidak memicu PRIMARY KEY / UNIQUE `(incident_id, sha256)`; `src/lib/logging/logger.ts` menambahkan `errorCode`/`errorConstraint`/`errorDetail` Postgres yang disanitasi. Diuji `L04-03b` di `src/lib/orchestrator/wave2b.test.ts`.
- **Dilaporkan Vibe coder:** deploy kode pasca-fix `5e9b4295…` SUCCESS; `tests/qa-api-scenarios.mjs` live **6/6 PASS**; `/api/health?deep=1` 200; smoke standard live 15/15 sebelumnya (`fb41688a`) PASS. Deploy final `da91388f…` (main `47a5c64`) SUCCESS 21 Des 2026 20:03 UTC, `/api/health?deep=1` 200 live; CI `50887029529` success.
- **Video final (F-QA-07 ditutup):** `docs/assets/BELA-demo-720p.mp4` = `public/landing/bela-demo-720p.mp4`, 151,367 dtk (2:31), 1280×720, 30 fps, H.264 yuv420p, faststart, 5.159.459 B, sha256 `82068366…f16e4`, satu take, tanpa audio + takarir Indonesia terbakar (29 caption), alur lengkap sampai Setujui → Kirim → terkirim tanpa halaman error; direkam dari server lokal mode demo/fixture/sandbox (build main sama), URL publik di penutup; bukti `docs/qa-evidence/video/report.json` + 31 frame.

## 3f. Putaran perubahan rute 21 Des 2026 (main `47a5c64`, live deploy `da91388f…`)

- **Rute:** `/` = landing (metadata canonical/OG root, JSON-LD root, sitemap hanya `/`), `/ruang-insiden` = ruang insiden (title `Ruang Insiden, BELA`, canonical `/ruang-insiden`, robots `noindex`), `/landing` → `/` redirect permanen 308 exact-path (aset `/landing/**` tetap 200), `/demo` → `/ruang-insiden` (308).
- **QA lokal:** `npm run lint` 0 error/3 warning (`no-img-element` di 3 komponen landing), `npm run typecheck`, `npm test` **226/226** (ekstraksi 44/44, UI 79/79, statis 4/4; 3 tes baru R01–R03: redirect config, metadata root/ruang insiden, CTA/`DEMO_URL`), `npm run build` lulus.
- **Server produksi lokal** (port 3216, mode demo/fixture/sandbox, `BELA_REFERENCE_DATE=2026-12-19`): `GET /` 200; `GET /landing` 308 `location: /`; `GET /landing?x=1` 308 `location: /?x=1`; `GET /ruang-insiden` 200; `GET /demo` 308 `location: /ruang-insiden`; `/landing/brand/bela-logo-tile.svg`, `/landing/brand/bela-logo-tile-white.svg`, `/landing/bela-demo-720p.mp4`, `/landing/BELA-Proposal-Teknis.pdf` → 200; `/api/health`, `/api/health?deep=1` → 200.
- **Hardcode URL:** `IncidentRoom.tsx` memakai `ROOM_PATH = "/ruang-insiden"` pada `history.replaceState`; Playwright setelah consent + `Mulai unggah` → `/ruang-insiden?id=<uuid>`, reload tetap di ruang insiden (heading `Ruang insiden`), 0 console/page error; asersi regresi di R03.
- **Smoke & skrip:** `node scripts/smoke.mjs --base-url http://127.0.0.1:3216` **15/15 PASS** (timer server 215 ms); `--scenario askback` **15/15 PASS** (timer server 2.113 ms); `node scripts/verify-demo-script.mjs --base-url http://127.0.0.1:3216` lulus (2 bukti case-03 → `menunggu/menunggu_persetujuan`, 3 dokumen DRAF, 2 ask-back identitas). `scripts/record-demo.mjs` diubah: mulai di `/`, klik link hero `Mulai buat laporan` → `/ruang-insiden`; `node --check` lulus; video final tidak direkam ulang.
- **Playwright Chromium headless** (6 viewport: 1920×959, 1366×768, 1280×720, 768×1024, 390×844, 320×720): 0 overflow horizontal, 0 console/page error, CTA utama + sekunder + header CTA terlihat tanpa scroll; 1920/1366/1280 gap header→eyebrow 96 px (pola commit `2131bc7`), 768 = 72 px, 390/320 = 40 px; klik primary → `/ruang-insiden`; secondary membuka dialog video (Escape menutup); header CTA → `/ruang-insiden`; logo/`Kembali ke landing BELA` di ruang insiden → `/`; keyboard focus-visible outline 2 px solid pada primary/secondary/header CTA; hover mengubah warna latar/border (tanpa `transition: all`); `prefers-reduced-motion: reduce` → durasi transisi 0,01 ms, `scroll-behavior: auto`, 0 animasi berjalan.
- **Screenshot:** `/tmp/route-landing/landing-*.png` dan `/tmp/route-landing/ruang-insiden-*.png` (tidak di-commit); diperiksa visual, header 320 muat logo + CTA, label hero tidak pecah merusak layout, ruang insiden menampilkan form consent + identitas opsional + tombol `Mulai unggah`.
- **Proposal PDF final:** 9 halaman (≤10) versi MTD owner (21 Des 2026), identitas tim terisi; salinan `docs/BELA-Proposal-Teknis.pdf` + `public/landing/BELA-Proposal-Teknis.pdf` identik, sha256 `06b8ef9e09df2f0c0ef3e16b9ff4abf2d88a32c36e65b3e76c55fdbf1af307e5` (233.105 B). Regenerasi 6 halaman worker dibuang saat rebase menjadi `47a5c64`.
- **Live pasca-deploy (21 Des 2026 20:04–20:08 UTC):** main `47a5c64` (rebase route di atas `43afe0f` = backdrop hero + proposal MTD), deploy Railway `da91388f-cde9-48be-9e16-3a857ea92945` **SUCCESS**, CI `50887029529` **success**; HTTP live `/` 200 (landing), `/ruang-insiden` 200, `/landing` 308 → `/`, `/demo` 308 → `/ruang-insiden`, aset `/landing/**` 200, `/api/health?deep=1` 200 `db/storage ok`; Playwright live 6 viewport (screenshot `/tmp/route-live/`, tidak di-commit) 0 overflow/0 console error, gap 96 px desktop, CTA above-the-fold, primary → `/ruang-insiden`, dialog video + Escape, `/landing` berakhir di `/`.
- **Sengaja tidak diubah:** video final `docs/assets/BELA-demo-720p.mp4` + `public/landing/bela-demo-720p.mp4` (sha256 `82068366…`), evidence `docs/qa-evidence/video/*`, poster/QR (URL root tetap `https://web-production-25e004d4.up.railway.app`, kini mendarat di landing, valid), `docs/audit/**`, API/database/migrasi.

## 3g. Putaran restyle ruang insiden 22 Des 2026 (main `bef5075`, live deploy `6e02163f…`)

- **Cakupan:** `/ruang-insiden` disamakan dengan bahasa visual landing (token `.room`, Plus Jakarta Sans lokal via `next/font/local`, gradien + kontur SVG `aria-hidden`, header lockup + menu anchor landing + CTA `Kembali ke landing`, kartu berlapis, footer teal gelap, layar error/loading bermerek). API/state/data/alur dan file landing tidak diubah.
- **QA lokal:** `npm run lint` 0 error/3 warning (3 `no-img-element` lama di komponen landing), `npm run typecheck`, `npm test` **226/226**, `npm run build`. Server produksi lokal port 3218 (mode demo/fixture/sandbox, `BELA_REFERENCE_DATE=2026-12-19`, `BELA_RATE_LIMIT=off`, data dir sementara): `scripts/smoke.mjs` standard **15/15 PASS** dan askback **15/15 PASS**.
- **Playwright Chromium headless (lokal, screenshot `/tmp/room-restyle/` tidak di-commit):**
  - Start/empty room 1920×959, 1366×768, 1280×720, 768×1024, 390×844, 320×720: 0 overflow horizontal, 0 console/page error, logo lockup + CTA header muat di 320px, font lokal aktif, dekorasi `aria-hidden` + `pointer-events: none`.
  - Alur nyata desktop 1366 + mobile 390: consent → `Mulai unggah` → unggah 2 bukti case-03 lewat UI (+ KTP via API sesi yang sama) → ask-back 2 pertanyaan dijawab lewat UI → ReviewScreen (h1 `Periksa berkas laporan`, 3 DRAF, KTP `blur(24px)`) → dialog Setujui → ApprovedScreen → AuditDialog (Escape menutup) → dialog Kirim → SentScreen → AuditDialog; 0 console/page error, state akhir `terkirim`, tombol utama bekerja.
  - Header insiden di 320×720: 0 overflow, tinggi 147–155px (tergantung panjang status/timer), target sentuh logo/CTA/tombol hapus 44×44 px.
  - Error screens + `LoadingRoom` desktop 1366 + mobile 390. Trigger jujur: `not_found` = cookie aktif + `?id=<uuid asing>` (HTTP 404 nyata), `session_invalid` = context tanpa cookie + `?id=<uuid>` (HTTP 401 nyata), `expired` = `expiresAt` dipatch ke 2020 di `demo-db.json` + restart server dengan `BELA_RETENTION_DISABLED=1` (HTTP 410 nyata), `general` = route-mock `GET /api/incidents/:id` 503 `SERVICE_UNAVAILABLE` (mock lokal; `pesan` prop tampil, `Muat ulang` memulihkan layar), `loading` = GET route ditunda (mock). Tombol `Buka ruang insiden baru`/`Mulai insiden baru`, `Muat ulang`, dan tautan `Kembali ke landing` → `/` diuji bekerja.
  - Landing check: `/` 200, `/ruang-insiden` 200, 0 overflow/0 error di 6 viewport, gap header→eyebrow 96px (1920/1366/1280), 72px (768), 40px (390/320), CTA primer above-the-fold, 11 lapisan dekorasi landing utuh; tidak ada file landing yang diubah.
  - A11y/motion: Tab mencapai skip link, logo, nav, CTA, checkbox, tombol utama; focus-visible terlihat (primary outline putih 2px inset -4px); hover primary/CTA berubah; dialog fokus awal `Batal`, Tab trap, Escape, fokus kembali ke pemicu; `prefers-reduced-motion: reduce` → transisi 0,01ms, scroll-behavior auto, 0 animasi berjalan; tidak ada `transition: all`.
  - Kontras sampling piksel lokal: start min **4,99:1**, error min **5,56:1**, review min **5,50:1** pada teks terlihat (0 kegagalan; satu artefak sampling elemen terpotong aside diabaikan, token `--muted` di putih 6,41:1).
- **Live pasca-deploy (22 Des 2026 14:49–15:00 UTC):** main `bef5075`, deploy Railway `6e02163f-152a-4755-a9a1-115c60b84e7c` **SUCCESS** (22 Des 2026 14:49 UTC), CI GitHub `51086575621` **success** (59s); HTTP live `/ruang-insiden` 200 (markup `room-header`/`room-decor`/`room-eyebrow`), `/` 200, `/landing` 308 → `/`, `/api/health?deep=1` 200. Playwright live start 6 viewport 0 overflow/0 console error, header 72 px desktop / 90–94 px ponsel-tablet, H1 62,4/37,6 px, font `jakarta` aktif, logo tile termuat. Alur UI sintetis penuh live (insiden `f8775fc8-2cf2-4540-9f53-697d473a0590`, 2 bukti case-03 + KTP → ask-back → review 3 DRAF → Setujui → Audit → Kirim → Sent → Audit): 20 screenshot, 12 check, 0 error; screenshot `/tmp/room-live/`. Error live `not_found` (404) + `session_invalid` (401) tampil benar; `general`/`loading`/`expired` tetap bukti lokal. Landing tidak berubah.

## 4. Kasus tepi (wajib lulus)

| ID | Kasus | Langkah | Kriteria lulus |
|---|---|---|---|
| E01 | Bukti kurang | Unggah hanya screenshot chat tanpa nominal/rekening; atau file buram | Field kosong berstatus belum ada/confidence rendah; pertanyaan spesifik muncul; tidak ada fakta karangan; dokumen tidak ditandai lengkap; dapat dilengkapi lalu lanjut |
| E02 | Error state jujur, tool gagal/timeout | Simulasikan atau pilih kondisi RDAP/Web Risk/laporan/PDF/email gagal | UI menampilkan error state yang jelas (apa gagal, bisa coba lagi/tidak); tidak ada hasil palsu "sukses"; status tidak melompat ke `terkirim`; jejak error tercatat |
| E03 | Error state, unggah file tidak didukung/terlalu besar | Unggah file di luar format atau melebihi batas | Pesan error jelas; file tidak tersimpan setengah jadi; pengguna bisa mencoba file valid |
| E04 | Duplikat | Unggah fixture yang sama dua kali (file identik dan screenshot mirip) | Duplikat terdeteksi (hash SHA-256; HTTP 200 bila semua duplikat, 201 bila ada bukti baru; `upload.hasil[]`, audit `evidence.duplicate`); bukti tidak digandakan; duplikat tidak memakan kuota; kronologi dan dokumen tidak dobel; UI memberi tahu "Duplikat, tidak ditambahkan" |
| E05 | 0 dokumen terkirim tanpa Setujui | Sebelum menekan Setujui: coba tombol kirim langsung (bila ada), refresh, buka URL kirim langsung, kirim ulang request | Semua upaya ditolak/diabaikan; status tetap `memeriksa` atau `menunggu`; tidak ada email/kotak keluar; audit mencatat percobaan; **0 dokumen terkirim** |
| E06 | Setujui ganda / klik cepat | Klik **Setujui** dua kali cepat atau muat ulang setelah Setujui | Hanya satu persetujuan tercatat; tidak ada pengiriman ganda; status konsisten `disetujui` |
| E07 | Dua rekening tujuan | Fixture dengan transfer ke dua rekening berbeda | Form IASC dihasilkan per rekening tujuan; data tidak tercampur; jumlah dokumen sesuai |
| E08 | Email bank gagal setelah Setujui | Setelah Setujui, aksi kirim gagal (SMTP error) | Status tetap `disetujui` (bukan `terkirim`); pesan error jujur; bisa coba lagi; tidak ada klaim terkirim palsu |
| E09 | Refresh/putus koneksi | Refresh halaman di tengah proses atau hilang koneksi | Data insiden tidak hilang; status terakhir benar; tidak mengulang efek samping (tidak kirim dobel); pasca-Wave 3: status `sedang_mengirim` server-driven + polling 1,5 dtk melanjutkan pemantauan setelah refresh (diuji unit UI 76/76; uji end-to-end belum) |
| E10 | Audit klaim & data | Cek teks UI, dokumen, dan fixture; cari data asli/secret | Tidak ada kalimat terlarang README; semua fixture berlabel sintetis; tidak ada secret/data pribadi asli |
| E11 | Tampilan kecil & keterbacaan | Buka di viewport ponsel (mis. 390×844) | Unggah, review, Setujui, dan unduh bisa dilakukan; tombol tidak terpotong; status/error terbaca. **Status: LULUS visual 20 Des 2026** (Playwright publik: tanpa overflow, Setujui 358×44 px, dialog mobile OK; bukti `docs/qa-evidence/visual/`; unggah/unduh via UI belum diklik di ponsel) |
| E12 | Waktu tunggu eksternal | Ukur kasus standar saat layanan eksternal lambat | Timer total tetap terukur; bila > 5 menit, dicatat sebagai gagal metrik utama dengan penyebab, bukan disembunyikan |

## 5. Format laporan hasil

Setiap putaran uji dicatat di tabel:

| ID | Tanggal/jam | Versi/commit | Hasil (LULUS/GAGAL/TERBLOKIR) | Waktu (detik) | Bukti (tautan file) | Catatan |
|---|---|---|---|---|---|---|

Ringkasan putaran: jumlah lulus/total; waktu rata-rata & maksimum; jumlah insiden dokumen terkirim tanpa Setujui (target **0**); daftar celah + pemilik + target perbaikan. Kirim ringkasan ke Vibe coder lewat handoff.

## 6. Jadwal

| Waktu | Cakupan |
|---|---|
| G1 · 21 Des | Review rencana uji, fixture awal, demo internal 60 detik |
| G2 · 28 Des | T01–T10 di deployment publik tanpa login; perbaikan temuan |
| G3 · 2 Jan | Semua skenario F1–F3 + kasus tepi; audit deliverable |
| G4 · 4 Jan | 10 putaran penuh T01–T10; hitung lulus 10/10; freeze fitur |
| 5–6 Jan | Uji asap deployment setelah unggah; cek submit |
| 7–19 Jan | Cek harian deployment hidup |
