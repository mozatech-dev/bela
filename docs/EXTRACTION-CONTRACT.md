# BELA — Kontrak Ekstraksi Bukti & JSON Laporan

> Versi: **1.0** · Sprint 0 (G1, 21 Des 2026) · Pemilik: **BELA AI**
> Acuan: [README.md](../README.md), [SPRINT-0.md](SPRINT-0.md), [SPEC.md](SPEC.md) §8, [ARCHITECTURE.md](ARCHITECTURE.md)
> Semua contoh, fixture, nama, nomor rekening, email, dan transaksi di dokumen ini **SINTETIS** — bukan data asli.

Dokumen ini mengikat untuk **bentuk field, tipe, sumber, confidence, status verifikasi, aturan parser deterministik, fallback, dan perilaku saat bukti kurang**. Bentuk utamanya mengikuti `ReportDraft` yang diasumsikan BELA Backend di `docs/SPEC.md` §8, dengan perluasan yang ditandai jelas di §7 dan JSON Schema di [`spikes/chat-to-json/schema/laporan.schema.json`](../spikes/chat-to-json/schema/laporan.schema.json).

---

## 1. Ringkasan keputusan (untuk backend & frontend)

1. **Satu laporan = satu objek `ReportDraft`** (camelCase) dengan `schemaVersion: "1.0"`.
2. **Nilai yang tidak ada selalu `null`**, tidak pernah string kosong `""`, `"-"`, atau placeholder lain. Field yang kosong berstatus `verification: "belum_ada"` dan path-nya masuk `missingFields`.
3. **Tidak ada field fakta yang dikarang.** Ekstraktor tidak memakai `agent_inference` untuk field fakta. Setiap nilai non-null wajib punya `raw` (kutipan teks bukti) dan `evidenceId`/`evidenceIds`.
4. **Sumber field:** `screenshot_chat | bukti_transfer | mutasi | user_input | null`. `user_input` untuk isian formulir pelapor/Gerbang 1; agen tidak menebak.
5. **Status verifikasi:** `belum_ada | belum_diverifikasi | terkonfirmasi | dikoreksi | konflik`. Keluaran ekstraktor hanya memakai `belum_ada`, `belum_diverifikasi`, dan `konflik`; `terkonfirmasi`/`dikoreksi` ditulis backend dari Gerbang 1.
6. **Ambang confidence:** `>= 0.85` layak dipakai (tetap bisa dikoreksi); `0.70–0.84` disorot di Gerbang 1; `< 0.70` atau `null` **tidak boleh** menjadi fakta final tanpa konfirmasi manusia — untuk field wajib memicu ask-back (`openQuestions` prioritas `tinggi`).
7. **Field wajib = 9 path** (lihat §4): `victim.name`, `victim.phone`, `counterparty.sellerName`, `incident.occurredAt`, `incident.lossAmount`, `incident.paymentMethod`, `incident.bankTargets[0].bank`, `incident.bankTargets[0].accountNumber`, `incident.bankTargets[0].accountHolder`. `victim.email` opsional.
8. **Bentuk `timeline`:** array `{ at, label, detail, source, evidenceId, confidence }`, `at` berupa ISO-8601 atau `null`; diurutkan naik berdasarkan `at`, kejadian tanpa waktu di akhir. Timeline hanya diturunkan dari field yang sudah diekstrak, tidak menambah fakta baru (lihat §5).
9. **Parser deterministik adalah sumber kebenaran field angka/rekening/tanggal.** LLM vision memasok teks/bacaan; parser yang menormalkan nilai. Bila LLM dan parser berbeda, parser menang dan perbedaan dicatat `konflik` untuk manusia (sesuai SPEC §4).
10. **Fallback jujur:** vision gagal → fallback deterministik ke teks OCR (`confidence` dibatasi 0,70, ada warning) atau bukti ditandai gagal; JSON tetap valid, field yang tidak ada menjadi `null` + pertanyaan. Tidak ada nilai karangan.

---

## 2. Prinsip ekstraksi

| Prinsip | Arti operasional |
|---|---|
| Berbasis bukti | Setiap field non-null punya `raw` (potongan teks asli) dan `evidenceId`. Tanpa kutipan bukti → nilai `null`. |
| Deterministik dulu | Nominal, nomor rekening, tanggal/waktu, bank, nomor referensi, dan nomor telepon selalu diurai ulang oleh parser deterministik dari teks bukti, bukan disalin mentah dari LLM. |
| Jujur saat ambigu | Dua nilai berbeda → `verification: "konflik"`, `value: null`, `options` diisi, pertanyaan diajukan. Tidak ada pemilihan diam-diam. |
| Jujur saat gagal | Kegagalan vision/OCR dicatat di `extraction.errors`/`warnings`; status `sebagian`/`gagal`; tidak ada klaim sukses palsu. |
| Sintetis aman | Fixture wajib `sintetis: true`; spike menolak menjalankan fixture yang tidak berlabel sintetis. |

---

## 3. Bentuk JSON laporan (`ReportDraft` v1.0)

Contoh lengkap: [`spikes/chat-to-json/output/case-01-lengkap.json`](../spikes/chat-to-json/output/case-01-lengkap.json). JSON Schema: [`spikes/chat-to-json/schema/laporan.schema.json`](../spikes/chat-to-json/schema/laporan.schema.json).

### 3.1 Top-level

| Field | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `schemaVersion` | `"1.0"` | ya | Versi kontrak ini. |
| `caseId` | `string` | ya | ID insiden dari backend (di fixture: `case_sintetis_01`). |
| `createdAt` | `string \| null` | ya | ISO-8601; diisi backend saat membuat `ReportDraft`; fixture menyediakan nilai sintetis. |
| `sintetis` | `true` | ya | Penanda fixture/data uji. |
| `label` | `string` | ya | Label "SINTETIS — data buatan untuk uji, bukan data asli". |
| `incidentStatus` | `"menunggu" \| "memeriksa" \| "disetujui" \| "terkirim"` | ya | Ekstraktor selalu mengeluarkan `"menunggu"`; transisi milik backend. |
| `extraction` | objek | ya | Metadata ekstraksi: `mode`, `modesUsed`, `tool`, `providerLabel`, `status`, `attempts`, `errors`, `warnings` (§8). |
| `evidence` | array | ya | Kartu bukti: `{ id, kind, fileName, uploadedAt, extractionMode, ok, lineCount }`. `kind`: `screenshot_chat \| bukti_transfer \| mutasi \| tautan`. |
| `victim` | objek | ya | `name`, `phone`, `email` — masing-masing `ExtractedField<string>`. |
| `incident` | objek | ya | `occurredAt`, `channel`, `modus`, `lossAmount`, `paymentMethod`, `referenceNumber`, `bankTargets` — masing-masing `ExtractedField`. |
| `counterparty` | objek | ya | `sellerName`, `platform` (`ExtractedField<string>`); `domains`, `urls`, `phones` (`string[]`, tanpa confidence per item). |
| `timeline` | array | ya | Lihat §5. |
| `missingFields` | `string[]` | ya | Path field wajib yang `value`-nya `null` (termasuk yang berstatus `konflik`). |
| `openQuestions` | array | ya | `{ id, field, question, reason, priority, options? }`. |
| `kelengkapan` | objek | ya | `{ wajibTerisi, wajibKosong, wajibKonflik, persenWajib, siapGerbang1 }`. |

### 3.2 `ExtractedField<T>`

```ts
type FieldSource =
  | "screenshot_chat" | "bukti_transfer" | "mutasi" | "user_input";

type VerificationStatus =
  | "belum_ada"          // value null; belum ditemukan di bukti (tambahan kontrak ini)
  | "belum_diverifikasi" // hasil ekstraksi, menunggu Gerbang 1
  | "terkonfirmasi"      // dikonfirmasi manusia di Gerbang 1 (ditulis backend)
  | "dikoreksi"          // dikoreksi manusia di Gerbang 1 (ditulis backend)
  | "konflik";           // bukti bertabrakan; value null + options

interface ExtractedField<T> {
  value: T | null;
  raw: string | null;          // kutipan teks bukti (grounding); null jika value null
  confidence: number;          // 0..1
  source: FieldSource | null;  // null jika value null
  evidenceId: string | null;   // bukti utama pendukung
  evidenceIds: string[];       // semua bukti pendukung (evidenceId = elemen pertama bila ada)
  verification: VerificationStatus;
  warning?: string | null;     // catatan kualitas (mis. tanggal relatif, fallback)
  note?: string | null;        // catatan asal nilai (mis. isian formulir)
  options?: Array<string | number | { bank, accountNumber, accountHolder }>; // hanya saat konflik
}
```

Perluasan dari asumsi awal backend: `raw`, `evidenceIds`, `warning`, `note`, `options`, dan status `belum_ada`; `source` boleh `null` hanya saat `value` `null`. `evidenceId` dipertahankan supaya tipe lama tetap kompatibel.

### 3.3 Pemetaan field

| Path | Tipe `value` | Sumber yang diizinkan | Keterangan |
|---|---|---|---|
| `victim.name` | `string` | `user_input` | Nama pelapor dari formulir intake; **wajib**. |
| `victim.phone` | `string` | `user_input` | Telepon pelapor; **wajib**. |
| `victim.email` | `string` | `user_input` | Email pelapor; opsional. |
| `incident.occurredAt` | `string` | `screenshot_chat \| bukti_transfer \| mutasi` | ISO-8601. Bila jam diketahui: `YYYY-MM-DDTHH:MM:00+07:00` (WIB default); bila hanya tanggal: `YYYY-MM-DD`. **Wajib**. |
| `incident.channel` | `string` | bukti | Hasil pemetaan platform: `marketplace`, `whatsapp`, `instagram`, `facebook`, `telegram`, `lainnya`. `raw` menyimpan nama platform asli (mis. `Shopee`). |
| `incident.modus` | `string` | `user_input` / langkah 2 | **Tidak ditebak ekstraktor** (selalu `null`/`belum_ada` di keluaran ekstraksi). Diisi orkestrator langkah 2 atau Gerbang 1. |
| `incident.lossAmount` | `integer` | bukti | Nominal rupiah bulat tanpa desimal. **Wajib**. |
| `incident.paymentMethod` | `string` | bukti | `transfer_bank \| ewallet \| qris`. **Wajib**. |
| `incident.referenceNumber` | `string` | bukti | Nomor referensi/transaksi bank; opsional. |
| `incident.bankTargets` | array `{bank, accountNumber, accountHolder}` | bukti | Satu entri per rekening tujuan unik. Ekstraktor spike mengisi 1 entri; setiap entri kelak menjadi satu Form IASC. `accountHolder` boleh `null` sampai dikonfirmasi. **Subfield wajib** (lihat §4). |
| `counterparty.sellerName` | `string` | bukti | Nama penjual/akun dari tampilan chat (`Chat: ...`). Confidence dibatasi (bukan verifikasi identitas). **Wajib**. |
| `counterparty.platform` | `string` | bukti | Platform dari tampilan chat, mis. `Shopee`. Opsional. |
| `counterparty.domains` | `string[]` | bukti | Host unik dari URL yang ditemukan (tanpa `www.`). Kosong `[]` bila tidak ada. |
| `counterparty.urls` | `string[]` | bukti | URL unik dalam bukti. Kosong `[]` bila tidak ada. |
| `counterparty.phones` | `string[]` | bukti | Nomor telepon (bukan rekening bank) dinormalkan `08...`. Kosong `[]` bila tidak ada. |
| `timeline[]` | objek | turunan field | Lihat §5. |
| `missingFields[]` | `string` | turunan | Path wajib yang belum terisi/konflik. |
| `openQuestions[]` | objek | turunan | `priority`: `tinggi \| sedang \| rendah`. `tinggi` = ask-back/blocker; `sedang` = tampil di Gerbang 1 tanpa memblokir. |
| `kelengkapan` | objek | turunan | `siapGerbang1 = true` bila tidak ada wajib kosong, tidak ada wajib konflik, dan tidak ada pertanyaan prioritas `tinggi`. |

### 3.4 Null vs string kosong

- Field yang tidak ditemukan: `value: null`, `raw: null`, `confidence: 0.0`, `source: null`, `evidenceId: null`, `evidenceIds: []`, `verification: "belum_ada"`.
- **Dilarang** memakai `""`, `"-"`, `"TBD"`, `"tidak diketahui"` sebagai nilai pengganti. String kosong tidak pernah menjadi nilai field.
- Array (`domains`, `urls`, `phones`, `timeline`, `missingFields`, `openQuestions`) memakai `[]` bila tidak ada item — itu daftar kosong yang sah, bukan nilai field yang hilang.
- `options` hanya ada saat `verification: "konflik"`.

### 3.5 Semantik confidence (final)

| Rentang | Arti | Perilaku |
|---|---|---|
| `0.95–0.98` | Parser deterministik atas teks eksplisit (format lengkap, konteks jelas: `Rp1.500.000`, rekening + bank + `a.n`, tanggal eksplisit). | Boleh dipakai sebagai kandidat fakta; tetap bisa dikoreksi di Gerbang 1. |
| `0.85–0.94` | Parser dengan konteks kuat / ekstraksi vision yakin. | Dipakai; tidak disorot khusus. |
| `0.70–0.84` | Perlu dicek (mis. sufiks `1,5jt`, `2jt`, nama tampilan chat, tanggal tanpa tahun lengkap). | Disorot di Gerbang 1. |
| `0.40–0.69` | Lemah (mis. nominal dari konteks harga/penawaran `2jt aja`, tanggal relatif `kemarin`, fallback deterministik yang mencapai batas 0,70). | **Tidak boleh** jadi fakta final tanpa konfirmasi manusia; field wajib memicu ask-back `priority: "tinggi"`. |
| `0.0` | Tidak ada di bukti (`value: null`). | Wajib → pertanyaan `tinggi`. |

Catatan final dibanding usulan backend:
- Ekstraksi otomatis **tidak pernah mengeluarkan `1.0`**; batas atasnya `0.98` (parser eksplisit) dan `0.95` (isian `user_input`). Nilai `1.0`/`terkonfirmasi` hanya muncul setelah manusia mengonfirmasi di Gerbang 1.
- Ambang ask-back memakai **`< 0.70`** (bukan `< 0.65`).
- Confidence adalah prioritas pemeriksaan, bukan probabilitas kebenaran hukum.

### 3.6 Pemetaan label UI Frontend (`docs/UX-FLOW.md`)

Kontrak ini memakai **status dan ambang operasional**; `docs/UX-FLOW.md` memakai label tampilan. Pemetaan yang disarankan (dilakukan lapisan API/UI, bukan mengubah JSON kontrak):

| Status kontrak v1.0 | Label UI (`UX-FLOW`) | Catatan |
|---|---|---|
| `belum_ada` | `belum_ada` | Nilai `null`. |
| `belum_diverifikasi` | `perlu_dicek` | Termasuk hasil parser deterministik (confidence ≥ 0,85) — belum ada yang otomatis `terverifikasi` sebelum Gerbang 1. UI boleh menampilkan badge "parser deterministik" terpisah. |
| `terkonfirmasi` | `terverifikasi` | Ditulis backend setelah korban mengonfirmasi di Gerbang 1. |
| `dikoreksi` | `dikoreksi_manusia` | Ditulis backend setelah koreksi di Gerbang 1. |
| `konflik` | `konflik` | Nilai `null` + `options` sampai manusia memilih. |

| Label UI keyakinan | Rentang kontrak | Perilaku operasional |
|---|---|---|
| Tinggi | `>= 0.85` (0,85–1,0) | Dipakai; tetap bisa dikoreksi. |
| Sedang | `0.70–0.84` | Disorot di Gerbang 1. |
| Rendah | `< 0.70` | **Wajib dikonfirmasi manusia**; field wajib memicu ask-back `priority: "tinggi"`. |

Catatan: `UX-FLOW.md` bagian 4.1 dan kriteria lulus Gerbang 1 sudah memakai ambang `< 0.70` untuk Rendah/wajib konfirmasi; komentar tipe `TingkatKeyakinan` di UX-FLOW masih menulis "sedang 60-84, rendah <60". Bila dipertahankan sebagai label kosmetik, rentang 0,60–0,69 tetap berstatus operasional **Rendah** (wajib konfirmasi/ask-back) walaupun UI menampilkannya "Sedang"; disarankan Frontend menyamakan komentar tipe menjadi `tinggi >=85, sedang 70-84, rendah <70` agar tidak ada field 0,60–0,69 yang lolos tanpa konfirmasi.

---

## 4. Daftar field wajib

Path menggunakan notasi bracket untuk elemen pertama `bankTargets`:

| # | Path | Tipe | Pertanyaan bila kosong/lemah |
|---|---|---|---|
| 1 | `victim.name` | string | Siapa nama lengkap pelapor/korban? |
| 2 | `victim.phone` | string | Nomor telepon aktif pelapor untuk dihubungi bank/IASC? |
| 3 | `counterparty.sellerName` | string | Siapa nama penjual/akun yang dihubungi? |
| 4 | `incident.occurredAt` | ISO-8601 | Tanggal dan jam berapa transfer dilakukan? |
| 5 | `incident.lossAmount` | integer rupiah | Berapa nominal rupiah yang benar-benar ditransfer? |
| 6 | `incident.paymentMethod` | `transfer_bank \| ewallet \| qris` | Apa metode pembayaran yang dipakai? |
| 7 | `incident.bankTargets[0].bank` | string | Ke bank atau e-wallet apa transfer dikirim? |
| 8 | `incident.bankTargets[0].accountNumber` | string digit | Apa nomor rekening/e-wallet tujuan transfer? |
| 9 | `incident.bankTargets[0].accountHolder` | string | Atas nama siapa rekening/e-wallet tujuan terdaftar? |

Opsional: `victim.email`, `counterparty.platform`, `incident.referenceNumber`, `incident.channel`, `incident.modus`, `counterparty.domains/urls/phones`.

Aturan `openQuestions`:
- Field wajib kosong → pertanyaan `priority: "tinggi"`, `reason: "tidak ditemukan di bukti"`.
- Field wajib berkonflik → `priority: "tinggi"`, `reason: "konflik nilai di bukti"`, `options` dari nilai yang bertabrakan.
- Field wajib dengan `confidence < 0.70` → pertanyaan `priority: "tinggi"`, `reason: "confidence 0.xx di bawah 0,70"`. Nilai tetap ditampilkan sebagai kandidat (tidak dihapus), tetapi `siapGerbang1` false.
- Field opsional dengan `confidence < 0.70` → `priority: "sedang"`.
- Setiap pertanyaan punya `id` unik (`q_01`, ...), `field`, `question`, `reason`, `priority`, dan `options` bila perlu.

---

## 5. Bentuk `timeline`

Sesuai asumsi backend, dengan keputusan final:

```json
{
  "at": "2026-12-18T14:05:00+07:00",
  "label": "Transaksi / pembayaran",
  "detail": "Transfer Rp750.000 ke BCA 5271048392 a.n Budi Santoso.",
  "source": "screenshot_chat",
  "evidenceId": "ev_01",
  "confidence": 0.9
}
```

Aturan pembentukan (deterministik, tanpa fakta baru):
1. **Event pembayaran** dibuat bila `incident.occurredAt.value` ada. `at` = nilai `occurredAt` (ISO-8601); `detail` merangkai nominal (bila ada), bank, nomor rekening, dan nama pemilik (bila ada); jika nominal belum ada, tulis "Klaim pembayaran (nominal belum terverifikasi)", dan bila nominal ada tetapi `confidence < 0.70` / konteks penawaran, tulis "Klaim pembayaran RpX (nominal belum terverifikasi)" serta sebutkan "ke <bank> <rek>" hanya bila `bankTargets` tersedia. `confidence` = minimum confidence field yang dirangkai. `source`/`evidenceId` dari `occurredAt`.
2. **Event komunikasi** dibuat bila `counterparty.sellerName` atau `platform` ada. `at: null` karena waktu komunikasi belum diekstrak terpisah; `detail` "Chat dengan <penjual> via <platform>. Waktu komunikasi belum ada di bukti."
3. Tidak ada event lain yang dikarang. Bila `occurredAt` null/konflik, event pembayaran tidak dibuat (atau ditambahkan setelah korban menjawab).
4. Urutan: event ber-`at` naik lebih dulu (ISO-8601 terurut leksikal), event `at: null` di akhir. Urutan deterministik untuk nilai sama.
5. `source` mengikuti `FieldSource`; `evidenceId` boleh `null` bila field sumber tidak punya bukti (seharusnya tidak terjadi untuk event turunan bukti).

---

## 6. Aturan parser deterministik

Implementasi referensi: [`spikes/chat-to-json/parsers.py`](../spikes/chat-to-json/parsers.py). Semua parser menerima baris teks bukti (`text`, `evidence_id`, `sumber`, `via_fallback`) dan mengembalikan kandidat dengan `raw`, `confidence`, `evidence_id`, `context`/catatan.

### 6.1 Nominal (`incident.lossAmount`)

1. **Token yang dikenali:** berprefiks `Rp`/`IDR` (dengan/titik/spasi), sufiks `rb`/`ribu`/`jt`/`juta`/`k`, atau angka berkoma-ribuan di baris yang konteksnya transaksi/harga.
2. **Format Indonesia:** titik `.` = pemisah ribuan, koma `,` = desimal. Contoh:

| Teks | Nilai | Confidence dasar | Catatan |
|---|---|---|---|
| `Rp750.000` | `750000` | 0,95 (+0,03 konteks transaksi, cap 0,98) | format valid |
| `Rp 1.500.000,-` | `1500000` | 0,95 | akhiran `,-` dibuang |
| `Rp1.500.000,50` | `1500001` (dibulatkan) | 0,92 | jarang; format Indonesia |
| `1,5jt` / `1,5 juta` | `1500000` | 0,80 | sufiks `jt`/`juta` = ×1.000.000 |
| `500rb` / `500 ribu` | `500000` | 0,85 | sufiks `rb`/`ribu` = ×1.000 |
| `2k` | `2000` | 0,70 | sufiks `k` = ×1.000 |
| `2jt aja` (konteks harga) | `2000000` | ≤ 0,55 | konteks `penawaran`; memicu pertanyaan verifikasi |

3. **Ambigu — jangan menebak:** koma tanpa sufiks (`Rp 1,500`) atau titik tunggal non-lazim (`1.5jt`) tidak menghasilkan nilai; masuk daftar ambigu dan memicu pertanyaan. `1.500.000` valid karena berpola ribuan 3 digit.
4. **Konteks yang dikecualikan:** baris dengan `saldo`, `sisa`, `biaya admin`/`biaya`/`admin`/`fee`, `kembalian`, `limit`, `diskon` diabaikan bila tidak ada kata transaksi (`transfer`, `kirim`, `bayar`, `nominal`, `jumlah`, `total`, `debit`, `keluar`). **Mutasi:** baris `Debit`/`keluar` dianggap transaksi keluar (nominal kerugian); baris `Kredit`/`masuk`/`pemasukan`/`diterima` dikecualikan.
5. **Konteks penawaran:** baris dengan `harga`, `aja/saja`, `nego`, `ongkos` tanpa kata transaksi → `confidence` ≤ 0,55 + warning; nilai tetap kandidat tapi wajib ditanya.
6. **Pemilihan:** kandidat dikelompokkan per nilai. Satu nilai unik → ambil confidence tertinggi. Beberapa nilai → utamakan konteks `transaksi`; bila tetap >1 nilai berbeda → `verification: "konflik"`, `value: null`, `options`.
7. **Fallback cap:** kandidat yang berasal dari `via_fallback` (OCR deterministik setelah vision gagal) dibatasi confidence ≤ 0,70.

### 6.2 Nomor rekening, bank, dan nama pemilik (`incident.bankTargets`)

1. **Normalisasi:** buang spasi, titik, strip; hasilkan digit polos 8–16 digit. Nomor e-wallet (berawalan `08`/`62`/`+62`) hanya dianggap rekening bila baris menyebut e-wallet (DANA, OVO, GoPay, ShopeePay, LinkAja); selain itu menjadi `counterparty.phones`, bukan rekening.
2. **Dikecualikan:** deret yang mirip nominal (`1.500.000`), nomor referensi/transaksi (`No. Ref`, `No. Transaksi`, `Referensi`, `Order ID`, `Invoice`) kecuali baris juga memuat `rek`/`a.n`/`bank`, angka placeholder (semua digit sama), nomor telepon.
3. **Peran rekening:** baris dengan `dari`, `rek saya`, `sumber`, `pengirim` → `sendiri` dan diabaikan sebagai tujuan. Baris dengan `ke`, `tujuan`, `penerima`, `transfer ke`, `kirim ke`, `bank tujuan` → `tujuan`. Bila tidak ada penanda peran tetapi hanya ada satu kandidat, kandidat `tidak_diketahui` boleh dipakai dengan confidence lebih rendah (0,75); bila ada rekening tujuan, kandidat `sendiri` tidak dipakai.
4. **Bank:** dikenali dari daftar nama bank tampilan (BCA, BRI, BNI, Mandiri, BSI, BTN, CIMB, Permata, Danamon, OCBC, UOB, Maybank, Panin, BTPN, SeaBank, Bank Jago, Jenius, Muamalat, Bukopin) dan e-wallet (DANA, OVO, GoPay, ShopeePay, LinkAja). Bank diambil dari baris rekening tujuan atau baris `Bank Tujuan: ...`. Dua bank berbeda → `konflik`.
5. **Nama pemilik:** regex `a.n`/`a. n`/`a/n`/`an.`/`atas nama` dengan batas kata (kata seperti "Silakan" tidak boleh cocok), mengambil rangkaian kata berhuruf besar lebih dulu; kata sambung (`ya`, `kak`, `segera`, dst.) dipotong. Nama disimpan di `accountHolder`; bila tidak ada → `null` + pertanyaan.
6. **Rekening ganda:** dua kandidat `tujuan` bernilai berbeda → `verification: "konflik"`, `value: null`, `options` berisi `{bank, accountNumber, accountHolder}`; bank/nomor yang bertabrakan juga ditandai konflik.
7. **Evidence & confidence:** rekening dengan konteks `rek`/`a.n`/`bank` = 0,92 (+0,02 bila bank ada di baris, cap 0,98); konteks tujuan tanpa penanda kuat = 0,88; tanpa peran = 0,75. `raw` menyimpan kutipan baris bukti.

### 6.3 Tanggal & waktu (`incident.occurredAt`)

Format yang dikenali:
- ISO: `YYYY-MM-DD`.
- Numerik Indonesia `DD/MM/YYYY`, `DD-MM-YYYY`, `DD.MM.YYYY`; tahun 2 digit → `20xx` (rentang valid 1990–2100). Bila hari > 12 → tegas `DD/MM` (conf 0,95). Bila kedua angka ≤ 12 → diasumsikan `DD/MM` (conf 0,75, warning "urutan DD/MM diasumsikan"). Bila angka pertama ≤ 12 dan kedua > 12 → dianggap `MM/DD` dengan conf 0,55 + warning.
- Nama bulan Indonesia/Inggris: `18 Desember 2026`, `18 Des 2026`, `18 Dec 2026`, `19 Agustus 2026`, dst. (conf 0,95).
- Relatif: `hari ini`, `kemarin`, `tadi pagi/siang/sore/malam`, `N hari lalu` — **wajib** `referenceDate` (YYYY-MM-DD) dari backend; hasil conf 0,60 + warning. Tanpa `referenceDate` → ambigu, tidak dipaksakan.
- Tanggal di masa depan relatif `referenceDate` → conf diturunkan ≤ 0,30 + warning.
- **Waktu:** `HH:MM` / `HH.MM` hanya diparse bila ada konteks waktu (`pukul`, `jam`, `WIB`, `WITA`, `WIT`); validasi 0–23 / 0–59; zona waktu default `WIB` (`+07:00`). Tanpa konteks waktu tidak diparse (menghindari rasio/versi).
- **Pemilihan:** tanggal eksplisit mengalahkan tanggal relatif; dua tanggal eksplisit berbeda → `konflik` + `options`; tanggal relatif berbeda dari eksplisit dicatat di `warnings`. Bila tanggal dan waktu sama-sama ada, digabung di `occurredAt` (`YYYY-MM-DDTHH:MM:00+07:00`), confidence = minimum keduanya, `evidenceIds` gabungan. Waktu yang bertabrakan tidak dimasukkan (warning).

### 6.4 Field pendukung

- **Metode:** `transfer bank`/`transfer ke` + bank/`rek`/`a.n` → `transfer_bank` (0,88); kata `transfer` tanpa detail bank → `transfer_bank` 0,65 + warning; e-wallet + konteks transfer → `ewallet` (0,80); `QRIS` → `qris` (0,85). Metode tidak disebut → `null` + pertanyaan.
- **Penjual/platform:** baris header `Chat: <Nama> (<Platform>)` → `counterparty.sellerName` (0,72, warning "nama dari tampilan chat, bukan verifikasi identitas") dan `platform` (0,75). `channel` dipetakan dari platform (`Shopee` → `marketplace`, dst.). Baris pesan `Penjual: ...` **tidak** dianggap nama penjual.
- **URL/domain:** `https?://...` → `urls`; host tanpa `www.` → `domains`.
- **Telepon:** pola `+62`/`62`/`0` + `8...` 10–14 digit → `phones` dinormalkan `08...`.
- **Nomor referensi:** `No. Ref:`/`No. Referensi:`/`No. Transaksi:`/`ID Transaksi:` → `incident.referenceNumber` (0,85).

---

## 7. Selarasan dengan asumsi BELA Backend (`SPEC.md` §8)

Perbedaan yang **perlu backend ikuti** di `src/lib/contracts/report.ts`:

| Asumsi awal backend (SPEC §8) | Keputusan final kontrak 1.0 |
|---|---|
| `schemaVersion: "0.1"` | `"1.0"`. |
| `verification: belum_diverifikasi \| terkonfirmasi \| dikoreksi \| konflik` | Tambah **`belum_ada`** untuk field bernilai `null` yang belum ditemukan; `terkonfirmasi`/`dikoreksi` tetap ditulis Gerbang 1. |
| `source: FieldSource` (wajib) | Boleh `null` saat `value: null`. `user_input` dipakai untuk isian formulir intake/Gerbang 1. **`agent_inference` tidak dipakai untuk field fakta** (boleh dihapus dari tipe; bila dipertahankan, jangan pernah dipakai untuk field wajib). |
| `ExtractedField` 5 properti | Tambah `raw: string \| null`, `evidenceIds: string[]`, `warning?`, `note?`, `options?`. `evidenceId` tetap ada (elemen pertama `evidenceIds`). |
| `incident`: `occurredAt, channel, modus, lossAmount, bankTargets` | Tambah **`paymentMethod`** (wajib: `transfer_bank \| ewallet \| qris`) dan **`referenceNumber`** (opsional). `modus` tidak diisi ekstraktor (null). `occurredAt` ISO-8601 tanggal atau tanggal+jam `+07:00`. `channel` bernilai `marketplace \| whatsapp \| instagram \| facebook \| telegram \| lainnya` (raw platform di `raw`). |
| `bankTargets: ExtractedField<Array<{bank, accountNumber, accountHolder\|null}>>` | Sama; subfield wajib divalidasi per entri (`incident.bankTargets[0].*`); entri `bank`/`accountHolder` boleh `null` dengan pertanyaan terpisah. |
| `counterparty: { domains, urls, phones }` | Tambah **`sellerName: ExtractedField<string>`** (wajib) dan **`platform: ExtractedField<string>`** (opsional); `domains/urls/phones` tetap `string[]` tanpa confidence per item. |
| `timeline: { at, label, detail, source, evidenceId, confidence }` | Bentuk dipertahankan persis; aturan pembentukan dikunci di §5. `at` ISO-8601 atau `null`; urut naik, `null` di akhir. |
| `missingFields: string[]` | Hanya path field **wajib** yang `value`-nya `null` (kosong maupun konflik); nama path mengikuti `ReportDraft`, termasuk `incident.bankTargets[0].accountNumber`. |
| `openQuestions: { id, field, question, reason }` | Tambah **`priority: "tinggi" \| "sedang" \| "rendah"`** dan **`options?`** (saat konflik). `tinggi` = ask-back/blocker; `sedang` = info Gerbang 1. |
| `evidence: { id, kind, fileName, uploadedAt }` | Tambah `extractionMode`, `ok`, `lineCount` (metrik/audit). `fileName`/`uploadedAt` boleh `null` bila belum tersedia. |
| `victim: { name, phone, email }` | Sesuai. Dari formulir intake (`user_input`, confidence 0,95, belum diverifikasi). `email` opsional; `name` dan `phone` wajib. |
| `createdAt`, `caseId` | Diisi backend saat membuat `ReportDraft`; fixture sintetis menyediakan nilai contoh. |
| Tambahan backend | Top-level **`extraction`** (metadata mode/attempts/errors/warnings) dan **`kelengkapan`** (`wajibTerisi`, `wajibKosong`, `wajibKonflik`, `persenWajib`, `siapGerbang1`). |
| Confidence 1.0 untuk parser deterministik | Parser eksplisit 0,95–0,98; bukan 1,0. `1.0`/terkonfirmasi hanya setelah Gerbang 1. |
| Ambang `< 0.70` | Dikunci: `< 0.70` memicu ask-back `priority: "tinggi"` untuk field wajib. |

Bila backend memilih mempertahankan nama lama (`schemaVersion 0.1` atau `reportId`), backend cukup melakukan adaptasi di `report.ts`; dokumen ini dan fixture adalah sumber kebenaran untuk validasi G1.

---

## 8. Fallback saat LLM/vision gagal atau tidak tersedia

Urutan yang dikontrakkan untuk tool `vision.extract`:

1. **Vision (LLM/OCR) dicoba** per bukti (timeout wajar; retry maksimal 1 kali di backend). Keluaran LLM divalidasi bentuknya; nilai field harus didukung kutipan teks bukti (grounding). Bila tidak, field ditolak/`null`.
2. **Fallback deterministik** bila vision gagal/timeout/tidak tersedia tetapi ada teks OCR mentah (`ocr_text`): parser deterministik dijalankan pada teks itu.
   - `extraction.mode`/`extractionMode` bukti = `fallback_deterministic`;
   - semua confidence dari fallback **dibatasi ≤ 0,70**;
   - `extraction.warnings` mencatat fallback;
   - `extraction.attempts` mencatat kegagalan vision (`ok: false`, `error`).
3. **Bila tidak ada OCR mentah:** bukti ditandai gagal (`extractionMode: "gagal"`, `ok: false`); error masuk `extraction.errors`; field tidak diisi; JSON tetap valid dengan field `null` + `openQuestions`; `extraction.status: "gagal"` bila tidak ada bukti yang bisa diproses; `extraction.mode: "gagal"`.
4. **Mode yang dilaporkan:** `vision_llm` (provider asli), `mock_vision` (spike — membaca transkrip fixture, bukan piksel), `fallback_deterministic`, `gagal`. `modesUsed` mencantumkan semua mode yang benar-benar dipakai; `providerLabel` menjelaskan provider.
5. **Tidak ada karangan pengganti:** tidak ada nilai default, tidak ada tebakan dari kemiripan, tidak ada pemanggilan jaringan diam-diam. Status ekstraksi `lengkap` hanya berarti semua field wajib punya nilai (tetap `belum_diverifikasi`), bukan bahwa dokumen boleh terbit.

| Kondisi | `extraction.mode` | `extraction.status` | Field | Pertanyaan |
|---|---|---|---|---|
| Vision sukses | `vision_llm`/`mock_vision` | `lengkap` bila wajib terisi, selain itu `sebagian` | sesuai parser | sesuai §4 |
| Vision gagal, OCR tersedia | `fallback_deterministic` (atau mode utama campuran) | `lengkap`/`sebagian` | dari parser OCR, conf ≤ 0,70 | sesuai §4 |
| Vision gagal, tanpa OCR | `gagal` | `gagal` | semua `null`/`belum_ada` | semua field wajib |
| Bukti kurang | sesuai provider | `sebagian` | sebagian terisi | field wajib kosong/lemah |

---

## 9. Perilaku saat bukti kurang (bertanya, bukan mengarang)

Contoh nyata: [`fixtures/case-02-bukti-kurang.json`](../fixtures/case-02-bukti-kurang.json) → [`output/case-02-bukti-kurang.json`](../spikes/chat-to-json/output/case-02-bukti-kurang.json).

- Chat hanya menyebut `2jt aja` (konteks harga) dan `kemarin` (relatif). Hasil:
  - `incident.lossAmount`: value `2000000`, confidence `0.55`, `warning` konteks penawaran → **open question `tinggi`**.
  - `incident.occurredAt`: `"2026-12-18"`, confidence `0.60`, relative warning → **open question `tinggi`**.
  - `incident.bankTargets`: `null`/`belum_ada` → tiga pertanyaan `tinggi` (bank, nomor rekening, atas nama).
  - `victim.name`, `victim.phone`, `incident.paymentMethod`: `null` → pertanyaan `tinggi`.
  - `missingFields` = path wajib kosong; `kelengkapan.siapGerbang1 = false`; `extraction.status = "sebagian"`.
  - Tidak ada bank, rekening, pemilik, metode, atau nominal transfer yang dikarang.
- Pertanyaan harus spesifik dan dapat dijawab korban (bukan "data kurang"). Jawaban korban masuk lewat backend sebagai `user_input` di Gerbang 1/alur ask-back, lalu nilai field diperbarui, status verifikasi menjadi `terkonfirmasi` atau `dikoreksi`, dan `openQuestions`/`missingFields` dihitung ulang.
- **Gerbang:** tidak ada draft final/terkirim selama `siapGerbang1` false atau ada pertanyaan `tinggi`. Semua dokumen tetap draft untuk diperiksa korban; tidak ada klaim terlarang README.

---

## 10. Bukti verifikasi & apa yang benar-benar diuji

Perintah (dari root repo `/opt/data/bela`):

```bash
python3 spikes/chat-to-json/extract.py --fixture fixtures/case-01-lengkap.json --out spikes/chat-to-json/output/case-01-lengkap.json
python3 spikes/chat-to-json/extract.py --fixture fixtures/case-02-bukti-kurang.json --out spikes/chat-to-json/output/case-02-bukti-kurang.json
python3 spikes/chat-to-json/extract.py --fixture fixtures/case-03-fallback-ambigu.json --out spikes/chat-to-json/output/case-03-fallback-ambigu.json
python3 -m unittest discover -s spikes/chat-to-json -p 'test_*.py' -v
```

Status: **30 tes lulus** (parser nominal/rekening/tanggal/waktu/telepon, 3 fixture end-to-end, fallback, kegagalan total vision, validasi JSON Schema `Draft 2020-12`, penolakan fixture non-sintetis).

**Teruji nyata:**
- Semua aturan parser deterministik di §6 (unit test + fixture).
- Kontrak JSON + JSON Schema divalidasi pada ketiga output.
- Pipeline fixture → mock vision → parser → laporan untuk 3 kasus, termasuk bukti kurang (pertanyaan, `null`, tanpa karangan) dan fallback deterministik saat vision disimulasikan gagal.
- Screenshot sintetis digambar ke `fixtures/screenshots/` sebagai ilustrasi.

**Di-mock / belum teruji:**
- **Tidak ada panggilan LLM vision/OCR asli** pada spike ini (tidak ada kunci API). `mock_vision.py` membaca `mock_vision.lines` dari fixture JSON — bukan membaca piksel PNG. PNG hanya ilustrasi; jangan diklaim sebagai bukti OCR.
- `referenceDate` dan konteks pelapor disuplai fixture (mensimulasikan backend/formulir).
- Parser mutasi (baris debit/kredit) dan multi-rekening tujuan dalam satu insiden baru sebagian dirancang; belum diuji dengan fixture khusus.
- Prompt vision asli dan grounding terhadap keluaran model nyata menyusul di Sprint 1 saat provider tersedia.

---

## 11. Berkas terkait

- Fixture: [`fixtures/`](../fixtures/) — [`README.md`](../fixtures/README.md), 3 kasus sintetis + 4 screenshot sintetis untuk spike Sprint 0; set kanonik Sprint 1 (10 kasus) ada di [`fixtures/cases/`](../fixtures/cases/) beserta [`README.md`](../fixtures/cases/README.md).
- Spike: [`spikes/chat-to-json/`](../spikes/chat-to-json/) — [`README.md`](../spikes/chat-to-json/README.md), `extract.py`, `parsers.py`, `mock_vision.py`, `test_spike.py`, `schema/laporan.schema.json`, `output/`, `tools/make_screenshots.py`.
- Dokumen terkait: [SPEC.md](SPEC.md) §4, §8, §11; [ARCHITECTURE.md](ARCHITECTURE.md) §4–5; [UX-FLOW.md](UX-FLOW.md); [TEST-PLAN.md](TEST-PLAN.md).
