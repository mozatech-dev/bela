# Poster 4:5 + QR BELA — versi 1 (Sprint 2)

File: `poster/bela-poster-4x5.png` (1080×1350 px, 4:5, sRGB) dan `poster/bela-poster-4x5.pdf` (embed 2x).

Konsep dan aturan lengkap: [`../docs/POSTER-CONCEPT.md`](../docs/POSTER-CONCEPT.md), [`../docs/DESIGN.md`](../docs/DESIGN.md), [`../docs/Poster_4x5_Brief.pdf`](../docs/Poster_4x5_Brief.pdf), dan larangan klaim [`../README.md`](../README.md).

## Status versi 1 (jujur)

Sudah final untuk versi pertama:
- Ukuran 1080×1350 px (4:5), ekspor PNG sRGB + PDF; margin 72 px; ikon Lucide (path resmi dari `lucide-react`, ekstrak di `src/icons.json`); font Plus Jakarta Sans (self-host di `fonts/`, lisensi OFL — `fonts/OFL.txt`); palet & kontras mengikuti DESIGN §1; tanpa emoji; tanpa klaim terlarang.
- Copy: overline "Satu ruang insiden. Enam langkah agen. Satu tombol manusia.", headline "Bukti jadi berkas.", baris fitur "Unggah bukti → agen rakit → Anda yang tekan Setujui.", 3 fitur (Kumpulkan bukti, Enam langkah agen, Satu tombol manusia), disclaimer "Semua dokumen adalah draft untuk diperiksa. Tidak ada janji hasil. Data demo sintetis."
- QR: 296×296 px di panel putih, error correction **Q**, quiet zone 4 modul (total matriks 37×37), modul 8 px@1x, kontras `#1A1D21` di atas putih. Pada cetak lebar 150 mm ≈ 41 mm; 180 mm ≈ 49 mm (≥ 40 mm).

Masih PLACEHOLDER / belum final (wajib diganti sebelum unggah 5 Jan):
1. **Visual utama adalah ILUSTRASI layar review** (vektor yang digambar generator, bukan tangkapan layar aplikasi berjalan), karena Chromium/Playwright tidak tersedia di mesin build. Poster mencetak label "Ilustrasi layar review · data demo sintetis". Ganti dengan tangkapan layar asli layar review dari deployment setelah URL publik hidup (protokol di `docs/POSTER-CONCEPT.md` §5), lalu perbarui label menjadi tangkapan layar asli.
2. **QR placeholder**: `src/config.json` memakai `"url": "https://bela.example.invalid"` dan `"qr_placeholder": true`; label "QR placeholder — URL publik menyusul" ikut tercetak. Isi URL deployment publik final, set `qr_placeholder: false`, regenerate.
3. **Identitas tim**: `"team_identity": "[Nama Tim · ID]"` — diisi pemilik (nama tim & ID resmi).
4. **Uji pindai QR** di iOS + Android belum dilakukan (butuh URL final & perangkat); lakukan setelah regenerate dan simpan bukti tanggal/tangkapan layar.
5. Setelah URL/tangkapan layar final: audit ulang klaim & ejaan, ukur ulang tinggi area teks (target ≈ ≤ 30% tinggi poster), dan minta review Vibe coder + QA.

## Cara regenerate

Butuh Python 3 dengan `Pillow`, `qrcode`, `reportlab`.

```bash
# dari root repo
python3 -I poster/src/generate_poster.py
```

Ubah `poster/src/config.json`:

```json
{
  "headline": "Bukti jadi berkas.",
  "overline": "SATU RUANG INSIDEN · ENAM LANGKAH AGEN · SATU TOMBOL MANUSIA",
  "feature_line": "Unggah bukti → agen rakit → Anda yang tekan Setujui.",
  "team_identity": "[Nama Tim · ID]",
  "url": "https://bela.example.invalid",
  "qr_placeholder": true,
  "output_png": "poster/bela-poster-4x5.png",
  "output_pdf": "poster/bela-poster-4x5.pdf"
}
```

Untuk final: ganti `team_identity` dan `url`, set `qr_placeholder: false`, ganti `draw_review_preview` di skrip dengan `Image.open` tangkapan layar asli (crop rasio ± 2,17:1, `deviceScaleFactor: 2`), lalu regenerate dan uji pindai QR.

## Berkas

- `poster/bela-poster-4x5.png` — ekspor 1080×1350 sRGB (profil ICC sRGB tertanam)
- `poster/bela-poster-4x5.pdf` — PDF halaman 360×450 pt (127×158,75 mm) dengan gambar 2x
- `poster/src/generate_poster.py` — generator layout
- `poster/src/config.json` — konfigurasi teks, URL, identitas tim
- `poster/src/icons.json` — path ikon Lucide (CloudUpload untuk kartu "Kumpulkan bukti", ListChecks, ShieldCheck, EyeOff, FileText, Clock, CircleCheck, CircleAlert, Send, Timer, Copy, Link) — **ISC License**, https://lucide.dev
- `poster/fonts/` — Plus Jakarta Sans Regular/Medium/SemiBold/Bold + `OFL.txt` (SIL Open Font License 1.1)

## Catatan aset & lisensi

- Font Plus Jakarta Sans © Tokotype / Jakarta Foundry, SIL Open Font License 1.1 — lihat `fonts/OFL.txt`.
- Ikon Lucide © Lucide Contributors, ISC License (lihat header lisensi di `src/components/icons.tsx` atau https://lucide.dev/license).
- Data pada ilustrasi: sintetis (`Rina W.`, `Budi S.`, `BCA 8830••••429`, `toko-style-id.shop`, `Rp18.500.000`) — bukan data asli.
