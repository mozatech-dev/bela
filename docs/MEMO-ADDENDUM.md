# MEMO ADDENDUM — Koreksi & Klarifikasi terhadap "BELA — Usulan Keputusan untuk Tim"

> **Tanggal:** 20 Desember 2026 · **Pemilik:** BELA QA (untuk ditinjau Vibe coder/pemilik) · **Status:** addendum resmi; PDF asli `docs/BELA_Memo_Keputusan_Tim.pdf` (18 Des 2026) dipertahankan sebagai dokumen historis dan **tidak diubah**.
> **Alasan:** audit Red Team + Jury menemukan beberapa pernyataan memo yang berbeda dari implementasi/realisasi (J-16, J-10, J-05, L10-1, L11-4). Addendum ini adalah rujukan yang berlaku bila memo asli bertentangan dengan dokumen ini.
> Semua data demo sintetis. Dokumen ini tidak memuat klaim enkripsi atau keamanan yang tidak dapat dibuktikan.

## 1. Identitas tim & komitmen

| Pernyataan memo asli | Koreksi yang berlaku |
|---|---|
| Hlm. 1: "Disusun untuk tiga anggota tim" | Tim beranggotakan **empat orang** dengan empat peran A–D (hlm. 2, 5, 7 memo sendiri menyebut empat orang). Peran: **A** Komando + Backend, **B** Frontend + Desain, **C** AI + Evaluasi, **D** Bukti + Demo. |
| Hlm. 8: lembar komitmen tim berisi kolom NAMA/PERAN/TANDA TANGAN/TANGGAL kosong | Tidak dicetak/dipublikasikan sebagai tabel kosong. Pengisian nama/NIM, peran, tanggal, dan tanda tangan adalah tindakan owner/anggota (owner-bound); lihat `docs/ORIGINALITY-AI.md` dan `docs/DELIVERABLES.md`. Dokumen publik memakai identitas sementara "Tim BELA · Tech League 2026" sampai data owner tersedia. |

## 2. Produk: tanpa akun/login

| Pernyataan memo asli | Koreksi yang berlaku |
|---|---|
| Hlm. 7: "Deployment publik tanpa login ... ada akun demo" | **Tidak ada akun, login, atau halaman akun demo.** Akses ruang insiden anonim lewat ID insiden acak + cookie sesi `HttpOnly`; tidak ada endpoint daftar insiden. "Demo" berarti URL publik yang bisa dibuka tanpa login dengan data sintetis berlabel, bukan akun bersama. |

## 3. Daftar tool aktual

Memo hlm. 4–5 memakai nama tool perencanaan (`llm.reason`, `fact.confidence`, `route.plan`, `template.fill`, `pdf.parse`, `mutasi.parse`) dan hlm. 5 menyebut "enam tool" (mengeluarkan kalender). Implementasi final memakai **tujuh tool** di registry + **parser deterministik**:

1. `vision.extract` — membaca bukti (mode fixture: transkrip sintetis `mock_vision`; mode live opsional belum diuji ke provider produksi).
2. `rdap.lookup` — umur/registrar domain.
3. `webrisk.lookup` — verdict URL; `unknown` bukan `safe`.
4. `laporan.search` — riwayat laporan rekening/telepon dari basis data demo sintetis.
5. `pdf.render` — render PDF via `pdf-lib` (bukan `@react-pdf`, tanpa browser headless).
6. `smtp.send` — email bank hanya setelah Gerbang 2 valid + hash cocok; mode sandbox hanya outbox/alamat demo.
7. `calendar.schedule` — jadwal follow-up + berkas `.ics` setelah persetujuan; `.ics` dapat diunduh lewat `GET /api/incidents/:id/follow-up.ics` (wajib cookie sesi, tanpa token di URL). `BELA_FOLLOWUP_CHANNEL` default `email_reminder` | `ics_download`; **email pengingat belum benar-benar dikirim** (`reminderEmailSent: false`, `catatan` jujur di envelope) — yang tersedia adalah unduhan `.ics`.

Parser deterministik (nominal rupiah, rekening/e-wallet, bank, tanggal/waktu, mutasi, metode pembayaran, telepon, referensi) bukan tool terpisah; ia menggantikan peran `pdf.parse`/`mutasi.parse`/`fact.confidence` dan selalu menang atas bacaan LLM untuk angka/rekening/tanggal. Kontrak: `docs/EXTRACTION-CONTRACT.md` v1.0; detail: `docs/ARCHITECTURE.md` §4.

## 4. Atribusi sumber angka masalah (menggantikan rujukan "OJK, 2026"/"memo/README")

| Fakta | Angka | Sumber yang benar |
|---|---:|---|
| Kerugian penipuan digital nasional + kenaikan dari 2025 | **Rp104,3 T**; naik **112%** | **GASA, *State of Scams in Indonesia 2026***, rilis 17 Nov 2026 (liputan Liputan6 17 Nov 2026; Katadata Des 2026; Bisnis.com 22 Nov 2026) |
| Korban yang baru melapor ke IASC setelah 12 jam | **80%** | IASC/OJK via Kontan, 17 Nov 2026 |
| Korban yang melapor ke otoritas | **3%** | GASA, *State of Scams in Indonesia 2026* |
| Pelapor yang akhirnya menerima uang kembali | **12%** | GASA, *State of Scams in Indonesia 2026* |
| Jendela emas perpindahan uang | **30–60 menit** | Kepala Sekretariat Satgas PASTI OJK, dikutip Kontan 17 Nov 2026 |
| Laporan penipuan jual beli online (IASC per 31 Okt 2026) | **135 ribu laporan; kerugian Rp1,39 T** | IASC per 31 Okt 2026 via Radar Banyumas, 14 Des 2026 |

**Koreksi penting:** `Rp104,3 T` dan `112%` **bukan** angka OJK; sumbernya GASA 2026. Jangan lagi menulis "(OJK, 2026)" untuk kedua angka itu, dan jangan merujuk "README/memo" secara sirkular sebagai sumber. Rujukan lengkap ada di `README.md` §2, `docs/PROPOSAL.md` §1 & §10, dan memo asli hlm. 8 (daftar sumber). Redaksi 3% yang benar: **"3% korban melapor ke otoritas; hanya 12% pelapor yang akhirnya menerima uang kembali (GASA 2026)"** — bukan "3% pelapor yang akhirnya melapor ke otoritas".

## 5. Enkripsi at-rest & privasi data (koreksi janji memo)

**Klaim memo asli (hlm. 6):** "Consent eksplisit, enkripsi at-rest, auto-hapus sesi 24 jam, KTP diblur di layar review..."

**Realisasi yang dapat dibuktikan (20 Des 2026):**

- **In-transit:** HTTPS/TLS di deployment publik.
- **Penyimpanan:** driver storage **lokal** di volume Railway (`/data/uploads`, `BELA_STORAGE_DIR`) atau direktori lokal saat pengembangan; **bukan** object storage S3/SSE. Berkas hanya diakses lewat route API yang memeriksa cookie sesi pemilik insiden; tidak ada URL publik langsung.
- **Enkripsi at-rest aplikasi: TIDAK ADA.** Tidak ditemukan implementasi enkripsi/AES pada `src/` maupun `db/`. Bila platform Railway/Postgres/volume menyediakan enkripsi disk terkelola, itu fitur platform yang **tidak diverifikasi independen** oleh tim dan **tidak boleh diklaim sebagai fitur aplikasi**.
- **KTP diblur (diperbarui pasca-remediasi):** byte mentah KTP **tidak ditulis ke storage** — hanya metadata/hash yang disimpan, dan route pratinjau mengembalikan SVG terblur generik (`feGaussianBlur`) dengan label "KTP disamarkan"; KTP tidak otomatis dilampirkan ke dokumen. Jangan mengklaim gambar KTP asli tersimpan atau diblur permanen di server (tidak disimpan sama sekali).
- **Retensi 24 jam (diperbarui pasca-remediasi):** insiden memiliki `expires_at` 24 jam. Penghapusan dijalankan oleh **penjadwal in-process** yang aktif saat server start (`src/instrumentation.ts` → `retention-scheduler.ts`; default tiap 15 menit, sweep pertama ~250 ms; `BELA_RETENTION_DISABLED`/`BELA_RETENTION_INTERVAL_MS`), ditambah cek **lazy saat `GET`** dan `npm run worker` opsional. Sweep menghapus record + prefix storage + baris terkait termasuk `audit_events`, `outbox_messages`, `tool_cache` (migrasi `0003`/`0004`; `saveIncident` update-only; lock per insiden). Tetap sampaikan batas jujur: penghapusan bergantung pada proses aplikasi hidup dan jadwal sweep (bukan cron eksternal).
- **Jejak audit setelah hapus:** kebijakan yang dipilih adalah **ikut terhapus bersama insiden** (cascade/delete per insiden) — bukan "metadata audit tersisa". Teks privasi yang menyebut metadata audit tersisa (mis. copy landing sebelum disinkronkan Art Director) harus diperbaiki agar sesuai; lihat L11-4. Selama insiden hidup, payload audit/`toolCalls`/log **diredaksi** (`src/lib/security/redact.ts`: nama/telepon/rekening/email disamarkan, teks mentah diringkas + hash, `storageKey`/`dataSnapshot`/`newValue` mentah dihapus, secret di-redact) dan mirror Postgres **append-only** (`event_id` unik, `ON CONFLICT DO NOTHING`). Redaksi berbasis pola — jangan mengklaim "bebas PII mutlak".
- **Keputusan:** dokumen (README, PROPOSAL, ARCHITECTURE, DEPLOY-RAILWAY, addendum ini) **tidak mengklaim enkripsi at-rest aplikasi**. Yang boleh diklaim: TLS in-transit, akses privat lewat sesi, retensi 24 jam (dengan status implementasi di atas), data demo sintetis, dan (bila ingin) "enkripsi disk platform Railway bila tersedia — belum diverifikasi". Jika tim ingin memenuhi janji memo, opsi: pindah ke object storage dengan SSE atau tambahkan enkripsi aplikasi + tes; setelah itu baru perbarui addendum dan dokumen.

## 6. Klaim lain yang diselaraskan

- **Skala demo:** memo menyebut "tiga skenario fixture lokal"; implementasi memiliki **10 kasus uji sintetis** di `fixtures/cases/**` + skenario API F1–F3 + smoke standard/askback. Evaluasi 10 kasus memakai `mock_vision` (bukan OCR/LLM produksi) dan bukan estimasi akurasi lapangan.
- **Definisi selesai "10 dari 10 latihan alur inti lulus":** per 20 Des 2026 yang terverifikasi adalah **10/10 kriteria cakupan T01–T10** lewat smoke API (standard 15/15, askback 15/15), skenario API 6/6, unit/tes UI, dan visual browser di URL publik. **10 putaran penuh T01–T10 dijadwalkan sebelum 4 Jan 2027** (log template: `docs/FINAL-DEMO-RUNBOOK.md`); jangan mengklaim 10 putaran penuh sudah dijalankan.
- **Skrip video:** memo hlm. 5 menulis "unggah 3 screenshot dan 1 bukti transfer"; kombinasi itu memicu konflik nominal di kode sekarang. Skrip revisi (`docs/VIDEO-SCRIPT.md`, `docs/G1-DEMO-SCRIPT.md`) memakai 2 file konsisten case-03 (`sintetis-03-chat.png` + `sintetis-03-bukti-transfer.png`) yang diverifikasi dry-run berakhir di `menunggu_persetujuan` + 3 dokumen DRAF. Berkas video **final** kini 151,367 dtk (2:31), satu take, 1280×720, 30 fps, tanpa audio dengan takarir Indonesia terbakar (29 caption), memperlihatkan alur lengkap sampai Setujui → Kirim → terkirim tanpa halaman error; F-QA-07 ditutup 21 Des 2026. Take final direkam dari server lokal mode demo/fixture/sandbox (build main sama), bukan langsung dari URL publik; URL publik tampil di penutup dan skrip mendukung `BASE_URL`. Bukti: `docs/qa-evidence/video/report.json` + 31 frame; aset tidak diubah QA.
- **Kualitas & regresi (pasca-remediasi + video final + fix mirror, main `a979175`):** suite **223/223** tes lulus — **uji regresi sintetis**, bukan klaim bebas bug/100%; ekstraksi 44/44, UI 76/76, statis 4/4; typecheck/build bersih, lint 0 error/4 warning (3 `no-img-element` + 1 variabel tak terpakai di `scripts/record-demo.mjs`). Mirror Postgres memetakan ID per-insiden (`ev_01`, `q_01`) lewat `scopedUuid` agar tidak bentrok antar-insiden (tes L04-03b); error log menyertakan `errorCode`/`errorConstraint`/`errorDetail` Postgres yang disanitasi. Wave 2A/2B menambah: header keamanan/CSP/HSTS, magic bytes + batas 10 MB/berkas & 25 MB body & 20 bukti total, duplikat unggah (200/201, `evidence.duplicate`, tidak makan kuota), redaksi audit/toolCalls/log, mirror audit append-only, cap ask-back 3 + antrean, follow-up `.ics` ber-sesi (email reminder jujur `false`), `saveIncident` update-only + lock per insiden, readiness `/api/health?deep=1`, logger terstruktur, serta perbaikan UI Wave 3 (fokus dialog, status kirim server-driven + polling 1,5 dtk, duplikat/ICS, form pelapor opsional, `<noscript>`, robots/sitemap/metadata).
- **AI/ekstraksi:** tanggal acuan `BELA_REFERENCE_DATE` ditafsirkan di zona Asia/Jakarta (`src/lib/extraction/time.ts`); parser diperkuat (DANA, nominal, pemilik rekening, multi-akun, tanggal, bukti teks); label fallback jujur (`modeUsed`, `fallback`, `warning`) diteruskan ke temuan/toolCalls; RDAP fixture domain tak dikenal → `not_configured`, `ageDays: null` (tidak mengarang umur).
- **Arsitektur:** bukan antrean/`SKIP LOCKED`/S3/@react-pdf; realisasi = Next.js + Postgres (opsional adapter demo JSON) + `runAgent` sinkron di route run + worker retensi + `pdf-lib` + storage lokal volume. Detail di `docs/ARCHITECTURE.md`.
- **Determinisme PDF:** `pdf.render` deterministik untuk snapshot + timestamp tetap; `renderedAt` dan tanggal PDF dimasukkan ke berkas, sehingga render ulang pada waktu berbeda menghasilkan hash berbeda. Persetujuan mengikat hash dokumen final yang dirender sekali.

## 7. Dokumen yang mengikuti addendum ini

`README.md`, `docs/PROPOSAL.md` (dan PDF 6 halaman), `docs/ARCHITECTURE.md`, `docs/DEPLOY-RAILWAY.md`, `docs/SPEC.md` (teks privasi), `docs/QA-STATUS.md`, `docs/RUBRIC-AUDIT.md`, `docs/DELIVERABLES.md`, `docs/TEST-PLAN.md`, `docs/G2-ACCEPTANCE.md`, `docs/FINAL-DEMO-RUNBOOK.md`, `docs/EVALUATION-REPORT.md`, `docs/VIDEO-SCRIPT.md`, `docs/G1-DEMO-SCRIPT.md`. Bila ada dokumen lain yang masih bertentangan dengan addendum ini, addendum yang berlaku sampai dokumen tersebut diperbarui.
