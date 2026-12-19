# `fixtures/cases` — 10 Kasus Uji Sintetis (Sprint 1)

> **SEMUA DATA SINTETIS** — nama, nomor rekening, nomor telepon, email, toko, dan transaksi fiktif. Setiap file memiliki `"sintetis": true` dan label "SINTETIS — data buatan untuk uji, bukan data asli". Fixture dengan `sintetis !== true` ditolak/diabaikan modul ekstraksi.

Format flat (dipakai `src/lib/extraction/fixtures.ts`):

- `caseId`, `createdAt`, `referenceDate`, `konteks_pelapor` (`nama`, `telepon`, `email` — isian formulir, `user_input`).
- `evidence[]`: `evidence_id`, `sumber` (`screenshot_chat|bukti_transfer|mutasi|tautan`), `storageKey` (`fixture://<caseId>/<evidenceId>`), `mimeType`, `sha256` (nilai sintetis `synthetic-sha256-...`), `file`, `uploadedAt`, `mock_vision` (`{status:"ok", lines:[...]}` atau `{status:"error", error:"..."}`), `ocr_text` (jalur fallback deterministik).
- `harapan`: ekspektasi yang diuji `src/lib/extraction/extraction.test.ts` (nilai per path, field kosong/konflik, `missingFields`, pertanyaan prioritas tinggi, mode, source, confidence maksimum, warning/error).

`mock_vision.lines` adalah **transkrip tiruan** yang dibaca provider mock — bukan OCR/LLM atas piksel gambar. Tidak ada API vision asli yang dipanggil di fixture.

## Daftar kasus

| # | File | Fokus | Ekspektasi kunci |
|---|---|---|---|
| 1 | `case-01-lengkap.json` | Screenshot chat lengkap: penjual, bank, rekening, pemilik, nominal, tanggal+jam. | `lengkap`, `siapGerbang1: true`, 0 pertanyaan; nominal 750.000; BCA 5271048392 a.n Budi Santoso; `2026-12-18T14:05:00+07:00`. |
| 2 | `case-02-bukti-kurang.json` | Bukti kurang: hanya chat singkat; nominal hanya harga (`2jt aja`), tanggal `kemarin`, tanpa bank/rekening/pemilik/metode/identitas pelapor. | `sebagian`, `siapGerbang1: false`, 8 pertanyaan `tinggi`; field wajib kosong `null`/`belum_ada` (tanpa karangan); nominal conf 0,55; tanggal relatif conf 0,60. |
| 3 | `case-03-fallback-ambigu.json` | Vision simulasi gagal pada bukti transfer → fallback `ocr_text` (conf ≤ 0,70); `1,5jt`, `kemarin`, rekening pengirim vs penerima, biaya admin & saldo diabaikan, nomor referensi. | `lengkap`, `siapGerbang1: true`, 0 pertanyaan; mode `mock_vision`; `modesUsed: ["mock_vision","fallback_deterministic"]`; nominal 1.500.000 (bukan 5.000); rekening tujuan 5271048392 (bukan 8801122334); `occurredAt` conf ≤ 0,70; warning fallback + error vision. |
| 4 | `case-04-mutasi.json` | Bukti mutasi: `Debit: Rp1.500.000` dipakai; `Kredit`, `Biaya admin`, `Saldo` diabaikan; tanggal/waktu + rekening tujuan dari mutasi. | `lengkap`, `siapGerbang1: true`; field nominal/tanggal/bankTargets bersumber `mutasi`; nominal 1.500.000 bukan 500.000. |
| 5 | `case-05-multi-rekening.json` | Dua rekening tujuan berbeda dari chat (BCA a.n Budi, BRI a.n Siti) + bukti transfer ke BCA. | `lengkap`; `bankTargets` berisi 2 entri unik sesuai urutan kemunculan; `evidenceIds` gabungan. |
| 6 | `case-06-konflik-antar-bukti.json` | Chat menyebut `1,5jt`, bukti transfer menulis `Rp1.700.000`. | `sebagian`, `siapGerbang1: false`; `incident.lossAmount` `verification: "konflik"`, `value: null`, `options: [1700000, 1500000]`; `missingFields: ["incident.lossAmount"]`; 1 pertanyaan `tinggi` dengan options. |
| 7 | `case-07-tidak-terbaca.json` | Vision gagal dan tidak ada `ocr_text`. | `gagal`; `unreadable: true`; field bukti `null`/`belum_ada`; 7 pertanyaan `tinggi`; `timeline: []`; error vision tercatat; identitas pelapor dari formulir tetap ada. |
| 8 | `case-08-tanggal-relatif.json` | `kemarin` dengan `referenceDate: 2026-12-19`. | `occurredAt: "2026-12-18"` conf ≤ 0,65; semua wajib terisi tetapi ada 1 pertanyaan `tinggi` (ask-back tanggal) → `siapGerbang1: false`. |
| 9 | `case-09-ewallet.json` | Transfer DANA ke nomor e-wallet `0812-0000-0001` a.n Budi Santoso (bukan rekening bank). | `lengkap`, `siapGerbang1: true`; `paymentMethod: "ewallet"`; `bankTargets: [{bank:"DANA", accountNumber:"081200000001", accountHolder:"Budi Santoso"}]`. Aturan QRIS diuji di `parsers.test.ts`. |
| 10 | `case-10-field-wajib-kosong.json` | Bukti transfer tanpa `a.n` (nama pemilik tidak ada). | `sebagian`, `siapGerbang1: false`; `accountHolder: null`; `missingFields: ["incident.bankTargets[0].accountHolder"]`; 1 pertanyaan `tinggi` field tersebut. |

## Berkas bukti sintetis (untuk upload UI/API default)

Semua 17 entri bukti di 10 kasus memiliki `file` unik di `fixtures/screenshots/` (basename unik, semuanya berawalan `sintetis-`). Backend `resolveFixtureHint` memetakan basename `fileName` unggahan ke fixture `fixture:<caseId>:<evidenceId>`, sehingga seluruh kasus dapat dipilih lewat upload default tanpa override env. PNG adalah ilustrasi sintetis; `mock_vision` tetap membaca transkrip fixture, bukan piksel PNG.

| Kasus | Berkas bukti (path relatif repo) |
|---|---|
| `case-01-lengkap` | `fixtures/screenshots/sintetis-01-chat.png` (ev_01) |
| `case-02-bukti-kurang` | `fixtures/screenshots/sintetis-02-bukti-kurang.png` (ev_01) |
| `case-03-fallback-ambigu` | `fixtures/screenshots/sintetis-03-chat.png` (ev_01), `fixtures/screenshots/sintetis-03-bukti-transfer.png` (ev_02) |
| `case-04-mutasi` | `fixtures/screenshots/sintetis-04-chat.png` (ev_01), `fixtures/screenshots/sintetis-04-mutasi.png` (ev_02) |
| `case-05-multi-rekening` | `fixtures/screenshots/sintetis-05-chat-a.png` (ev_01), `fixtures/screenshots/sintetis-05-chat-b.png` (ev_02), `fixtures/screenshots/sintetis-05-bukti-transfer.png` (ev_03) |
| `case-06-konflik-antar-bukti` | `fixtures/screenshots/sintetis-06-chat.png` (ev_01), `fixtures/screenshots/sintetis-06-bukti-transfer.png` (ev_02) |
| `case-07-tidak-terbaca` | `fixtures/screenshots/sintetis-07-tidak-terbaca.png` (ev_01; ilustrasi buram) |
| `case-08-tanggal-relatif` | `fixtures/screenshots/sintetis-08-chat.png` (ev_01) |
| `case-09-ewallet` | `fixtures/screenshots/sintetis-09-chat.png` (ev_01), `fixtures/screenshots/sintetis-09-bukti-ewallet.png` (ev_02) |
| `case-10-field-wajib-kosong` | `fixtures/screenshots/sintetis-10-chat.png` (ev_01), `fixtures/screenshots/sintetis-10-bukti-transfer.png` (ev_02) |

## Identitas sintetis yang dipakai

- Nama: `Rina Kartika` (korban), `Toko Sinar Jaya` (penjual), `Budi Santoso`, `Siti Aminah` (pemilik rekening/e-wallet fiktif).
- Email: `rina.sintetis@contoh.test` (domain `.test`). Telepon: `0812-0000-0001`.
- Rekening: `5271048392` (BCA), `3170098765` (BRI), `8801122334` (pengirim/pribadi). E-wallet: `081200000001`. No. referensi: `9081726354`. Semua fiktif.

## Menjalankan

Dari root repo:

```bash
npx tsx --test src/lib/extraction/*.test.ts
```

Tes memuat semua file di `fixtures/cases/`, membangun `VisionExtractInput` lewat `buildFixtureInputs(caseId)`, menjalankan `extractEvidence` per bukti, menyusun `ReportDraft` lewat `buildReportDraft`, lalu memeriksa `harapan` dan `validateReportDraft` (`{ ok: true }`).

> Catatan: 3 fixture lama di `fixtures/case-0*.json` + screenshot ilustrasi di `fixtures/screenshots/` dipertahankan untuk spike Sprint 0 (`spikes/chat-to-json/`). Fixture kanonik Sprint 1 ada di folder ini.
