# Poster 4:5 + QR BELA — versi final (screenshot asli + URL publik)

File: `poster/bela-poster-4x5.png` (1080×1350 px, 4:5, sRGB) dan `poster/bela-poster-4x5.pdf` (embed 2x, 360×450 pt).

Konsep dan aturan lengkap: [`../docs/POSTER-CONCEPT.md`](../docs/POSTER-CONCEPT.md), [`../docs/DESIGN.md`](../docs/DESIGN.md), [`../docs/Poster_4x5_Brief.pdf`](../docs/Poster_4x5_Brief.pdf), dan larangan klaim [`../README.md`](../README.md).

## Status saat ini

Sudah final:
- Ukuran 1080×1350 px (4:5), ekspor PNG sRGB (profil ICC sRGB tertanam) + PDF 360×450 pt; margin 72 px; ikon Lucide (path resmi dari `lucide-react`, `src/icons.json`; kartu "Kumpulkan bukti" memakai **CloudUpload**); font Plus Jakarta Sans (self-host, `fonts/`, lisensi OFL — `fonts/OFL.txt`); palet & kontras DESIGN §1; tanpa emoji; tanpa klaim terlarang.
- Copy: overline "Satu ruang insiden. Enam langkah agen. Satu tombol manusia.", headline "Bukti jadi berkas.", baris fitur "Unggah bukti → agen rakit → Anda yang tekan Setujui.", 3 fitur (Kumpulkan bukti, Enam langkah agen, Satu tombol manusia), disclaimer "Semua dokumen adalah draft untuk diperiksa. Tidak ada janji hasil. Data demo sintetis."
- **Visual utama = komposit panel dari tangkapan layar asli** layar review dari deployment publik: sumber `docs/assets/review-mobile.png` (780×15408, tampilan ponsel 390×844, data sintetis; diambil dari `https://web-production-25e004d4.up.railway.app`). Potongan asli disusun ulang tanpa mengubah isi menjadi dua kolom di panel 936×500:
  - kolom kiri (lebar 268 px): kartu **Gerbang 1 · Validasi fakta** (9/9 field siap), kartu **Gerbang 2 · Persetujuan kirim**, dan **action bar ponsel dengan tombol `Setujui`**;
  - kolom kanan (lebar 420 px): judul **Dokumen · 3 dari 3 draf siap** dan tiga kartu dokumen draf **Form IASC — Rekening BCA 5271••••392**, **Surat Pengaduan Bank — BCA**, dan **Aduan CekRekening** dengan label `DRAF — BELUM DISETUJUI`.
  - Tidak ada baris field/KTP yang ditampilkan di panel (sehingga tidak ada baris field terpotong di tepi panel). Keterangan di poster: "Tangkapan layar asli — layar review BELA (deployment publik) · data demo sintetis".
- **Metadata PDF final**: Author `Tim BELA · Tech League 2026`, Subject `Poster BELA 4:5 1080×1350 — final`.
- **QR final URL publik**: `https://web-production-25e004d4.up.railway.app` (tanpa login; `qr_placeholder: false`; **catatan 21 Des 2026:** URL root ini kini menampilkan landing, lalu satu klik `Mulai buat laporan` ke `/ruang-insiden` — QR & poster tidak diubah, tetap valid), label "Coba sendiri di handphone Anda" + URL. Spesifikasi: error correction **Q**, matriks 41×41 termasuk quiet zone 4 modul, sel 7,5 px@1x (15 px@2x), sisi QR **307,5 px** di area 312 px (panel 352 px), modul `#1A1D21` di atas putih. Cetak lebar 150 mm ≈ **42,7 mm**; 180 mm ≈ **51,2 mm** (≥ 40 mm). Matriks QR di PNG dicek piksel-per-piksel terhadap matriks `qrcode` untuk URL tersebut (0 selisih).

Status identitas tim: `"team_identity": "Tim BELA · Tech League 2026"` (nilai sementara yang disetujui Vibe coder; pemilik dapat mengganti nama/ID resmi belakangan lalu regenerate).

Tersisa sebelum/saat unggah final:
1. **Uji pindai QR di perangkat** (iOS + Android) saat poster ditampilkan/dicetak; belum dilakukan di mesin ini (tidak ada perangkat). Simpan bukti tanggal + tangkapan layar halaman yang terbuka.
2. Bila UI deployment berubah sebelum final (mis. teks/urutan layar review), ambil tangkapan layar baru dan regenerate agar poster sinkron dengan produk.
3. Bila pemilik memberi nama/ID tim final, ganti `team_identity` di `poster/src/config.json` lalu regenerate.

## Cara regenerate

Butuh Python 3 dengan `Pillow`, `qrcode`, `reportlab`.

```bash
# dari root repo
python3 -I poster/src/generate_poster.py
```

Konfigurasi saat ini (`poster/src/config.json`):

```json
{
  "headline": "Bukti jadi berkas.",
  "overline": "SATU RUANG INSIDEN · ENAM LANGKAH AGEN · SATU TOMBOL MANUSIA",
  "feature_line": "Unggah bukti → agen rakit → Anda yang tekan Setujui.",
  "team_identity": "Tim BELA · Tech League 2026",
  "url": "https://web-production-25e004d4.up.railway.app",
  "qr_placeholder": false,
  "output_png": "poster/bela-poster-4x5.png",
  "output_pdf": "poster/bela-poster-4x5.pdf",
  "screenshot": "docs/assets/review-mobile.png",
  "screenshot_column_gap": 24,
  "screenshot_columns": [
    { "width": 268, "gap": 10, "items": [
      { "crop": [32, 10162, 748, 10572] },
      { "crop": [32, 14210, 748, 14828] },
      { "crop": [0, 1412, 780, 1648] }
    ]},
    { "width": 420, "gap": 8, "items": [
      { "crop": [32, 10634, 748, 10734] },
      { "crop": [24, 10734, 756, 10990] },
      { "crop": [24, 11886, 756, 12095] },
      { "crop": [24, 12902, 756, 13112] }
    ]}
  ]
}
```

- Bila `screenshot` + `screenshot_columns` menunjuk file yang ada, poster menyusun komposit panel dari potongan asli (crop `[x1,y1,x2,y2]` dalam piksel sumber) dengan rasio dipertahankan. Bila file tidak ada, generator jatuh ke ilustrasi vektor berlabel jujur "Ilustrasi layar review · data demo sintetis".
- Bila URL publik berubah: ubah `url`, set `qr_placeholder` sesuai, regenerate, uji pindai ulang. Jangan set `qr_placeholder: true` untuk URL final.

## Berkas

- `poster/bela-poster-4x5.png` — ekspor 1080×1350 sRGB (profil ICC sRGB tertanam)
- `poster/bela-poster-4x5.pdf` — PDF 360×450 pt (127×158,75 mm) dengan gambar 2x (2160×2700)
- `poster/src/generate_poster.py` — generator layout (screenshot asli atau ilustrasi fallback)
- `poster/src/config.json` — teks, URL, identitas tim, jalur & crop screenshot
- `poster/src/icons.json` — path ikon Lucide (CloudUpload, ArrowUpFromLine, Upload, ListChecks, ShieldCheck, EyeOff, FileText, Clock, CircleCheck, CircleAlert, Send, Timer, Copy, Link) — **ISC License**, https://lucide.dev
- `poster/fonts/` — Plus Jakarta Sans Regular/Medium/SemiBold/Bold + `OFL.txt` (SIL Open Font License 1.1)

## Catatan aset & lisensi

- Font Plus Jakarta Sans © Tokotype / Jakarta Foundry, SIL Open Font License 1.1 — lihat `fonts/OFL.txt`.
- Ikon Lucide © Lucide Contributors, ISC License (lihat header lisensi di `src/components/icons.tsx` atau https://lucide.dev/license).
- Data pada tangkapan layar: sintetis (`BCA 5271••••392`, dokumen draf contoh, status Gerbang 1 9/9) — bukan data asli. Panel komposit tidak menampilkan field data pelapor maupun KTP.
