# FINAL DEMO RUNBOOK — BELA

> **Status:** panduan operasional babak final (live demo 3 menit, penguasaan teknis, stabilitas). Disusun BELA QA, 20 Des 2026. **Belum ada latihan 10 putaran atau drill Q&A resmi yang dilakukan saat dokumen ini dibuat** — log di §5 masih kosong dan harus diisi apa adanya.
> **Data:** semua bukti demo sintetis dan berlabel. Jangan menampilkan data pribadi asli, email asli, atau rekening asli.
> **Aturan klaim:** "BELA mempercepat dan melengkapi laporan", "Berkas siap kirim, user yang mengirim", "Ini draft untuk diperiksa sebelum lapor". Jangan mengucapkan klaim terlarang (`docs/DESIGN.md` §7.2, `docs/RUBRIC-AUDIT.md` §4).

---

## 1. Skrip live demo 3 menit (180 detik)

**Set fixture tunggal (jangan dicampur!):** `fixtures/screenshots/sintetis-03-chat.png` + `fixtures/screenshots/sintetis-03-bukti-transfer.png` (case-03, nominal sama Rp1.500.000, fallback deterministik jujur, 2 ask-back identitas pelapor → 3 dokumen DRAF). Diverifikasi dry-run: `node scripts/verify-demo-script.mjs --base-url <URL> --report docs/qa-evidence/verify-demo-script.json`.

> Catatan adaptasi dari memo hlm. 5: memo menyebut "3 screenshot + 1 bukti transfer". Dengan kode sekarang campuran itu memicu konflik nominal dan memblokir Gerbang 1 (L16-01), jadi runbook memakai **2 file case-03** yang sudah terbukti berakhir di `menunggu_persetujuan` + 3 dokumen. Sampaikan alasan ini bila ditanya; jangan diam-diam memakai 4 file lama.
>
> Catatan UI pasca-Wave 3: layar awal menampilkan **Data pelapor (opsional)** (nama/telepon/email) — biarkan kosong atau isi data sintetis; tidak wajib dan tidak menghalangi consent/unggah. Duplikat unggahan ditampilkan sebagai "Duplikat — tidak ditambahkan"; penolakan unggah saat `disetujui` vs `terkirim` punya pesan berbeda. Tombol **Unduh kalender (.ics)** muncul di layar terkirim bila `followUp.icsUrl` ada.

| Waktu | Pemilik | Tindakan di layar | Poin yang diucapkan (ringkas, tanpa klaim terlarang) |
|---|---|---|---|
| 0:00–0:20 | A | Buka URL publik `https://web-production-25e004d4.up.railway.app/` (landing, tanpa login), tunjukkan tagline, tekan **Mulai buat laporan** → `/ruang-insiden`, centang consent, unggah **2 file** `sintetis-03-chat.png` dan `sintetis-03-bukti-transfer.png`; timer mulai; status `memeriksa`. | "Ini ruang insiden BELA. Korban memberi consent, mengunggah screenshot chat dan bukti transfer sintetis. Timer mulai saat bukti pertama diterima." |
| 0:20–0:50 | C (dibantu A) | Timeline 6 langkah berjalan; ask-back 2 pertanyaan identitas pelapor (Rina Kartika / 0812-0000-0001) dijawab; tunjukkan label fallback deterministik ≤ 0,70 dan status tool yang tidak tersedia ditulis jujur. | "Agen menjalankan enam langkah berurutan: kumpulkan bukti, kronologi, periksa lawan transaksi, pilih jalur, rakit dokumen, berhenti. Bila data wajib kurang, agen bertanya balik. Parser deterministik menjaga nominal, rekening, dan tanggal; kegagalan tool ditulis apa adanya." |
| 0:50–1:20 | B | Layar review Gerbang 1: field, confidence, sumber bukti. Koreksi satu field (mis. nominal menjadi Rp1.510.000), simpan → dokumen dirakit ulang → Gerbang 1 lulus. | "Gerbang pertama adalah validasi fakta manusia. Setiap field menampilkan sumber dan keyakinan; koreksi saya merender ulang dokumen dan tercatat di audit." |
| 1:20–1:50 | B | Tiga kartu dokumen DRAF: Form IASC, surat pengaduan bank, aduan CekRekening; buka pratinjau, tunjukkan watermark **DRAF — BELUM DISETUJUI**, ringkasan 3 poin, tombol Salin ke WhatsApp. | "Tiga dokumen siap sebagai draf ber-watermark. Form IASC dibuat per rekening tujuan unik; surat pengaduan per bank tujuan. Belum ada yang dikirim." |
| 1:50–2:20 | B + D | Tunjukkan panel kirim terkunci dan 0 dokumen keluar; tekan **Setujui** → dialog "Setujui berkas ini?" yang menyebut "Belum ada yang dikirim" → konfirmasi; status `disetujui`, dokumen FINAL ber-hash; berhenti 2 detik. | "Sebelum Setujui, nol dokumen keluar — server menolak kirim dan unduhan final. Setujui mengunci berkas dengan hash dan snapshot fakta, tetapi tidak mengirim otomatis." |
| 2:20–2:50 | A + D | Tekan **Kirim ke bank** → dialog penerima demo, subjek, 3 lampiran → konfirmasi → status `terkirim`, messageId sandbox; tunjukkan follow-up terjadwal, tombol **Unduh kalender (.ics)**, dan sekilas audit `smtp.send` + `calendar.schedule`. | "Kirim ke bank adalah aksi eksplisit kedua. Pada mode sandbox email hanya ke alamat demo. Status terkirim, follow-up terjadwal dengan berkas kalender .ics yang bisa diunduh; email pengingat otomatis belum dikirim — itu ditulis jujur di layar. Tautan resmi tetap tersedia untuk korban kirim sendiri." |
| 2:50–3:00 | D | Kembali ke ringkasan/timer; tampilkan waktu nyata < 5 menit dan URL publik. | "Di bawah lima menit dari unggah ke tiga dokumen siap, dibanding rata-rata korban melapor setelah 12 jam. BELA mempercepat dan melengkapi laporan — berkas siap kirim, user yang mengirim, draft untuk diperiksa sebelum lapor." |

**Pembagian pembicara (ringkas):**
- **A — Komando + Backend:** pembukaan teknis, arsitektur, gerbang server, kirim sandbox, penanganan gangguan.
- **B — Frontend + Desain:** UI, aksesibilitas, Gerbang 1 & 2, tampilan tiga dokumen, tampilan error/loading.
- **C — AI + Evaluasi:** enam langkah, ekstraksi/parser, ask-back, fallback jujur, batas mock vs live.
- **D — Bukti + Demo:** operator waktu/layar, narasi penutup & dampak, kepatuhan klaim, pengelola jalur cadangan, pencatat log latihan.

---

## 2. Checklist pra-demo

**H-1 (sehari sebelumnya):**
- [ ] Konfirmasi URL publik hidup: `curl -s https://web-production-25e004d4.up.railway.app/api/health` → 200 `status:ok`; cek readiness `curl -s 'https://web-production-25e004d4.up.railway.app/api/health?deep=1'` → 200 `checks.db/storage ok` (503 `degraded` = jangan tampil dari URL publik).
- [ ] Pastikan repo/commit final sudah di-deploy dan smoke standar lulus di URL publik.
- [ ] Jalankan dry-run skrip: `node scripts/verify-demo-script.mjs --base-url <URL publik>` → `OK dry-run demo` (cek bantuan: `node scripts/verify-demo-script.mjs --help`).
- [ ] Pastikan dua file fixture `sintetis-03-chat.png` dan `sintetis-03-bukti-transfer.png` ada di folder unduhan laptop demo (bukan 4 file lama).
- [ ] Simpan salinan lokal repo + `node_modules` atau build siap pakai untuk server cadangan; unduh video lokal `docs/assets/BELA-demo-720p.mp4` (lihat catatan §3).
- [ ] Latih minimal 1 kali dengan stopwatch; perbaiki pembagian pembicara.

**H-0 (15 menit sebelum tampil):**
- [ ] Buka URL publik di browser bersih tanpa ekstensi; zoom 100%; layar 1280×720 atau 1920×1080; mode terang.
- [ ] Tutup notifikasi, tab lain, aplikasi chat; nonaktifkan sleep; sambungkan charger; cek mikrofon hanya bila presentasi lisan (video demo final tanpa audio, dengan takarir Indonesia terbakar).
- [ ] Cek koneksi utama + hotspot cadangan; matikan VPN yang bisa mengganggu; uji `curl /api/health` dan `/api/health?deep=1`.
- [ ] Buka tab cadangan: server lokal (bila sudah dinyalakan) dan berkas video lokal.
- [ ] Siapkan stopwatch/timer dan lembar log §5; satu orang (D) memegang waktu dan urutan.
- [ ] Ucapkan ulang tiga kalimat aman dan daftar larangan klaim; pastikan tidak ada data pribadi asli di layar.

---

## 3. Jalur cadangan (fallback)

| Gangguan | Tindakan | Batas jujur |
|---|---|---|
| Internet/URL publik lambat atau mati | **Server lokal cadangan:** jalankan dari repo final dengan env mode demo/fixture/sandbox (`BELA_REPO_DRIVER=demo`, `BELA_TOOL_MODE=fixture`, `BELA_VISION_MODE=fixture`, `BELA_DELIVERY_MODE=sandbox`, `BELA_REFERENCE_DATE=2026-12-19`, `BELA_DATA_DIR=/tmp/bela-demo-data`), `npm run build && npx next start -H 127.0.0.1 -p 3000`, lalu `node scripts/verify-demo-script.mjs --base-url http://127.0.0.1:3000` sebelum tampil. | Sebutkan "ini server lokal mode fixture yang sama dengan deployment"; jangan mengklaim sedang memakai URL publik. |
| Aplikasi error di tengah demo | Tenang, tunjukkan pesan error jujur (tidak ada sukses palsu), lalu pindah ke **server lokal cadangan** atau **video lokal**. Jangan mengulang kirim/approve tanpa memeriksa state. | Jelaskan gangguan apa adanya; jangan mengklaim fitur yang gagal berjalan. |
| Readiness `?deep=1` 503 (`degraded`) padahal `/` terbuka | Cek `checks.db`/`checks.storage` di respons; jangan unggah data baru bila storage tidak dapat ditulis. Pindah ke server lokal cadangan bila perlu; catat kejadian. | Sebut status degraded apa adanya; jangan mengklaim sistem sehat. |
| Layanan eksternal (RDAP/Web Risk/vision) gagal | Mode `fixture` sudah default; tampilkan status `unavailable`/fallback deterministik sebagai perilaku jujur yang memang dirancang. | "Gagal bukan berarti aman; temuan adalah indikasi." |
| Video lokal cadangan | Putar `docs/assets/BELA-demo-720p.mp4` dari disk — **video final 151,367 dtk (2:31)**, 1280×720, 30 fps, satu take, tanpa audio + takarir Indonesia terbakar (29 caption), alur lengkap landing → consent → 2 file case-03 → 2 ask-back → review 3 DRAF → koreksi Gerbang 1 → pratinjau DRAF → terkunci → dialog Setujui → disetujui → dialog Kirim → terkirim + message ID → layar hasil/follow-up → penutup URL publik; tanpa halaman error (F-QA-07 ditutup 21 Des 2026; bukti `docs/qa-evidence/video/report.json` + 31 frame). | Sebut jujur bahwa take final **direkam dari server lokal mode demo/fixture/sandbox** (build main yang sama), **bukan langsung dari URL publik**; URL publik tampil di penutup. Tidak ada audio/voice-over — hanya takarir. Jangan mengklaim rekaman langsung dari URL publik. |
| Laptop demo bermasalah | Pakai laptop anggota lain + server lokal cadangan atau video lokal; login screen share disiapkan. | Catat kejadian di log; jangan menyambung video/potongan. |
| Tidak bisa kirim email sandbox | Tunjukkan outbox demo/audit `smtp.send`; jangan mengklaim email sungguhan terkirim ke bank. | Mode sandbox memang tidak mengirim ke alamat bank asli. |

**Perintah cepat server lokal cadangan (PowerShell/bash sesuai OS tim):**

```bash
npm ci
npm run build
BELA_DATA_DIR=/tmp/bela-demo-data BELA_REFERENCE_DATE=2026-12-19 \
BELA_TOOL_MODE=fixture BELA_VISION_MODE=fixture BELA_DELIVERY_MODE=sandbox \
npx next start -H 127.0.0.1 -p 3000
# terminal lain:
curl -s http://127.0.0.1:3000/api/health
curl -s 'http://127.0.0.1:3000/api/health?deep=1'
node scripts/verify-demo-script.mjs --base-url http://127.0.0.1:3000
```

---

## 4. Daftar T01–T10 untuk 10 putaran penuh (G4, sebelum 4 Jan 2027)

Definisi lengkap ada di `docs/TEST-PLAN.md` §2. Satu putaran = satu insiden sintetis dieksekusi berurutan di URL publik tanpa login:

| ID | Latihan | Kriteria lulus ringkas |
|---|---|---|
| T01 | Buka ruang insiden tanpa login + consent | Create 201, cookie sesi HttpOnly, status `menunggu` |
| T02 | Unggah bukti | Bukti diterima, kartu tampil, duplikat tidak digandakan, status `memeriksa`, timer mulai |
| T03 | Ekstraksi bukti | Field wajib terisi, confidence + sumber terlihat, parser deterministik |
| T04 | Susun kronologi + ask-back | Pertanyaan spesifik ≤3 terbuka, tidak mengarang, jawaban melanjutkan run |
| T05 | Periksa lawan transaksi | `rdap.lookup`, `webrisk.lookup`, `laporan.search` tercatat; kegagalan jujur |
| T06 | Pilih jalur laporan | Form IASC per rekening unik, surat per bank, aduan CekRekening |
| T07 | Rakit tiga dokumen | 3 dokumen DRAF ber-watermark, ringkasan 3 poin, `pdfFinalUrl: null` |
| T08 | Gerbang 1 validasi & koreksi | Koreksi tersimpan, dokumen dirender ulang (hash baru), audit tercatat |
| T09 | Gerbang 2 Setujui tidak mengirim otomatis | Deliver/final-download ditolak sebelum Setujui; setelah Setujui status `disetujui`, belum terkirim |
| T10 | Kirim eksplisit & waktu total | `terkirim` hanya setelah `smtp.send` sandbox sukses; follow-up + berkas `.ics` dapat diunduh via cookie sesi (email pengingat jujur `reminderEmailSent:false`); 3 PDF final; waktu < 5 menit |

**Aturan pengisian:** jalankan 10 putaran penuh berurutan; catat **tanggal/jam WIB, URL, commit, waktu unggah→3 dokumen siap (ms), hasil tiap T01–T10, error state yang muncul, path bukti (screenshot/log), catatan deviasi**. Jangan menandai putaran lulus bila ada T yang gagal. Jangan mengisi tabel sebelum latihan benar-benar dilakukan.

### 5. Log latihan 10 putaran (TEMPLATE KOSONG — belum dijalankan per 20 Des 2026)

| Putaran | Tanggal/jam WIB | URL & commit | T01–T10 lulus? | Waktu unggah→3 dokumen (ms) | Error/ask-back (jujur) | Bukti (path repo/screenshot) | Catatan |
|---:|---|---|---|---:|---|---|---|
| 1 |  |  |  |  |  |  |  |
| 2 |  |  |  |  |  |  |  |
| 3 |  |  |  |  |  |  |  |
| 4 |  |  |  |  |  |  |  |
| 5 |  |  |  |  |  |  |  |
| 6 |  |  |  |  |  |  |  |
| 7 |  |  |  |  |  |  |  |
| 8 |  |  |  |  |  |  |  |
| 9 |  |  |  |  |  |  |  |
| 10 |  |  |  |  |  |  |  |

**Ringkasan setelah 10 putaran (isi nanti):** lulus ___/10; rata-rata waktu ___ ms; maksimum ___ ms; jumlah insiden dokumen keluar tanpa Setujui: ___ (target 0); celah & pemilik: ___.

### 5b. Log latihan live demo 3 menit (TEMPLATE KOSONG)

| Latihan | Tanggal/jam WIB | Durasi aktual | Pembicara | Skrip selesai ≤3:00? | Catatan/error | Tindak lanjut |
|---:|---|---|---|---|---|---|
| 1 |  |  |  |  |  |  |
| 2 |  |  |  |  |  |  |
| 3 |  |  |  |  |  |  |

---

## 6. Lima pertanyaan teknis + jawaban terverifikasi per peran

> Jawaban di bawah merujuk implementasi dan dokumen di repo (`SPEC.md`, `ARCHITECTURE.md`, `src/`, `docs/qa-evidence/`). Latih menjawab tanpa membaca; verifikasi ulang setelah merge perbaikan kode Wave 1/2.

### Peran A — Komando + Backend

1. **Apa empat status resmi dan bagaimana transisi dijaga?**
   Empat status: `menunggu → memeriksa → disetujui → terkirim`. Sub-status (`menunggu_bukti`, `menunggu_jawaban`, `menunggu_persetujuan`, `terhenti`) hanya label bantuan. Transisi ilegal ditolak server dengan `ILLEGAL_TRANSITION` (HTTP 409); state machine ada di `src/lib/incidents/status.ts` dan guard di route/orkestrator.
2. **Bagaimana membuktikan 0 dokumen keluar tanpa Setujui?**
   `POST /deliver` sebelum approve ditolak 409; unduhan `?version=final` ditolak 403; `smtp.send` dan render FINAL mewajibkan `approvalId` Gerbang 2 yang valid dan cocok dengan hash dokumen + snapshot fakta. Smoke G6/G7/G8/G9 dan audit membuktikannya; mengubah fakta setelah Setujui mencabut approval dan mengembalikan status ke `menunggu`.
3. **Apakah orkestrator memakai antrean/worker?**
   Tidak ada antrean job. `POST /api/incidents/:id/run` memanggil `runAgent` secara sinkron di route; mutasi per insiden diserialkan dengan mutex + advisory lock Postgres (`pg_advisory_lock`) / lock file demo, dan `saveIncident` update-only. Retensi 24 jam berjalan lewat **penjadwal in-process** yang aktif saat server start (`src/instrumentation.ts` → `retention-scheduler.ts`, default tiap 15 menit, sweep pertama ~250 ms; env `BELA_RETENTION_DISABLED`/`BELA_RETENTION_INTERVAL_MS`), ditambah cek lazy saat `GET` insiden kedaluwarsa dan `npm run worker` opsional. Sweep menghapus record + prefix storage + baris terkait termasuk audit/outbox/tool_cache.
4. **Apa saja tool yang dipakai dan bagaimana mode demo dibuat deterministik?**
   Tujuh tool: `vision.extract`, `rdap.lookup`, `webrisk.lookup`, `laporan.search`, `pdf.render`, `smtp.send`, `calendar.schedule`, ditambah parser deterministik untuk nominal/rekening/tanggal. Default `BELA_TOOL_MODE=fixture` dan `BELA_VISION_MODE=fixture`; mode fixture membaca transkrip/fixture sintetis dan basis laporan sintetis, sehingga demo tidak bergantung internet. Mode `live`/`auto` opsional lewat env. Setiap hasil membawa label jujur `modeUsed`/`fallback`/`warning`; RDAP fixture hanya mengenal `toko-style-id.shop` (umur 2 hari), domain lain `not_configured` dengan `ageDays: null`. `calendar.schedule` membuat `.ics` yang dapat diunduh via `GET /api/incidents/:id/follow-up.ics` (wajib cookie sesi); email pengingat belum dikirim otomatis (`reminderEmailSent: false`).
5. **Bagaimana data & berkas disimpan, dan apakah ada enkripsi at-rest aplikasi?**
   Postgres untuk data/state/audit (fallback adapter demo JSON lokal dengan reload tiap operasi, lock file lokal lintas-proses single-host, persist atomik, karantina file korup) dan penyimpanan berkas lokal privat di volume (`BELA_STORAGE_DIR`, default `<BELA_DATA_DIR>/storage`; Railway `/data/uploads`), bukan S3. Akses berkas hanya lewat route ber-sesi; **byte mentah KTP tidak disimpan** (hanya metadata/hash + pratinjau SVG terblur generik). TLS melindungi in-transit; header CSP/HSTS/frame/nosniff aktif. Payload audit/`toolCalls`/log diredaksi dan mirror audit append-only. **Tidak ada enkripsi aplikasi tambahan di atas disk/volume**; dokumen tidak mengklaim enkripsi at-rest aplikasi. Retensi 24 jam: hapus insiden + prefix storage + data terkait termasuk audit/outbox/tool_cache.

### Peran B — Frontend + Desain

1. **Bagaimana status kontrak dipetakan ke UI?**
   Mapping di `src/lib/ui/normalize.ts` dan tesnya (76/76 lulus, 20 Des 2026 main `2d40b79`): `belum_ada→belum_ada`, `belum_diverifikasi→perlu_dicek`, `terkonfirmasi→terverifikasi`, `dikoreksi→dikoreksi_manusia`, `konflik→konflik`; ambang keyakinan Tinggi ≥0,85, Sedang 0,70–0,84, Rendah <0,70.
2. **Bagaimana UI memastikan Setujui tidak sama dengan Kirim?**
   Dialog Setujui menyatakan "Belum ada yang dikirim" dan setelah konfirmasi layar menunjukkan "Berkas siap. Anda yang menentukan kapan dikirim." Pengiriman adalah tombol/aksi kedua **Kirim ke bank** dengan dialog penerima, subjek, dan 3 lampiran. Server tetap penjaga akhir; UI tidak punya jalur auto-kirim.
3. **Bagaimana KTP diblur?**
   Di layar review, KTP ditampilkan sebagai pratinjau SVG ber-`feGaussianBlur` dengan label "KTP diblur — hanya field yang perlu masuk berkas"; tidak ada kontrol menampilkan tajam dan KTP tidak otomatis masuk `laporan.evidence`. **Pasca-remediasi (SEC-06):** byte mentah KTP **tidak disimpan** ke storage — hanya metadata/hash + pratinjau SVG terblur generik; jangan mengklaim server menyimpan gambar KTP asli. Unggahan KTP tetap dihitung dalam kuota 20 bukti total.
4. **Apakah UI responsif dan aksesibel? Bagaimana dengan pengguna tanpa JavaScript di landing?**
   Diuji Playwright di 390×844 dan desktop lewat review, dialog Setujui/Kirim, layar disetujui/terkirim tanpa overflow dan 0 console error (putaran sebelum Wave 3); landing 320–1920 overflow 0, axe 0 violation critical/serious, focus-visible, skip link, dan dialog native. Wave 3 menambah pemulihan fokus dialog (termasuk tutup via backdrop/Escape), polling 1,5 dtk saat `sedang_mengirim` setelah refresh, footer mobile tidak tertutup action bar, form pelapor opsional, dan `<noscript>` di `/ruang-insiden` (pemberitahuan bahwa JavaScript diperlukan + tautan ke `/`); perilaku ini diuji unit (79/79 pada 21 Des 2026), belum visual ulang penuh. Landing di `/` punya fallback tanpa JS (tombol simulasi disabled + alasan + tautan ruang insiden).
5. **Apa dasar visual BELA dan bagaimana landing dibuat?**
   Arah "Meja Periksa": token warna (`--bg #F7F6F3`, `--ink #1A1D21`, `--primary #0B5563`, dll.), Plus Jakarta Sans lokal, ikon Lucide, tanpa emoji/gradien, logo Arah B (monogram B + wordmark ter-outline + titik teal). Landing kini di root `/` dan ruang insiden di `/ruang-insiden` (rute diperbarui 21 Des 2026; `/landing` → `/` redirect permanen 308, `/demo` → `/ruang-insiden`); CTA landing mengarah ke `/ruang-insiden`. Bukti QA landing ada di `docs/landing/QA-REPORT.md` (termasuk §5.z verifikasi perubahan rute).

### Peran C — AI + Evaluasi

1. **Kenapa parser deterministik dan bagaimana confidence dipakai?**
   LLM/vision memasok bacaan teks, tetapi nominal rupiah, nomor rekening/e-wallet, bank, tanggal/waktu, mutasi, dan metode pembayaran dinormalkan ulang oleh parser deterministik — parser yang menang bila berbeda. Nilai kosong selalu `null`; field wajib kosong/konflik/confidence <0,70 memicu ask-back, bukan tebakan. Konflik disajikan sebagai opsi, tidak dipilih otomatis.
2. **Apa hasil evaluasi 10 kasus sintetis?**
   10/10 kasus lulus ekspektasi; 123 pemeriksaan field: 107 benar, 0 salah, 16 kosong sesuai ekspektasi, 0 terlewat; 9 field wajib: 75 benar, 0 salah, 15 kosong sesuai; 3/3 anti-jebakan; 18 ask-back prioritas tinggi; 1 konflik beropsi; `validateReportDraft` 10/10 ok; tes ekstraksi 44/44 lulus (21 Des 2026, main `a979175`; suite repo 223/223). **Batas jujur:** ini uji regresi sintetis dengan transkrip `mock_vision`, bukan OCR/LLM produksi, bukan estimasi akurasi lapangan, dan bukan klaim bebas bug/100%.
3. **Bagaimana fallback bekerja saat vision gagal?**
   Bila vision gagal tetapi ada teks OCR, dipakai `fallback_deterministic` dengan seluruh confidence ≤0,70 dan warning jujur (contoh: case-03 bukti transfer). Bila tidak ada teks yang bisa dipakai, bukti ditandai `gagal`/tidak terbaca, `ok:false`, field `null`, dan agen bertanya — tidak pernah mengarang nilai.
4. **Apakah tool eksternal di demo benar-benar memanggil RDAP/Web Risk?**
   Tidak pada mode `fixture` (default): `rdap.lookup`, `webrisk.lookup`, dan `laporan.search` memakai data/fixture sintetis berlabel, dan status tidak tersedia/unknown ditampilkan jujur. Adapter live untuk RDAP/Web Risk/vision ada di kode tetapi belum diuji ke layanan produksi; jangan mengklaim sudah terhubung ke API eksternal sungguhan saat demo.
5. **Mengapa skrip demo tidak lagi memakai 4 file lama?**
   Empat file lama (`sintetis-01-chat`, `sintetis-03-chat`, `sintetis-02-bukti-kurang`, `sintetis-03-bukti-transfer`) menghasilkan tiga nominal berbeda (750 ribu vs 1,5 juta vs 2 juta) → konflik `lossAmount` dan Gerbang 1 terblokir. Skrip revisi memakai **dua file case-03** (chat + transfer) yang nominalnya konsisten; setelah 2 ask-back identitas dijawab, alur berakhir di `menunggu_persetujuan` dengan 3 dokumen DRAF. Bukti: `scripts/verify-demo-script.mjs` + `docs/qa-evidence/verify-demo-script.json`.

### Peran D — Bukti + Demo

1. **Dari mana angka masalah dan siapa sumbernya?**
   Rp104,3 T setahun + kenaikan 112% → GASA *State of Scams in Indonesia 2026* (rilis 17 Nov 2026; Liputan6 17 Nov 2026, Katadata Des 2026, Bisnis.com 22 Nov 2026). 80% korban baru lapor ke IASC setelah 12 jam → IASC/OJK via Kontan 17 Nov 2026. 3% korban melapor ke otoritas dan 12% pelapor akhirnya menerima uang kembali → GASA 2026. Jendela emas 30–60 menit → Kepala Sekretariat Satgas PASTI OJK via Kontan 17 Nov 2026. 135 ribu laporan/Rp1,39 T → IASC per 31 Okt 2026 via Radar Banyumas 14 Des 2026. **Bukan OJK untuk Rp104,3 T/112%.**
2. **Apakah "10/10 latihan" berarti 10 putaran penuh sudah dilakukan?**
   Belum. Yang terverifikasi 20 Des 2026 adalah **10/10 kriteria cakupan T01–T10** melalui smoke API (standard 15/15, askback 15/15), skenario API 6/6, unit/tes UI, dan visual browser di URL publik. **10 putaran penuh T01–T10 dijadwalkan sebelum 4 Jan 2027** dan akan dicatat di §5 runbook ini. Jangan menyebut 10 putaran penuh sudah selesai.
3. **Mengapa tiga dokumen, dan bagaimana kasus dua rekening?**
   Paket inti: Form IASC per rekening tujuan unik, surat pengaduan bank per bank tujuan, dan aduan CekRekening sekali per insiden. Kasus standar 1 rekening → 3 dokumen DRAF. Fixture `case-05` dengan 2 rekening (BCA + BRI) → 5 dokumen DRAF: 2 Form IASC, 2 surat bank, 1 aduan; sudah diuji lewat upload default (7/7 fixture case-04..10 lulus).
4. **Apa batas produk dan etika yang wajib disebut?**
   Semua keluaran draft untuk diperiksa sebelum lapor; berkas siap kirim, user yang mengirim; BELA tidak tersambung ke IASC/OJK/bank dan tidak auto-submit; tidak menjanjikan uang kembali; temuan adalah indikasi, bukan putusan hukum. Privasi: consent eksplisit, KTP diblur di layar review, retensi 24 jam + hapus seketika, TLS in-transit, akses privat lewat sesi; tidak ada klaim enkripsi at-rest aplikasi; data demo sintetis. Bukti 0 dokumen keluar tanpa Setujui: deliver 409 & final download 403 sebelum Setujui.
5. **Apa status bukti & video demo saat ini?**
   F-QA-06 sudah ditutup (20 Des 2026): `fixture-cases-final.json` 7/7 PASS termasuk case-08 strict; fresh case-08 PASS tersimpan di `docs/qa-evidence/public/fixture-case08-fresh-2026-12-20.json`. Suite repo **226/226** lulus (21 Des 2026, branch `feat/landing-at-root`; sebelumnya 223/223 di main `a979175`; uji regresi sintetis; ekstraksi 44/44, UI 79/79, statis 4/4; termasuk 3 tes regresi rute); smoke publik pra-remediasi 15/15 ×2, skenario 6/6; smoke lokal pasca-remediasi 15/15 ×2; deploy kode pasca-fix mirror Postgres `5e9b4295…` SUCCESS dengan `qa-api-scenarios` live 6/6 PASS dan health/deep 200; verifikasi publik lengkap pasca-remediasi belum dijalankan ulang. **Video:** final 151,367 dtk (2:31), 1280×720, 30 fps, satu take, tanpa audio + takarir Indonesia terbakar (29 caption), alur lengkap termasuk Setujui → Kirim → terkirim tanpa halaman error (F-QA-07 ditutup 21 Des 2026; bukti `docs/qa-evidence/video/report.json` + 31 frame); direkam dari server lokal mode demo/fixture/sandbox (build main sama), URL publik tampil di penutup — bukan rekaman langsung URL publik.

---

## 7. Peran saat hari-H (ringkas)

| Peran | Tanggung jawab hari-H |
|---|---|
| A | Operator utama URL publik + narasi arsitektur; pemilik keputusan pindah ke server lokal cadangan. |
| B | Narasi UI/Gerbang 1–2 + memastikan tampilan terbaca di layar presentasi. |
| C | Narasi agen/ekstraksi/fallback + menjawab pertanyaan AI; memantau label sintetis/fallback di layar. |
| D | Pemegang stopwatch, urutan skrip, log latihan, kepatuhan klaim, operator video lokal cadangan. |

**Setelah gladi bersih:** isi log §5/§5b, perbarui `docs/QA-STATUS.md` dan `docs/TEST-PLAN.md` hanya dengan hasil nyata.
