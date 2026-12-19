# WIREFRAME — Layar Ruang Insiden BELA

Sprint 0 · Gerbang G1 · 21 Des 2026 · Pemilik: **BELA Frontend** · Review: Vibe coder sebelum dikunci di G1.

Wireframe tekstual (ASCII) dan deskripsi layout per layar. Acuan aturan visual: [`docs/DESIGN.md`](DESIGN.md). Acuan alur & status: [`docs/UX-FLOW.md`](UX-FLOW.md). Semua nama, angka, rekening, dan tautan di sini **sintetis**.

## 0. Konvensi gambar & komponen

- Kanvas desktop: 1440×900, 12 kolom, konten maks. 1180px, gutter 24px: **8 kolom utama + 4 kolom panel samping (340px, sticky)**.
- Ponsel acuan: 390×844, satu kolom, padding 16px, **action bar sticky di bawah** (tinggi 72px + safe-area).
- Simbol: `[ ... ]` tombol sekunder · `([[ ... ]])` tombol primer · `( )` radio · `[x]` checkbox · `[ikon: Nama]` ikon Lucide · `░░▒▒▓▓` pratinjau yang sengaja diblur · `▸` elemen yang bisa dilipat.
- Semua label UI dalam Bahasa Indonesia; tidak ada emoji; ikon hanya Lucide.
- Contoh kasus dipakai konsisten: **Insiden #S-1218 (sintetis)** — pelapor Rina W. (0812••••3456), akun penjual `toko-style-id` / domain `toko-style-id.shop` (umur domain 2 hari, sintetis), nominal `Rp18.500.000`, metode transfer bank, 14 Des 2026 19:42 WIB, rekening tujuan BCA `8830••••429` atas nama Budi S.; bukti: 3 screenshot chat, 1 bukti transfer, 1 mutasi, 1 KTP.

### Anatomi header global ruang insiden

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ BELA   Insiden #S-1218 · [Data sintetis]     [ikon status] Status · sub-label         │
│                                              [ikon: Timer] 03:12    [ikon: Trash2]     │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

- Kiri: wordmark teks `BELA` (700, 20px) + id insiden + badge `Data sintetis` (hanya mode demo).
- Kanan: **chip status** (ikon + teks + warna status), **chip timer** (tabular-nums), tombol ikon `Hapus insiden` (ghost, `aria-label="Hapus insiden"`).
- Di ponsel: baris pertama wordmark + status; baris kedua id + timer + hapus.

### Peta layar

| Kode | Layar | Status insiden | Wireframe |
|---|---|---|---|
| R0 | Halaman mulai + ruang insiden kosong | `menunggu` · menunggu bukti | §1 |
| R1 | Panel unggah & state unggah | `menunggu` → `memeriksa` | §2 |
| R2 | Ruang insiden saat agen bekerja | `memeriksa` | §3 |
| R3 | Kartu bukti (anatomi) | semua | §4 |
| R4 | Timeline agen 6 langkah (anatomi) | `memeriksa` / `menunggu` | §5 |
| R5 | Kartu pertanyaan balik ke korban | `menunggu` · menunggu jawaban | §6 |
| R6 | Layar review — Gerbang 1 & Gerbang 2 | `menunggu` · menunggu persetujuan | §7 |
| R7 | Layar `disetujui` — siap kirim eksplisit | `disetujui` | §8 |
| R8 | Layar `terkirim` — hasil | `terkirim` | §9 |
| R9 | State global: error, kosong, loading, dialog, tepi | semua | §10 |

---

## 1. R0 — Halaman mulai + ruang insiden kosong

**Tujuan:** korban paham dalam 5 detik apa yang bisa dilakukan, memberi consent, dan mulai mengunggah tanpa login.
**Status:** `menunggu` · sub-label `Menunggu bukti`. **Timer:** `00:00`, belum mulai ("Timer mulai saat bukti pertama diunggah").

```
 DESKTOP (1440)                                              PONSEL (390)
┌───────────────────────────────────────────────────────────┐  ┌─────────────────────────┐
│ BELA                                   [Data sintetis]   │  │ BELA       [Data sint.] │
│                                                           │  │                         │
│ h1  Mulai dari bukti yang Anda punya.                    │  │ h1 Mulai dari bukti     │
│     Unggah screenshot chat, bukti transfer, dan mutasi.   │  │    yang Anda punya.     │
│     Agen merapikan, Anda yang memeriksa dan menyetujui.   │  │ ...                     │
│                                                           │  │                         │
│ ┌─ Panel unggah (kolom utama, 7 kolom) ────────────────┐  │  │ ┌─ Panel unggah ──────┐ │
│ │ ┌─────────────────────────────────────────────────┐  │  │  │ ┌───────────────────┐│ │
│ │ │ [ikon: Upload]   Tarik file ke sini             │  │  │  │ │ [ikon: Upload]    ││ │
│ │ │ atau [ Pilih dari perangkat ]                   │  │  │  │ │ Tarik file ke sini││ │
│ │ │ JPG · PNG · PDF · maks. 10 MB/file · 20 gambar  │  │  │  │ │ [Pilih file]      ││ │
│ │ └─────────────────────────────────────────────────┘  │  │  │ └───────────────────┘│ │
│ │ Yang bisa diunggah:                                   │  │  │ JPG PNG PDF · 10 MB  │ │
│ │  [ikon: MessageSquare] Screenshot chat                │  │  │ ...                  │ │
│ │  [ikon: ArrowLeftRight] Bukti transfer                │  │  │ ┌─ Privasi ─────────┐│ │
│ │  [ikon: Landmark] Mutasi rekening                     │  │  │ │ Data dihapus       ││ │
│ │  [ikon: Link] Tautan toko/akun                        │  │  │ │ otomatis 24 jam.   ││ │
│ │  [ikon: IdCard] KTP (diblur di layar review)          │  │  │ │ KTP diblur.        ││ │
│ └───────────────────────────────────────────────────────┘  │  │ └────────────────────┘│ │
│                                                           │  │ [x] Saya setuju ...   │ │
│ ┌─ Ringkasan / privasi (panel samping, 5 kolom) ───────┐  │  │ ([[ Mulai unggah ]])  │ │
│ │ [ikon: ShieldCheck] Privasi & consent                 │  │  └──────────────────────┘ │
│ │ · Data diproses hanya untuk menyusun draft laporan.   │  └─────────────────────────┘
│ │ · Dihapus otomatis setelah 24 jam; bisa dihapus       │
│ │   sekarang kapan pun.                                 │
│ │ · KTP diblur di semua layar; hanya field yang perlu   │
│ │   masuk berkas.                                       │
│ │ [x] Saya setuju bukti ini diproses.  [Apa yang        │
│ │     terjadi dengan data saya?]                        │
│ │ ([[ Mulai unggah ]])  nonaktif sampai consent dicentang│
│ │ ─────────────────────────────────────────────────────  │
│ │ Sudah ada data demo? [Coba dengan data demo sintetis] │
│ └───────────────────────────────────────────────────────┘  │
│                                                           │
│ Langkah setelah Anda unggah: (1) baca bukti → (2) kronologi│
│ → (3) cek lawan transaksi → (4) pilih jalur → (5) rakit 3  │
│ dokumen → (6) berhenti untuk Anda.                         │
└───────────────────────────────────────────────────────────┘
```

**Hierarki visual R0:**
1. `h1` + satu kalimat penjelasan (28–36px, `--ink`).
2. Dropzone (area terbesar, garis `--line-strong`, ikon `Upload` 24px) — target utama.
3. Tombol primer `Mulai unggah` (biru-teal `--primary`, nonaktif sampai consent).
4. Panel privasi (permukaan putih, garis 1px, teks 14px).
5. Daftar 6 langkah (kolapsibel di ponsel / ringkas di bawah dropzone).

**Interaksi & state:**
- Drag file langsung ke dropzone juga mengunggah setelah consent; jika consent belum dicentang, muncul banner "Centang persetujuan dulu sebelum mengunggah." dan file tidak diproses.
- Klik `Pilih dari perangkat`/`Mulai unggah` membuka file picker; keyboard sama.
- `Coba dengan data demo sintetis`: hanya tersedia bila flag demo aktif; memuat fixture sintetis berlabel dan **tidak** mencampur dengan sesi lain; status tetap `menunggu` lalu langsung ke R2 setelah user menekan `Pakai data demo`.
- Tombol `Hapus insiden` belum perlu sebelum ada data; header hanya menampilkan wordmark + badge sintetis.
- Fokus awal di `h1`; urutan tab: dropzone → pilih file → blok privasi/consent → tombol primer → tautan data → demo.

---

## 2. R1 — Panel unggah & state unggah

**Tujuan:** memberi umpan balik per file saat upload dan saat unggahan pertama memicu timer + status `memeriksa`.

```
 Panel unggah — setelah 1 file dipilih
┌──────────────────────────────────────────────────────────────────────┐
│ h2 Bukti (3 file)                                      [+ Tambah bukti]│
│ ┌──────────────────────────────────────────────────────────────────┐ │
│ │ [ikon: MessageSquare] chat-1.png · 420 KB                        │ │
│ │ ████████████████████░░░░ 84%   [Batalkan]                        │ │
│ ├──────────────────────────────────────────────────────────────────┤ │
│ │ [ikon: ArrowLeftRight] transfer-14des.jpg · 1,2 MB               │ │
│ │ [ikon: CircleCheck] Selesai · terbaca: Rp18.500.000 · 19:42      │ │
│ ├──────────────────────────────────────────────────────────────────┤ │
│ │ [ikon: MessageSquare] chat-2.png · 380 KB                        │ │
│ │ [ikon: CircleAlert] Gagal diunggah — koneksi terputus            │ │
│ │   "Belum tersimpan di BELA."        [ Coba unggah lagi ]         │ │
│ └──────────────────────────────────────────────────────────────────┘ │
│ Batas: 20 gambar per kasus · JPG, PNG, PDF · maks. 10 MB per file    │
└──────────────────────────────────────────────────────────────────────┘
```

**State & aturan:**
- Angka persen di progress bar adalah progres unggah **nyata** dari browser/transport, bukan animasi.
- File ditampilkan per kartu/baris; file yang gagal tidak menyimpan versi setengah jadi (E03); file lolos validasi tetapi unggahan putus bisa `Coba unggah lagi`.
- Duplikat (E04): baris berubah menjadi banner `Duplikat`: "Berkas ini sama dengan yang sudah diunggah." dengan aksi `Lewati` (default) / `Tetap simpan sebagai bukti terpisah`.
- Klik unggah pertama yang diterima → timer mulai (`00:01`) dan status berubah menjadi `memeriksa` (ikon `LoaderCircle` biru); dropzone dikecilkan menjadi tombol `+ Tambah bukti` di ruang insiden.
- File KTP: thumbnail langsung tampil terblur; ada label `KTP diblur`.

---

## 3. R2 — Ruang insiden saat agen bekerja (`memeriksa`)

**Tujuan:** korban melihat agen bekerja dengan jujur (langkah, tool, durasi) tanpa perlu memahami istilah teknis; kartu bukti dan panel samping tetap terlihat.

```
 DESKTOP (1440)                                                    PONSEL (390)
┌───────────────────────────────────────────────────────────────┐   ┌─────────────────────┐
│ BELA  Insiden #S-1218        [ikon: LoaderCircle] Memeriksa   │   │ BELA  [Memeriksa]   │
│                                Langkah 3 dari 6               │   │ Langkah 3 dari 6    │
│                                [ikon: Timer] 00:41            │   │ [Timer] 00:41       │
├──────────────────────────────────────────┬────────────────────┤   ├─────────────────────┤
│ h1 Ruang insiden                         │ BUKTI · 3 file     │   │ ┌─ Bukti (3) ─────┐ │
│ Agen sedang memeriksa lawan transaksi.   │ ┌────────────────┐ │   │ │ [chat] [trf]    │ │
│ Anda bisa menambah bukti kapan saja.     │ │ [thumb] chat-1 │ │   │ │ [mutasi]        │ │
│                                          │ │ chat · selesai │ │   │ └─────────────────┘ │
│ ┌─ TIMELINE AGEN (8 kolom) ────────────┐│ ├────────────────┤ │   │                     │
│ │ [✓] 1 Kumpulkan bukti       0:12     ││ │ [thumb] trf    │ │   │ ┌─ Timeline ──────┐ │
│ │     vision.extract · 3 bukti dibaca  ││ │ Rp18.500.000   │ │   │ │ [✓] 1 Kumpulkan │ │
│ │ ──────────────────────────────────── ││ ├────────────────┤ │   │ │ [✓] 2 Kronologi │ │
│ │ [✓] 2 Susun kronologi       0:08     ││ │ [thumb] mutasi │ │   │ │ [◐] 3 Periksa   │ │
│ │     14 pesan · 1 tautan · 2 rekening ││ └────────────────┘ │   │ │ ...             │ │
│ │     ▸ Lihat rincian                  ││ [+ Tambah bukti]   │   │ └─────────────────┘ │
│ │ ──────────────────────────────────── ││                    │   │                     │
│ │ [◐] 3 Periksa lawan transaksi ...    ││ KTP: [blur thumb]  │   │ [sticky: + Bukti]   │
│ │     [rdap.lookup] [webrisk.lookup]   ││ [ikon: EyeOff] KTP │   │                     │
│ │     [laporan.search]                 ││ diblur             │   │                     │
│ │     "Sedang memeriksa…" 0:05         ││                    │   │                     │
│ │ ──────────────────────────────────── ││                    │   │                     │
│ │ [ ] 4 Pilih jalur laporan            ││                    │   │                     │
│ │ [ ] 5 Rakit dokumen                  ││                    │   │                     │
│ │ [ ] 6 Berhenti untuk manusia         ││                    │   │                     │
│ └──────────────────────────────────────┘│                    │   │                     │
└──────────────────────────────────────────┴────────────────────┘   └─────────────────────┘
```

**Hierarki visual R2:**
1. Chip status `Memeriksa` + sub-label langkah (di header, selalu terlihat saat scroll).
2. Timeline 6 langkah (langkah aktif paling kontras: ikon `LoaderCircle` 20px, judul 16/600, chip tool 12px, durasi tabular).
3. Panel bukti (kartu bukti ringkas; thumbnail 56×56 + jenis + status).
4. Tambah bukti (sekunder).
5. Risiko/pertanyaan (R5) bila muncul, ditempatkan **di atas timeline**.

**Aturan timeline saat `memeriksa`:**
- Langkah berjalan memakai label eksplisit "Sedang memeriksa…" + ikon berputar pelan (statis bila reduced-motion); tidak ada persentase.
- Langkah selesai menampilkan ringkasan hasil faktual (mis. "3 laporan cocok · basis data sintetis") dan durasi nyata.
- Langkah gagal: ikon `CircleAlert` + teks "Sebagian: RDAP tidak tersedia saat ini" atau banner error di atas timeline (lihat R9); tombol `Coba lagi`.
- `+ Tambah bukti` tetap aktif; file baru masuk antrean dan memperbarui langkah terkait.
- Refresh memulihkan state dari server (E09).

---

## 4. R3 — Kartu bukti (anatomi)

```
 ┌───────────────────────────────────────────────────────────────┐
 │ ┌────────┐  [ikon: ArrowLeftRight] Bukti transfer             │
 │ │ thumb  │  transfer-14des.jpg · 1,2 MB · 14 Des 2026 19:42   │
 │ │ 56×56  │  [ikon: CircleCheck] Selesai                       │
 │ └────────┘  Terbaca: Rp18.500.000 · BCA 8830••••429           │
 │             Keyakinan 99% (Tinggi)                            │
 │             [ Lihat detail ]  [ikon: Trash2] Hapus bukti      │
 └───────────────────────────────────────────────────────────────┘

 Varian KTP (diblur di semua permukaan)
 ┌───────────────────────────────────────────────────────────────┐
 │ ┌────────┐  [ikon: IdCard] KTP                                │
 │ │░░▒▒▓▓▒░│  ktp-rina.jpg · 640 KB                             │
 │ │░▒▓▓▒░ ░│  [ikon: EyeOff] KTP diblur — hanya field yang perlu │
 │ └────────┘  masuk berkas                                      │
 │             Terbaca: Nama Rina W. · NIK 32•••••••••01         │
 │             [ Lihat detail ]  [ikon: Trash2] Hapus bukti      │
 └───────────────────────────────────────────────────────────────┘
```

**Anatomi & aturan:**
- Thumbnail 56×56 (radius 4px, garis 1px); KTP memakai derivatif terblur server-side, alt `Pratinjau KTP diblur`.
- Baris 1: chip jenis bukti (ikon + teks) + nama file + ukuran + waktu unggah (caption `--muted`).
- Baris 2: state bukti (`Mengunggah` / `Diproses` / `Selesai` / `Gagal` / `Duplikat`) dengan ikon dan teks.
- Baris 3: ringkasan field yang terbaca (maks. 2 baris, nilai penting 14–16px) + confidence tertinggi/terendah bila ada.
- `Lihat detail` membuka panel pratinjau dengan sorotan area sumber field; `Hapus bukti` membuka dialog konfirmasi ("Hapus bukti ini? Field yang hanya bersumber dari bukti ini akan ditandai belum ada.").
- Di ponsel, kartu menjadi daftar vertikal penuh lebar; tombol hapus menjadi ikon di kanan atas kartu dengan `aria-label`.

---

## 5. R4 — Timeline agen 6 langkah (anatomi)

```
 ┌────────────────────────────────────────────────────────────────────────────┐
 │ TIMELINE AGEN                                    6 langkah · jejak audit  │
 │                                                                            │
 │ ● 1  Kumpulkan bukti                                          [✓] 0:12     │
 │ │    vision.extract · 3 bukti dibaca (3 screenshot, 1 transfer, 1 mutasi) │
 │ │    [ikon: MessageSquare] chat-1.png  [ikon: ArrowLeftRight] trf.jpg ... │
 │ │                                                                            │
 │ ● 2  Susun kronologi                                          [✓] 0:08     │
 │ │    14 pesan · 1 tautan · 2 nomor rekening · 1 field belum ada           │
 │ │    [ikon: CircleHelp] Field belum ada: nama pemilik rekening → ditanyakan│
 │ │    ▸ Lihat rincian kronologi                                             │
 │ │                                                                            │
 │ ● 3  Periksa lawan transaksi                                  [◐] 0:05     │
 │ │    [rdap.lookup] toko-style-id.shop · umur 2 hari                        │
 │ │    [webrisk.lookup] tidak ada temuan                                     │
 │ │    [laporan.search] 3 laporan cocok · basis data sintetis                │
 │ │    "Sedang memeriksa…"                                                   │
 │ │                                                                            │
 │ ○ 4  Pilih jalur laporan                                     [ ]          │
 │ │    Belum berjalan                                                       │
 │ ○ 5  Rakit dokumen                                           [ ]          │
 │ │    Belum berjalan                                                       │
 │ ○ 6  Berhenti untuk manusia                                  [ ]          │
 │      Belum berjalan                                                       │
 └────────────────────────────────────────────────────────────────────────────┘
```

**Anatomi tiap baris langkah:**
- Rel kiri: titik status (selesai `●` hijau-teal, berjalan `◐` biru bertepi putus-putus, menunggu `○` abu, gagal `!` merah) — selalu disertai ikon Lucide (`CircleCheck`, `LoaderCircle`, `Circle`, `CircleAlert`) dan label status.
- Judul langkah (16/600) + durasi tabular di kanan.
- Chip tool (caption 12px, latar `--bg`, mono opsional) hanya untuk tool resmi: `vision.extract`, `rdap.lookup`, `webrisk.lookup`, `laporan.search`, `pdf.render`, `smtp.send`, `calendar.schedule`.
- Ringkasan hasil 1–2 baris; `▸ Lihat rincian` membuka jejak mentah (input/output ringkas tool, waktu, error) — untuk audit, bukan default.
- Event `tanya`/`jawab`/`gerbang`/`kirim` disisipkan sesuai urutan waktu (lihat R5 dan R6) dengan ikon masing-masing.
- Langkah 6 menampilkan status gerbang: "Menunggu Anda memeriksa fakta" / "Menunggu Anda menekan Setujui" / "Disetujui 10:41" / "Terkirim 10:42".
- Semua waktu nyata dari server; tidak ada durasi estimasi palsu.
- Aksesibilitas: timeline adalah `<ol>`; status tiap item punya teks; perubahan status diumumkan via `aria-live="polite"` di ringkasan status (bukan tiap detik).

---

## 6. R5 — Kartu pertanyaan balik ke korban

**Tujuan:** agen meminta data spesifik yang kurang, tanpa mengarang, saat status `menunggu` · `Menunggu jawaban Anda`.

```
 DESKTOP
┌────────────────────────────────────────────────────────────────────────────┐
│ [!] MENUNGGU JAWABAN ANDA                         Timer tetap berjalan 00:58│
│                                                                            │
│ ┌─ Pertanyaan agen (di atas timeline, kolom utama) ──────────────────────┐ │
│ │ [ikon: CircleHelp] Nominal transfer belum terbaca                      │ │
│ │ Kami butuh nominal untuk Form IASC dan surat pengaduan bank.          │ │
│ │                                                                         │ │
│ │ Berapa nominal yang Anda transfer?                                     │ │
│ │ [ Rp  18.500.000                             ]  contoh: 18.500.000    │ │
│ │ [ikon: CircleAlert] Isi angka tanpa titik atau dengan titik.           │ │
│ │                                                                         │ │
│ │ ([[ Kirim jawaban ]])   [ Lewati dulu ]                                │ │
│ │ ─────────────────────────────────────────────────────────────────────  │ │
│ │ [ikon: FileText] Bukti terkait: screenshot chat-2.png  [ Lihat ]       │ │
│ └─────────────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────────┘

 Contoh modul jawaban lain
┌────────────────────────────────────────────────────────────────────────────┐
│ [ikon: CircleHelp] Ada transfer ke rekening tujuan lain?                   │
│ Kami melihat penyebutan "rekening satunya" di chat, tetapi belum ada      │
│ bukti transfer ke rekening tersebut.                                       │
│                                                                             │
│ ( ) Ya   (•) Tidak   ( ) Tidak yakin                                       │
│ ─────────────────────────────────────────────────────────────────────────  │
│ ([[ Kirim jawaban ]])   [ Lewati dulu ]                                    │
└────────────────────────────────────────────────────────────────────────────┘

 Bentuk setelah dijawab (tetap di timeline)
 [✓] 2b  Jawaban Anda · Nominal transfer: Rp18.500.000   [Dijawab 10:38]     │
```

**Anatomi & aturan:**
- Posisi: kartu pinned **di atas timeline** (di ponsel: tepat di bawah header, menggulir bersama konten, tidak sticky menutupi).
- Struktur: banner status `Menunggu jawaban Anda` (ikon `CircleHelp`, warna `menunggu`) → kartu pertanyaan: judul (16/600), alasan 1 baris (14px `--muted`), pertanyaan, kontrol jawaban, tombol primer `Kirim jawaban` (aktif hanya bila jawaban valid), sekunder `Lewati dulu`, tautan bukti terkait (bila ada).
- Jenis kontrol: `pilihan` (radio besar 44px tinggi, satu baris di ponsel), `teks`, `angka` (input nominal dengan prefix `Rp`), `tanggal` (date + time picker, zona WIB disebut), `unggah` (dropzone file). Semua label programatik; error validasi inline dengan ikon + teks.
- Saat pertanyaan tampil: status `menunggu`, sub `Menunggu jawaban Anda`; timer tetap berjalan dan rinciannya mencatat waktu tunggu; agen tidak berjalan (tidak ada spinner).
- Setelah `Kirim jawaban`: tombol berubah `Mengirim…` → kartu ringkas "Jawaban tersimpan. Agen melanjutkan." (fokus pindah ke teks ini, `aria-live="polite"`), status kembali `memeriksa`, pertanyaan menjadi event `jawab` di timeline; nilai field yang terkait diperbarui (sumber: jawaban Anda).
- `Lewati dulu`: dialog/inline catatan "Field ini tetap ditandai belum ada. Anda perlu melengkapinya sebelum bisa menyetujui." → pertanyaan ditandai `dilewati`; field wajib tetap `belum_ada`.
- Jika korban menambah bukti yang menjawab pertanyaan, agen dapat menutup pertanyaan otomatis dengan catatan "Terjawab dari bukti baru".

---

## 7. R6 — Layar review (Gerbang 1 & Gerbang 2)

**Tujuan:** satu tempat untuk memeriksa semua fakta (Gerbang 1), melihat 3 dokumen, dan menyetujui (Gerbang 2). Status: `menunggu` · `Menunggu persetujuan Anda`. Timer **beku**: `03:12 · 3 dokumen siap`.

### 7.1 Layout desktop (1440)

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ BELA  Insiden #S-1218 · [Data sintetis]   [ikon: Clock] Menunggu persetujuan Anda          │
│                                            [ikon: Timer] 03:12 · 3 dokumen siap  [Trash2]  │
├───────────────────────────────────────────────────────────┬─────────────────────────────────┤
│ h1  Periksa berkas laporan                                │  PANEL KANAN (sticky, 340px)    │
│     Semua dokumen adalah draft untuk diperiksa sebelum    │                                 │
│     lapor. Belum ada yang dikirim ke bank atau portal.    │  ┌─ GERBANG 1 · Validasi fakta ┐ │
│                                                           │  │ [✓] 9 dari 9 field wajib siap │ │
│ ┌─ Pelapor, penjual & rekening tujuan ──────────────────┐ │  │     siap diproses           │ │
│ │ Nama pelapor         Rina W.                          │ │  │ [✓] 2 field dikoreksi       │ │
│ │                      Keyakinan 99% (Tinggi)           │ │  └─────────────────────────────┘ │
│ │                      [FileSearch] Isian awal · 2      │ │  ┌─ DOKUMEN · 3 draf siap ─────┐ │
│ │                                           [ Ubah ]    │ │  │ [ikon: FileText] Form IASC  │ │
│ │ Nama pemilik rek.    Budi S.                          │ │  │  DRAF — BELUM DISETUJUI     │ │
│ │                      Keyakinan 58% (Rendah)           │ │  │  BCA 8830••••429 · 2 hlm    │ │
│ │                      [CircleAlert] Perlu Anda cek     │ │  │  [Pratinjau] [Unduh draf]   │ │
│ │                      [ Ya, ini benar ]  [ Ubah ]      │ │  │  [ Salin ke WhatsApp ]      │ │
│ │ Nominal              Rp18.500.000                     │ │  ├─────────────────────────────┤ │
│ │                      Keyakinan 99% (Tinggi)           │ │  │ [ikon: FileText] Surat      │ │
│ │                      [FileSearch] bukti transfer      │ │  │  pengaduan bank · 1 hlm     │ │
│ │                                           [ Ubah ]    │ │  │  [Pratinjau] [Unduh draf]   │ │
│ │ Tanggal & jam        14 Des 2026 · 19:42 WIB          │ │  ├─────────────────────────────┤ │
│ │                      Keyakinan 98% (Tinggi)   [ Ubah ]│ │  │ [ikon: FileText] Aduan      │ │
│ │ Bank tujuan          BCA                              │ │  │  CekRekening · 1 hlm        │ │
│ │ Nomor rekening       8830••••429                      │ │  │  [Pratinjau] [Unduh draf]   │ │
│ │                      Keyakinan 99% (Tinggi)   [ Ubah ]│ │  └─────────────────────────────┘ │
│ └────────────────────────────────────────────────────────┘ │  └─────────────────────────────┘ │
│                                                            │  ┌─ GERBANG 2 · Persetujuan ───┐ │
│                                                            │  │ kirim                       │ │
│                                                            │  │ Belum ada yang dikirim.     │ │
│ ┌─ Bukti identitas (KTP diblur) ────────────────────────┐ │  │ Setujui mengunci berkas.    │ │
│ │ ┌──────────────────────────────┐                      │ │  │ terpisah setelahnya.        │ │
│ │ │░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│  [ikon: EyeOff]      │ │  │                             │ │
│ │ │░░▒▒▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▒▒░░░░░│  KTP diblur — hanya  │ │  │ ([[ Setujui ]])             │ │
│ │ │░░▒▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▒░░░░│  field yang perlu    │ │  │                             │ │
│ │ │░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░│  masuk berkas.       │ │  │ [ikon: Lock] Tombol aktif   │ │
│ │ └──────────────────────────────┘  Tidak ditampilkan   │ │  │ setelah Gerbang 1 lulus.    │ │
│ │                                    tajam di layar ini.│ │  └─────────────────────────────┘ │
│ │ Nama: Rina W. · NIK: 32•••••••••01           [ Ubah ] │ │  [ Lihat jejak agen ▸ ]         │
│ └────────────────────────────────────────────────────────┘ │                                 │
│                                                            │                                 │
│ ┌─ Kronologi singkat ────────────────────────────────────┐ │                                 │
│ │ 14 Des 2026 19:30  Rina menghubungi akun Instagram ...  │ │                                 │
│ │ 14 Des 2026 19:42  Transfer Rp18.500.000 ke BCA        │ │                                 │
│ │                    8830••••429 atas nama Budi S.        │ │                                 │
│ │                                          [ Ubah ]       │ │                                 │
│ └────────────────────────────────────────────────────────┘ │                                 │
│                                                            │                                 │
│ ┌─ Temuan pemeriksaan (bukan putusan hukum) ───────────┐ │                                 │
│ │ [Globe] toko-style-id.shop · umur domain 2 hari (RDAP) │ │                                 │
│ │ [ShieldAlert] Web Risk: tidak ada temuan              │ │                                 │
│ │ [Database] Basis data laporan sintetis: 3 laporan cocok│ │                                 │
│ │ Sumber ditandai per temuan. Lihat jejak agen untuk    │ │                                 │
│ │ detail tool.                                           │ │                                 │
│ └────────────────────────────────────────────────────────┘ │                                 │
└────────────────────────────────────────────────────────────────┴─────────────────────────────────┘
```

### 7.2 Baris field (anatomi + state)

```
 Normal (status perlu_dicek · Keyakinan tinggi · badge terpisah "Terbaca otomatis")
 ┌────────────────────────────────────────────────────────────────────────────┐
 │ Nominal                                         [ Ubah ]                   │
 │ Rp18.500.000                                                               │
 │ Keyakinan 99% (Tinggi) · [Perlu dicek] · [Terbaca otomatis]               │
 │ [FileSearch] Bukti transfer · 14 Des 2026 19:42                            │
 └────────────────────────────────────────────────────────────────────────────┘

 Keyakinan rendah — wajib dikonfirmasi (Gerbang 1)
 ┌────────────────────────────────────────────────────────────────────────────┐
 │ Nama pemilik rekening                           [ Ubah ]                   │
 │ Budi S.                                                                    │
 │ [CircleAlert] Keyakinan 58% (Rendah) · [FileSearch] Screenshot chat · 2   │
 │ Perlu Anda periksa: sama dengan nama di bukti transfer?                    │
 │ [ Ya, ini benar ]   [ Ubah ]                                               │
 └────────────────────────────────────────────────────────────────────────────┘

 Mode edit (setelah menekan Ubah)
 ┌────────────────────────────────────────────────────────────────────────────┐
 │ Nominal                                                                    │
 │ [ Rp  18.500.000                                              ]            │
 │ [ikon: Info] Nilai dari bukti: Rp18.500.000  [ Kembalikan ke nilai bukti ] │
 │ [ Simpan koreksi ]  [ Batal ]        Menyimpan… → Tersimpan                │
 │ (Setelah simpan: "Dokumen diperbarui · 10:42"; dokumen lama ditandai usang │
 │  sampai pdf.render selesai.)                                               │
 └────────────────────────────────────────────────────────────────────────────┘
```

- Setiap baris field: label 14/500 `--ink-2`, nilai 16/400 `--ink`, confidence + status verifikasi (`perlu_dicek` untuk semua field `belum_diverifikasi`, badge "Terbaca otomatis" terpisah bila hasil parser; `terverifikasi` hanya setelah dikonfirmasi manusia) + chip sumber di baris metadata, tombol `Ubah` (ghost) di kanan. Wireframe di atas meringkas sebagian baris; implementasi menampilkan 9 field wajib `docs/EXTRACTION-CONTRACT.md` §4 (termasuk telepon pelapor, nama penjual/akun, metode pembayaran) + kronologi singkat + temuan.
- Input edit memiliki label programatik, `aria-describedby` untuk pesan bantuan/error, dan tombol `Simpan koreksi` primer-kecil + `Batal`.
- Validasi: rekening hanya angka (6–20 digit), nominal > 0, tanggal valid; error inline `CircleAlert` + saran.
 Field `belum_ada`: tampil dengan latar `#FDF3DC` tipis, teks "Belum ada — jawab pertanyaan atau tambah bukti", tombol `Tambah bukti` / `Lihat pertanyaan`.
- Semua pratinjau/unduhan sebelum **Setujui** memakai watermark `DRAF — BELUM DISETUJUI` dan bukan berkas final; dokumen final (`v1 · terkunci`, tanpa watermark) tersedia setelah persetujuan. Jika korban mengubah field setelah disetujui, persetujuan dicabut dan dokumen kembali menjadi draf (lihat `docs/SPEC.md` §4 langkah 5 & §5).
- Field `konflik` (dua sumber berbeda, mis. nominal di bukti transfer vs mutasi): kedua nilai ditampilkan berdampingan dengan chip sumber masing-masing, tidak ada yang dipilih otomatis; korban memilih salah satu atau mengoreksi. Gerbang 1 tidak lulus selama masih ada `konflik`.
- `Kembalikan ke nilai bukti` tersedia saat `nilai !== nilaiEkstraksi`.
- **Watermark draf di layar review:** semua pratinjau/unduhan sebelum **Setujui** bertanda `DRAF — BELUM DISETUJUI` (di header dokumen dan sudut tiap halaman); tombol berbunyi `Pratinjau` dan `Unduh draf`. Berkas final dan tombol unduh final baru muncul di R7 setelah **Setujui**.

### 7.3 Blok KTP diblur di layar review (bukti kepatuhan)

- Pratinjau KTP di layar review **selalu terblur**:
  - Sumber gambar yang dikirim ke UI adalah **derivatif terblur server-side** (bukan file asli dengan CSS blur saja); CSS `filter: blur(24px)` dipakai sebagai lapis kedua, `pointer-events: none`, tidak bisa di-zoom karena tidak ada viewer/unduh di review.
  - Tidak ada tombol "tampilkan", "perbesar", atau "unduh KTP" di layar review; KTP juga tidak dilampirkan otomatis ke dokumen mana pun.
  - Label wajib: ikon `EyeOff` + **"KTP diblur — hanya field yang perlu masuk berkas. Tidak ditampilkan tajam di layar ini."** (12–14px, `--ink-2`, bukan tooltip saja).
  - `alt="Pratinjau KTP diblur"`; area pratinjau tidak menjadi target keyboard.
  - Field hasil ekstraksi (nama, NIK termask `32•••••••••01`) tetap tampil sebagai baris field yang bisa dikoreksi; hanya field itu yang boleh masuk dokumen.
  - Bukti verifikasi: tangkapan layar layar review pada 390px dan 1440px yang menunjukkan pratinjau tidak terbaca + label terlihat (lihat DESIGN §11 poin 9).

### 7.4 Action bar ponsel (390)

```
┌─────────────────────────────────────────┐
│ ...konten field, dokumen, KTP diblur... │
│                                         │
├─────────────────────────────────────────┤
│ Gerbang 1: 9 dari 9 field siap  ✓       │
│ ([[ Setujui ]])                         │
│ Belum ada yang dikirim. Setujui         │
│ mengunci berkas; kirim langkah terpisah.│
└─────────────────────────────────────────┘
```

- Menempel di bawah (`position: sticky; bottom: 0`), latar `--surface`, garis atas `--line`, padding bawah `env(safe-area-inset-bottom)`.
- Bila Gerbang 1 belum lulus: tombol nonaktif (`aria-disabled`), teks bantuan spesifik: "Setujui aktif setelah 2 field wajib siap: Nama pemilik rekening, Tanggal transfer."; tombol `[Lihat field yang tersisa]` menggulir dan memfokuskan field pertama yang belum selesai. Field `perlu_dicek` berkeyakinan Tinggi/Sedang tidak dihitung sebagai penghalang.
- `scroll-padding-bottom` ≥ tinggi action bar agar field terakhir tidak tertutup saat difokus.

### 7.5 Dialog konfirmasi Gerbang 2 (`Setujui`)

```
┌────────────────────────────────────────────────────────────────────┐
│ Setujui berkas ini?                                           [X]  │
│                                                                    │
│ Anda akan mengunci 3 dokumen dengan data yang sudah Anda periksa:  │
│                                                                    │
│  [FileText] Form IASC — BCA 8830••••429 · 2 halaman                │
│  [FileText] Surat pengaduan bank — 1 halaman                       │
│  [FileText] Aduan CekRekening — 1 halaman                          │
│                                                                    │
│ Belum ada yang dikirim. Setelah disetujui, Anda masih perlu        │
│ menekan "Kirim ke bank" untuk mengirim email pengaduan.            │
│ Dokumen tetap draft untuk diperiksa sebelum lapor.                 │
│                                                                    │
│                                   [ Batal ]   ([[ Setujui ]])      │
└────────────────────────────────────────────────────────────────────┘
```

- Fokus awal di `Batal` (atau judul dialog); `Esc` = batal; klik di luar = batal; fokus kembali ke tombol pemicu.
- Tombol `Setujui` di dialog mengirim satu request idempoten; selama menunggu berubah `Memproses…` dan nonaktif; klik ganda diabaikan.
- Setelah sukses: dialog tertutup, fokus pindah ke banner sukses `role="status"`: "Berkas disetujui pukul 10:41. Status: Disetujui."; halaman beralih ke R7 (tanpa reload penuh).

### 7.6 Hierarki visual R6

1. `h1 Periksa berkas laporan` + kalimat draft (paling atas, `--ink`).
2. Panel kanan: progres Gerbang 1 + **tombol primer `Setujui`** (satu-satunya tombol primer di layar; di ponsel: action bar bawah).
3. Baris field dengan penanda keyakinan rendah (penanda warna `--danger` + ikon + teks; harus ditemukan cepat).
4. Kartu dokumen (3 kartu berlabel `DRAF — BELUM DISETUJUI`; tombol `Pratinjau`/`Unduh draf` sekunder).
5. Blok KTP diblur dengan label jelas.
6. Temuan pemeriksaan dan jejak agen terlipat (lebih rendah, tidak bersaing dengan aksi).

---

## 8. R7 — Layar `disetujui` (siap kirim eksplisit)

**Tujuan:** menunjukkan bahwa berkas sudah dikunci tetapi **belum dikirim**, lalu menyediakan aksi kirim eksplisit. Status `disetujui` · sub `Siap dikirim`.

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ BELA  Insiden #S-1218   [ikon: ShieldCheck] Disetujui · Siap dikirim  [Timer] 03:12 beku    │
├───────────────────────────────────────────────────────────┬─────────────────────────────────┤
│ ┌─ Banner sukses ──────────────────────────────────────┐ │  ┌─ KIRIM KE BANK ─────────────┐ │
│ │ [CircleCheck] Berkas disetujui pukul 10:41.          │ │  │ Belum ada yang dikirim.     │ │
│ │ Field terkunci. Belum ada yang dikirim ke bank.      │ │  │ [ikon: Send] Ke:            │ │
│ └──────────────────────────────────────────────────────┘ │  │  pengaduan@bank-demo.test   │ │
│                                                           │  │  (email uji demo)           │ │
│ h1 Berkas siap. Anda yang menentukan kapan dikirim.       │  │ Lampiran: 3 dokumen PDF     │ │
│                                                           │  │                             │ │
│ ┌─ Dokumen terkunci ───────────────────────────────────┐ │  │ ([[ Kirim ke bank ]])       │ │
│ │ [FileText] Form IASC — BCA 8830••••429 · v1 · terkunci│ │  │                             │ │
│ │  [Pratinjau] [Unduh PDF] [Salin ke WhatsApp]          │ │  │ [ Batalkan persetujuan ]    │ │
│ │ [FileText] Surat pengaduan bank · v1 · terkunci        │ │  │ (hanya sebelum terkirim)    │ │
│ │  [Pratinjau] [Unduh PDF]                             │ │  └─────────────────────────────┘ │
│ │ [FileText] Aduan CekRekening · v1 · terkunci          │ │                                   │
│ │  [Pratinjau] [Unduh PDF]                             │ │  ┌─ Kirim sendiri (opsional) ──┐ │
│ └──────────────────────────────────────────────────────┘ │  │ [ikon: Link] Buka formulir  │ │
│                                                           │  │ IASC di situs resmi — Anda  │ │
│ [ikon: Link] Formulir IASC diisi dan dikirim sendiri oleh │  │ yang mengirim. BELA tidak   │ │
│ Anda lewat tautan resmi. BELA tidak tersambung ke IASC.   │  │ tersambung ke IASC.         │ │
│                                                           │  └─────────────────────────────┘ │
│ ▸ Jejak audit (persetujuan, versi berkas, hash)           │                                   │
└───────────────────────────────────────────────────────────┴─────────────────────────────────┘
```

**Dialog `Kirim ke bank` (aksi eksplisit kedua):**

```
┌────────────────────────────────────────────────────────────────────┐
│ Kirim berkas ke bank?                                         [X]  │
│                                                                    │
│ Yang akan dikirim:                                                  │
│  Email ke: pengaduan@bank-demo.test (email uji demo)               │
│  Subjek: "Pengaduan transaksi — Rina W. — 14 Des 2026"             │
│  Lampiran: Form IASC, Surat pengaduan bank, Aduan CekRekening (PDF)│
│                                                                    │
│ Email berikut dikirim atas persetujuan Anda pukul 10:41.           │
│ Tidak dikirim ke IASC atau pihak lain. Dokumen tetap draft untuk   │
│ diperiksa.                                                         │
│                                                                    │
│                                  [ Batal ]   ([[ Kirim ke bank ]]) │
└────────────────────────────────────────────────────────────────────┘
```

- Selama mengirim: status `disetujui` · sub `Sedang mengirim…`; tombol `Mengirim…` nonaktif; glow/spinner halus + teks; tombol lain tersembunyi/nonaktif agar tidak dobel.
- Gagal (`smtp.send` error): tetap di R7, status `disetujui`; banner error `role="alert"`: "Email ke bank belum terkirim: {alasan ringkas}. Berkas tetap tersimpan dan berstatus disetujui." + `Coba kirim lagi`. Tidak ada perubahan status ke `terkirim`.
- `Batalkan persetujuan` membuka dialog: "Batalkan persetujuan? Field akan bisa diedit lagi. Belum ada yang terkirim." → `Batal` / `Batalkan persetujuan` (destruktif-sekunder); kembali ke R6 `menunggu` · menunggu persetujuan; event audit tercatat.
- `Salin ke WhatsApp`: menyalin ringkasan 3 poin yang ramah, lalu toast `Tersalin`.
- Tombol `Unduh PDF` selalu tersedia (berkas milik korban).

---

## 9. R8 — Layar `terkirim` (hasil)

```
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│ BELA  Insiden #S-1218   [ikon: Send] Terkirim                              [Timer] 03:12    │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                             │
│  [CircleCheck]  Terkirim                                                    (ikon 40px)     │
│  Surat pengaduan dikirim ke pengaduan@bank-demo.test pukul 10:42 WIB.                        │
│  Dokumen tetap draft untuk diperiksa sebelum lapor.                                          │
│                                                                                             │
│  ┌─ Waktu ───────────────────────────────┐  ┌─ Apa yang terjadi ─────────────────────────┐  │
│  │ Unggah → 3 dokumen siap   03:12       │  │ [✓] Email ke bank terkirim (10:42 WIB)     │  │
│  │ Total sampai terkirim     04:05       │  │ [✓] Pengingat follow-up: 17 Des 2026       │  │
│  │ Rata-rata korban lapor    12 jam      │  │     (di kalender Anda)                     │  │
│  │ (IASC/OJK, 2026)                      │  │ [—] IASC: tidak dikirim otomatis. Buka     │  │
│  └────────────────────────────────────────┘  │     formulir resmi dan kirim sendiri.     │  │
│                                               └────────────────────────────────────────────┘  │
│  ┌─ Dokumen Anda (3) ──────────────────────────────────────────────────────────────────┐    │
│  │ [FileText] Form IASC — BCA 8830••••429     [Pratinjau] [Unduh PDF] [Salin WA]        │    │
│  │ [FileText] Surat pengaduan bank            [Pratinjau] [Unduh PDF] [Salin WA]        │    │
│  │ [FileText] Aduan CekRekening               [Pratinjau] [Unduh PDF] [Salin WA]        │    │
│  └──────────────────────────────────────────────────────────────────────────────────────┘    │
│                                                                                             │
│  [ikon: Link] Buka formulir IASC di situs resmi (Anda yang mengirim)                         │
│  [ikon: ExternalLink] Lihat jejak audit lengkap                                              │
│                                                                                             │
│  [ Hapus insiden sekarang ]   Data dihapus otomatis pada 20 Des 2026 pukul 10:42 WIB.        │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```

- Ikon `CircleCheck`/`Send` 40px, warna `--success`; judul `Terkirim` 28/700; tidak ada konfetti/animasi.
- Timer: nilai utama beku (03:12) + total sampai terkirim (04:05) sebagai angka sekunder; pembanding 12 jam dengan sumber.
- Jika `calendar.schedule` gagal: baris follow-up menampilkan `[CircleAlert] Pengingat follow-up belum terjadwal.` + `[ Coba jadwalkan ulang ]`; status tetap `terkirim` dan baris email tetap `[✓]`.
- `Hapus insiden sekarang` tersedia; dialog konfirmasi: "Hapus insiden ini sekarang? Semua bukti dan dokumen di BELA akan dihapus. File yang sudah Anda unduh tetap ada di perangkat Anda."
- Di ponsel: kartu ringkasan bertumpuk vertikal; tombol unduh penuh lebar.

---

## 10. R9 — State global & overlay

### 10.1 Banner error (di atas konten terkait; `role="alert"` untuk kritis)

```
┌──────────────────────────────────────────────────────────────────────────┐
│ [CircleAlert] Pemeriksaan umur domain tidak tersedia saat ini            │
│ Layanan RDAP timeout. Tidak ada hasil yang dikarang; temuan lain tetap.  │
│ [ Coba lagi ]   [ikon: X] Tutup                                          │
└──────────────────────────────────────────────────────────────────────────┘
```

- Varian error: latar `#FDECEA`, teks `--danger`; peringatan/sebagian: latar `#FDF3DC`, teks `#7A5000`; sukses: `#E7F4EC`, teks `--success`; info: `--primary-tint`, teks `--primary`.
- Selalu memuat: ikon + judul 1 baris + penjelasan (apa gagal, data aman) + aksi. Bila menyangkut status/kiriman, banner tidak bisa ditutup sampai selesai.

### 10.2 Skeleton loading (ruang insiden saat memuat / merakit dokumen)

```
┌──────────────────────────────────────────────────────────┐
│ ░░░░░░░░░░░░░░░░  [ikon: LoaderCircle] Memuat insiden…   │
│ ░░░░░░░░░░░░░░░░░░                                       │
│ ┌──────────────────────────────────────────────────────┐ │
│ │ ▒▒▒▒▒▒▒▒▒▒▒▒   ▒▒▒▒▒▒▒▒                             │ │
│ │ ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒                       │ │
│ │ ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒                                     │ │
│ └──────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
```

- Bentuk skeleton mengikuti layout sebenarnya; tanpa spinner layar penuh; teks state jelas. Shimmer lenyap di reduced-motion.

### 10.3 Toast / umpan balik ringan

```
                    ┌──────────────────────────────┐
                    │ [CircleCheck] Tersalin       │
                    └──────────────────────────────┘
```

- Pojok kanan bawah (di atas action bar ponsel), hilang 4 detik, `aria-live="polite"`, tidak pernah untuk error penting/persetujuan.

### 10.4 State kosong per komponen (ringkas)

| Komponen | State kosong |
|---|---|
| Kartu bukti (belum ada) | Zona unggah R1 tetap tampil; tanpa kartu dummy |
| Timeline (sebelum unggah) | 6 baris `Menunggu` dengan 1 baris penjelasan per langkah |
| Temuan (sebelum langkah 3) | "Belum diperiksa" + ikon `Minus` |
| Dokumen (sebelum langkah 5) | 3 slot `Belum dibuat` + "Dokumen dirakit setelah Langkah 5 selesai." |
| Pertanyaan | Tidak ditampilkan |
| Panel kirim (belum disetujui) | Terkunci + "Tersedia setelah Anda menekan Setujui." |

### 10.5 Layar kesalahan halaman

- **Insiden tidak ditemukan:** ikon `FileSearch` 24px, judul "Ruang insiden tidak ditemukan", teks "Tautan mungkin sudah kedaluwarsa atau insiden sudah dihapus.", tombol primer `Buka ruang insiden baru`.
- **Sesi berakhir (auto-hapus 24 jam):** ikon `Trash2`/`Clock`, judul "Sesi ini sudah berakhir", teks "Data dihapus otomatis setelah 24 jam. Dokumen yang sudah Anda unduh tetap milik Anda.", tombol `Mulai insiden baru`.
- **Gangguan umum (500):** ikon `CircleAlert`, judul "Ada gangguan di layar ini", teks "Data insiden Anda tidak hilang.", tombol `Muat ulang`.
- **Error jaringan saat aksi:** banner inline di panel terkait + tombol `Coba lagi`; input pengguna tidak hilang.

### 10.6 Dialog hapus insiden

```
┌────────────────────────────────────────────────────────────────────┐
│ Hapus insiden ini sekarang?                                   [X]  │
│                                                                    │
│ Semua bukti, dokumen, dan jawaban di insiden ini akan dihapus      │
│ dari BELA dan tidak bisa dikembalikan. File yang sudah Anda        │
│ unduh tetap ada di perangkat Anda.                                 │
│                                                                    │
│                                  [ Batal ]   [ Hapus insiden ]     │
└────────────────────────────────────────────────────────────────────┘
```

### 10.7 Matriks state per layar (ringkas)

| Layar | Kosong | Loading/berjalan | Error | Sukses/parsial |
|---|---|---|---|---|
| R0 | belum ada bukti (default) | — | unggah gagal / format / batas | — |
| R1 | — | progress per file | file gagal, duplikat, batas 20 | file selesai terbaca |
| R2 | timeline semua `Menunggu` (sebelum unggah) | langkah berjalan + tool chips | banner tool gagal / `Sebagian` / terhenti + `Coba lagi` | langkah selesai |
| R5 | tidak tampil | `Mengirim…` | jawaban tidak valid / gagal simpan | pertanyaan dijawab → timeline |
| R6 | field belum ada, dokumen belum dibuat | simpan field `Menyimpan…`, render ulang dokumen, tombol Setujui `Memproses…` | simpan gagal, render gagal, dokumen usang | Gerbang 1 lulus, Setujui aktif |
| R7 | — | `Mengirim…`, status sub `Sedang mengirim…` | SMTP gagal → tetap `disetujui` + `Coba kirim lagi` | `terkirim` |
| R8 | — | — | follow-up gagal (status tetap `terkirim`) | `terkirim` penuh |

---

## 11. Keterkaitan dengan dokumen lain

- Alur, status, gerbang, timer, siapa melihat apa, kontrak data: [`docs/UX-FLOW.md`](UX-FLOW.md).
- Token warna, tipografi, ikon, motion, copy, WCAG, anti-slop, verifikasi visual: [`docs/DESIGN.md`](DESIGN.md).
- Kasus uji yang harus dipenuhi layar ini: [`docs/TEST-PLAN.md`](TEST-PLAN.md) T01–T10, E01–E12.
- Catatan poster 4:5 dan QR: [`docs/POSTER-CONCEPT.md`](POSTER-CONCEPT.md).
