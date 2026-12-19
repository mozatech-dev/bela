# Fixture Sintetis BELA

> **SEMUA DATA DI SINI SINTETIS** — nama, nomor rekening, nomor telepon, email, toko, dan transaksi adalah buatan untuk pengujian. Bukan data pribadi atau transaksi asli. Setiap file JSON memiliki `"sintetis": true` dan spike menolak menjalankan fixture yang tidak berlabel sintetis.

> **Sprint 1:** set kanonik 10 kasus uji untuk modul TypeScript ada di [`fixtures/cases/`](cases/) (lihat [`cases/README.md`](cases/README.md)). Folder ini mempertahankan 3 fixture + screenshot untuk spike Sprint 0.

Tiga kasus uji untuk kontrak [`docs/EXTRACTION-CONTRACT.md`](../docs/EXTRACTION-CONTRACT.md) dan spike [`spikes/chat-to-json/`](../spikes/chat-to-json/):

| Fixture | Fokus | Bukti | Hasil yang diharapkan |
|---|---|---|---|
| [`case-01-lengkap.json`](case-01-lengkap.json) | Screenshot chat lengkap: penjual, bank, rekening, pemilik, nominal, tanggal, waktu. | 1 screenshot chat sintetis | Semua field wajib terisi; `extraction.status: "lengkap"`; `siapGerbang1: true`; 0 pertanyaan; semua field `belum_diverifikasi`. |
| [`case-02-bukti-kurang.json`](case-02-bukti-kurang.json) | Bukti kurang: hanya chat singkat. Tidak ada bank/rekening/pemilik/metode; nominal hanya disebut sebagai harga (`2jt aja`); tanggal hanya `kemarin`. | 1 screenshot chat sintetis | Field wajib kosong `null` + `belum_ada`; nominal (conf 0,55) dan tanggal relatif (conf 0,60) ditandai dan ditanyakan; 8 pertanyaan prioritas `tinggi`; `extraction.status: "sebagian"`; `siapGerbang1: false`. Tidak ada nilai karangan. |
| [`case-03-fallback-ambigu.json`](case-03-fallback-ambigu.json) | Chat + bukti transfer dengan jebakan: `1,5jt`, `kemarin`, rekening pengirim vs penerima, biaya admin & saldo, nomor referensi; mock vision disimulasikan gagal untuk bukti transfer sehingga fallback deterministik ke `ocr_text` dipakai. | 1 screenshot chat + 1 ilustrasi bukti transfer | Nilai benar (1.500.000; 18/12/2026 14:05 WIB; rekening tujuan 5271048392, bukan 8801122334; bukan 5.000); `modesUsed: ["mock_vision", "fallback_deterministic"]`; confidence field asal fallback ≤ 0,70; warning fallback; `siapGerbang1: true`. |

## Isi tiap fixture

- `sintetis: true` dan `label` — penanda wajib.
- `input` — masukan sintetis: `caseId`, `createdAt`, `referenceDate` (untuk tanggal relatif), `konteks_pelapor` (isian formulir, `user_input`), `evidence[]` berisi `evidence_id`, `sumber`, `file`, `uploadedAt`, `mock_vision` (`{status: "ok", lines: [...]}` atau `{status: "error", error: "..."}`), dan `ocr_text` sebagai jalur fallback.
- `harapan` — hasil yang harus cocok dengan output spike (dipakai `test_spike.py`): status, `siap_gerbang_1`, nilai per path, field yang harus kosong, daftar pertanyaan prioritas tinggi.

Catatan: `mock_vision.lines` adalah **transkrip tiruan** yang dibaca provider mock. PNG di `fixtures/screenshots/` adalah ilustrasi sintetis yang digambar oleh [`spikes/chat-to-json/tools/make_screenshots.py`](../spikes/chat-to-json/tools/make_screenshots.py); mock vision tidak membaca piksel PNG dan tidak ada OCR/LLM asli yang dipanggil pada spike ini.

## Identitas sintetis yang dipakai

- Nama: `Rina Kartika` (korban), `Toko Sinar Jaya` (penjual), `Budi Santoso` (pemilik rekening tujuan).
- Email: `rina.sintetis@contoh.test` (domain `.test` tidak untuk publik).
- Telepon: `0812-0000-0001`.
- Rekening: `5271048392` (tujuan), `8801122334` (pengirim/pribadi), `3170098765` (contoh di unit test); semua fiktif.
- No. referensi: `9081726354`.

## Menjalankan

Dari root repo:

```bash
python3 spikes/chat-to-json/extract.py --fixture fixtures/case-01-lengkap.json
python3 spikes/chat-to-json/extract.py --fixture fixtures/case-02-bukti-kurang.json
python3 spikes/chat-to-json/extract.py --fixture fixtures/case-03-fallback-ambigu.json
python3 -m unittest discover -s spikes/chat-to-json -p 'test_*.py' -v
```
