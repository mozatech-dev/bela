# `src/lib/extraction` — Implementasi TypeScript `vision.extract` (Sprint 1)

Modul ekstraksi bukti BELA AI, mengikuti `docs/EXTRACTION-CONTRACT.md` v1.0 dan tipe `src/lib/contracts/tools.ts` (`VisionExtractInput` / `VisionExtractOutput`) + `src/lib/contracts/report.ts` (`ReportDraft` v1.0).

Tidak mengubah `package.json`, `src/lib/contracts/**`, atau path bot lain. Murni TypeScript + stdlib Node (`node:fs`, `node:path`, `fetch` global); tidak ada secret di repo.

---

## 1. API untuk Backend

Impor dari `@/lib/extraction` (atau relatif `src/lib/extraction`):

```ts
import {
  extractEvidence,
  extractEvidenceBatch,
  buildReportDraft,
  recomputeReportDraft,
  buildFixtureInputs,
  getFixtureCase,
  listFixtureCaseIds,
} from "@/lib/extraction";
```

### `extractEvidence(input: VisionExtractInput): Promise<ExtractionOutput>`

Adapter tool `vision.extract` untuk **satu bukti**. `ExtractionOutput` = `VisionExtractOutput` + properti ekstra opsional `counterparty?: { urls: string[]; domains: string[]; phones: string[] }` (tetap assignable ke `VisionExtractOutput`).

- `fields`: `VisionExtractedField[]` untuk path yang ditemukan/konflik pada bukti ini (`incident.occurredAt`, `incident.lossAmount`, `incident.paymentMethod`, `incident.referenceNumber`, `incident.channel`, `incident.bankTargets`, `counterparty.sellerName`, `counterparty.platform`). Field yang tidak ditemukan tidak dimasukkan; nilai kosong selalu `null` + `verification: "belum_ada"`, tidak pernah `""`.
- `extraction`: metadata per bukti (`mode`, `modesUsed`, `tool`, `providerLabel`, `status`, `attempts`, `errors`, `warnings`). Kegagalan provider tidak melempar; dicatat jujur.
- `engine`: `"vision"` untuk mock/live, `"deterministic_parser"` untuk fallback/unreadable.
- `unreadable`: `true` bila tidak ada baris teks yang bisa diproses (vision gagal + tidak ada OCR). Field `[]`, `extraction.mode: "gagal"`.
- `rawText`: baris teks yang diproses (untuk audit, bukan fakta langsung).
- Tidak ada `agent_inference`; `user_input` tidak dihasilkan di sini.

### `extractEvidenceBatch(inputs)`

Eksekusi berurutan `extractEvidence` untuk banyak bukti.

### `buildReportDraft(input: BuildReportDraftInput): Promise<ReportDraft>`

Menyusun/merge `ReportDraft` v1.0 lengkap dari banyak bukti + data intake:

```ts
interface BuildReportDraftInput {
  caseId: string;
  createdAt?: string | null;              // dari backend
  incidentStatus?: IncidentStatus;        // default "menunggu"
  referenceDate?: string;                 // YYYY-MM-DD, fallback bila input bukti tidak punya
  victim?: { name?: string | null; phone?: string | null; email?: string | null }; // formulir intake (user_input)
  modus?: string | null;                  // diisi orkestrator/Gerbang 1; ekstraktor tidak menebak
  evidence: Array<{
    input: VisionExtractInput;            // evidenceId, kind, storageKey, mimeType, sha256, hints?, referenceDate?
    fileName?: string | null;
    uploadedAt?: string | null;
    output?: VisionExtractOutput;         // opsional: hasil extractEvidence yang sudah ada
  }>;
  label?: string;
}
```

Yang dilakukan:

1. Memanggil `extractEvidence` untuk setiap bukti yang belum punya `output` (atau memakai `output` yang diberikan backend).
2. Merge field lintas bukti: nilai sama digabung (`evidenceIds` union); nilai berbeda dengan confidence `>= 0,70` menjadi `verification: "konflik"`, `value: null`, `options` terisi; nilai lemah (`< 0,70`) diabaikan dengan warning bila ada nilai kuat. `bankTargets` menggabungkan rekening tujuan unik (satu entri per nomor rekening) dan mendeteksi bank/pemilik bertabrakan.
3. `victim.*` dari formulir intake: `source: "user_input"`, `confidence: 0.95`, `evidenceIds: []`.
4. `incident.modus` tetap `null`/`belum_ada` kecuali `input.modus` diisi backend.
5. `counterparty.urls/domains/phones` dari metadata ekstraksi (atau diurai ulang dari `rawText` bila properti ekstra tidak ada).
6. Menghitung `timeline`, `missingFields`, `openQuestions`, `kelengkapan` (lihat §3).
7. Metadata `extraction` agregat: `mode` (`vision_llm` > `mock_vision` > `fallback_deterministic` > `gagal`), `modesUsed`, `attempts`, `errors`, `warnings`, `providerLabel`, `status` (`lengkap` bila semua wajib terisi; `sebagian` bila ada wajib kosong/konflik; `gagal` bila tidak ada bukti terbaca).
8. Kartu `evidence[]`: `{ id, kind, fileName, uploadedAt, extractionMode, ok: !unreadable, lineCount }`.

Hasil selalu memenuhi `validateReportDraft` (`src/lib/contracts/report.ts`).

### `recomputeReportDraft(draft: ReportDraft): ReportDraft`

Hitung ulang **derived fields** (`timeline`, `missingFields`, `openQuestions`, `kelengkapan`) setelah backend menerapkan jawaban ask-back / koreksi Gerbang 1 (nilai field, `verification`, confidence diubah backend). Field fakta dan metadata `extraction` tidak diubah; draft asli tidak dimutasi. Field dengan `verification: "terkonfirmasi"` / `"dikoreksi"` tidak lagi memicu pertanyaan confidence rendah.

### Helper fixture (untuk demo/test)

- `buildFixtureInputs(caseId): VisionExtractInput[]` — bentuk input tool untuk semua bukti dalam satu fixture sintetis (sudah membawa `storageKey`, `sha256`, `hints: ["fixture:<caseId>:<evidenceId>"]`, `referenceDate`).
- `getFixtureCase(caseId)`, `listFixtureCaseIds()`, `resolveFixtureEvidence(input)`.
- `clearFixtureCache()` dipakai tes bila env `BELA_FIXTURE_CASES_DIR` berubah.

**Pencocokan fixture di mode fixture (eksplisit saja):** hanya kecocokan eksplisit yang diterima — `storageKey` fixture (`fixture://<caseId>/<evidenceId>` atau path `file` fixture), `sha256` fixture, basename `fileName` yang sama dengan `file` fixture, atau hint `fixture:<caseId>:<evidenceId>` (atau `case:<caseId>:<evidenceId>`). Hint `fixture:<caseId>` tanpa evidenceId hanya dipakai bila tepat satu bukti berjenis sama di kasus itu; bila ambigu → tidak cocok. **`evidenceId` saja (mis. `ev_01`) tidak pernah dipakai untuk memilih fixture** — upload arbitrer tanpa kecocokan ditandai `unreadable`/`gagal` (field `null`, tanpa karangan), termasuk pada fallback live/auto. Untuk demo mode, backend cukup memanggil `buildFixtureInputs(caseId)` atau menambahkan hint `fixture:<caseId>:<evidenceId>` pada input bukti. Fixture dengan `sintetis !== true` diabaikan/ditolak.

### `validateReportDraft`

Tetap milik Backend (`src/lib/contracts/report.ts`); tes ekstraksi memanggilnya pada semua 10 fixture (`{ ok: true }`).

---

## 2. Provider vision & env

Mode dipilih lewat env (dibaca saat `extractEvidence` dipanggil; **default mode fixture**, tidak ada jaringan):

| Env | Nilai | Keterangan |
|---|---|---|
| `BELA_VISION_MODE` | `fixture` (default) \| `live` \| `auto` | `fixture`: baca transkrip sintetis. `live`: HTTP endpoint saja. `auto`: coba live bila endpoint ada, gagal → fixture mock (berlabel `mock_vision` + warning) atau fallback OCR. |
| `BELA_VISION_ENDPOINT` | URL | Wajib untuk live. `POST` JSON `{ input: VisionExtractInput, prompt: string, model?: string }`; response `{ "lines": string[] }` atau `{ "text": string }` atau `{ "ok": false, "error": "..." }`. Gateway endpoint yang mengambil berkas privat dari `storageKey`. |
| `BELA_VISION_API_KEY` | string | Opsional; dikirim `Authorization: Bearer ...`; tidak pernah ditulis ke output/log. |
| `BELA_VISION_MODEL` | string | Opsional; disertakan di body + `providerLabel` (`live_vision:<model>`). |
| `BELA_VISION_TIMEOUT_MS` | angka | Opsional; default 30000 ms (ARCHITECTURE §4.2). Retry 1×. |
| `BELA_FIXTURE_CASES_DIR` | path | Opsional; default `<cwd>/fixtures/cases`. |

Tidak ada env yang wajib untuk mode fixture. Jangan menaruh nilai `BELA_VISION_API_KEY` di repo/`.env.example` selain placeholder kosong (milik Backend).

Perilaku gagal (jujur, tanpa mengarang):
- Vision gagal + ada `ocr_text` (fixture) / OCR dari fallback → `mode: "fallback_deterministic"`, parser deterministik dijalankan, semua confidence **≤ 0,70**, `warning` dan `errors` terisi, `engine: "deterministic_parser"`.
- Vision gagal tanpa OCR → `unreadable: true`, `mode: "gagal"`, `status: "gagal"`, `fields: []`, error tercatat.
- `auto` dengan live gagal + fixture mock tersedia → `mode: "mock_vision"`, warning "live vision gagal; memakai fixture mock sintetis", error live tercatat.

---

## 3. Aturan derived fields (ringkas)

- **Field wajib (9 path):** `victim.name`, `victim.phone`, `counterparty.sellerName`, `incident.occurredAt`, `incident.lossAmount`, `incident.paymentMethod`, `incident.bankTargets[0].bank`, `incident.bankTargets[0].accountNumber`, `incident.bankTargets[0].accountHolder`. `victim.email` opsional.
- **Truth:** nilai kosong `null` + `verification: "belum_ada"`; konflik `null` + `verification: "konflik"` + `options`; tidak ada `""`/placeholder.
- **Ask-back:** field wajib kosong/konflik → pertanyaan `priority: "tinggi"`; field wajib dengan confidence `< 0,70` dan belum `terkonfirmasi`/`dikoreksi` → pertanyaan `priority: "tinggi"` (nilai tetap tampil sebagai kandidat); field opsional `< 0,70` → `priority: "sedang"`. `kelengkapan.siapGerbang1 = true` hanya bila tidak ada wajib kosong/konflik dan tidak ada pertanyaan `tinggi`.
- **`missingFields`:** path wajib yang `value`-nya `null` (kosong atau konflik), urut sesuai `REQUIRED_FIELD_PATHS`; bila `bankTargets` konflik → `"incident.bankTargets"`.
- **`timeline`:** `{ at, label, detail, source, evidenceId, confidence }`; event pembayaran bila `occurredAt` ada (detail merangkai nominal/bank/rekening/pemilik; nominal `< 0,70`/penawaran ditulis "Klaim pembayaran ... (nominal belum terverifikasi)"); event "Komunikasi dengan penjual" `at: null`; urut `at` naik, `null` di akhir. Tidak menambah fakta baru.
- **Confidence:** parser eksplisit 0,95–0,98; konteks kuat 0,85–0,94; 0,70–0,84 disorot; `< 0,70` rendah/ask-back; `user_input` 0,95; fallback ≤ 0,70. Ekstraksi otomatis tidak pernah mengeluarkan 1,0.

---

## 4. Fixture & tes

10 kasus sintetis di [`fixtures/cases/`](../../../fixtures/cases/) (lihat README di sana): lengkap, bukti kurang, fallback/ambigu, mutasi, multi-rekening tujuan, konflik antar-bukti, tidak terbaca, tanggal relatif, ewallet (QRIS diuji di parser unit test), field wajib kosong.

Menjalankan tes dari root repo:

```bash
npx tsx --test src/lib/extraction/*.test.ts
```

Hasil saat ini: **44 tes lulus** (20 Des 2026, main `2d40b79`; parser deterministik yang diperkuat untuk DANA/nominal/pemilik rekening/multi-akun/tanggal, 10 fixture end-to-end + `validateReportDraft`, merge/konflik/recompute, fallback, kegagalan total, live adapter via HTTP server lokal, mode auto, penolakan fixture non-sintetis). Tanggal acuan `BELA_REFERENCE_DATE` ditafsirkan di zona Asia/Jakarta (`time.ts`).

Catatan `package.json`: `npm test` menjalankan seluruh `src/**/*.test.ts` (termasuk tes ekstraksi); per 21 Des 2026 suite repo **223/223** lulus (uji regresi sintetis, bukan klaim bebas bug/100%).

**Teruji nyata vs di-mock:**
- Teruji: seluruh aturan parser deterministik; pipeline fixture → fields → `ReportDraft` → `validateReportDraft` untuk 10 kasus; fallback `ocr_text` dengan cap 0,70; kegagalan total → unreadable; adapter live memakai server HTTP lokal (sukses, HTTP 500 + retry 1×, endpoint tidak diset, mode auto); `recomputeReportDraft`.
- Di-mock: 10 fixture memakai `mock_vision.lines` (transkrip sintetis), bukan OCR/LLM atas piksel gambar. Adapter live belum pernah diuji ke provider vision produksi (hanya server lokal); prompt live ada di `prompt.ts` dan perlu divalidasi saat provider tersedia.
- Tidak ada data pribadi asli; semua nama/nomor/email sintetis.

---

## 5. Struktur file

| File | Isi |
|---|---|
| `index.ts` | API publik modul. |
| `extractEvidence.ts` | Orkestrasi provider (fixture/live/auto), fallback, bentuk `VisionExtractOutput`. |
| `fields.ts` | Pemilihan field per bukti dari baris teks, termasuk konflik intra-bukti. |
| `parsers.ts` | Parser deterministik nominal, rekening/bank/pemilik, tanggal/waktu, metode, penjual/platform, URL, telepon, referensi; aturan mutasi (debit vs kredit). |
| `buildReportDraft.ts` | Merge lintas bukti, konflik, `ReportDraft`, `timeline`, `missingFields`, `openQuestions`, `kelengkapan`, `recomputeReportDraft`. |
| `fixtures.ts` | Pemuat/pencari fixture sintetis. |
| `liveProvider.ts`, `prompt.ts` | Adapter live opsional + prompt. |
| `confidence.ts` | Ambang & pita confidence. |
| `*.test.ts` | Tes unit + end-to-end fixture + live adapter lokal. |

## Catatan kebijakan parser (Wave 2)

- **DANA (L3-04)**: `dana` huruf kecil sebagai kata umum ("transfer dana") bukan e-wallet. Brand DANA hanya dikenali bila uppercase `DANA`, didahului konteks `akun/dompet/saldo/aplikasi/e-wallet/via dana`, atau diikuti nomor `08…`/`+628…`.
- **Nominal rusak/negatif (L3-05, L3-08)**: token dengan spasi OCR aneh (`Rp 1. 500. 000`, `Rp 1 500 000`) atau sufiks tak dikenal (`Rp1T`) tidak dipotong menjadi angka pertama; masuk `ambiguous` sehingga memicu klarifikasi. Nominal bertanda minus (`-Rp…`, `Rp -…`, `-1,5jt`) tidak dianggap kerugian positif; juga masuk `ambiguous` dengan alasan negatif.
- **Holder (L3-06)**: nama pemilik rekening berhenti di token mata uang (`Rp`, `IDR`) dan kata kunci (`bank`, `transfer`, `bayar`, `nominal`, nama bank/e-wallet, dll.).
- **Scope baris (L3-07)**: rekening diproses per segmen (`atau`/`dan`/`serta`/`;`/`|`); bank, pemilik, dan peran dicocokkan ke segmen terdekat sehingga dua rekening beda bank di satu baris tidak saling mewarisi.
- **Tanggal (L3-09, L3-11)**: tanggal setelah awal hari `referenceDate` ditandai masa depan (confidence turun + warning); default `referenceDate` dihitung di `Asia/Jakarta` (override `BELA_REFERENCE_TIMEZONE`), bukan timezone host.
- **Multi header `Chat:` (L3-10)**: semua header dikumpulkan; penjual/platform berbeda menjadi field `konflik` dengan `options` + warning.
- **Bukti teks/tautan (L3-02)**: `kind: "tautan"` (`text/plain`, `text/uri-list`) belum bisa dibaca karena `VisionExtractInput` tidak membawa konten teks. `extractEvidence` mengembalikan `unreadable` honest (bukan `mock_vision ok`). Perbaikan penuh butuh service/route membaca isi dari storage dan meneruskannya ke ekstraktor.
