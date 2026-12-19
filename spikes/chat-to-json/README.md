# Spike `chat-to-json` — Screenshot Chat → JSON Laporan

Spike Sprint 0 (G1 · 21 Des 2026) milik BELA AI. Membuktikan kontrak [`docs/EXTRACTION-CONTRACT.md`](../../docs/EXTRACTION-CONTRACT.md): bukti sintetis → teks terlihat → parser deterministik → `ReportDraft` v1.0 yang tervalidasi JSON Schema.

> **Jujur soal cakupan:** provider vision di spike ini adalah **mock** (`mock_vision.py`) yang membaca `mock_vision.lines` dari fixture JSON, **bukan** OCR/LLM asli atas piksel PNG. Tidak ada API key yang dipakai. Yang benar-benar teruji: kontrak, parser deterministik, fallback, penanganan bukti kurang, dan validasi skema terhadap 3 fixture sintetis. Prompt/vision asli menyusul di Sprint 1.

## Isi folder

| File | Fungsi |
|---|---|
| `extract.py` | CLI + perakit `ReportDraft` (field, confidence, timeline, `missingFields`, `openQuestions`, `kelengkapan`). |
| `parsers.py` | Parser deterministik: nominal, rekening/bank/pemilik, tanggal/waktu, metode, penjual/platform, URL, telepon, nomor referensi. Murni stdlib. |
| `mock_vision.py` | Provider mock (labeled) — mengembalikan baris dari fixture atau error simulasi. |
| `schema/laporan.schema.json` | JSON Schema Draft 2020-12 untuk JSON laporan. |
| `test_spike.py` | 30 unit test parser + 3 fixture end-to-end + fallback + kegagalan total + validasi schema. |
| `tools/make_screenshots.py` | Menggambar screenshot sintetis (ilustrasi) ke `fixtures/screenshots/`. |
| `output/` | Hasil nyata 3 fixture (`case-*.json`) + `test-run.txt`. |

## Cara menjalankan

Dari root repo `/opt/data/bela`:

```bash
# 1. Jalankan 3 fixture sintetis
for f in fixtures/case-01-lengkap.json fixtures/case-02-bukti-kurang.json fixtures/case-03-fallback-ambigu.json; do
  b=$(basename "$f")
  python3 spikes/chat-to-json/extract.py --fixture "$f" --out "spikes/chat-to-json/output/$b"
done

# 2. Jalankan tes (parser + fixture + JSON Schema)
python3 -m unittest discover -s spikes/chat-to-json -p 'test_*.py' -v

# 3. (Opsional) gambar ulang screenshot sintetis
python3 spikes/chat-to-json/tools/make_screenshots.py
```

Tidak butuh paket eksternal selain Python 3 dan `jsonschema` (opsional; bila tidak ada, tes schema dilewati — di mesin ini `jsonschema` 4.26 terpasang dan schema divalidasi). `tools/make_screenshots.py` butuh Pillow.

## Bukti output (dijalankan 19 Des 2026)

```
$ python3 spikes/chat-to-json/extract.py --fixture fixtures/case-01-lengkap.json --out spikes/chat-to-json/output/case-01-lengkap.json
OK case_sintetis_01 -> spikes/chat-to-json/output/case-01-lengkap.json
$ python3 spikes/chat-to-json/extract.py --fixture fixtures/case-02-bukti-kurang.json --out spikes/chat-to-json/output/case-02-bukti-kurang.json
OK case_sintetis_02 -> spikes/chat-to-json/output/case-02-bukti-kurang.json
$ python3 spikes/chat-to-json/extract.py --fixture fixtures/case-03-fallback-ambigu.json --out spikes/chat-to-json/output/case-03-fallback-ambigu.json
OK case_sintetis_03 -> spikes/chat-to-json/output/case-03-fallback-ambigu.json

$ python3 -m unittest discover -s spikes/chat-to-json -p 'test_*.py'
..............................
----------------------------------------------------------------------
Ran 30 tests in 0.197s

OK
```

Ringkasan hasil per kasus (nilai aktual di `output/`):

| Kasus | `extraction.mode` | `extraction.status` | `siapGerbang1` | Pertanyaan | Sorotan |
|---|---|---|---|---|---|
| `case-01-lengkap` | `mock_vision` | `lengkap` | `true` | 0 | nominal 750.000, BCA 5271048392 a.n Budi Santoso, 2026-12-18T14:05:00+07:00, semua `belum_diverifikasi` |
| `case-02-bukti-kurang` | `mock_vision` | `sebagian` | `false` | 8 (semua `tinggi`) | nominal 2.000.000 conf 0,55 (konteks harga) → ditanya; tanggal `2026-12-18` conf 0,60 (relatif `kemarin`) → ditanya; 6 field wajib kosong → `null` + pertanyaan |
| `case-03-fallback-ambigu` | `mock_vision` (`modesUsed`: mock + fallback) | `lengkap` | `true` | 0 | vision ev_02 gagal (simulasi) → fallback `ocr_text`; nominal 1.500.000 (bukan 5.000); rekening tujuan 5271048392 (bukan pengirim 8801122334); confidence field fallback ≤ 0,70; warning tercatat |

Detail hasil lengkap ada di:
- [`output/case-01-lengkap.json`](output/case-01-lengkap.json)
- [`output/case-02-bukti-kurang.json`](output/case-02-bukti-kurang.json)
- [`output/case-03-fallback-ambigu.json`](output/case-03-fallback-ambigu.json)
- [`output/test-run.txt`](output/test-run.txt)

## Yang teruji vs di-mock

**Teruji nyata:**
- Aturan parser deterministik (nominal Indonesia, sufiks `jt/rb`, pengecualian saldo/admin, konteks penawaran, rekening pengirim vs penerima, normalisasi rekening, penolakan placeholder/nominal/nomor referensi, tanggal eksplisit/relatif/ambigu, waktu berkonteks, telepon).
- End-to-end 3 fixture: nilai per path, confidence, status verifikasi, `missingFields`, `openQuestions`, `timeline`, `kelengkapan`.
- Fallback saat vision gagal (mock error → `ocr_text` → confidence ≤ 0,70 + warning) dan kegagalan total (JSON valid, semua field `null` + pertanyaan, `mode: "gagal"`).
- Validasi ketiga output terhadap JSON Schema (`Draft202012Validator`).
- Penolakan fixture dengan `sintetis: false`.

**Di-mock / belum teruji:**
- Vision asli (LLM/OCR pada gambar) belum dipanggil; `mock_vision.lines` adalah transkrip sintetis.
- PNG di `fixtures/screenshots/` tidak dibaca pikselnya oleh pipeline — hanya ilustrasi untuk review/demo.
- Parser mutasi dan multi-rekening tujuan belum diuji khusus.
- Semua identitas fiktif (`sintetis: true`).

## Memakai provider asli nanti

Kontrak `extension point`: ganti `mock_vision.run_mock_vision(evidence)` dengan panggilan tool `vision.extract` asli yang mengembalikan bentuk yang sama (`{ok, lines, error}`) atau terstruktur, lalu tetap jalankan `parsers.py` untuk nominal/rekening/tanggal. Laporkan `extraction.mode: "vision_llm"` dan `providerLabel` sesuai provider nyata; jangan pernah melaporkan `mock_vision` sebagai `vision_llm`.
