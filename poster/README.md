# Poster 4:5 + QR BELA — versi final (screenshot asli + URL publik)

File: `poster/bela-poster-4x5.png` (1080×1350 px, 4:5, sRGB) dan `poster/bela-poster-4x5.pdf` (embed 2x, 360×450 pt).

Konsep dan aturan lengkap: [`../docs/POSTER-CONCEPT.md`](../docs/POSTER-CONCEPT.md), [`../docs/DESIGN.md`](../docs/DESIGN.md), [`../docs/Poster_4x5_Brief.pdf`](../docs/Poster_4x5_Brief.pdf), dan larangan klaim [`../README.md`](../README.md).

## Status saat ini

Sudah final:
- Ukuran 1080×1350 px (4:5), ekspor PNG sRGB (profil ICC sRGB tertanam) + PDF 360×450 pt; margin 72 px; ikon Lucide (path resmi dari `lucide-react`, `src/icons.json`; kartu "Kumpulkan bukti" memakai **CloudUpload**); font Plus Jakarta Sans (self-host, `fonts/`, lisensi OFL — `fonts/OFL.txt`); palet & kontras DESIGN §1; tanpa emoji; tanpa klaim terlarang.
- Copy: overline "Satu ruang insiden. Enam langkah agen. Satu tombol manusia.", headline "Bukti jadi berkas.", baris fitur "Unggah bukti → agen rakit → Anda yang tekan Setujui.", 3 fitur (Kumpulkan bukti, Enam langkah agen, Satu tombol manusia), disclaimer "Semua dokumen adalah draft untuk diperiksa. Tidak ada janji hasil. Data demo sintetis."
- **Visual utama = tangkapan layar asli** layar review dari deployment publik: sumber `docs/assets/review-desktop.png` (1440×4140, versi terbaru state konsisten: Nominal `Rp18.500.000` Terverifikasi 100%, field lain `Perlu dicek`, Gerbang 1 9/9 siap; diambil Vibe coder via Chromium headless dari `https://web-production-25e004d4.up.railway.app`, data sintetis, 0 console error), dipotong `[0, 120, 1440, 889]` (1440×769 → panel 936×500), memuat judul "Periksa berkas laporan", field + keyakinan + status, KTP diblur, Gerbang 1, 3 dokumen `DRAF — BELUM DISETUJUI`, Gerbang 2 + tombol `Setujui`. Keterangan di poster: "Tangkapan layar asli — layar review BELA (deployment publik) · data demo sintetis".
- **QR final URL publik**: `https://web-production-25e004d4.up.railway.app` (tanpa login; `qr_placeholder: false`), label "Coba sendiri di handphone Anda" + URL. Spesifikasi: error correction **Q**, matriks 41×41 termasuk quiet zone 4 modul, sel 7,5 px@1x (15 px@2x), sisi QR **307,5 px** di area 312 px (panel 352 px), modul `#1A1D21` di atas putih. Cetak lebar 150 mm ≈ **42,7 mm**; 180 mm ≈ **51,2 mm** (≥ 40 mm). Matriks QR di PNG dicek piksel-per-piksel terhadap matriks `qrcode` untuk URL tersebut (0 selisih).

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
  "screenshot": "docs/assets/review-desktop.png",
  "screenshot_crop": [0, 120, 1440, 889]
}
```

- Bila `screenshot` menunjuk file yang ada, poster memakai tangkapan layar asli (crop `[x1,y1,x2,y2]` dalam piksel sumber). Bila file tidak ada, generator jatuh ke ilustrasi vektor berlabel jujur "Ilustrasi layar review · data demo sintetis".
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
- Data pada tangkapan layar: sintetis (`Rina W.`, `Budi S.`, `BCA 8830••••429`, `toko-style-id.shop`, `Rp18.500.000`, KTP diblur) — bukan data asli.
