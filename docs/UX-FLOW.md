# UX-FLOW — Alur Ruang Insiden BELA

Sprint 0 · Gerbang G1 · 21 Des 2026 · Pemilik: **BELA Frontend** · Review: Vibe coder sebelum dikunci di G1.

Dokumen ini mengunci alur ruang insiden dari unggah bukti sampai terkirim: empat status, dua gerbang manusia, layar review, pertanyaan balik ke korban, timer, kondisi kosong/loading/error, siapa melihat apa, dan kontrak data UI.

Acuan: [`README.md`](../README.md), memo keputusan tim, [`docs/SPRINT-0.md`](SPRINT-0.md), [`docs/TEST-PLAN.md`](TEST-PLAN.md), [`docs/G1-DEMO-SCRIPT.md`](G1-DEMO-SCRIPT.md).
Semua data contoh di dokumen ini **sintetis**.

---

## 1. Prinsip alur

1. **Satu ruang insiden, enam langkah agen, satu tombol manusia.** Korban tidak perlu paham istilah teknis; ia hanya perlu melihat: bukti masuk, agen bekerja, lalu gilirannya memeriksa.
2. **Agen bekerja sampai titik keputusan; manusia yang memutuskan.** Agen berjalan sampai Gerbang 1 dan Gerbang 2, lalu berhenti. Agen tidak pernah menekan **Setujui** dan tidak pernah mengirim atas nama korban.
3. **Tidak ada dokumen keluar sebelum Setujui.** Setujui pun tidak mengirim otomatis: setelah disetujui, pengiriman adalah aksi eksplisit kedua (`Kirim ke bank`). (Selaras `TEST-PLAN.md` T09 dan E05.)
4. **Jujur di setiap state.** Tidak ada sukses palsu, tidak ada fakta karangan, tidak ada persentase progres buatan. Kalau bukti kurang, agen bertanya atau berhenti; kalau tool gagal, UI mengatakannya apa adanya.
5. **Bahasa Indonesia awam, tenang, tanpa klaim terlarang.** Semua keluaran adalah draft untuk diperiksa sebelum lapor. Tidak ada janji uang kembali, tidak ada klaim tersambung ke IASC, bukan pengganti kuasa hukum.
6. **Aksesibel dan hemat gerakan.** Semua aksi inti bisa dijalankan dengan keyboard dan di layar ponsel 390×844; animasi menghormati `prefers-reduced-motion`. Aturan rinci di [`docs/DESIGN.md`](DESIGN.md).

---

## 2. Peta alur end-to-end

```
 Buka URL publik (tanpa login)
        │
        ▼
 ┌───────────────────────────────────────────────┐
 │ status: menunggu · sub: menunggu bukti        │  timer belum jalan (00:00)
 │ Layar mulai + ruang insiden kosong            │
 │ consent → unggah bukti (maks 20 gambar/kasus) │
 └──────────────────┬────────────────────────────┘
                    │ unggah pertama terkonfirmasi → timer mulai
                    ▼
 ┌───────────────────────────────────────────────┐
 │ status: memeriksa                              │  timer berjalan
 │ 6 langkah agen berjalan (timeline)            │
 │ 1 Kumpulkan bukti   vision.extract            │
 │ 2 Susun kronologi                              │
 │ 3 Periksa lawan transaksi  rdap/webrisk/laporan│
 │ 4 Pilih jalur laporan                          │
 │ 5 Rakit dokumen     pdf.render                 │
 │ 6 Berhenti untuk manusia                       │
 └──┬───────────────┬───────────────────────┬────┘
    │ data kurang   │ tool gagal            │ 3 dokumen siap
    ▼               ▼                       ▼
 menunggu       menunggu (terhenti)   menunggu · sub: menunggu persetujuan
 sub: menunggu  banner error jujur    TIMER BERHENTI (beku)
 jawaban Anda   + Coba lagi                 │
    │ jawab         │ coba lagi              ▼
    └──────► memeriksa ◄────┘        LAYAR REVIEW
                                    GERBANG 1 — validasi fakta
                                    (edit field, confidence, sumber)
                                             │ Gerbang 1 lulus (siapGerbang1
                                             │ + tidak ada pertanyaan tinggi)
                                             ▼
                                    GERBANG 2 — tombol [ Setujui ]
                                    dialog konfirmasi isi yang dikunci
                                             │
                                             ▼
                              ┌─────────────────────────────┐
                              │ status: disetujui           │
                              │ berkas terkunci, 3 PDF siap │
                              │ aksi eksplisit: [Kirim ke bank] │
                              └──────────┬──────────────────┘
                                         │ smtp.send sukses
                                         ▼
                              ┌─────────────────────────────┐
                              │ status: terkirim            │
                              │ calendar.schedule follow-up │
                              │ layar hasil + unduh + salin │
                              └─────────────────────────────┘
```

### Tabel perjalanan korban

| # | Tahap | Layar | Status | Timer | Yang dilakukan korban | Yang dilakukan agen | Keluar ke luar sistem? |
|---|---|---|---|---|---|---|---|
| 1 | Buka | Mulai / ruang kosong | `menunggu` · menunggu bukti | Belum mulai | Beri consent, unggah bukti (screenshot chat, bukti transfer, mutasi, tautan) | — | Tidak |
| 2 | Proses | Ruang insiden | `memeriksa` | Berjalan | Melihat timeline, boleh menambah bukti | 6 langkah berurutan, tool tercatat di timeline | Tidak |
| 3 | Tanya | Kartu pertanyaan | `menunggu` · menunggu jawaban | Berjalan (jujur, tercatat di rincian) | Menjawab pilihan/teks/angka/tanggal atau unggah berkas | Berhenti, menunggu jawaban, lalu melanjutkan | Tidak |
| 4 | Review | Layar review (Gerbang 1) | `menunggu` · menunggu persetujuan | **Berhenti** saat 3 dokumen siap | Memeriksa tiap field, mengoreksi, mengonfirmasi field confidence rendah | Merender ulang dokumen setelah koreksi | Tidak |
| 5 | Setujui | Layar review (Gerbang 2) | `menunggu` → `disetujui` | Beku | Menekan **Setujui**, lalu konfirmasi | Mengunci versi berkas, mencatat jejak audit | Tidak |
| 6 | Kirim | Layar `disetujui` | `disetujui` | Beku (total berjalan dihitung terpisah) | Menekan **Kirim ke bank** (aksi eksplisit) | `smtp.send` lalu `calendar.schedule` | Ya, hanya di sini |
| 7 | Selesai | Layar `terkirim` | `terkirim` | Beku | Unduh 3 dokumen, salin ke WhatsApp, buka tautan formulir IASC untuk kirim sendiri | Menjadwalkan pengingat follow-up | Tidak ada auto-submit ke portal IASC |

---

## 3. Empat status insiden

Status resmi hanya empat. Error, loading, dan "sedang mengirim" **bukan status kelima**; ia adalah sub-label di dalam status yang sedang berlaku.

| Status | Arti | Sub-label yang tampil di UI | Ikon Lucide | Yang boleh dilakukan | Yang tidak boleh |
|---|---|---|---|---|---|
| `menunggu` | Agen tidak sedang berjalan; sistem menunggu tindakan manusia | `Menunggu bukti` · `Menunggu jawaban Anda` · `Menunggu persetujuan Anda` · `Terhenti — perlu dicoba lagi` | `Clock` | Tambah bukti, jawab pertanyaan, edit field di review, Setujui, Coba lagi | Kirim; status tidak bisa melompat ke `terkirim` |
| `memeriksa` | Agen sedang menjalankan langkah (run aktif) | `Langkah 3 dari 6 · Memeriksa lawan transaksi` | `LoaderCircle` (statis bila reduced-motion) | Menambah bukti (diantrikan), melihat timeline | Setujui; kirim; edit field final |
| `disetujui` | Gerbang 2 lulus: korban menekan **Setujui**; berkas terkunci | `Siap dikirim` · `Sedang mengirim…` | `ShieldCheck` | **Kirim ke bank** (aksi eksplisit), unduh 3 dokumen, salin teks, buka tautan IASC, batalkan persetujuan selama belum terkirim | Edit field tanpa membatalkan persetujuan; langsung dianggap `terkirim` |
| `terkirim` | `smtp.send` sukses; final | `Terkirim` | `Send` (atau `CircleCheck` di layar hasil) | Unduh dokumen, lihat jejak, hapus insiden | Edit, kirim ulang, batal |

Label status selalu **ikon + teks**, tidak pernah warna saja (WCAG 1.4.1).

### 3.1 State machine dan guard

```
              unggah/jawaban            selesai 6 langkah, 3 dokumen siap
  menunggu ───────────────────► memeriksa ───────────────────────────────► menunggu
     ▲    (dari kosong/         │  │  (sub: menunggu persetujuan)          │
     │     jawaban/terhenti)    │  │                                         │
     │                          │  └─ butuh data ──► menunggu              │
     │ ◄── tool gagal ──────────┘                    (sub: menunggu        │
     │                                                jawaban) ──► jawab ──┘
     │                                       Setujui (guard: Gerbang 1 lulus
     │                                        + semua dokumen siap/non-usang)
     │                                                │
     │                     Batalkan persetujuan        ▼
     │ ◄────────────────────────────────────────── disetujui
     │   (sub: menunggu persetujuan, selama belum    │  ▲
     │    terkirim)                                   │  │ smtp gagal → tetap
     └────────────────────────────────────────────────┘  │ disetujui + error
                                     Kirim ke bank (aksi eksplisit) sukses
                                                        ▼
                                                    terkirim (final)
```

| Dari | Ke | Pemicu | Guard / syarat | Efek samping & audit |
|---|---|---|---|---|
| `menunggu` (menunggu bukti) | `memeriksa` | Bukti pertama diterima | Consent sudah dicentang; file lolos validasi tipe/ukuran; timer mulai | Timer mulai; event `unggah` tercatat |
| `memeriksa` | `menunggu` (menunggu jawaban) | Agen menemukan field wajib kosong/ambigu | Tidak mengarang nilai; pertanyaan dibuat dengan alasan | Event `tanya` tercatat; timer tetap jalan |
| `menunggu` (menunggu jawaban) | `memeriksa` | Korban mengirim jawaban | Jawaban tidak kosong (kecuali "Lewati dulu") | Event `jawab` tercatat; agen lanjut dari langkah terhenti |
| `memeriksa` | `menunggu` (menunggu persetujuan) | 6 langkah selesai dan 3 dokumen berstatus `siap` | Tidak ada field wajib yang kosong tanpa penanda; minimal 3 dokumen untuk kasus standar | Timer **berhenti**; event `berhenti_untuk_manusia` tercatat |
| `memeriksa` | `menunggu` (terhenti) | Satu tool/langkah gagal | Error tercatat apa adanya | Banner error + tombol `Coba lagi`; tidak ada hasil palsu |
| `menunggu` (terhenti) | `memeriksa` | Korban menekan `Coba lagi` | — | Percobaan ke-*n* tercatat; timer tetap jalan |
| `menunggu` (menunggu persetujuan) | `disetujui` | Korban menekan **Setujui** di dialog konfirmasi | **Gerbang 1 lulus** (`kelengkapan.siapGerbang1`): tidak ada field wajib `belum_ada`/`konflik`; semua field wajib < 70% dan `konflik` sudah dikonfirmasi/dikoreksi manusia; tidak ada pertanyaan prioritas `tinggi` terbuka. Field `belum_diverifikasi` berkeyakinan Tinggi/Sedang boleh tetap `perlu_dicek` dan tidak memblokir. Semua dokumen `siap` dan bukan `usang` | Status `disetujui`; field terkunci; hash + versi berkas, waktu, id sesi, isi persetujuan tercatat di audit |
| `disetujui` | `menunggu` (menunggu persetujuan) | Korban memilih `Batalkan persetujuan` (hanya sebelum terkirim) | Belum ada pengiriman sukses | Kunci dilepas; pembatalan tercatat di audit; dokumen tetap ada |
| `disetujui` | `terkirim` | Korban menekan **Kirim ke bank** lalu mengonfirmasi; `smtp.send` sukses | Sudah disetujui; belum pernah terkirim | `smtp.send` sukses → event `kirim`; `calendar.schedule` dijalankan; id pesan tercatat; layar hasil |
| `disetujui` | `disetujui` | `smtp.send` gagal | — | Tetap `disetujui`; error jujur; tombol `Coba kirim lagi`; tidak ada klaim terkirim |
| `disetujui` | `disetujui` | Setujui diklik dua kali / refresh | Idempoten | Hanya satu persetujuan tercatat; tidak ada kirim ganda |
| `terkirim` | — | Terminal | — | Semua aksi kirim/ubah ditolak |

Guard yang tidak boleh dilanggar (diuji di `TEST-PLAN.md` E05, E06, E08):

- Request kirim apa pun sebelum `disetujui` ditolak backend dan tidak punya jalur UI.
- Menekan **Setujui** tidak pernah memanggil `smtp.send`.
- Mengirim tidak pernah memanggil IASC/portal resmi; tidak ada auto-submit.
- Refresh/putus koneksi tidak kehilangan data dan tidak mengulang efek samping (E09).

---

## 4. Dua gerbang manusia

### 4.1 Gerbang 1 — Validasi fakta

**Tujuan:** korban melihat dan memegang kendali atas setiap fakta sebelum dokumen dianggap layak.

- **Tempat:** layar review (wireframe R6).
- **Yang terlihat per field:** label awam, nilai, **skor keyakinan** (`Tinggi` ≥ 85% · `Sedang` 70–84% · `Rendah` < 70% — angka dan label ditampilkan; ambang mengikuti `docs/EXTRACTION-CONTRACT.md` §3.5), chip **sumber** (bukti mana, mis. "Bukti transfer · 14/12/2026 19:42"), dan status verifikasi field.
- **Status verifikasi field (label UI) dan pemetaannya dari kontrak** (`EXTRACTION-CONTRACT.md` §3.6; `verification` → `statusUI`): `belum_ada` → `belum_ada`; `belum_diverifikasi` (semua confidence, termasuk ≥ 85%) → `perlu_dicek`; `terkonfirmasi` → `terverifikasi` (hanya setelah manusia mengonfirmasi di Gerbang 1, nilai `1.0`); `dikoreksi` → `dikoreksi_manusia`; `konflik` → `konflik` (dua sumber berbeda, mis. nominal transfer vs mutasi). Label keyakinan `Tinggi`/`Sedang`/`Rendah` tetap ditampilkan terpisah dari status; badge **"Terbaca otomatis / parser deterministik"** boleh tampil sebagai badge terpisah untuk nilai hasil parser, tanpa mengubah status `perlu_dicek`. Pemetaan dilakukan di lapisan API/UI.
- **Yang bisa dilakukan korban:** mengedit nilai apa pun secara inline (teks, nominal, rekening, bank, tanggal/waktu, nama penjual, telepon, kronologi ringkas); mengembalikan ke nilai ekstraksi; membuka bukti sumber dengan sorotan; mengonfirmasi field berkeyakinan rendah (`Ya, ini benar`); memilih nilai yang benar pada field `konflik` (kedua nilai ditampilkan berdampingan dengan sumbernya); menambah bukti; menghapus bukti yang salah unggah.
- **Aturan lulus (selaras `kelengkapan.siapGerbang1`, `EXTRACTION-CONTRACT.md` §4):**
  1. Tidak ada field **wajib** berstatus `belum_ada` atau `konflik` yang belum diselesaikan manusia.
  2. Tidak ada pertanyaan terbuka berprioritas `tinggi` (selaras `kelengkapan.siapGerbang1` di `docs/EXTRACTION-CONTRACT.md` §3.3 & §4).
  3. Setiap field wajib berkeyakinan `Rendah` (< 70%) atau `null`, serta setiap field `konflik`, sudah dikonfirmasi atau dikoreksi manusia secara eksplisit.
  4. Field wajib `belum_diverifikasi` berkeyakinan `Tinggi` (≥ 85%) atau `Sedang` (70–84%) **boleh tetap berstatus `perlu_dicek` dan tidak memblokir Gerbang 1**; nilainya layak dipakai sebagai kandidat dan tetap bisa dikoreksi kapan pun sebelum Setujui. Status `terverifikasi` hanya untuk field `terkonfirmasi` (`1.0`).
  5. Setiap koreksi memicu render ulang dokumen (`pdf.render`); dokumen lama ditandai `usang` sampai render selesai. Ada penanda "Dokumen diperbarui · 10:42" dan korban bisa melihat pratinjau versi terbaru.
- **Pratinjau vs final:** sebelum **Setujui**, dokumen adalah pratinjau ber-watermark **`DRAF — BELUM DISETUJUI`**; unduhan hanya versi draf ber-watermark, dan tidak ada berkas final yang bisa dikirim. Setelah **Setujui**, sistem merender versi final dari snapshot yang disetujui dan tombol unduh/kirim final terbuka. Semua tombol yang memicu render ulang memakai label "Merakit ulang draf…".
- **Penanda progres:** "Gerbang 1 · Validasi fakta — 7 dari 9 field wajib siap; 0 pertanyaan tinggi terbuka". Tombol **Setujui** nonaktif dengan teks bantuan yang menyebut field/pertanyaan yang tertinggal (bukan kunci tanpa alasan); field `perlu_dicek` berkeyakinan Tinggi/Sedang tidak dihitung sebagai penghalang.
- **Field contoh (sintetis, mengikuti 9 field wajib `EXTRACTION-CONTRACT.md` §4):** nama pelapor (Rina W.), telepon pelapor (0812••••3456), nama penjual/akun (toko-style-id), tanggal & jam kejadian (`14 Des 2026 · 19:42 WIB`), nominal (`Rp18.500.000`), metode pembayaran (transfer bank), bank tujuan (`BCA`), nomor rekening tujuan (ditampilkan termask `8830••••429` di UI, lengkap hanya di dokumen), nama pemilik rekening (`Budi S.`); ditambah turunan kronologi singkat dan bukti transaksi yang terlampir.

### 4.2 Gerbang 2 — Persetujuan kirim

**Tujuan:** tidak ada dokumen keluar sebelum korban sendiri menekan **Setujui**; dan menekan Setujui saja belum mengirim.

- **Tempat:** aksi utama di layar review (sticky action bar di bawah pada ponsel, panel kanan pada desktop).
- **Alur:**
  1. Tombol primer **`Setujui`** (aktif hanya bila Gerbang 1 lulus).
  2. Dialog konfirmasi **"Setujui berkas ini?"** merangkum tepat apa yang akan dikunci: daftar dokumen (Form IASC per rekening tujuan, surat pengaduan bank, aduan CekRekening), rekening tujuan, nama file, catatan "Belum ada yang dikirim. Setelah disetujui, Anda masih perlu menekan Kirim ke bank." Tombol: `Batal` (sekunder) dan `Setujui` (primer). Klik ganda/cepat idempoten.
  3. Setelah sukses: status `disetujui`, field terkunci, dokumen terkunci dengan hash versi, aksi tersedia: **`Kirim ke bank`** (primer), `Unduh 3 dokumen`, `Salin ringkasan ke WhatsApp`, `Buka formulir IASC` (tautan/deep link untuk dikirim sendiri; BELA tidak terhubung ke IASC), `Batalkan persetujuan` (sekunder, hanya sebelum terkirim).
- **Pengiriman eksplisit:** `Kirim ke bank` membuka dialog berisi penerima email bank (dari jalur laporan), subjek, 3 lampiran, dan kalimat "Email dikirim atas persetujuan Anda. Dokumen tetap draft untuk diperiksa." Konfirmasi → tombol berubah `Mengirim…` (nonaktif) → `smtp.send`. Sukses → `terkirim` + `calendar.schedule`. Gagal → tetap `disetujui` + error jujur + `Coba kirim lagi`.
- **Mengubah setelah Setujui:** field terkunci di UI. Untuk mengubah, korban menekan `Batalkan persetujuan` (event `approval.revoked`; status kembali `menunggu` · menunggu persetujuan; dokumen kembali menjadi draf dan Gerbang 2 wajib diulang), selaras `docs/SPEC.md` §5 & §7.
- **Tidak pernah dilakukan agen:** menekan Setujui, mengisi dialog konfirmasi, mengirim tanpa aksi korban, mengirim ke IASC/pihak lain, mengirim tanpa Setujui.
- **Jejak audit:** siapa (id sesi), kapan, isi persetujuan, versi/hash tiap dokumen, percobaan kirim (id pesan atau error).

---

## 5. Layar review (ringkas)

Detail wireframe ada di [`docs/WIREFRAME.md`](WIREFRAME.md) R6.

- **Tujuan:** satu tempat untuk memeriksa fakta (Gerbang 1), melihat 3 dokumen, dan menyetujui (Gerbang 2).
- **Urutan baca (hierarki):**
  1. Judul "Periksa berkas laporan" + status (`Menunggu persetujuan Anda`) + timer beku.
  2. Panel data laporan per kelompok: **Terlapor & rekening tujuan**, **Transaksi**, **Bukti identitas (KTP diblur)**, **Kronologi singkat**, **Temuan pemeriksaan** (umur domain, hasil Web Risk, basis data laporan sintetis — dilabeli sebagai temuan, bukan putusan hukum).
  3. Panel dokumen: 3 kartu dokumen, masing-masing dengan ringkasan 3 poin, jumlah halaman, pratinjau/unduh **draf ber-watermark `DRAF — BELUM DISETUJUI`**, tombol `Salin ke WhatsApp`; Form IASC ditampilkan **satu per rekening tujuan** (dua rekening → dua kartu). Unduhan/kirim versi **final** baru terbuka setelah **Setujui**.
  4. Panel Gerbang 1 & Gerbang 2 (sticky di kanan pada desktop; action bar bawah pada ponsel).
  5. Jejak agen (6 langkah) terlipat di bawah.
- **KTP diblur di layar review:** gambar KTP tidak pernah tampil tajam di UI; ditampilkan sebagai pratinjau terblur (blur server-side/derivatif ≥ 20px) dengan label `KTP diblur — hanya field yang perlu masuk berkas`, tanpa tombol "tampilkan". Field yang diekstrak (nama, NIK termask) tetap muncul sebagai baris field yang bisa dikoreksi. KTP tidak dilampirkan otomatis ke dokumen; hanya field yang diperlukan yang masuk berkas.
- **Catatan kejujuran:** panel dokumen memakai label "Draft siap unggah — belum dikirim"; kalimat penutup "Semua dokumen adalah draft untuk diperiksa sebelum lapor." selalu terlihat sebelum dan sesudah Setujui.

---

## 6. Pertanyaan balik ke korban

Agen bertanya saat data yang dibutuhkan tidak ada, buram, atau ambigu — **agen berhenti, tidak mengarang**.

**Kapan dipicu:** nominal tidak terbaca; rekening tujuan kosong/ambigu; tanggal tidak ada; ada dua rekening tujuan (E07); bukti transfer tidak ada padahal chat menyebut transfer (F2); nama/kanal terlapor tidak jelas; bukti duplikat tetapi berbeda nominal. Selaras `docs/EXTRACTION-CONTRACT.md` §4: field wajib kosong, berkonflik, atau berkeyakinan < 70% memicu pertanyaan berprioritas `tinggi`; field opsional berkeyakinan < 70% berprioritas `sedang`.

**Bentuk pertanyaan:**

- **Satu kartu pertanyaan di layar pada satu waktu**, dapat berisi maksimal 3 pertanyaan terbuka sekaligus (selaras `docs/SPEC.md` §6: maksimal 3 pertanyaan terbuka, diutamakan satu per field). Ditampilkan menonjol di atas timeline ruang insiden dan tercatat sebagai event `tanya` di timeline.
- Struktur: judul singkat ("Nominal transfer belum terbaca") · alasan 1 baris ("Kami butuh nominal untuk formulir IASC dan surat bank.") · kontrol jawaban · tombol primer `Kirim jawaban` · aksi sekunder `Lewati dulu`. Untuk pertanyaan pilihan selalu sediakan opsi cepat **"Tidak tahu"** / **"Tidak yakin"**.
- Jenis kontrol: `pilihan` (radio/pilihan besar 44px, mis. "Ada transfer ke rekening lain?" → Ya / Tidak / Tidak yakin), `teks` (nama, kanal), `angka` (nominal), `tanggal` (tanggal & jam), `unggah` (minta bukti transfer/mutasi tambahan).
- Format input membantu: placeholder + contoh format sintetis ("contoh: 18.500.000").
- **Efek status:** saat pertanyaan tampil, status menjadi `menunggu` dengan sub-label **`Menunggu jawaban Anda`**; agen tidak berjalan; timer tetap jalan dan waktu tunggu dicatat terpisah di rincian.
- **Setelah dijawab:** status kembali `memeriksa`; jawaban tercatat di audit trail dan ditautkan ke field; agen melanjutkan dari langkah terhenti (tidak mengulang semua); pertanyaan berubah menjadi baris "Dijawab" di timeline dan nilai field diperbarui (sumber: `jawaban_korban`).
- **`Lewati dulu` / "Tidak tahu":** boleh untuk field non-wajib; untuk field wajib, field tetap `belum_ada` dan Gerbang 1 tidak bisa lulus sampai dilengkapi. Untuk "tidak tahu" pada field wajib setelah 2 kali pengingat dalam sesi, field menjadi **blocker** di Gerbang 1 (selaras `docs/SPEC.md` §6 butir 5); agen tidak pernah mengisi dengan tebakan. Dokumen tetap boleh dibuat sebagai draft dengan penanda field kosong (F2), tetapi tidak bisa disetujui.
- **Aksesibilitas:** saat pertanyaan muncul, gunakan `role="status"`/`aria-live="polite"` untuk label status; fokus tidak dipindahkan paksa saat korban sedang mengetik hal lain; setelah `Kirim jawaban`, fokus berpindah ke konfirmasi "Jawaban tersimpan. Agen melanjutkan."; semua pilihan bisa dioperasikan keyboard.

**Contoh bank pertanyaan (sintetis):**

| Situasi | Pertanyaan | Jenis |
|---|---|---|
| Nominal transfer buram | "Berapa nominal yang Anda transfer?" | angka |
| Belum ada bukti transfer | "Apakah Anda punya bukti transfer atau mutasi rekening?" | pilihan + unggah |
| Tanggal tidak terbaca | "Kapan transfer dilakukan? (tanggal dan jam bila ingat)" | tanggal |
| Dugaan rekening lain | "Ada transfer ke rekening tujuan lain?" | pilihan Ya/Tidak/Tidak yakin |
| Nama penjual tidak jelas | "Nama akun atau toko penjual yang Anda hubungi?" | teks |

---

## 7. Timer

- **Apa yang diukur (timer utama):** stopwatch dari **klik unggah pertama** sampai **ketiga dokumen siap** (`menunggu` · menunggu persetujuan). Ini definisi metrik utama README & TEST-PLAN ("< 5 menit dari unggah ke tiga dokumen siap").
- **Rekonsiliasi dengan memo:** memo hlm. 5 menulis "Terkirim. Timer berhenti."; `TEST-PLAN.md` §2 menetapkan stopwatch berhenti saat ketiga dokumen siap (bukan saat Setujui). Keputusan: timer utama mengikuti definisi metrik (berhenti saat 3 dokumen siap, dibekukan di layar review dan status berikutnya). Di layar `terkirim`, ditampilkan dua baris: "Unggah → 3 dokumen siap: 03:12" (utama) dan "Total sampai terkirim: 04:05" (sekunder). Keduanya angka nyata, tidak diedit.
- **Tampilan:** chip ringkas di header ruang insiden, angka `tabular-nums`, format `MM:SS` (atau `H:MM:SS` bila lewat sejam). Sebelum mulai: `00:00` + teks "Timer mulai saat bukti pertama diunggah". Saat beku: `03:12 · 3 dokumen siap`. Saat `terkirim`: label hasil "Selesai dalam 03:12" + total.
- **Aturan jujur:**
  - Jam dinding nyata, berbasis timestamp server; tidak direset oleh refresh, retry, atau pertanyaan balik.
  - Termasuk waktu tunggu jawaban korban dan waktu tunggu tool eksternal; rincian per langkah di timeline menunjukkan durasi masing-masing dan menandai "termasuk waktu tunggu jawaban Anda".
  - Jika > 5 menit, tampilkan angka aslinya dengan tenang; jangan dibulatkan, disembunyikan, atau diberi warna alarm (E12).
  - Tidak ada hitung mundur, suara, getaran, atau tekanan warna merah.
  - Pembanding kontekstual satu baris, opsional dan tidak menakut-nakuti: "Rata-rata korban melapor setelah 12 jam (IASC/OJK, 2026)."
- **Aksesibilitas & gerak:** gunakan `role="timer"` dengan `aria-live="off"` agar tidak membacakan setiap detik; angka beku diumumkan saat status berubah (`aria-live="polite"` di elemen status). Tidak ada animasi denyut/kedip; di `prefers-reduced-motion`, angka tetap diperbarui tanpa transisi apa pun.

---

## 8. Kondisi kosong, loading, error, dan tepi

Prinsip: setiap state menjawab tiga hal — **apa yang terjadi**, **apa yang aman/tidak terjadi**, **apa yang bisa dilakukan sekarang**.

### 8.1 Kosong

| Area | Kondisi | Yang tampil |
|---|---|---|
| Ruang insiden (sebelum bukti) | `menunggu` · menunggu bukti | Judul "Mulai dari bukti yang Anda punya", 3 contoh bukti yang bisa diunggah (screenshot chat, bukti transfer, mutasi), dropzone, consent, catatan privasi (auto-hapus 24 jam, KTP diblur, hanya field perlu), tombol sekunder `Coba dengan data demo sintetis` |
| Kartu bukti | Belum ada file | Zona unggah tetap terlihat; tidak ada kartu dummy |
| Timeline | Belum ada langkah | Daftar 6 langkah berstatus `Menunggu` dengan penjelasan 1 baris tiap langkah (agar korban tahu apa yang akan terjadi) |
| Temuan lawan transaksi | Langkah 3 belum jalan | "Belum diperiksa" + ikon `Minus` |
| Dokumen | Langkah 5 belum jalan | 3 slot dokumen berstatus `Belum dibuat` dengan penjelasan singkat |
| Pertanyaan | Tidak ada | Kartu tidak ditampilkan (jangan tampilkan "tidak ada pertanyaan") |
| Riwayat kirim | Belum disetujui | Panel kirim terkunci dengan teks "Tersedia setelah Anda menekan Setujui" |

### 8.2 Loading

| Konteks | State | Komponen |
|---|---|---|
| Muat halaman/insiden | Mengambil data | Skeleton layout (header, timeline, panel), tanpa spinner layar penuh |
| Unggah | Per file | Progress bar + nama file + ukuran + tombol `Batalkan`; file gagal bisa `Coba lagi` per file |
| Agen berjalan | Per langkah di timeline | Ikon `LoaderCircle` (statis bila reduced-motion) + teks "Sedang memeriksa…", durasi berjalan; langkah selesai langsung tercentang (tidak ada persentase buatan) |
| Rakit dokumen | Selama `pdf.render` | Kartu dokumen skeleton + label "Merakit dokumen…"; tombol unduh nonaktif |
| Simpan koreksi field | Inline di baris field | Teks kecil "Menyimpan…" → "Tersimpan" (dengan `aria-live="polite"`) |
| Aksi Setujui/Kirim | Sedang diproses | Tombol nonaktif dengan label berubah `Memproses…` / `Mengirim…`; cegah klik ganda |
| Tool eksternal lambat | > 8 detik | Tetap "Sedang memeriksa…" + baris "Layanan {nama} sedang merespons"; setelah batas waktu → error state jujur + `Coba lagi` |

### 8.3 Error

Semua pesan error: **apa yang gagal · apakah ada data hilang · langkah berikutnya**. Tanpa menyalahkan korban, tanpa kode teknis mentah, tanpa kata "Oops". Kode error boleh ada di bagian detail yang bisa dibuka.

| Situasi | Pesan utama (contoh) | Tindakan | Status | Data aman |
|---|---|---|---|---|
| File tidak didukung / terlalu besar (E03) | "File {nama} tidak bisa dibaca. Format yang didukung: JPG, PNG, PDF, maks. 10 MB." | `Pilih file lain` | Tetap `menunggu` / `memeriksa` | File lain tidak terpengaruh; file gagal tidak tersimpan setengah jadi |
| Unggah gagal jaringan | "Unggah {nama} terputus. Belum tersimpan di BELA." | `Coba unggah lagi` | Tetap | Bukti sebelumnya aman |
| Batas 20 gambar per kasus | "Batas 20 gambar per kasus tercapai. Hapus satu bukti atau mulai insiden baru." | `Kelola bukti` | Tetap | — |
| Duplikat (E04) | "Berkas ini sama dengan yang sudah diunggah." | `Lewati` (default) / `Tetap simpan sebagai bukti terpisah` | Tetap | Tidak menggandakan kronologi/dokumen |
| `vision.extract` gagal total | "Kami belum bisa membaca bukti ini. Agen berhenti di Langkah 1." | `Coba lagi` / `Tambah bukti lain` | `menunggu` · terhenti | Bukti asli tersimpan |
| RDAP / Web Risk / laporan gagal (E02) | Baris langkah 3 ditandai `Sebagian`: "Pemeriksaan umur domain tidak tersedia saat ini (RDAP timeout). Tidak ada hasil yang dikarang." | `Coba lagi` | Tetap `memeriksa` bila tool lain jalan; atau `menunggu`·terhenti bila run berhenti | Temuan lain tetap |
| `pdf.render` gagal | "Dokumen belum bisa dirakit (PDF). Data laporan Anda aman." | `Coba lagi` | `menunggu` · terhenti | Field & bukti aman |
| Simpan koreksi field gagal | "Perubahan belum tersimpan. Periksa koneksi lalu coba lagi." | `Coba lagi` (nilai input tidak hilang dari form) | Tetap | Nilai lama di server utuh |
| `smtp.send` gagal (E08) | "Email ke bank belum terkirim: {alasan ringkas}. Berkas tetap tersimpan dan berstatus disetujui." | `Coba kirim lagi` | Tetap `disetujui` | Tidak ada klaim terkirim |
| `calendar.schedule` gagal setelah terkirim | "Email terkirim, tetapi pengingat follow-up belum terjadwal." | `Coba jadwalkan ulang` | Tetap `terkirim` | Email sudah benar-benar terkirim |
| Sesi habis / auto-hapus 24 jam | "Sesi ini sudah berakhir dan datanya sudah dihapus otomatis setelah 24 jam." | `Mulai insiden baru` | — | Sesuai kebijakan privasi; dokumen yang sudah diunduh milik korban |
| Insiden tidak ditemukan (URL salah) | "Ruang insiden tidak ditemukan. Tautan mungkin sudah kedaluwarsa." | `Buka ruang insiden baru` | — | — |
| Gangguan umum / 500 | "Ada gangguan di layar ini. Data insiden Anda tidak hilang." | `Muat ulang` | Tetap status terakhir | — |

### 8.4 Kasus tepi lain

- **Dua rekening tujuan (E07):** agen memisahkan transaksi; Form IASC dibuat per rekening; layar review menampilkan pemilih rekening (tab/kartu) dan masing-masing dokumen menyatakan rekeningnya; tidak ada data tercampur.
- **Refresh / koneksi putus (E09):** status terakhir dipulihkan dari server; tombol aksi kembali konsisten; tidak ada kirim dobel; jika run terputus, tampil state jujur `Terhenti` dengan `Coba lagi`.
- **Layar kecil (E11):** 390×844 — satu kolom; action bar `Setujui` menempel di bawah dengan aman terhadap safe-area; target sentuh ≥ 44×44 px; tabel field menjadi daftar baris kartu.
- **Zoom 200% / teks besar:** tidak ada konten terpotong; action bar tidak menutupi field karena padding bawah konten.
- **Tanpa login:** sesi diikat ke cookie/tautan sesi anonim; tidak ada halaman akun; korban bisa memakai `Hapus insiden sekarang` kapan pun (dengan dialog konfirmasi `Batal` / `Hapus`).

---

## 9. Siapa melihat apa

| Peran | Siapa | Yang bisa dilihat | Yang bisa dilakukan | Tidak boleh |
|---|---|---|---|---|
| **Korban (pemilik sesi)** | Pengguna deployment publik tanpa login, diidentifikasi oleh cookie/tautan sesi anonim | Hanya insiden miliknya: bukti, field, confidence, temuan, pertanyaan, dokumen, jejak audit, timer | Unggah/hapus bukti, jawab pertanyaan, koreksi field, Setujui, Kirim ke bank, unduh dokumen, salin ke WhatsApp, hapus insiden | Melihat insiden sesi lain; menekan Setujui tanpa Gerbang 1; mengedit setelah disetujui tanpa membatalkan |
| **Agen (sistem)** | Orkestrator + 6 tool | Bukti yang diunggah sesi ini dan jawaban korban | Mengekstrak, memeriksa, bertanya, merakit dokumen, mengirim **hanya setelah** persetujuan + aksi eksplisit | Menekan Setujui; memilih jawaban; mengarang field kosong; mengirim sebelum `disetujui`; mengakses sesi lain |
| **Bank (penerima email)** | Email bank pada jalur laporan | Hanya setelah `disetujui` + `Kirim ke bank`: surat pengaduan dan lampiran yang relevan (form IASC/dokumen sesuai jalur) | — | Menerima apa pun sebelum Setujui; menerima gambar KTP penuh (hanya field yang perlu) |
| **IASC / CekRekening** | Portal eksternal | Tidak menerima apa pun otomatis dari BELA | Korban membuka tautan resmi dan mengirim sendiri | Klaim atau mekanisme yang menyatakan BELA tersambung/auto-submit |
| **Publik / juri** | Pengunjung URL publik tanpa login | Halaman mulai + mode demo dengan data sintetis berlabel "Data sintetis"; insiden demo tidak bercampur dengan sesi pengunjung lain | Mencoba alur sendiri | Melihat data sesi pengguna lain; data pribadi asli |
| **Audit / jejak** | Bagian dari insiden | Urutan event agen, tool, waktu, error, pertanyaan/jawaban, persetujuan, percobaan kirim | Dibaca korban di timeline/riwayat | Diubah atau dihapus sebagian; ikut terhapus saat sesi auto-hapus 24 jam (fixture demo sintetis dikelola terpisah) |

**Privasi yang terlihat di UI:**

- Consent eksplisit sebelum unggah pertama (centang, bukan tersirat): "Saya setuju bukti ini diproses untuk menyusun draft laporan. Data dihapus otomatis setelah 24 jam." Teks tautan "Apa yang terjadi dengan data saya?" membuka ringkasan singkat.
- KTP diblur di semua permukaan UI (kartu bukti, pratinjau, layar review); hanya field yang perlu masuk berkas.
- Tombol `Hapus insiden sekarang` tersedia di menu header (dengan konfirmasi).
- Label "Data sintetis" selalu tampil pada mode demo/fixture.
- Tidak ada data pribadi asli di screenshot dokumentasi, fixture, maupun poster.

---

## 10. Kontrak Data UI (final — selaras `ReportDraft` v1.0)

Status: **dikunci di G1 (21 Des 2026)**. Bentuk data laporan mengikuti sumber kebenaran [`docs/EXTRACTION-CONTRACT.md`](EXTRACTION-CONTRACT.md) **v1.0** (`ReportDraft`, JSON Schema `spikes/chat-to-json/schema/laporan.schema.json`, fixture sintetis). Amplop insiden (status, timer, gerbang, dokumen, pengiriman) mengikuti [`docs/SPEC.md`](SPEC.md) dan [`docs/ARCHITECTURE.md`](ARCHITECTURE.md). UI **tidak menyimpan salinan field laporan terpisah**: baris field, label awam, dan penanda tampilan diturunkan dari `laporan` (`ReportDraft`) + peta label di UI. Contoh nilai sintetis.

### 10.1 `ReportDraft` v1.0 (ringkas, mengikat)

```ts
type StatusInsiden = 'menunggu' | 'memeriksa' | 'disetujui' | 'terkirim';

type FieldSource = 'screenshot_chat' | 'bukti_transfer' | 'mutasi' | 'user_input';

type VerificationStatus =
  | 'belum_ada'          // value null; belum ditemukan di bukti
  | 'belum_diverifikasi' // hasil ekstraksi, menunggu Gerbang 1
  | 'terkonfirmasi'      // ditulis backend dari Gerbang 1
  | 'dikoreksi'          // ditulis backend dari Gerbang 1
  | 'konflik';           // bukti bertabrakan; value null + options

type FieldPath =
  | 'victim.name' | 'victim.phone' | 'victim.email'
  | 'counterparty.sellerName' | 'counterparty.platform'
  | 'incident.occurredAt' | 'incident.lossAmount' | 'incident.paymentMethod'
  | 'incident.bankTargets[0].bank' | 'incident.bankTargets[0].accountNumber'
  | 'incident.bankTargets[0].accountHolder'
  | 'incident.channel' | 'incident.modus' | 'incident.referenceNumber';

interface ExtractedField<T> {
  value: T | null;
  raw: string | null;            // kutipan teks bukti; null jika value null
  confidence: number;            // 0..1
  source: FieldSource | null;    // null jika value null
  evidenceId: string | null;     // bukti utama; = elemen pertama evidenceIds
  evidenceIds: string[];         // semua bukti pendukung
  verification: VerificationStatus;
  warning?: string | null;
  note?: string | null;
  options?: Array<string | number | { bank: string; accountNumber: string; accountHolder: string | null }>; // hanya saat konflik
}

interface ReportTimelineEvent {   // kronologi kejadian (ditampilkan di layar review)
  at: string | null;              // ISO-8601; event tanpa waktu di akhir
  label: string;
  detail: string;
  source: FieldSource;
  evidenceId: string | null;
  confidence: number;
}

interface OpenQuestion {
  id: string;                     // mis. 'q_01'
  field: FieldPath;
  question: string;               // Bahasa Indonesia awam, spesifik
  reason: string;                 // mis. 'tidak ditemukan di bukti' / 'konflik nilai di bukti'
  priority: 'tinggi' | 'sedang' | 'rendah'; // 'tinggi' = ask-back/blocker
  options?: Array<string | number | { bank: string; accountNumber: string; accountHolder: string | null }>;
}

interface Kelengkapan {
  wajibTerisi: string[];          // path wajib yang value-nya ada
  wajibKosong: string[];
  wajibKonflik: string[];
  persenWajib: number;
  siapGerbang1: boolean;          // true bila tidak ada wajib kosong/konflik & tidak ada pertanyaan prioritas tinggi
}

interface ReportEvidence {
  id: string;                     // 'ev_01', ...
  kind: 'screenshot_chat' | 'bukti_transfer' | 'mutasi' | 'tautan';
  fileName: string | null;
  uploadedAt: string | null;
  extractionMode: 'vision_llm' | 'mock_vision' | 'fallback_deterministic' | 'gagal';
  ok: boolean;
  lineCount: number;
}

interface ReportExtraction {
  mode: 'vision_llm' | 'mock_vision' | 'fallback_deterministic' | 'gagal';
  modesUsed: string[];
  tool: string;
  providerLabel: string;
  status: 'lengkap' | 'sebagian' | 'gagal';
  attempts: unknown[];
  errors: string[];
  warnings: string[];
}

interface ReportDraft {
  schemaVersion: '1.0';
  caseId: string;                 // = Insiden.id
  createdAt: string | null;
  sintetis: true;
  label: string;                  // "SINTETIS — data buatan untuk uji, bukan data asli"
  incidentStatus: StatusInsiden;  // ekstraktor selalu 'menunggu'; transisi milik backend
  extraction: ReportExtraction;
  evidence: ReportEvidence[];
  victim: {
    name: ExtractedField<string>;
    phone: ExtractedField<string>;
    email: ExtractedField<string>; // opsional
  };
  incident: {
    occurredAt: ExtractedField<string>;        // ISO-8601; +07:00 bila jam ada
    channel: ExtractedField<string>;           // marketplace | whatsapp | instagram | facebook | telegram | lainnya
    modus: ExtractedField<string>;             // ekstraktor selalu null; diisi orkestrator/Gerbang 1
    lossAmount: ExtractedField<number>;        // rupiah bulat
    paymentMethod: ExtractedField<'transfer_bank' | 'ewallet' | 'qris'>;
    referenceNumber: ExtractedField<string>;   // opsional
    bankTargets: ExtractedField<Array<{ bank: string; accountNumber: string; accountHolder: string | null }>>;
  };
  counterparty: {
    sellerName: ExtractedField<string>;
    platform: ExtractedField<string>;
    domains: string[];
    urls: string[];
    phones: string[];
  };
  timeline: ReportTimelineEvent[];
  missingFields: string[];        // path wajib yang value-nya null (kosong atau konflik)
  openQuestions: OpenQuestion[];
  kelengkapan: Kelengkapan;
}
```

**Field wajib (9 path, `EXTRACTION-CONTRACT.md` §4):** `victim.name`, `victim.phone`, `counterparty.sellerName`, `incident.occurredAt`, `incident.lossAmount`, `incident.paymentMethod`, `incident.bankTargets[0].bank`, `incident.bankTargets[0].accountNumber`, `incident.bankTargets[0].accountHolder`. Opsional: `victim.email`, `counterparty.platform`, `incident.referenceNumber`, `incident.channel`, `incident.modus`, `counterparty.domains/urls/phones`.

**Ambang keyakinan (mengikat):** `Tinggi` ≥ 85% (`>= 0.85`) · `Sedang` 70–84% (`0.70–0.84`) · `Rendah` < 70% (`< 0.70`, termasuk `0.0`/`null`). Ekstraksi otomatis tidak pernah mengeluarkan `1.0`; nilai `1.0`/`terkonfirmasi` hanya dari Gerbang 1.

### 10.2 Tampilan field di UI (turunan dari `ReportDraft`, tidak disimpan terpisah)

```ts
type StatusFieldUI = 'belum_ada' | 'perlu_dicek' | 'konflik' | 'terverifikasi' | 'dikoreksi_manusia';
type TingkatUI = 'tinggi' | 'sedang' | 'rendah' | null;

interface BarisField {            // view-model per baris di layar review
  path: FieldPath;                // kunci stabil, mis. 'incident.lossAmount'
  label: string;                  // label awam Indonesia (peta di UI)
  grup: 'pelapor' | 'penjual' | 'transaksi' | 'rekening_tujuan' | 'opsional';
  tipe: 'teks' | 'nominal' | 'rekening' | 'tanggal' | 'telepon' | 'pilihan' | 'url';
  wajib: boolean;                 // true untuk 9 path wajib
  field: ExtractedField<unknown>; // nilai mentah dari ReportDraft
  tingkat: TingkatUI;             // turunan confidence: >=0.85 tinggi; 0.70-0.84 sedang; <0.70 rendah
  statusUI: StatusFieldUI;        // pemetaan §10.3; belum_diverifikasi -> perlu_dicek untuk SEMUA confidence
  badgeKeyakinan?: 'terbaca_otomatis' | null; // badge terpisah utk hasil parser deterministik; tidak mengubah statusUI
  bisaDiedit: true;               // semua field bisa dikoreksi di Gerbang 1, termasuk yang berkeyakinan Tinggi
}
```

### 10.3 Pemetaan status verifikasi → label UI

| `verification` (kontrak) | `confidence` | `statusUI` (label tampilan) | `tingkat` | Perilaku Gerbang 1 |
|---|---|---|---|---|
| `belum_ada` | `0.0` | `belum_ada` ("Belum ada") | `null` | Wajib → pertanyaan `tinggi`; memblokir Gerbang 1 |
| `belum_diverifikasi` | ≥ 0.85 | `perlu_dicek` ("Perlu dicek"; badge terpisah "Terbaca otomatis / parser deterministik" bila hasil parser) | `tinggi` | **Tidak memblokir Gerbang 1**; nilai kandidat layak pakai; tetap bisa dikoreksi. Bukan `terverifikasi` |
| `belum_diverifikasi` | 0.70–0.84 | `perlu_dicek` ("Perlu dicek") | `sedang` | Disorot di Gerbang 1; **tidak memblokir** (tidak memicu pertanyaan `tinggi`); tetap bisa dikoreksi |
| `belum_diverifikasi` | < 0.70 | `perlu_dicek` ("Perlu dikonfirmasi") | `rendah` | Wajib dikonfirmasi/dikoreksi manusia; field wajib memicu pertanyaan `tinggi` dan memblokir sampai selesai |
| `konflik` | `0.0` | `konflik` ("Perlu Anda pilih") | `null` | `options` ditampilkan berdampingan; manusia memilih; memblokir Gerbang 1 |
| `terkonfirmasi` | `1.0` | `terverifikasi` ("Sudah Anda konfirmasi") | `tinggi` | Ditulis backend dari Gerbang 1; **satu-satunya sumber `terverifikasi`** |
| `dikoreksi` | `1.0` | `dikoreksi_manusia` ("Anda koreksi") | `tinggi` | Ditulis backend dari Gerbang 1; nilai lama/baru di audit |

**Aturan pemetaan (EXTRACTION-CONTRACT §3.6):** `belum_diverifikasi` **selalu** dipetakan ke `perlu_dicek`, untuk semua confidence termasuk ≥ 0.85. Label keyakinan `Tinggi`/`Sedang`/`Rendah` ditampilkan terpisah; badge "Terbaca otomatis / parser deterministik" boleh tampil sebagai badge terpisah. `terverifikasi` hanya untuk `terkonfirmasi` (`1.0`), `dikoreksi_manusia` untuk `dikoreksi`, `konflik` untuk `konflik`, `belum_ada` untuk `belum_ada`.

Nilai kosong selalu `value: null` + `raw: null` + `source: null` (tidak pernah string kosong/pengganti); chip sumber diturunkan dari `source`, `evidenceId`, `evidenceIds`, `raw`.

### 10.4 Amplop insiden & state UI (dari backend)

```ts
type SubStatus =
  | 'menunggu_bukti'
  | 'menunggu_jawaban'
  | 'menunggu_persetujuan'
  | 'terhenti'
  | 'siap_dikirim'
  | 'sedang_mengirim';

type JenisBuktiUI = ReportEvidence['kind'] | 'ktp' | 'lainnya'; // 'ktp' = tambahan amplop UI, tidak masuk evidence ekstraksi
type StatusBukti = 'mengunggah' | 'diproses' | 'selesai' | 'gagal' | 'duplikat';

interface BuktiUI {
  id: string;                     // = ReportEvidence.id
  kind: JenisBuktiUI;
  fileName: string | null;
  uploadedAt: string | null;
  extractionMode?: ReportEvidence['extractionMode'];
  ok?: boolean;
  lineCount?: number;
  ukuranByte: number;
  mime: string;
  statusUnggah: StatusBukti;
  thumbnailUrl: string | null;    // KTP: derivatif terblur server-side (bukan file asli)
  diblur: boolean;                // true untuk KTP
  duplikatDari?: string;
  error?: string;
}

type StatusLangkah = 'menunggu' | 'berjalan' | 'selesai' | 'sebagian' | 'gagal' | 'dilewati';

interface EventAgen {             // jejak agen 6 langkah + event; beda dari laporan.timeline (kronologi kejadian)
  id: string;
  langkah: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7; // 1-6 = langkah agen; 0 = unggah; 7 = gerbang/kirim
  jenis: 'unggah' | 'langkah' | 'tool' | 'tanya' | 'jawab' | 'gerbang' | 'kirim' | 'galat';
  judul: string;
  ringkasan: string;
  tool?: Array<'vision.extract' | 'rdap.lookup' | 'webrisk.lookup' | 'laporan.search' | 'pdf.render' | 'smtp.send' | 'calendar.schedule'>;
  status: StatusLangkah;
  mulai: string;                 // ISO-8601
  durasiMs: number | null;
  termasukWaktuTungguJawaban?: boolean;
  detail?: string;               // pesan error jujur / catatan tool
}

interface TemuanLawanTransaksi {
  domain?: { nilai: string; umurHari: number | null; status: 'ok' | 'tidak_tersedia'; sumber: 'rdap.lookup'; catatan?: string };
  webRisk?: { tingkat: 'tidak_ada_temuan' | 'ada_temuan' | 'tidak_tersedia'; detail?: string; sumber: 'webrisk.lookup' };
  laporanRekening?: { jumlahCocok: number | null; sumber: 'laporan.search'; catatan: string }; // basis data sintetis berlabel
  statusRingkas: 'lengkap' | 'sebagian' | 'gagal';
}

type DocType = 'form_iasc' | 'surat_bank' | 'aduan_cekrekening' | 'draft_lp'; // = docType ARCHITECTURE/SPEC
type StatusDokumen = 'belum_ada' | 'draft' | 'siap' | 'usang' | 'final'; // 'siap' = draf ber-watermark; 'final' = setelah Setujui

interface Dokumen {
  id: string;                     // documentId
  docType: DocType;
  judul: string;                  // mis. "Form IASC — Rekening BCA 8830••••429"
  rekeningTujuan?: string;        // untuk Form IASC per rekening
  status: StatusDokumen;
  watermark: 'DRAFT' | 'FINAL';   // DRAFT sebelum Setujui: "DRAF — BELUM DISETUJUI"
  version: number;
  storageKey: string | null;
  pratinjauUrl: string | null;    // selalu ber-watermark DRAFT sebelum Setujui
  pdfFinalUrl: string | null;     // null sebelum Setujui
  pageCount: number | null;
  sha256: string | null;
  renderedAt: string | null;
  ringkasanTigaPoin: [string, string, string];
  teksWhatsapp: string | null;    // ringkasan siap salin
  deepLinkIasc?: string;          // hanya untuk Form IASC; korban yang mengirim sendiri
  error?: string;
}

interface Pertanyaan {            // = OpenQuestion + state jawaban (amplop backend)
  id: string;
  field: FieldPath;
  question: string;
  reason: string;
  priority: 'tinggi' | 'sedang' | 'rendah';
  options?: Array<string | number | { bank: string; accountNumber: string; accountHolder: string | null }>;
  jenis: 'pilihan' | 'teks' | 'angka' | 'tanggal' | 'unggah'; // diturunkan UI dari tipe field/options
  langkahTerkait: 1 | 2 | 3 | 4;   // diturunkan UI/backend dari field
  status: 'terbuka' | 'dijawab' | 'dilewati';
  jawaban: string | number | { buktiId: string } | null;
  dijawabPada: string | null;
}

interface Gerbang {
  gerbang1: {
    totalFieldWajib: number;      // 9
    fieldSelesai: number;         // dari kelengkapan + field yang sudah dikonfirmasi
    wajibKosong: string[];        // = kelengkapan.wajibKosong
    wajibKonflik: string[];       // = kelengkapan.wajibKonflik
    pertanyaanTinggiTerbuka: number;
    lulus: boolean;               // = kelengkapan.siapGerbang1 && pertanyaanTinggiTerbuka === 0
                                  //   (tidak ada wajib belum_ada/konflik; field wajib <0.70 & konflik
                                  //    sudah dikonfirmasi/dikoreksi; field belum_diverifikasi >=0.70
                                  //    boleh tetap perlu_dicek dan TIDAK memblokir)
  };
  gerbang2: {
    disetujui: boolean;
    pada: string | null;
    olehSesi: string | null;
    documentHashes: Array<{ dokumenId: string; version: number; sha256: string }>; // = approvals.documentHashes[]
    factsSnapshotHash: string | null;
  };
}

type StatusKirim = 'belum' | 'mengirim' | 'terkirim' | 'gagal';

interface Pengiriman {
  status: StatusKirim;
  emailBank: string | null;       // penerima yang ditampilkan di dialog konfirmasi
  subjek: string | null;
  lampiran: string[];             // dokumenId
  pesanId: string | null;         // messageId dari smtp.send
  dikirimPada: string | null;
  error: string | null;           // lastError jujur
  followUp: { dijadwalkan: boolean; pada: string | null; error?: string };
}

interface Insiden {
  id: string;                     // = laporan.caseId
  status: StatusInsiden;          // sinkron dengan laporan.incidentStatus
  subStatus: SubStatus | null;    // turunan, bukan status resmi
  laporan: ReportDraft;           // §10.1 — sumber semua field
  bukti: BuktiUI[];               // gabungan ReportEvidence + metadata unggah UI
  timelineAgen: EventAgen[];      // jejak 6 langkah + event (bukan kronologi kejadian)
  temuan: TemuanLawanTransaksi;
  pertanyaan: Pertanyaan[];
  dokumen: Dokumen[];
  gerbang: Gerbang;
  pengiriman: Pengiriman;
  timer: {
    mulaiPada: string | null;     // diisi saat unggah pertama diterima
    berhentiPada: string | null;  // diisi saat 3 dokumen siap
    durasiMs: number | null;      // utama: unggah -> 3 dokumen siap
    totalSampaiTerkirimMs?: number | null; // sekunder di layar terkirim
    targetMs: 300000;             // 5 menit
  };
  consent: { diberikan: boolean; pada: string | null };
  modeDemoSintetis: boolean;
  privasi: { hapusOtomatisPada: string; bisaDihapusSekarang: boolean };
}
```

### 10.5 Aturan turunan & guard UI

1. **Warna & label status** diambil dari `status`; `subStatus` hanya mengubah teks bantuan, bukan warna/ikon utama. `status` selalu sinkron dengan `laporan.incidentStatus`.
2. **Field laporan** hanya dibaca dari `laporan` (`ReportDraft`); UI tidak menyimpan field terpisah. Nama, label, dan urutan tampilan dipetakan dari `FieldPath` (9 wajib + opsional); daftar wajib mengikuti `EXTRACTION-CONTRACT.md` §4.
3. **Ambang keyakinan** mengikat: `Tinggi` ≥ 0.85 · `Sedang` 0.70–0.84 · `Rendah` < 0.70 (`0.0`/`null` = belum ada). `terkonfirmasi`/`dikoreksi` (nilai `1.0`) ditulis backend dari Gerbang 1, bukan dari ekstraksi.
4. **Dokumen `usang`** terjadi saat field yang dipakai dokumen berubah setelah render; dokumen tidak bisa disetujui sampai dirender ulang menjadi `siap`. Semua dokumen sebelum **Setujui** berstatus `siap`/`draft` dengan `watermark: 'DRAFT'` dan `pdfFinalUrl: null`; hanya setelah `disetujui` dokumen menjadi `final` (`watermark: 'FINAL'`, `pdfFinalUrl` terisi; hash cocok dengan `documentHashes`).
5. **Setujui** hanya aktif bila `gerbang.gerbang1.lulus === true` dan semua dokumen yang dipilih berstatus `siap` (tidak ada `belum_ada`, `usang`, `draft`) dengan `watermark: 'DRAFT'`.
6. **Kirim** hanya mungkin bila `gerbang.gerbang2.disetujui === true` dan `pengiriman.status` ∈ {`belum`, `gagal`}; `smtp.send` tidak pernah dipanggil dari aksi selain tombol kirim eksplisit, dan hanya dengan token persetujuan yang cocok dengan hash dokumen final (`docs/SPEC.md` §5, §7).
7. **Timer** dibaca dari timestamp server (`timer.mulaiPada`, `timer.berhentiPada`), bukan akumulasi lokal; UI hanya menampilkan turunannya per detik.
8. **KTP:** `bukti.kind === 'ktp'` selalu `diblur: true` dan `thumbnailUrl` yang dikirim ke UI adalah derivatif terblur; tidak ada endpoint "unblur" untuk UI review. KTP tidak masuk `laporan.evidence` (yang berisi 4 jenis ekstraksi) dan tidak dilampirkan otomatis ke dokumen.
9. **Temuan** (`temuan`) bersifat informatif: label sumber dan status keterbatasan tampil; tidak pernah disebut sebagai putusan hukum atau jaminan.
10. **Kronologi:** `laporan.timeline` adalah kronologi kejadian dari kontrak AI (ditampilkan di layar review dan dokumen); `timelineAgen` adalah jejak 6 langkah + event gerbang/kirim untuk audit. Keduanya tidak dicampur.

---

## 11. Keterlacakan ke rencana uji

| Alur / state | Layar (WIREFRAME) | Status | Kasus uji (TEST-PLAN) |
|---|---|---|---|
| Buka tanpa login, status awal, timer belum mulai | R0, R1 | `menunggu` | T01 |
| Unggah bukti, kartu bukti, status `memeriksa` | R1, R3 | `menunggu` → `memeriksa` | T02, E03, E04 |
| Ekstraksi & confidence & sumber field | R4, R6 | `memeriksa` | T03 |
| Kronologi + pertanyaan balik | R4, R5 | `memeriksa` ↔ `menunggu` (jawaban) | T04, F2, E01 |
| Periksa lawan transaksi + error jujur | R4 | `memeriksa` | T05, E02 |
| Pilih jalur & rakit 3 dokumen | R4, R6 | `memeriksa` → `menunggu` (persetujuan) | T06, T07, E07 |
| Gerbang 1 validasi fakta & koreksi | R6 | `menunggu` (persetujuan) | T08 |
| Gerbang 2 Setujui tidak mengirim otomatis | R6, R7 | `menunggu` → `disetujui` | T09, E05, E06 |
| Kirim eksplisit & gagal kirim | R7, R8 | `disetujui` → `terkirim` | E08, T10 |
| Timer & metrik < 5 menit | R2 (chip timer), R6, R8 | semua | T10, E12 |
| Refresh / ponsel / audit klaim | semua | semua | E09, E10, E11 |

---

## 12. Keputusan G1 — DISETUJUI

Status: **disetujui Vibe coder, 19 Des 2026**. Kelima butir di bawah berlaku sebagai acuan; perubahan berikutnya hanya lewat kesepakatan baru dan pembaruan dokumen ini.

| # | Keputusan | Status | Catatan |
|---|---|---|---|
| 1 | **Pengiriman eksplisit** setelah **Setujui** (`Setujui` → `disetujui`; `Kirim ke bank` → `terkirim`); tidak ada auto-send saat Setujui | **DISETUJUI** | Selaras `TEST-PLAN.md` T09/E05/E08 dan `SPEC.md` §5/§7 |
| 2 | **Timer utama berhenti saat 3 dokumen siap**; waktu total sampai `terkirim` ditampilkan sebagai angka sekunder di layar hasil | **DISETUJUI** | Definisi metrik < 5 menit (README, TEST-PLAN) |
| 3 | **`Batalkan persetujuan`** hanya boleh sebelum pengiriman sukses; setelah `terkirim` bersifat final | **DISETUJUI** | Selaras `SPEC.md` §5 (`approval.revoked`) |
| 4 | **Gerbang 1 lulus** = `kelengkapan.siapGerbang1`: tidak ada field wajib `belum_ada`/`konflik`, tidak ada pertanyaan prioritas `tinggi` terbuka; field wajib `belum_diverifikasi` berkeyakinan Tinggi/Sedang boleh tetap `perlu_dicek` dan tidak memblokir; field Rendah (< 70%) dan `konflik` wajib sudah dikonfirmasi/dikoreksi manusia | **DISETUJUI** | = `kelengkapan.siapGerbang1` (`EXTRACTION-CONTRACT.md` §4); `SPEC.md` §8 sudah diselaraskan Backend |
| 5 | **Kontrak data UI §10 diselaraskan dengan `ReportDraft` v1.0 final** (`EXTRACTION-CONTRACT.md` + JSON Schema), amplop insiden mengikuti `SPEC.md`/`ARCHITECTURE.md`; ambang keyakinan mengikat **Tinggi ≥ 85 · Sedang 70–84 · Rendah < 70**; field wajib **9 path**; pemetaan status UI: `belum_ada`→`belum_ada`, `belum_diverifikasi`→`perlu_dicek` (semua confidence), `terkonfirmasi`→`terverifikasi`, `dikoreksi`→`dikoreksi_manusia`, `konflik`→`konflik` | **SELESAI** | `SPEC.md` §8 dan kontrak UI ini memakai nama field `ReportDraft` final (`victim.name`, `incident.lossAmount`, `incident.bankTargets[0].*`, `openQuestions[].priority`, `kelengkapan.siapGerbang1`, `timeline` kronologi vs `timelineAgen`) |
