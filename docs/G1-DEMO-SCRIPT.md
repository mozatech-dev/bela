# Skrip Demo Internal G1 — 60 Detik

Tujuan: memperlihatkan alur inti dari **unggah bukti** sampai **tiga dokumen siap**, dengan dua gerbang manusia. Demo internal G1 · 21 Des 2026. Data demo 100% sintetis dan berlabel.

Peralatan: satu layar ruang insiden (atau wireframe + spike bila UI belum selesai), timer terlihat, **2 file fixture sintetis** dari set konsisten `case-03-fallback-ambigu`: `fixtures/screenshots/sintetis-03-chat.png` + `fixtures/screenshots/sintetis-03-bukti-transfer.png`. Jangan campur dengan `sintetis-01-chat.png` / `sintetis-02-bukti-kurang.png` (memicu konflik nominal dan memblokir Gerbang 1). Tidak ada login. Tidak menyebut klaim terlarang.

Dry-run checked-in: `node scripts/verify-demo-script.mjs --base-url http://127.0.0.1:3000 --report docs/qa-evidence/verify-demo-script.json` — memverifikasi 2 file di atas berakhir di `menunggu · menunggu_persetujuan`, Gerbang 1 lulus, 3 dokumen DRAF, tanpa konflik (2 pertanyaan identitas pelapor dijawab dengan data sintetis).

## Skrip waktu

| Detik | Yang ditampilkan | Yang diucapkan | Poin yang harus terlihat |
|---|---|---|---|
| 0–5 | Judul singkat + masalah | "Korban penipuan belanja punya bukti berserak dan jendela emas 30–60 menit. BELA mengubahnya menjadi laporan siap kirim." | Nama produk, masalah, data sintetis |
| 5–14 | Ruang insiden kosong → centang consent → unggah **2 bukti** (`sintetis-03-chat.png`, `sintetis-03-bukti-transfer.png`) | "Korban unggah screenshot chat dan bukti transfer. Semua dibaca dan dinormalkan." | Drag/unggah file; kartu bukti muncul; status `menunggu` → `memeriksa`; timer mulai |
| 14–24 | Timeline agen 6 langkah berjalan; ask-back identitas pelapor (nama `Rina Kartika`, telepon `0812-0000-0001`) dijawab; confidence per field terlihat | "Agen menjalankan enam langkah: kumpulkan bukti, susun kronologi, periksa lawan transaksi lewat RDAP dan Web Risk, pilih jalur laporan, rakit dokumen, lalu berhenti. Bila data wajib kurang, agen bertanya balik." | Timeline 6 langkah; tool calls (`vision.extract`, `rdap.lookup`, `webrisk.lookup`, `laporan.search`); label fallback deterministik ≤ 0,70 pada bukti transfer; konflik tidak dipilih otomatis |
| 24–34 | Layar review / Gerbang 1 | "Gerbang satu: korban memeriksa fakta. Setiap field bisa dikoreksi dan skor keyakinan terlihat." | Field confidence; koreksi satu field (mis. nominal/tanggal) tersimpan; tidak ada dokumen final sebelum validasi |
| 34–44 | Tiga dokumen siap: Form IASC per rekening tujuan, surat pengaduan bank, aduan CekRekening | "Agen merakit tiga dokumen: Form IASC, surat pengaduan bank, dan aduan CekRekening — semua draf siap unggah." | 3 kartu dokumen + watermark `DRAF — BELUM DISETUJUI`; pratinjau/unduh PDF; tidak terkirim |
| 44–53 | Gerbang 2: tombol **Setujui** | "Gerbang dua: tidak ada dokumen keluar sebelum korban menekan Setujui. Sebelum itu, nol dokumen terkirim." | Tombol Setujui; status tetap `disetujui` setelah klik (bukan otomatis `terkirim`); jejak tindakan tercatat |
| 53–60 | Timer/hasil + penutup | "Dari unggah ke tiga dokumen siap dalam di bawah lima menit, dari rata-rata dua belas jam. Ini draft untuk diperiksa sebelum lapor." | Waktu terukur < 5 menit; ringkasan 2 gerbang; kalimat aman |

## Poin yang wajib terlihat (checklist)

- [ ] Ruang insiden tanpa login.
- [ ] Consent dicentang sebelum unggah.
- [ ] Unggah tepat 2 file `sintetis-03-chat.png` + `sintetis-03-bukti-transfer.png`; kartu bukti tampil.
- [ ] Ask-back identitas pelapor dijawab; tidak ada konflik nominal.
- [ ] Status insiden bergerak `menunggu` → `memeriksa` → `disetujui` (dan `terkirim` hanya setelah aksi kirim eksplisit).
- [ ] Timeline 6 langkah terlihat, termasuk tool lawan transaksi dan penanda fallback/kegagalan yang jujur.
- [ ] Confidence per field terlihat di Gerbang 1; minimal satu koreksi field dilakukan.
- [ ] Tiga dokumen berbeda muncul dan bisa dipratinjau/diunduh.
- [ ] **0 dokumen terkirim sebelum Setujui** — tunjukkan status/penghitung.
- [ ] Timer < 5 menit terlihat atau disebut dari pengukuran nyata.
- [ ] Kalimat penutup: "draft untuk diperiksa sebelum lapor".

## Jangan diucapkan / ditampilkan

- "BELA mengembalikan uang korban" → "BELA mempercepat dan melengkapi laporan".
- "Agen kami tersambung ke IASC" → "Berkas siap kirim, user yang mengirim".
- "Ini menggantikan kuasa hukum" → "Ini draft untuk diperiksa sebelum lapor".
- Jangan sebut auto-submit, afiliasi resmi OJK/IASC/bank, 100% akurat, atau janji dana kembali.
- Jangan tampilkan data pribadi asli; semua fixture berlabel sintetis.

## Rencana cadangan bila UI belum siap (G1)

1. Tampilkan wireframe ruang insiden + output JSON spike `spikes/chat-to-json/` sebagai bukti ekstraksi.
2. Tunjukkan skema 6 langkah dan 2 gerbang dari `docs/SPEC.md`/`docs/WIREFRAME.md`.
3. Sebutkan jujur status bagian yang masih mock dan tanggal target di G2; jangan mengklaim sudah jalan.

## Persiapan latihan

- Latihan minimal 2 kali sebelum G1 dengan timer; catat durasi nyata dan field yang dikoreksi.
- Pastikan 2 fixture sintetis di atas tersedia lokal dan bisa diunggah tanpa error.
- Jalankan dry-run `scripts/verify-demo-script.mjs` sebelum latihan; jangan memakai daftar 4 file lama.
- Satu pembicara memegang waktu; satu orang memegang layar; QA mencatat deviasi dari checklist di atas.
