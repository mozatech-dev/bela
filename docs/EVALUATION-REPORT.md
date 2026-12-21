# Laporan Evaluasi Ekstraksi Bukti — 10 Kasus Uji Sintetis

> **Sprint 2 · G3 (2 Jan 2027)** · Pemilik: **BELA AI** · Disusun: 19 Des 2026 · Diperbarui: 21 Des 2026 pasca-remediasi + video final + fix mirror Postgres (main `a979175`; hitungan tes ekstraksi **44/44**, suite repo 223/223, L3-12). Parser deterministik diperkuat (DANA, nominal, pemilik rekening, multi-akun, tanggal, bukti teks) dan tanggal acuan `BELA_REFERENCE_DATE` ditafsirkan di zona Asia/Jakarta (`src/lib/extraction/time.ts`); hasil evaluasi 10 kasus tetap 10/10.
> Acuan: [SPRINT-2.md](SPRINT-2.md), [EXTRACTION-CONTRACT.md](EXTRACTION-CONTRACT.md) v1.0, [SPRINT-1.md](SPRINT-1.md), [README.md](../README.md)
>
> **SEMUA DATA SINTETIS** — seluruh nama, nomor rekening, nomor telepon, email, toko, dan transaksi di laporan ini fiktif dan berlabel sintetis. Tidak ada data pribadi asli.

---

## 1. Ringkasan eksekutif

Evaluasi deterministik atas **10 kasus uji sintetis** di [`fixtures/cases/`](../fixtures/cases/) yang menjalankan pipeline nyata `fixture → extractEvidence → buildReportDraft → validateReportDraft` (kontrak `ReportDraft` v1.0) menghasilkan:

| Metrik | Hasil |
|---|---|
| Kasus lulus seluruh ekspektasi | **10 / 10** |
| Validasi kontrak `validateReportDraft` | **10 / 10 `{ ok: true }`** (0 kegagalan) |
| Pemeriksaan field (semua path dievaluasi) | **123**: 107 benar, **0 salah**, 16 kosong sesuai ekspektasi, **0 terlewat** |
| 9 field wajib per kasus (90 pemeriksaan) | **75 benar, 0 salah, 15 kosong sesuai ekspektasi, 0 terlewat** |
| Pita confidence field non-kosong (107) | 78 Tinggi (≥0,85) · 26 Sedang (0,70–0,84) · 3 Rendah (<0,70) |
| Tanpa field `user_input` (80 field dari bukti) | 51 Tinggi · 26 Sedang · 3 Rendah |
| Anti-jebakan (nilai menyesatkan di bukti) | **3 / 3 lulus** (bukan 5.000; bukan rekening pengirim 8801122334; bukan kredit 500.000) |
| Bukti diproses (17 bukti) | 15 `mock_vision` · 1 `fallback_deterministic` (cap ≤0,70 dipatuhi) · 1 `gagal`/`unreadable` · 0 `vision_llm` |
| Konflik antar-bukti | **1 kasus** (`incident.lossAmount`: opsi 1.700.000 vs 1.500.000; tidak dipilih otomatis) |
| Ask-back | **5 kasus**, 18 pertanyaan prioritas `tinggi` (0 `sedang`); 3 field wajib berconfidence rendah semuanya ditanyakan |
| Siap Gerbang 1 (`kelengkapan.siapGerbang1`) | **5 ya** (kasus 1, 3, 4, 5, 9) · **5 tidak** (kasus 2, 6, 7, 8, 10) |
| Status ekstraksi | 6 `lengkap` · 3 `sebagian` · 1 `gagal` |
| Warning / error jujur | 10 warning · 2 error (kegagalan vision disimulasikan pada kasus 3 dan 7) |
| Event `timeline` dibentuk | 18 event pada 9 kasus terbaca (kasus tidak terbaca: 0 event) |

**Inti temuan:** pada set regresi sintetis ini, pipeline mengekstrak field yang diharapkan tanpa field salah atau field wajib terlewat, tidak mengarang nilai saat bukti kurang (6 field wajib `null` + 8 pertanyaan pada kasus 2), tidak memilih otomatis saat konflik (kasus 6), membatasi confidence fallback pada ≤0,70 (kasus 3), dan menandai bukti tidak terbaca secara jujur (kasus 7). Angka ini adalah **hasil uji regresi sintetis**, bukan klaim akurasi umum di data lapangan — lihat §6 Keterbatasan.

---

## 2. Metodologi

### 2.1 Data uji

- 10 file di [`fixtures/cases/`](../fixtures/cases/) (daftar & ekspektasi di [`fixtures/cases/README.md`](../fixtures/cases/README.md)), semuanya `"sintetis": true` dan berlabel "SINTETIS — data buatan untuk uji, bukan data asli".
- Cakupan: lengkap (01), bukti kurang (02), fallback/ambigu (03), mutasi (04), multi-rekening tujuan (05), konflik antar-bukti (06), tidak terbaca (07), tanggal relatif (08), ewallet (09; aturan QRIS diuji di parser unit test), field wajib kosong (10).
- Setiap fixture mendefinisikan `konteks_pelapor` (isian formulir, `user_input`), `evidence[]` (`mock_vision.lines` / `ocr_text`), dan `harapan` (nilai per path, field kosong, konflik, `missingFields`, pertanyaan prioritas tinggi, mode, source, batas confidence, anti-jebakan).

### 2.2 Pipeline yang dievaluasi

1. `buildFixtureInputs(caseId)` membentuk `VisionExtractInput[]` (storageKey `fixture://<caseId>/<evidenceId>`, sha256 sintetis, hints `fixture:<caseId>:<evidenceId>`, `referenceDate`).
2. `extractEvidence(input)` per bukti: provider **fixture** (`mock_vision.lines` → parser deterministik) atau fallback deterministik ke `ocr_text` bila vision disimulasikan gagal; setiap field membawa `raw`, `confidence`, `source`, `evidenceId/evidenceIds`, `verification`.
3. `buildReportDraft(input)` menggabungkan lintas bukti (nilai sama digabung; nilai kuat berbeda → `konflik` + `options`; `bankTargets` multi-entri), menambahkan `victim` dari formulir, lalu menghitung `timeline`, `missingFields`, `openQuestions`, `kelengkapan`, metadata `extraction`.
4. `validateReportDraft(draft)` dari `src/lib/contracts/report.ts` memvalidasi kepatuhan kontrak v1.0.

Kode yang dievaluasi sama dengan kode yang dipakai adapter `vision.extract` dan orkestrator; yang berbeda hanya **provider** (mock fixture vs live). Parser deterministik, aturan confidence, konflik, fallback, timeline, dan ask-back adalah kode produksi yang sama.

### 2.3 Definisi metrik

- **Pemeriksaan field** diambil dari `harapan.nilai`, `harapan.nilaiHarusKosong`, dan 9 path wajib (`victim.name`, `victim.phone`, `counterparty.sellerName`, `incident.occurredAt`, `incident.lossAmount`, `incident.paymentMethod`, `incident.bankTargets[0].bank|accountNumber|accountHolder`). `incident.bankTargets` juga diperiksa sebagai array utuh (untuk multi-rekening).
  - **benar**: nilai non-null sama dengan ekspektasi.
  - **salah**: nilai non-null berbeda dari ekspektasi (false positive / salah isi).
  - **kosong (benar)**: nilai `null` sesuai ekspektasi (memang tidak ada di bukti, atau dikosongkan karena konflik).
  - **terlewat**: nilai `null` padahal ekspektasi non-null (false negative).
- **Confidence**: pita kontrak — Tinggi ≥0,85 · Sedang 0,70–0,84 · Rendah <0,70. Field kosong berconfidence 0 dan tidak dihitung dalam pita. `user_input` (formulir) 0,95; ekstraksi otomatis maksimum 0,98; fallback OCR maksimum 0,70.
- **Kelulusan kasus**: `validateReportDraft` ok; status ekstraksi dan `siapGerbang1` sesuai; `mode`/`modesUsed` sesuai bila diekspektasikan; `missingFields` dan pertanyaan prioritas tinggi sama dengan ekspektasi; field konflik + `options` sesuai; semua pemeriksaan field `benar`/`kosong (benar)`; semua anti-jebakan lulus; cap confidence fallback dipatuhi.
- **Skrip evaluasi**: [`src/lib/extraction/evaluate.ts`](../src/lib/extraction/evaluate.ts) + CLI [`evaluation-cli.ts`](../src/lib/extraction/evaluation-cli.ts); metrik dikunci oleh tes [`evaluate.test.ts`](../src/lib/extraction/evaluate.test.ts).

---

## 3. Hasil agregat

### 3.1 Field

| Kelompok | Total | benar | salah | kosong (benar) | terlewat |
|---|---:|---:|---:|---:|---:|
| Semua pemeriksaan field | 123 | 107 | 0 | 16 | 0 |
| 9 field wajib | 90 | 75 | 0 | 15 | 0 |
| Opsional/array | 33 | 32 | 0 | 1 | 0 |

Dari 27 field `victim` (nama/telepon/email dari formulir, `user_input` 0,95), semuanya benar. Field yang berasal dari bukti berjumlah 80 pemeriksaan non-kosong: **51 Tinggi, 26 Sedang, 3 Rendah**.

Tiga field wajib berconfidence Rendah semuanya memicu ask-back `priority: "tinggi"`:

| Kasus | Field | Nilai | Confidence | Alasan |
|---|---|---|---:|---|
| case_sintetis_02 | `incident.lossAmount` | 2.000.000 (raw `2jt`) | 0,55 | nominal hanya disebut sebagai harga/penawaran (`2jt aja`), bukan bukti transfer |
| case_sintetis_02 | `incident.occurredAt` | `2026-12-18` | 0,60 | tanggal relatif `kemarin` diselesaikan terhadap `referenceDate` |
| case_sintetis_08 | `incident.occurredAt` | `2026-12-18` | 0,60 | tanggal relatif `kemarin` diselesaikan terhadap `referenceDate` |

### 3.2 Bukti, fallback, konflik, ask-back

| Aspek | Hasil |
|---|---|
| Total bukti | 17 (15 screenshot_chat/bukti_transfer/mutasi via `mock_vision`, 1 fallback `ocr_text`, 1 gagal) |
| Mode per bukti | `mock_vision` 15 · `fallback_deterministic` 1 · `gagal` 1 · `vision_llm` 0 |
| Cap fallback ≤0,70 | Dipatuhi (kasus 3 `ev_02`: confidence maksimum field fallback **0,70**; field `occurredAt` hasil fallback berconfidence 0,70) |
| Bukti tidak terbaca | 1 (kasus 7 `ev_01`: vision gagal, tidak ada `ocr_text` → `unreadable`, mode `gagal`, 0 field) |
| Error tercatat | 2 (kegagalan vision disimulasikan pada kasus 3 dan 7) |
| Warning tercatat | 10 (fallback, tanggal relatif, rekening pengirim diabaikan, metode transfer diasumsikan, nominal penawaran) |
| Konflik | 1 kasus, 1 field (`incident.lossAmount`, opsi `[1700000, 1500000]`, pertanyaan `q_01` membawa opsi) |
| Ask-back | 5 kasus · 18 pertanyaan `tinggi` · 0 `sedang` — rincian: kasus 2 (8), 6 (1), 7 (7), 8 (1), 10 (1) |
| Siap Gerbang 1 | 5 ya · 5 tidak |
| Timeline | 18 event (2 event pada tiap kasus terbaca; 0 pada kasus tidak terbaca) |

---

## 4. Tabel ringkasan per kasus

| # | Kasus | Status | Siap G1 | Field benar/salah/kosong | Wajib terisi/kosong/konflik | Pertanyaan T/S | Mode | Catatan |
|---|---|---|---|---|---|---|---|---|
| 1 | `case-01-lengkap.json` | lengkap | ya | 13/0/0 | 9/0/0 | 0/0 | mock_vision | semua sesuai ekspektasi |
| 2 | `case-02-bukti-kurang.json` | sebagian | tidak | 5/0/7 | 3/6/0 | 8/0 | mock_vision | ask-back confidence rendah, semua sesuai ekspektasi |
| 3 | `case-03-fallback-ambigu.json` | lengkap | ya | 14/0/0 | 9/0/0 | 0/0 | mock_vision+fallback_deterministic | ada error vision (jujur), fallback OCR ≤0,70, anti-jebakan lolos, semua sesuai ekspektasi |
| 4 | `case-04-mutasi.json` | lengkap | ya | 13/0/0 | 9/0/0 | 0/0 | mock_vision | anti-jebakan lolos, semua sesuai ekspektasi |
| 5 | `case-05-multi-rekening.json` | lengkap | ya | 12/0/0 | 9/0/0 | 0/0 | mock_vision | semua sesuai ekspektasi |
| 6 | `case-06-konflik-antar-bukti.json` | sebagian | tidak | 11/0/1 | 8/0/1 | 1/0 | mock_vision | konflik lossAmount + options, semua sesuai ekspektasi |
| 7 | `case-07-tidak-terbaca.json` | gagal | tidak | 3/0/7 | 2/7/0 | 7/0 | — | ada error vision (jujur), unreadable, semua sesuai ekspektasi |
| 8 | `case-08-tanggal-relatif.json` | lengkap | tidak | 12/0/0 | 9/0/0 | 1/0 | mock_vision | ask-back confidence rendah, semua sesuai ekspektasi |
| 9 | `case-09-ewallet.json` | lengkap | ya | 13/0/0 | 9/0/0 | 0/0 | mock_vision | semua sesuai ekspektasi |
| 10 | `case-10-field-wajib-kosong.json` | sebagian | tidak | 11/0/1 | 8/1/0 | 1/0 | mock_vision | semua sesuai ekspektasi |

Keterangan kolom **Field benar/salah/kosong**: `kosong` berarti nilai `null` **sesuai ekspektasi** (field memang tidak ada di bukti atau dikosongkan karena konflik) — bukan field terlewat. Semua kasus: salah = 0 dan terlewat = 0.

---

## 5. Tabel per kasus (field wajib)

Setiap tabel memuat 9 path field wajib. Field opsional/array yang dievaluasi dicantumkan di bawah tabel. Nilai yang memuat data pribadi **fiktif/sintetis**.

### 1. `case-01-lengkap.json` — `case_sintetis_01`

Lengkap: screenshot chat berisi penjual, bank, rekening, pemilik, nominal, tanggal, waktu.

- **Status ekstraksi:** `lengkap` · **Mode:** `mock_vision` (mock_vision) · **Siap Gerbang 1:** ya · **Kelengkapan wajib:** 9/9 terisi, 0 kosong, 0 konflik (100%).

- **Bukti:** `ev_01` (screenshot_chat, mode `mock_vision`, 6 baris, 7 field).

- **Ask-back:** tidak ada.

| Field wajib | Ekspektasi | Hasil | Status | Confidence (pita) | Sumber | Ditanyakan |
|---|---|---|---|---|---|---|
| `victim.name` | Rina Kartika | Rina Kartika | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `victim.phone` | 0812-0000-0001 | 0812-0000-0001 | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `counterparty.sellerName` | Toko Sinar Jaya | Toko Sinar Jaya | benar | 0,72 (Sedang) | `screenshot_chat` | tidak |
| `incident.occurredAt` | 2026-12-18T14:05:00+07:00 | 2026-12-18T14:05:00+07:00 | benar | 0,90 (Tinggi) | `screenshot_chat` | tidak |
| `incident.lossAmount` | 750000 | 750000 | benar | 0,98 (Tinggi) | `screenshot_chat` | tidak |
| `incident.paymentMethod` | transfer_bank | transfer_bank | benar | 0,88 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].bank` | BCA | BCA | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].accountNumber` | 5271048392 | 5271048392 | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].accountHolder` | Budi Santoso | Budi Santoso | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |

Field opsional/array yang dievaluasi: `victim.email` benar (conf 0,95); `counterparty.platform` benar (conf 0,75); `incident.channel` benar (conf 0,75); `incident.bankTargets` benar (conf 0,94).

### 2. `case-02-bukti-kurang.json` — `case_sintetis_02`

Bukti kurang: hanya chat singkat; tidak ada bank/rekening/pemilik/metode; nominal hanya harga ('2jt aja'); tanggal relatif 'kemarin'.

- **Status ekstraksi:** `sebagian` · **Mode:** `mock_vision` (mock_vision) · **Siap Gerbang 1:** tidak · **Kelengkapan wajib:** 3/9 terisi, 6 kosong, 0 konflik (33,33%).

- **Bukti:** `ev_01` (screenshot_chat, mode `mock_vision`, 5 baris, 5 field).

- **Warning:** `nominal 2jt berasal dari konteks penawaran harga`; `tanggal: tanggal relatif 'kemarin' diselesaikan terhadap referenceDate 2026-12-19`.

- **Ask-back:** `q_01` `victim.name` (tinggi: tidak ditemukan di bukti); `q_02` `victim.phone` (tinggi: tidak ditemukan di bukti); `q_03` `incident.occurredAt` (tinggi: tanggal relatif diselesaikan terhadap referenceDate); `q_04` `incident.lossAmount` (tinggi: nominal hanya disebut dalam konteks harga/penawaran, bukan bukti transfer); `q_05` `incident.paymentMethod` (tinggi: tidak ditemukan di bukti); `q_06` `incident.bankTargets[0].bank` (tinggi: tidak ditemukan di bukti); `q_07` `incident.bankTargets[0].accountNumber` (tinggi: tidak ditemukan di bukti); `q_08` `incident.bankTargets[0].accountHolder` (tinggi: tidak ditemukan di bukti).

| Field wajib | Ekspektasi | Hasil | Status | Confidence (pita) | Sumber | Ditanyakan |
|---|---|---|---|---|---|---|
| `counterparty.sellerName` | Toko Sinar Jaya | Toko Sinar Jaya | benar | 0,72 (Sedang) | `screenshot_chat` | tidak |
| `incident.lossAmount` | 2000000 | 2000000 | benar | 0,55 (Rendah) | `screenshot_chat` | ya (tinggi) |
| `incident.occurredAt` | 2026-12-18 | 2026-12-18 | benar | 0,60 (Rendah) | `screenshot_chat` | ya (tinggi) |
| `victim.name` | null | null | kosong (benar) | — | — | ya (tinggi) |
| `victim.phone` | null | null | kosong (benar) | — | — | ya (tinggi) |
| `incident.bankTargets[0].bank` | null | null | kosong (benar) | — | — | ya (tinggi) |
| `incident.bankTargets[0].accountNumber` | null | null | kosong (benar) | — | — | ya (tinggi) |
| `incident.bankTargets[0].accountHolder` | null | null | kosong (benar) | — | — | ya (tinggi) |
| `incident.paymentMethod` | null | null | kosong (benar) | — | — | ya (tinggi) |

Field opsional/array yang dievaluasi: `counterparty.platform` benar (conf 0,75); `incident.channel` benar (conf 0,75); `victim.email` kosong (benar).

### 3. `case-03-fallback-ambigu.json` — `case_sintetis_03`

Fallback/ambigu: vision simulasi gagal pada bukti transfer -> fallback ocr_text (conf <= 0,70); nominal '1,5jt'; 'kemarin'; rekening pengirim vs penerima; biaya admin & saldo diabaikan.

- **Status ekstraksi:** `lengkap` · **Mode:** `mock_vision` (mock_vision, fallback_deterministic) · **Siap Gerbang 1:** ya · **Kelengkapan wajib:** 9/9 terisi, 0 kosong, 0 konflik (100%).

- **Anti-jebakan:** `incident.lossAmount` ≠ 5000 (didapat `1500000`) → lulus; `incident.bankTargets[0].accountNumber` ≠ "8801122334" (didapat `"5271048392"`) → lulus.

- **Bukti:** `ev_01` (screenshot_chat, mode `mock_vision`, 4 baris, 8 field), `ev_02` (bukti_transfer, mode `fallback_deterministic`, 9 baris, 5 field, fallback max conf 0.7).

- **Warning:** `tanggal: tanggal relatif 'kemarin' diselesaikan terhadap referenceDate 2026-12-19`; `ev_02: memakai fallback deterministik dari ocr_text; confidence dibatasi 0,70`; `rekening pengirim/pribadi diabaikan sebagai tujuan: 8801122334`; `metode: metode transfer bank diasumsikan dari kata 'transfer' tanpa nama bank`.

- **Error (jujur):** `ev_02: vision gagal — vision_timeout (simulasi kegagalan provider)`.

- **Ask-back:** tidak ada.

| Field wajib | Ekspektasi | Hasil | Status | Confidence (pita) | Sumber | Ditanyakan |
|---|---|---|---|---|---|---|
| `victim.name` | Rina Kartika | Rina Kartika | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `victim.phone` | 0812-0000-0001 | 0812-0000-0001 | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `counterparty.sellerName` | Toko Sinar Jaya | Toko Sinar Jaya | benar | 0,72 (Sedang) | `screenshot_chat` | tidak |
| `incident.lossAmount` | 1500000 | 1500000 | benar | 0,83 (Sedang) | `screenshot_chat` | tidak |
| `incident.occurredAt` | 2026-12-18T14:05:00+07:00 | 2026-12-18T14:05:00+07:00 | benar | 0,70 (Sedang) | `bukti_transfer` | tidak |
| `incident.paymentMethod` | transfer_bank | transfer_bank | benar | 0,88 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].bank` | BCA | BCA | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].accountNumber` | 5271048392 | 5271048392 | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].accountHolder` | Budi Santoso | Budi Santoso | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |

Field opsional/array yang dievaluasi: `victim.email` benar (conf 0,95); `counterparty.platform` benar (conf 0,75); `incident.channel` benar (conf 0,75); `incident.referenceNumber` benar (conf 0,85); `incident.bankTargets` benar (conf 0,94).

### 4. `case-04-mutasi.json` — `case_sintetis_04`

Mutasi: baris debit dipakai, kredit/biaya/saldo diabaikan; tanggal/waktu & rekening tujuan dari mutasi.

- **Status ekstraksi:** `lengkap` · **Mode:** `mock_vision` (mock_vision) · **Siap Gerbang 1:** ya · **Kelengkapan wajib:** 9/9 terisi, 0 kosong, 0 konflik (100%).

- **Anti-jebakan:** `incident.lossAmount` ≠ 500000 (didapat `1500000`) → lulus.

- **Bukti:** `ev_01` (screenshot_chat, mode `mock_vision`, 2 baris, 3 field), `ev_02` (mutasi, mode `mock_vision`, 7 baris, 4 field).

- **Ask-back:** tidak ada.

| Field wajib | Ekspektasi | Hasil | Status | Confidence (pita) | Sumber | Ditanyakan |
|---|---|---|---|---|---|---|
| `victim.name` | Rina Kartika | Rina Kartika | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `victim.phone` | 0812-0000-0001 | 0812-0000-0001 | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `counterparty.sellerName` | Toko Sinar Jaya | Toko Sinar Jaya | benar | 0,72 (Sedang) | `screenshot_chat` | tidak |
| `incident.occurredAt` | 2026-12-18T14:05:00+07:00 | 2026-12-18T14:05:00+07:00 | benar | 0,90 (Tinggi) | `mutasi` | tidak |
| `incident.lossAmount` | 1500000 | 1500000 | benar | 0,98 (Tinggi) | `mutasi` | tidak |
| `incident.paymentMethod` | transfer_bank | transfer_bank | benar | 0,88 (Tinggi) | `mutasi` | tidak |
| `incident.bankTargets[0].bank` | BCA | BCA | benar | 0,94 (Tinggi) | `mutasi` | tidak |
| `incident.bankTargets[0].accountNumber` | 5271048392 | 5271048392 | benar | 0,94 (Tinggi) | `mutasi` | tidak |
| `incident.bankTargets[0].accountHolder` | Budi Santoso | Budi Santoso | benar | 0,94 (Tinggi) | `mutasi` | tidak |

Field opsional/array yang dievaluasi: `victim.email` benar (conf 0,95); `counterparty.platform` benar (conf 0,75); `incident.channel` benar (conf 0,75); `incident.bankTargets` benar (conf 0,94).

### 5. `case-05-multi-rekening.json` — `case_sintetis_05`

Multi-rekening tujuan: dua rekening berbeda dari chat + satu bukti transfer; bankTargets berisi dua entri unik.

- **Status ekstraksi:** `lengkap` · **Mode:** `mock_vision` (mock_vision) · **Siap Gerbang 1:** ya · **Kelengkapan wajib:** 9/9 terisi, 0 kosong, 0 konflik (100%).

- **Bukti:** `ev_01` (screenshot_chat, mode `mock_vision`, 2 baris, 5 field), `ev_02` (screenshot_chat, mode `mock_vision`, 1 baris, 1 field), `ev_03` (bukti_transfer, mode `mock_vision`, 7 baris, 4 field).

- **Warning:** `metode: metode transfer bank diasumsikan dari kata 'transfer' tanpa nama bank`.

- **Ask-back:** tidak ada.

| Field wajib | Ekspektasi | Hasil | Status | Confidence (pita) | Sumber | Ditanyakan |
|---|---|---|---|---|---|---|
| `victim.name` | Rina Kartika | Rina Kartika | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `victim.phone` | 0812-0000-0001 | 0812-0000-0001 | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `counterparty.sellerName` | Toko Sinar Jaya | Toko Sinar Jaya | benar | 0,72 (Sedang) | `screenshot_chat` | tidak |
| `incident.occurredAt` | 2026-12-18T14:05:00+07:00 | 2026-12-18T14:05:00+07:00 | benar | 0,90 (Tinggi) | `bukti_transfer` | tidak |
| `incident.lossAmount` | 1500000 | 1500000 | benar | 0,98 (Tinggi) | `bukti_transfer` | tidak |
| `incident.paymentMethod` | transfer_bank | transfer_bank | benar | 0,88 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].bank` | BCA | BCA | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].accountNumber` | 5271048392 | 5271048392 | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].accountHolder` | Budi Santoso | Budi Santoso | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |

Field opsional/array yang dievaluasi: `victim.email` benar (conf 0,95); `incident.channel` benar (conf 0,75); `incident.bankTargets` benar (conf 0,94).

### 6. `case-06-konflik-antar-bukti.json` — `case_sintetis_06`

Konflik antar-bukti: chat menyebut 1,5jt, bukti transfer menulis Rp1.700.000 -> konflik + options, bukan pilih otomatis.

- **Status ekstraksi:** `sebagian` · **Mode:** `mock_vision` (mock_vision) · **Siap Gerbang 1:** tidak · **Kelengkapan wajib:** 8/9 terisi, 0 kosong, 1 konflik (88,89%).

- **Konflik:** `incident.lossAmount` options `[1700000, 1500000]` (tidak dipilih otomatis; pertanyaan `tinggi` membawa options).

- **Bukti:** `ev_01` (screenshot_chat, mode `mock_vision`, 2 baris, 7 field), `ev_02` (bukti_transfer, mode `mock_vision`, 7 baris, 4 field).

- **Warning:** `metode: metode transfer bank diasumsikan dari kata 'transfer' tanpa nama bank`.

- **Ask-back:** `q_01` `incident.lossAmount` (tinggi: konflik nilai di bukti; +options).

| Field wajib | Ekspektasi | Hasil | Status | Confidence (pita) | Sumber | Ditanyakan |
|---|---|---|---|---|---|---|
| `victim.name` | Rina Kartika | Rina Kartika | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `victim.phone` | 0812-0000-0001 | 0812-0000-0001 | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `counterparty.sellerName` | Toko Sinar Jaya | Toko Sinar Jaya | benar | 0,72 (Sedang) | `screenshot_chat` | tidak |
| `incident.occurredAt` | 2026-12-18T14:05:00+07:00 | 2026-12-18T14:05:00+07:00 | benar | 0,90 (Tinggi) | `screenshot_chat` | tidak |
| `incident.paymentMethod` | transfer_bank | transfer_bank | benar | 0,88 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].bank` | BCA | BCA | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].accountNumber` | 5271048392 | 5271048392 | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].accountHolder` | Budi Santoso | Budi Santoso | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |
| `incident.lossAmount` | null | null | kosong (benar) | — | — | ya (tinggi) |

Field opsional/array yang dievaluasi: `victim.email` benar (conf 0,95); `incident.channel` benar (conf 0,75); `incident.bankTargets` benar (conf 0,94).

### 7. `case-07-tidak-terbaca.json` — `case_sintetis_07`

Tidak terbaca: vision gagal dan tidak ada ocr_text -> unreadable true, mode gagal, semua field bukti null + pertanyaan.

- **Status ekstraksi:** `gagal` · **Mode:** `gagal` (—) · **Siap Gerbang 1:** tidak · **Kelengkapan wajib:** 2/9 terisi, 7 kosong, 0 konflik (22,22%).

- **Bukti:** `ev_01` (screenshot_chat, mode `gagal`, 0 baris, 0 field, unreadable).

- **Warning:** `ev_01: tidak ada ocr_text untuk fallback; bukti ditandai tidak terbaca`.

- **Error (jujur):** `ev_01: vision gagal — gambar buram / tidak terbaca (simulasi)`.

- **Ask-back:** `q_01` `counterparty.sellerName` (tinggi: tidak ditemukan di bukti); `q_02` `incident.occurredAt` (tinggi: tidak ditemukan di bukti); `q_03` `incident.lossAmount` (tinggi: tidak ditemukan di bukti); `q_04` `incident.paymentMethod` (tinggi: tidak ditemukan di bukti); `q_05` `incident.bankTargets[0].bank` (tinggi: tidak ditemukan di bukti); `q_06` `incident.bankTargets[0].accountNumber` (tinggi: tidak ditemukan di bukti); `q_07` `incident.bankTargets[0].accountHolder` (tinggi: tidak ditemukan di bukti).

| Field wajib | Ekspektasi | Hasil | Status | Confidence (pita) | Sumber | Ditanyakan |
|---|---|---|---|---|---|---|
| `victim.name` | Rina Kartika | Rina Kartika | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `victim.phone` | 0812-0000-0001 | 0812-0000-0001 | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `counterparty.sellerName` | null | null | kosong (benar) | — | — | ya (tinggi) |
| `incident.occurredAt` | null | null | kosong (benar) | — | — | ya (tinggi) |
| `incident.lossAmount` | null | null | kosong (benar) | — | — | ya (tinggi) |
| `incident.paymentMethod` | null | null | kosong (benar) | — | — | ya (tinggi) |
| `incident.bankTargets[0].bank` | null | null | kosong (benar) | — | — | ya (tinggi) |
| `incident.bankTargets[0].accountNumber` | null | null | kosong (benar) | — | — | ya (tinggi) |
| `incident.bankTargets[0].accountHolder` | null | null | kosong (benar) | — | — | ya (tinggi) |

Field opsional/array yang dievaluasi: `victim.email` benar (conf 0,95).

### 8. `case-08-tanggal-relatif.json` — `case_sintetis_08`

Tanggal relatif: 'kemarin' diselesaikan terhadap referenceDate 2026-12-19 -> 2026-12-18 (conf 0,60), memicu ask-back.

- **Status ekstraksi:** `lengkap` · **Mode:** `mock_vision` (mock_vision) · **Siap Gerbang 1:** tidak · **Kelengkapan wajib:** 9/9 terisi, 0 kosong, 0 konflik (100%).

- **Bukti:** `ev_01` (screenshot_chat, mode `mock_vision`, 4 baris, 7 field).

- **Warning:** `tanggal: tanggal relatif 'kemarin' diselesaikan terhadap referenceDate 2026-12-19`.

- **Ask-back:** `q_01` `incident.occurredAt` (tinggi: tanggal relatif diselesaikan terhadap referenceDate).

| Field wajib | Ekspektasi | Hasil | Status | Confidence (pita) | Sumber | Ditanyakan |
|---|---|---|---|---|---|---|
| `victim.name` | Rina Kartika | Rina Kartika | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `victim.phone` | 0812-0000-0001 | 0812-0000-0001 | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `counterparty.sellerName` | Toko Sinar Jaya | Toko Sinar Jaya | benar | 0,72 (Sedang) | `screenshot_chat` | tidak |
| `incident.occurredAt` | 2026-12-18 | 2026-12-18 | benar | 0,60 (Rendah) | `screenshot_chat` | ya (tinggi) |
| `incident.lossAmount` | 500000 | 500000 | benar | 0,98 (Tinggi) | `screenshot_chat` | tidak |
| `incident.paymentMethod` | transfer_bank | transfer_bank | benar | 0,88 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].bank` | BCA | BCA | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].accountNumber` | 5271048392 | 5271048392 | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].accountHolder` | Budi Santoso | Budi Santoso | benar | 0,94 (Tinggi) | `screenshot_chat` | tidak |

Field opsional/array yang dievaluasi: `victim.email` benar (conf 0,95); `incident.channel` benar (conf 0,75); `incident.bankTargets` benar (conf 0,94).

### 9. `case-09-ewallet.json` — `case_sintetis_09`

E-wallet: transfer DANA ke nomor e-wallet (bukan rekening bank); metode ewallet; bankTargets menyimpan nomor e-wallet. Aturan QRIS diuji di parser unit test.

- **Status ekstraksi:** `lengkap` · **Mode:** `mock_vision` (mock_vision) · **Siap Gerbang 1:** ya · **Kelengkapan wajib:** 9/9 terisi, 0 kosong, 0 konflik (100%).

- **Bukti:** `ev_01` (screenshot_chat, mode `mock_vision`, 2 baris, 4 field), `ev_02` (bukti_transfer, mode `mock_vision`, 6 baris, 4 field).

- **Ask-back:** tidak ada.

| Field wajib | Ekspektasi | Hasil | Status | Confidence (pita) | Sumber | Ditanyakan |
|---|---|---|---|---|---|---|
| `victim.name` | Rina Kartika | Rina Kartika | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `victim.phone` | 0812-0000-0001 | 0812-0000-0001 | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `counterparty.sellerName` | Toko Sinar Jaya | Toko Sinar Jaya | benar | 0,72 (Sedang) | `screenshot_chat` | tidak |
| `incident.occurredAt` | 2026-12-18T14:05:00+07:00 | 2026-12-18T14:05:00+07:00 | benar | 0,90 (Tinggi) | `bukti_transfer` | tidak |
| `incident.lossAmount` | 500000 | 500000 | benar | 0,98 (Tinggi) | `bukti_transfer` | tidak |
| `incident.paymentMethod` | ewallet | ewallet | benar | 0,80 (Sedang) | `screenshot_chat` | tidak |
| `incident.bankTargets[0].bank` | DANA | DANA | benar | 0,85 (Tinggi) | `bukti_transfer` | tidak |
| `incident.bankTargets[0].accountNumber` | 081200000001 | 081200000001 | benar | 0,85 (Tinggi) | `bukti_transfer` | tidak |
| `incident.bankTargets[0].accountHolder` | Budi Santoso | Budi Santoso | benar | 0,85 (Tinggi) | `bukti_transfer` | tidak |

Field opsional/array yang dievaluasi: `victim.email` benar (conf 0,95); `counterparty.platform` benar (conf 0,75); `incident.channel` benar (conf 0,75); `incident.bankTargets` benar (conf 0,85).

### 10. `case-10-field-wajib-kosong.json` — `case_sintetis_10`

Field wajib kosong: bukti transfer tanpa nama pemilik rekening (a.n) -> bankTargets.accountHolder null + pertanyaan spesifik.

- **Status ekstraksi:** `sebagian` · **Mode:** `mock_vision` (mock_vision) · **Siap Gerbang 1:** tidak · **Kelengkapan wajib:** 8/9 terisi, 1 kosong, 0 konflik (88,89%).

- **Bukti:** `ev_01` (screenshot_chat, mode `mock_vision`, 1 baris, 3 field), `ev_02` (bukti_transfer, mode `mock_vision`, 6 baris, 4 field).

- **Ask-back:** `q_01` `incident.bankTargets[0].accountHolder` (tinggi: tidak ditemukan di bukti).

| Field wajib | Ekspektasi | Hasil | Status | Confidence (pita) | Sumber | Ditanyakan |
|---|---|---|---|---|---|---|
| `victim.name` | Rina Kartika | Rina Kartika | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `victim.phone` | 0812-0000-0001 | 0812-0000-0001 | benar | 0,95 (Tinggi) | `user_input` | tidak |
| `counterparty.sellerName` | Toko Sinar Jaya | Toko Sinar Jaya | benar | 0,72 (Sedang) | `screenshot_chat` | tidak |
| `incident.occurredAt` | 2026-12-18T14:05:00+07:00 | 2026-12-18T14:05:00+07:00 | benar | 0,90 (Tinggi) | `bukti_transfer` | tidak |
| `incident.lossAmount` | 1000000 | 1000000 | benar | 0,98 (Tinggi) | `bukti_transfer` | tidak |
| `incident.paymentMethod` | transfer_bank | transfer_bank | benar | 0,88 (Tinggi) | `bukti_transfer` | tidak |
| `incident.bankTargets[0].bank` | BCA | BCA | benar | 0,90 (Tinggi) | `bukti_transfer` | tidak |
| `incident.bankTargets[0].accountNumber` | 5271048392 | 5271048392 | benar | 0,90 (Tinggi) | `bukti_transfer` | tidak |
| `incident.bankTargets[0].accountHolder` | null | null | kosong (benar) | — | — | ya (tinggi) |

Field opsional/array yang dievaluasi: `victim.email` benar (conf 0,95); `incident.channel` benar (conf 0,75); `incident.bankTargets` benar (conf 0,90).

---

## 6. Keterbatasan dan ancaman validitas (jujur)

1. **Provider vision di-mock.** Sepuluh fixture memakai `mock_vision.lines` — transkrip teks sintetis — bukan OCR/LLM vision asli atas piksel gambar. Yang teruji adalah kontrak, parser deterministik, aturan confidence, konflik, fallback, ask-back, timeline, dan validasi `ReportDraft`. Akurasi vision nyata pada screenshot buram/miring/bahasa campur **belum diukur**.
2. **Adapter live ada tetapi belum diuji ke provider produksi.** `BELA_VISION_MODE=live|auto` + `BELA_VISION_ENDPOINT` diuji terhadap server HTTP lokal di [`extraction.test.ts`](../src/lib/extraction/extraction.test.ts): sukses 200 (`vision_llm`), HTTP 500 dengan retry 1× lalu fallback `ocr_text` (≤0,70), endpoint tidak diset → unreadable jujur, dan mode `auto` jatuh ke fixture mock berlabel + warning. Prompt live ada di [`prompt.ts`](../src/lib/extraction/prompt.ts), belum divalidasi dengan model vision sungguhan.
3. **Risiko overfitting set uji.** 10 kasus dan ekspektasinya disusun oleh penulis yang sama dengan parser. Meski fixture dirancang menantang (nominal `1,5jt`/`2jt aja`, `kemarin`, saldo/biaya/admin, rekening pengirim vs penerima, dua rekening tujuan, konflik chat vs bukti, e-wallet, tanpa `a.n`, bukti tidak terbaca), hasil **10/10 bukan estimasi akurasi populasi**. Set ini adalah **uji regresi**; diperlukan uji tambahan dengan sampel nyata/anonim atau set buta dari QA sebelum mengklaim akurasi lapangan.
4. **Cakupan format.** Parser deterministik dirancang untuk bahasa Indonesia/Inggris pada teks yang terbaca. Mutasi diuji sebagai teks terstruktur (bukan PDF/gambar pindai), QRIS diuji di unit test parser (bukan fixture end-to-end), dan e-wallet diuji untuk DANA. Format bank/ewallet lain, nominal dengan pemisah tidak lazim, atau OCR berkualitas rendah dapat menurunkan hasil.
5. **Semua data sintetis.** Nama, nomor rekening, nomor telepon, email (domain `.test`), dan transaksi fiktif; tidak ada data pribadi asli yang diproses.
6. **Ambang confidence adalah prioritas pemeriksaan**, bukan probabilitas kebenaran hukum. Confidence 0,98 dari parser bukan jaminan fakta benar; semua field tetap `belum_diverifikasi` sampai Gerbang 1.
7. **Tidak ada klaim hasil.** Evaluasi ini tidak menyatakan BELA mengembalikan uang atau terhubung ke institusi mana pun; laporan adalah draft untuk diperiksa korban.

---

## 7. Reproduksi & cakupan pengujian

Dari root repo:

```bash
# 1. Jalankan evaluasi 10 kasus (mencetak JSON lengkap: summary + per-field per-case)
npx tsx src/lib/extraction/evaluation-cli.ts

# 2. Tes parser + ekstraksi end-to-end + live adapter lokal + evaluasi
npx tsx --test src/lib/extraction/*.test.ts
```

Hasil saat laporan ini disusun:

- `npx tsx --test src/lib/extraction/*.test.ts` → **44 tes lulus, 0 gagal** (diukur 20 Des 2026 pada main `2d40b79`; sebelumnya tertulis 31/30):
  - `parsers.test.ts` — aturan parser deterministik (nominal, rekening/bank/pemilik, tanggal/waktu, mutasi debit vs kredit, e-wallet, QRIS, metode, telepon, referensi, pita confidence).
  - `extraction.test.ts` — 10 fixture end-to-end + `validateReportDraft`, merge/konflik, `recomputeReportDraft`, penolakan fixture non-sintetis, mode fixture tanpa jaringan, adapter live via server HTTP lokal (sukses, HTTP 500 + retry 1× + fallback OCR, endpoint tidak diset, mode auto).
  - `evaluate.test.ts` — mengunci metrik laporan ini (10/10 kasus, 0 field salah/terlewat, 3/3 anti-jebakan, cap fallback, konflik, ask-back).
- `validateReportDraft` → `{ ok: true }` untuk 10/10 kasus; `npx eslint src/lib/extraction` bersih; typecheck modul ekstraksi (tsc scoped pada `src/lib/extraction/**`) exit 0. Catatan historis: saat laporan awal disusun, `npx tsc --noEmit` seluruh repo masih memuat error WIP Frontend `src/app/page.tsx` (`./ui/IncidentRoom` belum ada); kondisi repo terkini dicatat di `docs/QA-STATUS.md`.
- `npm test` di root repo menjalankan seluruh `src/**/*.test.ts` termasuk tes ekstraksi; per 21 Des 2026 suite repo **223/223** lulus (uji regresi sintetis, bukan klaim bebas bug/100%).

---

## 8. Bagian siap kutip untuk Proposal Teknis & README (untuk QA)

### 8.1 Untuk Proposal Teknis (paragraf ringkas, ±150 kata)

> BELA mengubah bukti penipuan belanja online yang berserak menjadi field laporan yang dapat diperiksa manusia. Pipeline ekstraksi memakai parser deterministik untuk nominal rupiah, nomor rekening/e-wallet, bank, tanggal/waktu, dan metode pembayaran; bacaan vision dibatasi pada teks yang terlihat, dan setiap nilai membawa sumber, kutipan bukti, serta skor confidence. Nilai yang tidak ditemukan selalu `null` — tidak pernah placeholder — dan field wajib yang kosong, berkonflik, atau berconfidence di bawah 0,70 memicu pertanyaan spesifik alih-alih tebakan. Konflik antar-bukti disajikan sebagai opsi untuk dipilih manusia. Bila bacaan vision gagal, jalur fallback deterministik dipakai dengan confidence dibatasi 0,70, atau bukti ditandai tidak terbaca. Pada 10 kasus uji sintetis, seluruh ekspektasi terpenuhi: 107 field benar, 0 salah, 0 field wajib terlewat; 3 dari 3 anti-jebakan lolos; 18 pertanyaan ask-back dan 1 konflik tidak dipilih otomatis. Evaluasi ini memakai transkrip mock vision; provider live belum diuji ke layanan produksi, sehingga klaim dibatasi pada kontrak, parser, dan perilaku fallback yang teruji.

### 8.2 Untuk README (dapat ditempel di bagian fitur/cara kerja)

```markdown
### Ekstraksi bukti & evaluasi

- Kode: `src/lib/extraction/**` (TypeScript) — `extractEvidence` untuk tool `vision.extract`, `buildReportDraft` dan `recomputeReportDraft` untuk menyusun/menghitung ulang `ReportDraft` v1.0 (timeline, `missingFields`, `openQuestions`, `kelengkapan`).
- Parser deterministik untuk nominal rupiah, nomor rekening/e-wallet, bank, tanggal/waktu (termasuk tanggal relatif + `referenceDate`), mutasi (debit vs kredit), dan metode pembayaran. Nilai kosong selalu `null`; field wajib `< 0,70` memicu ask-back; konflik antar-bukti tidak dipilih otomatis.
- 10 kasus uji sintetis di `fixtures/cases/**`; laporan evaluasi lengkap: [`docs/EVALUATION-REPORT.md`](EVALUATION-REPORT.md).
- Ringkasan hasil: 10/10 kasus lulus ekspektasi, 107 field benar / 0 salah / 0 field wajib terlewat, 3/3 anti-jebakan lolos, 18 pertanyaan ask-back prioritas tinggi, 1 konflik dengan opsi, fallback OCR dibatasi ≤ 0,70, bukti tidak terbaca ditandai jujur, `validateReportDraft` 10/10 `ok`.
- Jalankan sendiri: `npx tsx src/lib/extraction/evaluation-cli.ts`; tes: `npx tsx --test src/lib/extraction/*.test.ts`.
- **Catatan jujur:** seluruh data sintetis; 10 fixture memakai transkrip `mock_vision`, bukan OCR/LLM asli. Adapter live opsional (`BELA_VISION_MODE=live|auto`) sudah diuji terhadap server HTTP lokal (sukses + gagal/retry/fallback) tetapi belum ke provider vision produksi. Hasil 10/10 adalah uji regresi, bukan estimasi akurasi lapangan.
```

### 8.3 Petunjuk pemetaan rubrik untuk QA

- **Fungsi & kualitas teknis:** bukti ada di §1–§5 (angka nyata dari skrip) + jejak tes yang dapat dijalankan ulang; tidak ada klaim di luar yang teruji.
- **Implementasi agen & kolaborasi manusia:** ask-back field wajib `< 0,70`, konflik dengan `options`, `siapGerbang1` yang menahan 5 kasus belum lengkap/konflik/confidence rendah, dan `recomputeReportDraft` setelah koreksi Gerbang 1.
- **Kejujuran & batas klaim:** §6 memisahkan yang teruji (parser, kontrak, fallback, kegagalan jujur) dari yang di-mock (vision asli, provider live); tidak ada kalimat terlarang README.

---

## 9. Berkas terkait

- Fixture & ekspektasi: [`fixtures/cases/`](../fixtures/cases/) · [`fixtures/cases/README.md`](../fixtures/cases/README.md)
- Modul ekstraksi & README integrasi: [`src/lib/extraction/`](../src/lib/extraction/) · [`README.md`](../src/lib/extraction/README.md)
- Skrip evaluasi: [`evaluate.ts`](../src/lib/extraction/evaluate.ts) · [`evaluation-cli.ts`](../src/lib/extraction/evaluation-cli.ts) · tes [`evaluate.test.ts`](../src/lib/extraction/evaluate.test.ts)
- Kontrak: [`docs/EXTRACTION-CONTRACT.md`](EXTRACTION-CONTRACT.md) · JSON Schema [`spikes/chat-to-json/schema/laporan.schema.json`](../spikes/chat-to-json/schema/laporan.schema.json)
- Dokumen terkait: [SPEC.md](SPEC.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [TEST-PLAN.md](TEST-PLAN.md) · [DELIVERABLES.md](DELIVERABLES.md)
