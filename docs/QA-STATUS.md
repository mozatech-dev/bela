# QA Status — Sprint 1 (G2 · 28 Des 2026)

Pemilik: BELA QA. Diperbarui **19 Des 2026** setelah putaran uji lokal pada app commit `214a343`. Dokumen ini mencatat temuan, bukti nyata, dan celah; bedakan tegas **teruji** vs **belum**.

## Ringkasan

| Area | Status | Bukti |
|---|---|---|
| Dokumen Sprint 1/2 (G2 acceptance, smoke, skenario API, test plan, deliverables) | Selesai | `docs/G2-ACCEPTANCE.md`, `scripts/smoke.mjs`, `tests/qa-api-scenarios.mjs`, `tests/qa-static.test.mjs`, `docs/TEST-PLAN.md`, `docs/DELIVERABLES.md` |
| Smoke API lokal (`http://127.0.0.1:3499`, commit app `214a343`) | **LULUS 15/15** (standard) dan **15/15** (askback) | `/tmp/bela-qa-evidence/smoke-standard.json`, `/tmp/bela-qa-evidence/smoke-askback.json` |
| Skenario API F1/F2/F3 + KTP + E03 | **LULUS 6/6** | `/tmp/bela-qa-evidence/api-scenarios.json` |
| Multi-rekening (2 rekening tujuan) | **LULUS lewat upload default (tanpa override)** | `tests/qa-fixture-cases.mjs` case-05: 2 rekening → 5 dokumen DRAF; `/tmp/bela-qa-evidence/fixture-cases.json` |
| 10 latihan alur inti T01–T10 | **LULUS 10/10 pada API lokal + unit/tes UI yang memungkinkan**; visual browser belum dicek | `docs/TEST-PLAN.md` §Status Sprint 1; `docs/G2-ACCEPTANCE.md` |
| 3 skenario fixture F1–F3 | F1 LULUS; F2 LULUS; F3 LULUS (duplikat, multi-bukti, multi-rekening default tanpa override) | `tests/qa-api-scenarios.mjs`, `tests/qa-fixture-cases.mjs`; `/tmp/bela-qa-evidence/fixture-cases.json` |
| Fixture `case-04..10` lewat upload default (F-QA-01) | **LULUS 7/7** | `node tests/qa-fixture-cases.mjs --base-url http://127.0.0.1:3512` → 7/7 PASS, case-05 5 dokumen DRAF |
| Cek KTP diblur | **LULUS (API derivative + UI statis/unit)**; tampilan browser belum dicek | Preview SVG `feGaussianBlur`, `diblur: true`, tidak masuk `laporan.evidence`; `tests/qa-static.test.mjs`; `src/lib/ui/normalize.test.ts` |
| Cek mapping status UI | **LULUS** | `npx tsx --test src/lib/ui/*.test.ts` → 42/42 pass; output mapping dicek manual |
| Audit 0 dokumen keluar tanpa Setujui | **LULUS** | Smoke G6: `deliver` HTTP 409, unduhan final HTTP 403, status tetap `menunggu`, audit tanpa `smtp.send`/`delivery.sent` |
| Klaim terlarang | **LULUS (statis)** | `node --test tests/qa-static.test.mjs` 4/4 pass; scan `src` hanya menemukan 3 frasa di `pdf-render.test.ts` sebagai daftar larangan (bukan teks produk) |
| Secret/data asli | **LULUS (statis)** | Tidak ada pola secret di file tracked; `.env.example` hanya placeholder; fixture berlabel SINTETIS |
| Suite repo | **133 pass / 0 fail** | `npm test` |
| Deployment publik | **Belum diuji** | URL publik belum tersedia; G2 resmi menunggu smoke kunci publik |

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

## Temuan

| ID | Area | Temuan | Dampak | Pemilik | Status |
|---|---|---|---|---|---|
| Q1 | Backend/Frontend | API + UI Sprint 1 belum tersedia saat laporan awal | Dulu memblokir semua uji | Backend, Frontend | **Ditutup** — app lokal tersedia & lulus smoke 15/15 |
| Q2 | Backend | Bentuk request/response API §7 belum dirinci di docs | Penyesuaian smoke | Backend | **Ditutup** — smoke & skenario API berjalan; bentuk terverifikasi dari implementasi |
| F-QA-01 | BELA AI + Backend | Fixture `case-04` s.d. `case-10` di `fixtures/cases/` punya `file: null`, sedangkan upload API hanya memetakan fixture lewat basename `fileName`. Hanya `case-01`–`case-03` yang dapat dipilih lewat upload default | Multi-rekening, konflik, e-wallet, tanggal relatif, bukti tidak terbaca, field wajib kosong tidak dapat didemokan lewat UI/API default | BELA AI (tambah 13 PNG sintetis + `file` unik `case-04..10`, commit `e25ba57`) + Backend (opsional: `fixtureHint` di branch `sprint1/backend-fixes`, belum di-merge) | **Ditutup** — diverifikasi 7/7 case-04..10 lewat upload default di server lokal tanpa `BELA_FIXTURE_CASES_DIR` (lihat §Putaran lokal 19 Des 2026); `fixtureHint` tidak lagi diperlukan untuk jalur default |
| F-QA-02 | QA/Frontend | Cek visual browser (KTP blur tampil di layar review, dialog Setujui, responsif 390×844, aksesibilitas) belum dijalankan karena tidak ada browser di lingkungan QA ini | Bukti UI visual masih manual/screenshot di luar QA | Frontend/QA (manual) | **Terbuka sebagian** — API derivative KTP + 42 unit tes UI + scan statis sudah lulus |
| F-QA-03 | Backend/owner | URL deployment publik belum tersedia/remote repo belum dikonfigurasi | G2 resmi (wajib deployment publik tanpa login) belum dapat ditandai lulus | Backend/owner | **Terbuka** — menunggu URL Railway |
| F-QA-04 | Backend/Frontend | Backend menerima `text/plain` dan `text/uri-list` sebagai bukti (jalur tautan), sedangkan validator berkas frontend hanya menerima JPG/PNG/WEBP/PDF | Ketidakselarasan kecil; unggahan teks lewat UI ditolak lebih dulu | Backend/Frontend | **Ditutup** — Backend konfirmasi disengaja (SPEC langkah 1 mencakup tautan); picker UI tetap JPG/PNG/WEBP/PDF dan tautan belum wajib di UI G2 |
| F-QA-05 | QA/Backend | Kasus tepi E02 (tool eksternal gagal/timeout via API), E08 (SMTP gagal → status tetap `disetujui` lalu retry), E12 (slow external) belum diuji ulang lewat API/UI pada putaran ini | Jalur gagal baru tercakup unit test backend (`npm test`), belum end-to-end | Backend/QA | **Terbuka** — diuji di putaran berikutnya/deployment publik |

## Bukti per kriteria G2

Lihat tabel status lengkap di `docs/G2-ACCEPTANCE.md` (10/10 kriteria LULUS lokal) dan `docs/TEST-PLAN.md` (T01–T10 + F1–F3).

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

1. F-QA-01 sudah ditutup (fixture `case-04..10` dapat diunggah default; 7/7 PASS). *Opsional:* saat branch `sprint1/backend-fixes` di-merge, uji jalur `fixtureHint` baru.
2. Saat URL publik Railway tersedia: jalankan `node scripts/smoke.mjs --base-url <URL> --report /tmp/...` (standard + askback), `node tests/qa-api-scenarios.mjs --base-url <URL>`, lalu perbarui status G2 resmi & `docs/DELIVERABLES.md`.
3. Uji E02/E08/E12 end-to-end (tool/SMTP gagal) dan cek visual UI dengan browser jika tersedia.
4. Jalankan 10 putaran penuh T01–T10 di deployment publik pada G4 (4 Jan) dan catat waktu tiap putaran.
