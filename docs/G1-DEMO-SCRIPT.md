# Skrip Demo Internal G1 — 60 Detik

Tujuan: memperlihatkan alur inti dari **unggah bukti** sampai **tiga dokumen siap**, dengan dua gerbang manusia. Demo internal G1 · 21 Des 2026. Data demo 100% sintetis dan berlabel.

Peralatan: satu layar ruang insiden (atau wireframe + spike bila UI belum selesai), timer terlihat, 3 file fixture sintetis (2 screenshot chat + 1 bukti transfer/mutasi). Tidak ada login. Tidak menyebut klaim terlarang.

## Skrip waktu

| Detik | Yang ditampilkan | Yang diucapkan | Poin yang harus terlihat |
|---|---|---|---|
| 0–5 | Judul singkat + masalah | "Korban penipuan belanja punya bukti berserak dan jendela emas 30–60 menit. BELA mengubahnya menjadi laporan siap kirim." | Nama produk, masalah, data sintetis |
| 5–14 | Ruang insiden kosong → unggah 3 bukti (screenshot chat, bukti transfer, mutasi) | "Korban unggah screenshot chat, bukti transfer, dan mutasi. Semua dibaca dan dinormalkan." | Drag/unggah file; kartu bukti muncul; status `menunggu` → `memeriksa` |
| 14–24 | Timeline agen 6 langkah berjalan; confidence per field terlihat | "Agen menjalankan enam langkah: kumpulkan bukti, susun kronologi, periksa lawan transaksi lewat RDAP dan Web Risk, pilih jalur laporan, rakit dokumen, lalu berhenti." | Timeline 6 langkah; tool calls (`vision.extract`, `rdap.lookup`, `webrisk.lookup`, `laporan.search`); field belum ada ditandai |
| 24–34 | Layar review / Gerbang 1 | "Gerbang satu: korban memeriksa fakta. Setiap field bisa dikoreksi dan skor keyakinan terlihat." | Field confidence; koreksi satu field (mis. nominal/tanggal) tersimpan; tidak ada dokumen final sebelum validasi |
| 34–44 | Tiga dokumen siap: Form IASC per rekening tujuan, surat pengaduan bank, aduan CekRekening | "Agen merakit tiga dokumen: Form IASC per rekening tujuan, surat bank, dan aduan CekRekening — semua draft siap unggah." | 3 kartu dokumen + status siap; pratinjau/unduh PDF; tidak terkirim |
| 44–53 | Gerbang 2: tombol **Setujui** | "Gerbang dua: tidak ada dokumen keluar sebelum korban menekan Setujui. Sebelum itu, nol dokumen terkirim." | Tombol Setujui; status tetap `disetujui` setelah klik (bukan otomatis `terkirim`); jejak tindakan tercatat |
| 53–60 | Timer/hasil + penutup | "Dari unggah ke tiga dokumen siap dalam di bawah lima menit, dari rata-rata dua belas jam. Ini draft untuk diperiksa sebelum lapor." | Waktu terukur < 5 menit; ringkasan 2 gerbang; kalimat aman |

## Poin yang wajib terlihat (checklist)

- [ ] Ruang insiden tanpa login.
- [ ] Unggah minimal 2 jenis bukti (chat + transfer/mutasi) dan kartu bukti tampil.
- [ ] Status insiden bergerak `menunggu` → `memeriksa` → `disetujui` (dan `terkirim` hanya setelah aksi kirim eksplisit).
- [ ] Timeline 6 langkah terlihat, termasuk tool lawan transaksi dan penanda field yang belum ada.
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
- Pastikan 3 fixture sintetis tersedia lokal dan bisa diunggah tanpa error.
- Satu pembicara memegang waktu; satu orang memegang layar; QA mencatat deviasi dari checklist di atas.
