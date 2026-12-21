# BELA — Arsitektur Sistem (ARCHITECTURE)

> Versi: 0.4 — diperbarui 21 Des 2026 oleh BELA QA pasca-remediasi, video final, dan fix mirror Postgres (main `a979175`); sinkron dengan implementasi nyata (J-10, L04-*, SEC-*, L16-*, L10-*, L11-*). Pemilik: BELA Backend
> Pasangan dokumen: [SPEC.md](SPEC.md) (produk), [SPRINT-0.md](SPRINT-0.md) (gate & pembagian).
> Semua nama, nomor rekening, domain, dan data di contoh **sintetis**.

---

## 1. Prinsip arsitektur

1. **Satu aplikasi Next.js** (App Router, TypeScript): landing publik di `/`, UI ruang insiden di `/ruang-insiden`, API route `/api/...`, orkestrator agen, dan tool layer; satu repo, satu deploy.
2. **Tool layer terpisah dan deterministik**: setiap tool punya kontrak input/output tervalidasi (zod), timeout, cache, dan jejak audit; orkestrator hanya memanggil lewat registry tool.
3. **Orkestrator agen stateful**: enam langkah, persist ke Postgres, bisa pause untuk bertanya balik dan resume; LLM hanya dipakai untuk ekstraksi (vision) dan penulisan narasi, dengan validasi + confidence per field; parser deterministik mengalahkan tebakan.
4. **Gerbang manusia ditegakkan di server**: `smtp.send` dan unduhan final menolak tanpa token persetujuan Gerbang 2 yang cocok dengan hash dokumen. Agen tidak pernah menekan kirim.
5. **Jejak audit lengkap**: setiap langkah, panggilan tool, koreksi fakta, persetujuan, dan pengiriman tercatat per insiden untuk audit dan demo. Mirror Postgres `audit_events` kini append-only (`event_id` unik per insiden, `ON CONFLICT DO NOTHING`), dan payload audit/`toolCalls` diredaksi saat ditulis maupun saat diekspor (L04-06/L04-04; lihat §5 dan §8).
6. **Publik tanpa login, aman secara default**: akses lewat ID insiden acak + cookie sesi HttpOnly; penyimpanan berkas lokal privat; KTP tidak menyimpan byte mentah (hanya metadata/hash + pratinjau terblur); consent, minimisasi data, retensi 24 jam (penjadwal in-process via `src/instrumentation.ts` saat server start + cek lazy GET + `npm run worker` opsional).
7. **Hemat sumber daya**: mesin pengembangan 4 vCPU / 3,8 GB RAM; render PDF dengan `pdf-lib` tanpa browser headless; satu proses aplikasi Next.js dengan penjadwal retensi in-process (opsional worker terpisah lewat `npm run worker`). Tidak ada antrean job.
8. **Bisa didemokan walau internet/API gagal**: mode fixture/cache untuk tool eksternal, ditandai jujur di UI dan audit.

---

## 2. Diagram komponen

```
┌──────────────────────────────── Next.js (single deploy, Docker) ────────────────────────────────┐
│                                                                                                  │
│  Browser (ruang insiden)                                                                         │
│   ├─ unggah bukti · jawab ask-back · Gerbang 1 (koreksi fakta) · Gerbang 2 (Setujui)            │
│   └─ layar review · kartu bukti · timeline agen · timer · unduh/salin ringkasan                  │
│                │ HTTPS (cookie sesi HttpOnly, ID insiden acak)                                   │
│                ▼                                                                                 │
│  App Router UI + Route Handlers (/api/...)                                                       │
│        │                          │                                                              │
│        ▼                          ▼                                                              │
│  Domain / State Machine     Orkestrator Agen (run engine)                                        │
│  (incidents, gates,         ├─ step 1 kumpulkan bukti   ─┐                                        │
│   approval binding,         ├─ step 2 susun kronologi    │   ┌──────────────────────────┐         │
│   guards transisi)          ├─ step 3 periksa lawan      ├──▶│ Tool layer (registry)    │         │
│        │                    ├─ step 4 pilih jalur        │   │ vision.extract           │         │
│        │                    ├─ step 5 rakit dokumen      │   │ rdap.lookup              │         │
│        │                    └─ step 6 berhenti (gate)    │   │ webrisk.lookup           │         │
│        │                              │                  │   │ laporan.search           │         │
│        ▼                              ▼                  │   │ pdf.render               │         │
│  Postgres (data, state, audit,     agent_runs,            │   │ smtp.send (butuh approval)│         │
│  approval; atau repo demo JSON)    steps, tool_calls)     │   │ calendar.schedule        │         │
│        │                                                  │   └───────────┬──────────────┘         │
│        ▼                                                  ▼               ▼                        │
│  Penyimpanan berkas lokal privat (volume; bukti, PDF)  SMTP sandbox   RDAP / Web Risk / cache     │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Komponen runtime (implementasi nyata):
- **Web/API process** (Next.js `next start`) — melayani UI & route handlers. `POST /api/incidents/:id/run` menjalankan `runAgent` secara **sinkron** di dalam route; UI melakukan polling `GET /api/incidents/:id` untuk melihat progres (dan polling 1,5 dtk saat `sedang_mengirim` setelah refresh). Mutasi per insiden diserialkan dengan mutex in-process + advisory lock Postgres (`pg_advisory_lock(hashtext('bela-incident'), hashtext(id))`) / lock file demo. Tidak ada `start:all`, tidak ada antrean job, tidak ada `SELECT … FOR UPDATE SKIP LOCKED`.
- **Penjadwal retensi** — `src/instrumentation.ts` memanggil `startInProcessRetention()` saat server mulai (runtime nodejs, bukan fase build/test): sweep pertama ~250 ms lalu tiap 15 menit (default; `BELA_RETENTION_INTERVAL_MS`, `BELA_RETENTION_DISABLED=1`), timer di-unref. `src/worker.ts` (`npm run worker`) tetap tersedia untuk worker terpisah. Retensi juga dicek lazily saat `GET` insiden kedaluwarsa. Sweep menghapus record insiden + prefix storage + baris terkait (termasuk audit, `outbox_messages`, `tool_cache`).
- **Postgres** — sumber kebenaran saat `BELA_REPO_DRIVER=postgres` (aksi manusia, status, persetujuan, audit). `saveIncident` bersifat **update-only** (tidak me-resurrect baris yang sudah dihapus/dipurge); `withIncidentLock` memakai mutex in-process dibatasi slot koneksi + advisory lock Postgres per insiden.
- **Adapter demo JSON** (tanpa Postgres) — state di file JSON `BELA_DATA_DIR` (default `.data`, Railway `/data/bela`): reload dari disk setiap operasi, lock file `.lock` lintas-proses **single-host**, persist atomik (tulis tmp + rename), file korup dikarantina lalu mulai dari state segar, `ping()` memeriksa state & direktori dapat ditulis. Lock file bukan mekanisme multi-host.
- **Penyimpanan berkas lokal privat** — direktori `BELA_STORAGE_DIR` (default `<BELA_DATA_DIR>/storage`, Railway `/data/uploads`) berisi bukti & PDF draf/final. Byte mentah KTP **tidak ditulis** ke storage (hanya metadata/hash + pratinjau SVG terblur). Akses hanya lewat route ber-sesi yang memeriksa cookie pemilik insiden; tidak ada S3 adapter, tidak ada signed URL, dan tidak ada enkripsi at-rest aplikasi (lihat §9).

---

## 3. Struktur repo dan modul

```
bela/
├─ package.json  tsconfig.json  next.config.ts  eslint.config.mjs  .env.example
├─ db/
│  ├─ migrations/0001_init.sql       # skema awal Postgres (idempoten: IF NOT EXISTS, drop/create trigger)
│  ├─ migrations/0002_sprint1.sql    # state/timer/outbox (kolom & tabel tambahan)
│  ├─ migrations/0003_audit_fixes.sql # retensi outbox/tool_cache + FK/indeks unik
│  ├─ migrations/0004_audit_normalized.sql # mirror audit append-only + status dokumen
│  ├─ migrate.mjs                    # runner idempoten: advisory lock, transaksi per migrasi, schema_migrations
│  ├─ seed/laporan_demo.sql          # laporan SINTETIS berlabel
│  └─ README.md
├─ .github/workflows/ci.yml          # lint · typecheck · test · build
├─ docs/                             # SPEC, ARCHITECTURE, UX, EXTRACTION-CONTRACT, …
├─ fixtures/                         # 10 kasus uji sintetis + screenshot (BELA AI)
├─ spikes/chat-to-json/              # spike screenshot→JSON (BELA AI)
└─ src/
   ├─ app/
   │  ├─ page.tsx  landing.css  fonts/           # landing page publik di `/` (metadata canonical/OG root, JSON-LD)
   │  ├─ ruang-insiden/                          # UI ruang insiden (/ruang-insiden) + <noscript> + metadata sendiri
   │  ├─ layout.tsx  globals.css                 # shell HTML global + token/komponen ruang insiden
   │  ├─ robots.ts  sitemap.ts                   # Allow /; Disallow /ruang-insiden, /api, /*?id=; sitemap hanya /
   │  └─ api/health/route.ts  api/incidents/…    # GET /api/health (+?deep=1), follow-up.ics, route insiden
   ├─ components/                                # komponen UI ruang insiden + landing
   ├─ instrumentation.ts                         # hook start penjadwal retensi in-process
   └─ lib/
      ├─ incidents/status.ts                     # 4 status + guard transisi + event
      ├─ contracts/report.ts                     # tipe ReportDraft v1.0 (docs/EXTRACTION-CONTRACT.md)
      ├─ contracts/tools.ts                      # tipe/registry 7 tool
      ├─ orchestrator/service.ts                 # runAgent sinkron, pause/resume ask-back, guard
      ├─ orchestrator/retention.ts               # runRetentionSweep (insiden + cache tool)
      ├─ orchestrator/retention-scheduler.ts     # penjadwal in-process (interval 15 menit)
      ├─ security/redact.ts  security/upload.ts  # redaksi audit/log + validasi magic bytes/ukuran
      ├─ logging/logger.ts                       # log terstruktur tanpa PII/secret
      ├─ tools/…                                 # implementasi 7 tool (pdf.render memakai pdf-lib)
      ├─ extraction/…                            # vision.extract, parser deterministik, time.ts (Asia/Jakarta), fixture, evaluasi
      ├─ db/…                                    # adapter Postgres (lock/migrasi) + demo JSON (file lock)
      ├─ storage/…                               # local-storage (filesystem; checkWritable)
      └─ ui/…                                    # normalisasi & tampilan
   └─ worker.ts                                  # loop retensi 24 jam opsional (bukan antrean agen)
```
**Rute publik (21 Des 2026):** `/` = landing page (statis, metadata title/description/OG/canonical root); `/ruang-insiden` = UI ruang insiden + API relatif `/api/*`; `/landing` → `/` redirect permanen 308 exact-path (aset publik `/landing/brand/...`, `/landing/assets/...`, `/landing/bela-demo-720p.mp4`, `/landing/BELA-Proposal-Teknis.pdf` tetap 200); `/demo` → `/ruang-insiden` (308).


Struktur di atas mencerminkan implementasi per 20 Des 2026. Detail riwayat pengembangan ada di `docs/SPRINT-*.md` dan `docs/QA-STATUS.md`.

---

## 4. Tool layer

### 4.1 Konvensi umum
- Semua tool didefinisikan di registry `src/lib/contracts/tools.ts` → implementasi `src/lib/tools/<tool>/index.ts`.
- Kontrak: `{ name, description, inputSchema, outputSchema, timeoutMs, retries, cacheable, requiresApproval }`.
- **Tidak ada pemanggilan tool dari UI**; hanya orkestrator / route delivery yang terotorisasi.
- Setiap panggilan dicatat di `tool_calls`: `id`, `incident_id`, `run_id`, `step`, `tool`, `input_redacted` (JSONB), `output` (JSONB), `status` (`ok|error|unavailable`), `error_code`, `mode_used`, `warning`, `duration_ms`, `cached`, `created_at`. Input/output/detail error diredaksi dengan `redactForAudit`/`redactAuditPayload` (`src/lib/security/redact.ts`): nama/telepon/rekening/email disamarkan, teks mentah diringkas + hash, `storageKey`/`dataSnapshot`/`newValue` mentah dihapus, secret di-redact; redaksi diterapkan lagi saat ekspor `/audit` (L04-04).
- **Mode tool**: env `BELA_TOOL_MODE=fixture|live|auto`; **default `fixture`** (bukan `auto`). Mode `auto` mencoba live lalu fallback fixture/cache; setiap panggilan membawa label jujur `modeUsed` (`live|fixture|fixture_fallback`), `fallback`, dan `warning`, dan label ini diteruskan ke temuan/toolCalls. Demo memakai `fixture` agar dapat diulang.
- Cache: tabel `tool_cache(key, tool, payload, expires_at)` dengan key = hash(input). TTL: RDAP 24 jam, Web Risk 12 jam, vision per hash berkas (permanen selama insiden hidup).
- Error tidak pernah ditelan: output error bertipe (`unavailable`, `rate_limited`, `invalid_input`, `approval_required`) tampil di UI dan audit.

### 4.2 `vision.extract`
- **Tujuan:** membaca gambar bukti (screenshot chat, bukti transfer, mutasi pindai) menjadi field terstruktur + confidence per field, mengikuti kontrak final [`EXTRACTION-CONTRACT.md`](EXTRACTION-CONTRACT.md) v1.0 (schema `ReportDraft` v1.0, parser deterministik untuk nominal/rekening/tanggal).
- **Input:** `{ evidenceId, kind: "screenshot_chat"|"bukti_transfer"|"mutasi"|"tautan", storageKey, mimeType, sha256, referenceDate?: "YYYY-MM-DD", hints?: string[] }`.
- **Output:**
  ```jsonc
  {
    "evidenceId": "ev_…",
    "fields": [
      { "path": "incident.lossAmount", "value": 18500000, "raw": "Transfer Rp18.500.000",
        "confidence": 0.97, "source": "bukti_transfer", "evidenceId": "ev_…",
        "evidenceIds": ["ev_…"], "verification": "belum_diverifikasi",
        "warning": null, "note": null }
    ],
    "extraction": {
      "mode": "vision_llm|mock_vision|fallback_deterministic|gagal",
      "modesUsed": ["vision_llm"], "tool": "vision.extract", "providerLabel": "…",
      "status": "lengkap|sebagian|gagal", "attempts": [{ "ok": true }],
      "errors": [], "warnings": []
    },
    "rawText": "…",              // opsional, untuk audit; tidak dipakai sebagai fakta langsung
    "unreadable": false
  }
  ```
  Field memakai bentuk `ExtractedField<T>` final: `raw` (kutipan bukti; null jika nilai null), `evidenceIds[]` (semua bukti pendukung; `evidenceId` = elemen pertama), `warning?`, `note?`, `options?` (hanya saat konflik). Nilai kosong selalu `null` + `verification: "belum_ada"` (tidak pernah `""`).
- **Proses:** LLM vision memasok bacaan/teks; **parser deterministik** menormalkan nominal (Rp18.500.000 → `18500000`), nomor rekening (digit polos; e-wallet sesuai aturan kontrak), tanggal/waktu (ISO-8601 `+07:00` atau `YYYY-MM-DD`), bank, nomor referensi, telepon. Parser adalah sumber kebenaran untuk angka/rekening/tanggal; bila LLM dan parser berbeda → parser menang dan selisih dicatat `konflik` (`value: null` + `options`). Confidence otomatis tidak pernah `1.0` (maks 0.98 parser eksplisit; `user_input` 0.95).
- **Fallback jujur:** vision gagal + ada teks OCR → `fallback_deterministic`, semua confidence `<= 0.70` + `warning`; vision gagal tanpa OCR → bukti `extractionMode: "gagal"`, `ok: false`, field `null` + pertanyaan, `extraction.errors`/`warnings` terisi. Tidak ada nilai karangan. Tanggal relatif diselesaikan terhadap `BELA_REFERENCE_DATE` di zona **Asia/Jakarta** (`src/lib/extraction/time.ts`), bukan timezone host. Temuan/toolCalls membawa `modeUsed`, `fallback`, `warning` (mis. mode fixture ditandai eksplisit).
- **Batasan/keamanan:** hanya berkas yang diunggah; maks. 20 gambar/kasus; tidak menyimpan gambar di log; provider dipilih dengan kebijakan tidak melatih model dari input (config env).
- **Timeout:** 30 dtk/gambar; retry 1×.
- **Approval:** tidak perlu (hanya ekstraksi; tidak ada efek keluar).

### 4.3 `rdap.lookup`
- **Input:** `{ domain: string }` (sudah dinormalkan: lowercase, tanpa skema/path).
- **Output:** `{ domain, registeredAt: string|null, ageDays: number|null, registrar: string|null, statuses: string[], source: "rdap", fetchedAt, error?: "unavailable"|"not_found"|"not_configured" }`.
- **Proses:** mode `fixture` hanya mengenal domain uji `toko-style-id.shop` (`ageDays: 2`); domain lain mengembalikan `error: "not_configured"`, `ageDays: null` dan registry melaporkan `ok: false` — **tidak mengarang umur/registrar**. Mode live: GET `https://rdap.org/domain/{domain}` (atau `RDAP_URL`), 404 → `not_found`, gagal jaringan → `unavailable`.
- **Determinisme:** read-only; cache 24 jam; timeout 5 dtk; retry 1×. Gagal = `unavailable`/`not_configured`, **bukan** "tidak ada domain".
- **Approval:** tidak perlu.

### 4.4 `webrisk.lookup`
- **Input:** `{ url: string }` (dinormalkan; hanya http/https).
- **Output:** `{ url, verdict: "safe"|"suspicious"|"malicious"|"unknown", threatTypes: string[], source: "webrisk", checkedAt, error? }`.
- **Proses:** API Web Risk (atau adapter setara berkonfigurasi kunci via env); jika kunci/kuota tidak ada atau gagal → `unknown`/`unavailable` dengan catatan jujur; `unknown` tidak pernah diperlakukan `safe`.
- **Cache 12 jam; timeout 5 dtk; retry 1×.**
- **Approval:** tidak perlu.

### 4.5 `laporan.search`
- **Input:** `{ accounts?: Array<{ bank?: string; accountNumber: string }>, phones?: string[] }`.
- **Output:**
  ```jsonc
  {
    "checkedAt": "…",
    "matches": [
      { "kind": "account", "bank": "BCA", "accountNumberMasked": "8830••••429",
        "reportCount": 3, "lastReportedAt": "…", "categories": ["belanja_online_palsu"],
        "source": "synthetic_demo_db" }
    ],
    "disclaimer": "Temuan adalah indikasi untuk membantu pemeriksaan, bukan putusan hukum."
  }
  ```
- **Proses:** mencari di basis data laporan demo sintetis berlabel `SINTETIS` (Postgres `laporan` atau data demo lokal; belum ada impor sumber publik/kemitraan). Pencocokan nomor: digit saja, exact match; tampilan selalu tersamar. Tidak pernah mengembalikan data pribadi pemilik rekening asli di demo.
- **Determinisme:** read-only; timeout 3 dtk. Gagal DB → `unavailable`, bukan "tidak ada laporan".
- **Approval:** tidak perlu.

### 4.6 `pdf.render`
- **Input:** `{ incidentId, docType: "form_iasc"|"surat_bank"|"aduan_cekrekening", templateVersion, dataSnapshot (ReportDraft + route + temuan), watermark: "DRAFT"|"FINAL", approvalId?: string }`.
- **Output:** `{ documentId, docType, version, sha256, pageCount, storageKey, watermark, renderedAt }`.
- **Proses:** teks dokumen deterministik (`buildDocumentContent`) → renderer **`pdf-lib`** dengan font standar Helvetica (tanpa Chromium/headless dan tanpa `@react-pdf/renderer`) → tulis PDF ke penyimpanan lokal privat → hitung SHA-256 isi berkas → simpan baris `documents`.
  - `watermark: "DRAFT"` untuk pratinjau sebelum Setujui: setiap halaman bertanda **"DRAF — BELUM DISETUJUI"**, footer disclaimer.
  - `watermark: "FINAL"` **hanya** boleh dipanggil setelah Gerbang 2 (`approvalId` valid, status `disetujui`, snapshot/fakta sama dengan yang disetujui). Nama berkas: `BELA_{docType}_{incidentShort}_{docSha8}.pdf`.
- **Determinisme (perbaikan klaim L10-5):** PDF **tidak** byte-identik untuk input yang sama bila waktu render berbeda — `pdf.render` memasukkan `renderedAt` ke snapshot dan menulis `CreationDate`/`ModDate` dari `ctx.now()`. Yang dijamin: **untuk snapshot + timestamp yang sama, output deterministik** (dites dengan jam tetap). Persetujuan mengikat hash dokumen FINAL yang dirender **sekali** saat approve; dokumen final tidak dirender ulang setelah approval.
- **Timeout:** 15 dtk/dokumen; retry 1×; gagal → tidak ada baris `documents` berstatus siap.
- **Approval:** tidak perlu untuk DRAFT; **wajib** untuk FINAL.

### 4.7 `smtp.send`
- **Input:** `{ incidentId, approvalId, to: string[] (email bank demo/terkonfigurasi), subject, bodyText, attachments: Array<{ documentId, sha256 }>, idempotencyKey }`.
- **Prasyarat keras (dicek di server, bukan UI):**
  1. insiden berstatus `disetujui`,
  2. `approvals` Gerbang 2 ada untuk insiden tersebut, belum dicabut,
  3. setiap lampiran ada di `approvals.document_hashes` dan hash berkasnya cocok,
  4. `idempotencyKey` belum pernah sukses terkirim.
  Jika salah satu gagal → tolak `approval_required` / `hash_mismatch`, status tidak berubah.
- **Output:** `{ messageId, accepted: string[], rejected: string[], sentAt }`.
- **Efek:** mengirim email via SMTP (nodemailer; kredensial dari env, tidak di repo), menulis `deliveries` (`status=sent|failed`, `error`, `attempt`), lalu memicu transisi `disetujui → terkirim` **hanya** bila minimal satu penerima diterima.
- **Mode demo:** `BELA_DELIVERY_MODE=sandbox` — hanya mengirim ke alamat demo yang dikonfigurasi (atau menulis ke outbox lokal), tidak pernah ke alamat bank asli; UI menampilkan mode ini apa adanya.
- **Timeout:** 15 dtk; retry hanya idempoten dan atas permintaan pengguna (tombol "Coba kirim lagi").
- **Approval: WAJIB.** Satu-satunya tool yang boleh keluar ke dunia luar (bersama calendar).

### 4.8 `calendar.schedule`
- **Input:** `{ incidentId, approvalId, title, scheduledFor (ISO-8601 + timezone Asia/Jakarta), channel: "email_reminder"|"ics_download", note? }`.
- **Prasyarat:** `approvalId` valid dari Gerbang 2 (follow-up hanya setelah laporan disetujui).
- **Output:** `{ followupId, scheduledFor, channel, status: "scheduled", icsToken? }` (token internal disimpan sebagai `icsStorageKey`, tidak diekspos di URL).
- **Efek:** menulis `followups` dan berkas `.ics` lokal di penyimpanan (`src/lib/tools/calendar.schedule.ts`), tercatat di audit; tidak mengirim dokumen apa pun. Envelope `pengiriman.followUp` berisi `dijadwalkan`, `pada`, `channel`, `icsUrl` (`/api/incidents/:id/follow-up.ics`), `reminderEmailSent`, dan `catatan`; UI menampilkan tombol **Unduh kalender (.ics)** same-origin bila `icsUrl` ada. `GET /api/incidents/:id/follow-up.ics` wajib cookie sesi pemilik (401 tanpa sesi, 404 bila belum ada jadwal), tanpa token di URL; respons `text/calendar`, `Content-Disposition: attachment`, `Cache-Control: no-store, private`, `X-Content-Type-Options: nosniff`, `CSP sandbox`.
- **Catatan jujur (L16-06):** `BELA_FOLLOWUP_CHANNEL` default `email_reminder` | `ics_download`; pada mode `email_reminder` **email pengingat belum benar-benar dikirim** (`reminderEmailSent: false` dan `catatan` menyatakan jujur bahwa pengingat email belum dikirim otomatis — pengguna mengunduh `.ics`). Belum ada cron/worker pengirim pengingat.
- **Approval: WAJIB** (mengacu ke persetujuan yang sama).

---

## 5. Basis data (Postgres)

Migrasi: `0001_init.sql`, `0002_sprint1.sql`, `0003_audit_fixes.sql`, `0004_audit_normalized.sql` (Postgres 15+, `gen_random_uuid()`). `db/migrate.mjs` mengambil advisory lock `hashtext('bela:migrations')`, membuat `schema_migrations`, lalu untuk tiap migrasi: dalam satu transaksi cek `schema_migrations` (skip bila sudah tercatat), jalankan SQL (pembungkus BEGIN/COMMIT terluar dilepas), insert `schema_migrations`, COMMIT — rollback saat gagal; seed `laporan_demo.sql` juga dalam transaksi; `0001` idempoten (`IF NOT EXISTS`, drop/create trigger). Tabel `0002` menambah kolom state/timer pada `incidents`, kolom pada `followups`, dan tabel `outbox_messages`; `0003` menambah `tool_cache.incident_id`, FK cascade + indeks unik `(incident_id, approval_id)` pada `outbox_messages`; `0004` menambah `audit_events.event_id` unik per insiden, `documents.status`, dan melepas constraint unik lama yang menghambat versi/usang. Ringkasan tabel:

| Tabel | Isi utama |
|---|---|
| `incidents` | `id uuid pk`, `status text check in (menunggu, memeriksa, disetujui, terkirim)`, `session_hash`, `consent_at`, `created_at`, `updated_at`, `expires_at` (created_at + 24 jam), `last_error jsonb`, `route_plan jsonb` |
| `evidence` | `id`, `incident_id fk`, `kind`, `file_name`, `mime_type`, `size_bytes`, `sha256`, `storage_key`, `uploaded_at` |
| `facts` | field terekstrak per insiden (kontrak `ReportDraft` v1.0): `id`, `incident_id`, `path` (mis. `incident.lossAmount`, `incident.bankTargets[0].accountNumber`), `value jsonb`, `raw text`, `confidence numeric(4,3) check 0..1`, `source` check (`screenshot_chat|bukti_transfer|mutasi|user_input`, nullable saat `value` null), `evidence_id`, `evidence_ids text[]`, `verification` check (`belum_ada|belum_diverifikasi|terkonfirmasi|dikoreksi|konflik`), `warning text`, `note text`, `options jsonb` (hanya saat konflik), `corrected_by`, `corrected_at` |
| `open_questions` | `id`, `incident_id`, `field`, `question`, `reason`, `status` (`open|answered|skipped`), `answer_value jsonb`, `asked_at`, `answered_at` |
| `agent_runs` | `id`, `incident_id`, `status` (`queued|running|waiting_user|done|failed`), `current_step`, `started_at`, `finished_at`, `error jsonb` |
| `agent_steps` | `id`, `run_id`, `step_no` (1..6), `name`, `status`, `summary`, `started_at`, `finished_at` |
| `tool_calls` | `id`, `incident_id`, `run_id`, `step_no`, `tool`, `input_redacted jsonb`, `output jsonb`, `status`, `error_code`, `duration_ms`, `cached`, `created_at` |
| `tool_cache` | `key pk`, `tool`, `payload jsonb`, `expires_at`, `incident_id` (nullable; untuk purge saat hapus/retensi, `0003`) |
| `documents` | `id`, `incident_id`, `doc_type` (`form_iasc|surat_bank|aduan_cekrekening`), `version int`, `watermark` (`DRAFT|FINAL`), `status` (`siap|usang|...`, `0004`), `sha256`, `storage_key`, `template_version`, `snapshot_hash`, `page_count`, `rendered_at`, `approval_id`; baris lama tetap tersimpan, versi sama setelah revoke/re-approve tidak bertabrakan |
| `approvals` | `id`, `incident_id`, `gate` (`1|2`), `actor_session`, `document_hashes text[]`, `facts_snapshot_hash`, `created_at`, `revoked_at`, `revoke_reason` |
| `deliveries` | `id`, `incident_id`, `approval_id`, `channel` (`smtp_bank`), `to_addresses text[]`, `subject`, `document_ids uuid[]`, `idempotency_key`, `status` (`sent|failed`), `message_id`, `error`, `attempt`, `sent_at` |
| `followups` | `id`, `incident_id`, `approval_id`, `title`, `scheduled_for timestamptz`, `channel`, `status` (`scheduled|sent|cancelled`), `created_at` |
| `audit_events` | log audit per insiden: `id bigserial`, `incident_id`, `event_id text` (unik per insiden, `0004`), `actor_type` (`human|agent|tool|system`), `actor_ref`, `event_type`, `payload jsonb`, `created_at`; index `(incident_id, created_at)`. Mirror append-only: `INSERT ... ON CONFLICT DO NOTHING` sehingga event yang sudah ada tidak ditulis ulang/diduplikasi (L04-06); payload diredaksi dengan `redactAuditPayload` sebelum disimpan/diekspor (L04-04) |
| `outbox_messages` | outbox email mode sandbox (`0002_sprint1.sql`), `incident_id` FK cascade + indeks unik `(incident_id, approval_id)` (`0003`); dihapus bersama insiden saat delete/purge (`deleteIncident` + cascade) |
| `laporan` | basis data rujukan demo (SINTETIS): `id`, `kind` (`account|phone`), `bank`, `account_number` (digit), `phone`, `report_count`, `last_reported_at`, `categories text[]`, `source` (`synthetic_demo_db`), `note` |

**Aturan:**
- Status & transisi ditegakkan di kode domain *dan* CHECK constraint di DB; trigger/audit minimal di kode.
- `approvals` Gerbang 2 yang aktif = `revoked_at IS NULL` terbaru; menambah `approvals` baru (koreksi) mencabut yang lama dalam transaksi yang sama.
- Retensi (kebijakan yang dipilih): insiden dengan `expires_at < now()` dihapus beserta prefix storage (bukti + dokumen) dan seluruh baris terkait per insiden — **termasuk `audit_events` (cascade/delete), `outbox_messages`, dan `tool_cache`**; tidak ada metadata audit yang ditinggalkan (L04-02). Pemicu: penjadwal in-process (`src/instrumentation.ts` → `retention-scheduler.ts`, sweep pertama ~250 ms lalu tiap 15 menit; `BELA_RETENTION_DISABLED`/`BELA_RETENTION_INTERVAL_MS`), cek lazy pada `GET` insiden kedaluwarsa, dan `npm run worker` opsional.
- `saveIncident` update-only (tidak me-resurrect baris terhapus); semua mutasi insiden diserialkan per insiden via `withIncidentLock` (mutex in-process + advisory lock Postgres / lock file demo).
- **Mirror Postgres (L04-03b):** ID yang hanya unik di dalam satu insiden (`ev_01`, `q_01`) dipetakan ke UUID ter-scope per insiden lewat `scopedUuid(incidentId, kind, id)` sebelum ditulis ke kolom UUID global; `facts.evidence_id` memakai mapping yang sama untuk evidence. Tanpa scope ini, unggahan fixture berulang antar-insiden dapat memicu pelanggaran PRIMARY KEY / UNIQUE `(incident_id, sha256)`; diuji regresi `L04-03b` di `wave2b.test.ts`.
- Indeks: `incidents(status, expires_at)`, `evidence(incident_id)`, `facts(incident_id, path)`, `tool_calls(incident_id, created_at)`, `audit_events(incident_id, created_at)`, `laporan(account_number)`, `laporan(phone)`, `agent_runs(status)`.

Contoh baris sintetis (`db/seed/laporan_demo.sql`): bank `BCA`, rekening `88300000429`, `report_count = 3`, sumber `synthetic_demo_db`, catatan `SINTETIS — hanya untuk demo`.

---

## 6. State machine

Implementasi referensi ada di `src/lib/incidents/status.ts` (+ unit test). Status: `menunggu`, `memeriksa`, `disetujui`, `terkirim`.

- `menunggu` = agen tidak berjalan; sistem menunggu tindakan manusia (bukti, jawaban ask-back, persetujuan di layar review, atau "coba lagi" setelah error).
- `memeriksa` = agen sedang menjalankan langkah 1–6 (run aktif).
- `disetujui` = Gerbang 2 lulus (manusia menekan **Setujui**); berkas terkunci, siap dikirim lewat aksi eksplisit kedua.
- `terkirim` = `smtp.send` sukses; terminal.

```
[*] ──incident.created──▶ menunggu ──run.started──▶ memeriksa
                             ▲                        │
                             │◀──run.waiting_user─────┘
                             │   (ask-back / selesai di gerbang / error bisa dicoba lagi)
                             │
                             ├──gate2.approved (manusia, hash cocok, tanpa blocker)──▶ disetujui
                             │                                                             │
                             │◀──────────────approval.revoked (edit / batal)─────────────┤
                             │                                                             │
                             └                                                            ▼
                                                                       delivery.sent (smtp.send ok)
                                                                                           │
                                                                                           ▼
                                                                                       terkirim [*]
```

| Event | Dari | Ke | Guard | Efek samping |
|---|---|---|---|---|
| `incident.created` | — | `menunggu` | consent tercatat | baris `incidents`, audit |
| `run.started` | `menunggu` | `memeriksa` | ada bukti baru / semua jawaban ask-back lengkap / "coba lagi" / lanjutkan run | job `agent_runs` |
| `run.waiting_user` | `memeriksa` | `menunggu` | alasan: `questions` (ask-back), `review` (selesai di gerbang), atau `error` (bisa dicoba lagi) | run berhenti; UI menampilkan sub-status jujur |
| `gate2.approved` | `menunggu` | `disetujui` | manusia (actorId), review selesai, tidak ada blocker wajib; ≥1 dokumen DRAFT terbaru; hash dokumen final dapat dihitung | baris `approvals` gate 2, render FINAL, audit |
| `approval.revoked` | `disetujui` | `menunggu` | ada persetujuan aktif; dipicu koreksi fakta / perubahan dokumen / pembatalan | `revoked_at` diisi, dokumen FINAL tidak berlaku, UI minta Setujui ulang |
| `delivery.sent` | `disetujui` | `terkirim` | persetujuan aktif cocok hash; `smtp.send` sukses | baris `deliveries`, audit, follow-up opsional |
| lainnya | — | — | ditolak `ILLEGAL_TRANSITION` (HTTP 409) | tidak ada |

Event transisi (bentuk TS): `gate2.approved { actorId, documentHashes[] }`, `approval.revoked { actorId, reason }`, `delivery.sent { toolCallId, channel }`; event `run.*` dicatat dari orkestrator. Event `delivery.failed`, `tool.failed`, `render.failed` tidak mengubah status; dicatat di `incidents.last_error`, `deliveries`, dan audit (status tetap jujur). `terkirim` terminal.

---

## 7. API route (kontrak backend, Sprint 1)

Semua route `/api/incidents/*` memerlukan cookie sesi yang memiliki insiden (selain create). Respons JSON; error `{ error: { code, message } }`.

| Method & path | Fungsi | Status/guard |
|---|---|---|
| `GET /api/health` | liveness publik cepat (statis) | 200 `{status:"ok", service:"bela", version, time}` |
| `GET /api/health?deep=1` | readiness dalam: `repo.ping()` + `storage.checkWritable()` | 200 `{status:"ok", checks:{db:"ok",storage:"ok"}}` atau 503 `{status:"degraded", checks}` |
| `POST /api/incidents` | buat insiden + consent | → `menunggu`; set cookie sesi HttpOnly; mengembalikan `id` |
| `GET /api/incidents/:id` | state lengkap untuk UI (status, bukti, fakta, pertanyaan, dokumen, temuan, audit ringkas) | hanya pemilik sesi |
| `DELETE /api/incidents/:id` | hapus seketika (bukti + dokumen + data) | hanya pemilik sesi |
| `POST /api/incidents/:id/evidence` | unggah multipart (gambar/PDF/teks); magic bytes, 10 MB/file, body 25 MB, total 20 termasuk KTP; hash duplikat dicek sebelum kuota | tidak di `terkirim`; 201 bila ada bukti baru, 200 bila semua duplikat; respons memuat `duplikat`, `duplicate`, `evidenceId`, `duplikatDari`, `upload.{duplikat,evidenceId,hasil[]}`; audit `evidence.duplicate` |
| `POST /api/incidents/:id/run` | mulai/lanjutkan agen (idempoten per run) | `menunggu`/`memeriksa` |
| `POST /api/incidents/:id/answers` | jawab `open_questions` (maks. 3 prioritas tinggi aktif; sisanya `antrean` lalu dipromosikan otomatis) | `menunggu` → `memeriksa` bila lengkap; jawaban duplikat/tanpa jawaban baru atau untuk pertanyaan `antrean` → 400 `VALIDATION_ERROR`; jawaban penolakan/panik tidak dijadikan fakta |
| `PATCH /api/incidents/:id/facts/:factId` | Gerbang 1 koreksi field | mencatat audit & render ulang; bila `disetujui` → `approval.revoked` → `menunggu` (wajib Setujui ulang) |
| `POST /api/incidents/:id/documents/render` | rakit/render ulang draf (DRAFT) | `menunggu` (review) / `memeriksa` |
| `GET /api/incidents/:id/documents/:docId/download` | unduh: DRAFT sebelum Setujui (ber-watermark), FINAL hanya dengan persetujuan aktif & hash cocok | 403 sebelum approval untuk FINAL |
| `POST /api/incidents/:id/approve` | **Gerbang 2 — Setujui**: event `gate2.approved`, cap persetujuan + render FINAL | `menunggu` → `disetujui`, tanpa blocker |
| `POST /api/incidents/:id/revoke` | batalkan persetujuan (`approval.revoked`) | `disetujui` → `menunggu` |
| `POST /api/incidents/:id/deliver` | kirim email bank (`smtp.send`) + `calendar.schedule` opsional; envelope `pengiriman.followUp` (`dijadwalkan`, `pada`, `channel`, `icsUrl`, `reminderEmailSent`, `catatan`) | `disetujui` + approval valid; sukses → `terkirim`; `reminderEmailSent:false` (email pengingat belum dikirim; `.ics` dapat diunduh) |
| `GET /api/incidents/:id/follow-up.ics` | unduh `.ics` tindak lanjut terbaru | wajib cookie sesi (401 tanpa sesi; 404 bila belum ada jadwal); tanpa token di URL; `text/calendar` attachment, `no-store, private`, nosniff, CSP sandbox |
| `GET /api/incidents/:id/audit` | ekspor jejak audit insiden | hanya pemilik sesi |
| `GET /api/incidents/:id/documents/:docId/summary` | ringkasan 3 poin + teks salin WhatsApp | semua status (isi publik terbatas) |

Rate limit aktual (`src/lib/api/http.ts`): in-memory per instance Node (reset saat restart, tidak dibagi antar-replika): **create 10/jam per IP** (IP dari `X-Real-IP` atau token terakhir `X-Forwarded-For`), **upload 60/jam per sesi/IP**, **umum 300/menit per sesi/IP**; `BELA_RATE_LIMIT=off` hanya untuk test lokal. Respons API memakai `Cache-Control: no-store, private`; body JSON dibatasi 128 KB dan wajib `application/json` (415 bila bukan); mutasi dengan `APP_BASE_URL` diisi menolak Origin/Referer lintas-origin (403); unggahan: 10 MB/berkas, body multipart 25 MB, maks. 20 bukti total termasuk KTP, magic bytes dicek. Error 500 dicatat terstruktur tanpa PII (`src/lib/logging/logger.ts`). Validasi input memakai zod.

---

## 8. Jejak audit

Sumber: `audit_events` (log per insiden) + `agent_runs`, `agent_steps`, `tool_calls`, `approvals`, `deliveries`, `followups` untuk detail operasional.

Yang dicatat:
- **Agen:** mulai/selesai per langkah, ringkasan output, error; pertanyaan ask-back & jawaban; panggilan tool (nama, input teredaksi, output, status, durasi, cached/fixture).
- **Manusia:** consent, koreksi fakta (nilai lama → baru, field, sesi anonim), jawaban pertanyaan, pilihan dokumen, **Setujui** (hash dokumen + snapshot fakta), batal persetujuan, permintaan kirim, hapus insiden.
- **Sistem:** transisi status (dari→ke, event, aktor), penolakan transisi ilegal, penolakan `smtp.send` tanpa approval, render dokumen, retensi/hapus.

Aturan & batas saat ini (jujur):
- Mirror Postgres `audit_events` append-only: `INSERT ... ON CONFLICT DO NOTHING` dengan `event_id` unik per insiden (L04-06); event lama tidak ditulis ulang/diduplikasi.
- Payload audit, `toolCalls`, dan detail error **diredaksi saat ditulis dan sekali lagi saat diekspor** (`src/lib/security/redact.ts`, `redactAuditPayload`/`redactForAudit`): nama/telepon/rekening/email disamarkan, teks mentah diringkas + hash, `storageKey`/`dataSnapshot`/`newValue` mentah dihapus, secret di-redact (L04-04). Ini mitigasi berbasis pola — bukan jaminan klasifikasi sempurna untuk semua kemungkinan PII baru.
- Event penolakan/keamanan ikut dicatat (mis. `evidence.duplicate`, `tool.failed`, penolakan approval); log server terstruktur JSON tanpa PII/URL kredensial (`src/lib/logging/logger.ts`).
- Tiap baris: `id`, `incident_id`, `event_id`, `actor_type`, `actor_ref`, `event_type`, `payload`, `created_at`.
- Diekspor lewat `GET /api/incidents/:id/audit` untuk demo/juri: urutan waktu yang bisa ditelusuri (bukti → ekstraksi → tool → gerbang → kirim).

---

## 9. Privasi dan keamanan

- **Sesi anonim tanpa login:** saat `POST /api/incidents`, server membuat `incidentId` (UUIDv4/ULID 128-bit) + token sesi acak 256-bit; token disimpan hash-nya (`session_hash`) dan dikirim sebagai cookie `HttpOnly; Secure; SameSite=Lax; Path=/`. Akses insiden wajib cocok sesi. Tidak ada PII di URL; tautan tidak dapat ditebak; tidak ada endpoint daftar insiden.
- **Penyimpanan berkas privat (bukan object storage/S3):** berkas ditulis ke filesystem lokal `BELA_STORAGE_DIR` (volume Railway `/data/uploads` atau direktori lokal); tidak ada bucket, tidak ada signed URL, tidak ada SSE. Akses hanya lewat route API ber-sesi setelah verifikasi cookie pemilik insiden. Kunci objek: `incidents/{id}/evidence/{evidenceId}` dan `incidents/{id}/documents/{docId}-{watermark}.pdf`; **KTP tidak menulis byte mentah** (hanya metadata/hash + pratinjau SVG terblur generik di route preview).
- **TLS in-transit & header:** deployment publik memakai HTTPS; `next.config.ts` memasang CSP, `Strict-Transport-Security` (produksi), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`; respons API `Cache-Control: no-store, private`. **Enkripsi at-rest aplikasi tidak ada**; bila platform Railway menyediakan enkripsi disk terkelola, itu tidak diverifikasi independen dan tidak boleh diklaim sebagai fitur aplikasi (lihat `docs/MEMO-ADDENDUM.md` §5).
- **Unggah (SEC-06/L04-07):** validasi MIME/ekstensi/ukuran (maks 10 MB/berkas, body multipart 25 MB, 20 bukti total per kasus termasuk KTP) dan nama berkas; **magic bytes** JPEG/PNG/WebP/PDF/teks dicocokkan dengan MIME klien (mismatch 415); duplikat SHA-256 dicek sebelum kuota sehingga tidak memakan kuota; duplikat dicatat di audit `evidence.duplicate` dan respons.
- **Data minimization & consent:** hanya field yang perlu masuk berkas; KTP **tidak menyimpan byte mentah** — hanya metadata/hash + pratinjau SVG `feGaussianBlur` generik di layar review/pratinjau (SEC-06), dan tidak otomatis ikut ke dokumen/PDF/lampiran. Checkbox consent sebelum unggah.
- **Retensi 24 jam:** `expires_at = created_at + interval '24 hours'`; penghapusan dilakukan oleh penjadwal in-process yang aktif saat server start (`src/instrumentation.ts` → `retention-scheduler.ts`, sweep pertama ~250 ms lalu tiap 15 menit), cek lazy saat `GET` insiden kedaluwarsa, dan `npm run worker` opsional; menghapus prefix storage + baris terkait termasuk audit, `outbox_messages`, `tool_cache` (L04-02). Tombol Hapus sekarang menjalankan delete yang sama seketika. Tidak ada lifecycle bucket karena bukan object storage.
- **Rahasia & log:** semua kunci di env (`.env.example` hanya nama variabel + placeholder); tidak ada secret di repo/CI; log terstruktur (`src/lib/logging/logger.ts`) diredaksi + scrub kredensial/URL dan dipotong; error Postgres menyertakan `errorCode`/`errorConstraint`/`errorDetail` yang sudah disanitasi (`sanitizeErrorMessage`); error 500 tidak mengembalikan detail di produksi.
- **Anti-penyalahgunaan:** rate limit in-memory create 10/jam per IP + upload 60/jam per sesi/IP + umum 300/menit per sesi/IP (lihat §7), `APP_BASE_URL` origin check untuk mutasi, `readJson` menolak content-type non-JSON (CSRF), cookie `SameSite=Lax; HttpOnly; Secure` di produksi, verifikasi owner sesi di setiap route, `smtp.send` hanya ke alamat demo/terkonfigurasi saat mode sandbox, tidak ada auto-submit.
- **Integritas persetujuan:** hash dokumen + snapshot fakta disimpan di `approvals`; `smtp.send`/unduhan final memverifikasi ulang hash berkas aktual.
- **Tool eksternal:** hanya data yang diperlukan dikirim (domain/URL ke RDAP/Web Risk; gambar ke provider vision dengan kebijakan tanpa pelatihan); mode fixture tersedia agar demo tidak bergantung internet.

---

## 10. Rencana deployment publik tanpa login

**Target:** URL publik HTTPS yang bisa dibuka siapa saja tanpa akun, hidup sampai **19 Jan 2027**; deploy dari `main`; reset/bersih-bersih data otomatis tiap 24 jam.

**Keputusan owner (Sprint 1, 19–20 Des 2026): platform deployment = Railway.** Bentuk deploy aktif (lihat `docs/DEPLOY-RAILWAY.md`): satu service aplikasi Next.js dengan builder **Railpack** (`npm run build` → `npm run start:railway` = `node db/migrate.mjs && next start -H 0.0.0.0 -p ${PORT:-3000}`) + plugin Postgres Railway + volume Railway `/data` (`BELA_STORAGE_DIR=/data/uploads`, `BELA_DATA_DIR=/data/bela`). `railway.json` hanya referensi backward-compatible; `railpack.json` menetapkan `deploy.startCommand: "npm run start"`; Healthcheck Path `/api/health` diset di Settings service Railway. Tanpa secret di repo; semua kredensial di environment Railway.

| Komponen | Pilihan utama (Railway) | Alternatif cadangan |
|---|---|---|
| Aplikasi | **Railway** service dari repo GitHub (builder Railpack; `railpack.json`: `startCommand: npm run start`; Healthcheck `/api/health` di Settings service) | VPS kecil (1 vCPU/1 GB) + Docker Compose + Caddy |
| Start | `npm run start` / `start:railway` → `node db/migrate.mjs && next start -H 0.0.0.0 -p ${PORT:-3000}` (menghormati `PORT` Railway) | — |
| Postgres | **Railway Postgres** (`DATABASE_URL`); aplikasi memilih adapter lewat `BELA_STORE=postgres` (alias `BELA_REPO_DRIVER=postgres`). Tanpa `DATABASE_URL`/mode demo memakai repo JSON di `BELA_DATA_DIR` (mis. `/data/bela`) | Neon free tier (Singapore) |
| Penyimpanan berkas | **Volume Railway** di `/data/uploads` (`BELA_STORAGE_DRIVER=local` diabaikan karena config meng-hardcode local; `BELA_STORAGE_DIR=/data/uploads`); hanya adapter filesystem lokal; tidak ada adapter S3 | Belum ada (butuh implementasi adapter) |
| Migrasi & seed | `npm run db:migrate` (one-off/start; idempoten via tabel `schema_migrations`, menghormati `DATABASE_URL`, seed `laporan_demo.sql` `ON CONFLICT DO NOTHING`; no-op di mode demo) | dijalankan manual dari mesin tim |
| SMTP (mode sandbox) | `BELA_DELIVERY_MODE=sandbox`: hanya menulis outbox/inbox demo di volume; tidak ada email ke bank asli | kredensial SMTP demo di env Railway untuk mode live |
| Vision / tool | Default `BELA_TOOL_MODE=fixture`, `BELA_VISION_MODE=fixture` (deterministik, tanpa jaringan); mode live opsional lewat env (`WEBRISK_API_KEY`, `BELA_VISION_ENDPOINT`, `BELA_VISION_API_KEY`, `SMTP_*`) | mode `auto` dengan fallback fixture |
| CI/CD | GitHub Actions CI (lint/typecheck/test/build); deploy Railway dari `main` (token Railway hanya di secrets/akun platform) | deploy manual `railway up` dari mesin tim |

**Langkah rilis:**
1. Push `main` → Railway build (`npm run build`) → start (`npm run start:railway` yang menjalankan `node db/migrate.mjs` lalu `next start`). Healthcheck `/api/health` 200 JSON.
2. Set variabel di Railway (bukan repo; placeholder di `.env.example`): `BELA_STORE` (`demo|postgres`), `DATABASE_URL` (bila postgres), `BELA_DATA_DIR=/data/bela`, `BELA_STORAGE_DIR=/data/uploads`, `BELA_TOOL_MODE=fixture`, `BELA_VISION_MODE=fixture`, `BELA_DELIVERY_MODE=sandbox`, `BELA_DEMO_BANK_EMAIL`, `MAIL_FROM`, `BELA_FOLLOWUP_CHANNEL=email_reminder`, `APP_BASE_URL=https://<domain>`, `BELA_REFERENCE_DATE=2026-12-19`, `WEBRISK_API_KEY`, `BELA_VISION_ENDPOINT/API_KEY/MODEL`, `SMTP_*`. Tanpa secret di repo/CI.
3. Attach volume Railway ke `/data`; pastikan direktori upload/data dapat ditulis; bukti & dokumen disimpan privat (tidak ada akses publik tanpa sesi).
4. Migrasi + seed idempoten saat start (`db/migrate.mjs`, advisory lock + transaksi per migrasi, 0001–0004); bila mode demo, step ini no-op dan aplikasi tetap jalan tanpa DB.
5. Deploy dari `main` setelah CI hijau; smoke test publik (`scripts/smoke.mjs` QA): `GET /api/health` 200, buat insiden, unggah fixture, 6 langkah, ask-back, review 3 dokumen DRAF, Setujui, Kirim ke bank (sandbox outbox), status `terkirim`, audit, unduh FINAL.
6. Pembersih retensi 24 jam: penjadwal in-process aktif otomatis saat server start (`src/instrumentation.ts`; default 15 menit, sweep pertama ~250 ms), ditambah cek kedaluwarsa lazy di setiap GET dan `npm run worker` opsional; `outbox_messages`/`tool_cache` ikut terhapus (L04-02).
7. Operasi sampai 19 Jan 2027: uptime monitor eksternal — liveness `/api/health` tiap 5 menit, readiness `/api/health?deep=1` (200 `checks.db/storage ok`, 503 `degraded` → alert ke tim); log terstruktur tanpa PII, rate limit, banner "demo — data sintetis/otomatis dihapus 24 jam", mode fixture bila API eksternal down. Anggaran: $0–10/bulan; review biaya/uptime tiap gate.

**Alternatif tanpa layanan terkelola (cadangan):** satu VPS + Docker Compose (`app`, `postgres`, `minio`, `caddy`) — tetap URL HTTPS publik, tanpa login, retensi sama.

**Variabel lingkungan (`.env.example`, tanpa nilai rahasia; disinkronkan 20 Des 2026 dengan `process.env` di kode):** `PORT`, `BELA_STORE`, `BELA_REPO_DRIVER`, `DATABASE_URL`, `BELA_CWD`, `BELA_DATA_DIR`, `BELA_STORAGE_DRIVER` (hanya `local`; nilai lain diabaikan karena config meng-hardcode local), `BELA_STORAGE_DIR`, `BELA_TOOL_MODE`, `BELA_VISION_MODE`, `BELA_VISION_ENDPOINT`, `BELA_VISION_API_KEY`, `BELA_VISION_MODEL`, `BELA_VISION_TIMEOUT_MS`, `BELA_FIXTURE_CASES_DIR`, `BELA_REFERENCE_DATE`, `BELA_DELIVERY_MODE`, `BELA_DEMO_BANK_EMAIL`, `MAIL_FROM`, `BELA_FOLLOWUP_CHANNEL`, `BELA_RATE_LIMIT`, `BELA_RETENTION_DISABLED`, `BELA_RETENTION_INTERVAL_MS`, `BELA_SMTP_FORCE_FAIL`, `WEBRISK_API_KEY`, `RDAP_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `APP_BASE_URL` (origin untuk validasi Origin/Referer mutasi; opsional), `NEXT_PUBLIC_SITE_URL`, `NEXT_TELEMETRY_DISABLED`. `NEXT_PUBLIC_APP_NAME` tidak dibaca kode. Catatan: beberapa env masih dibaca langsung di luar `config.ts` (BELA_VISION_MODE, BELA_FIXTURE_CASES_DIR, BELA_REFERENCE_DATE, BELA_RATE_LIMIT, BELA_RETENTION_*, env live provider) — sentralisasi dijadwalkan (L10-7).

---

## 11. Risiko teknis dan mitigasi

| Risiko | Mitigasi |
|---|---|
| API eksternal (RDAP/Web Risk/vision) gagal saat demo | Mode `fixture`/cache + timeout + fallback parser; label sumber; 10 fixture sintetis + skenario F1–F3; video cadangan final 151,367 dtk dengan takarir Indonesia (F-QA-07 ditutup; lihat `docs/FINAL-DEMO-RUNBOOK.md`) |
| LLM salah baca screenshot | Confidence per field, parser deterministik untuk nominal/rekening/tanggal, konflik ditandai, Gerbang 1 wajib |
| Dokumen keluar tanpa persetujuan | Guard state machine + cek approval di `smtp.send`/unduh final + hash cocok + test (0 dokumen tanpa Setujui) |
| Persetujuan basi setelah koreksi | Persetujuan terikat hash snapshot; edit → `approval.revoked` → `menunggu` (review) |
| Data pribadi bocor | Penyimpanan lokal privat di volume (akses lewat route ber-sesi, bukan signed URL/S3), ID insiden acak + cookie HttpOnly, retensi 24 jam (penjadwal in-process + lazy GET + worker), KTP tidak menyimpan byte mentah (hanya metadata/hash + pratinjau terblur), redaksi audit/toolCalls/log, data demo sintetis. Risiko sisa: tidak ada enkripsi aplikasi at-rest; redaksi berbasis pola (bukan jaminan sempurna). |
| RAM 3,8 GB / build & PDF berat | Next.js ringan, `pdf-lib` tanpa browser headless, `NODE_OPTIONS` dibatasi, rate limit & batas unggahan |
| Race condition dua permintaan kirim | Idempotency key + update approval/delivery; mutasi per insiden diserialkan dengan mutex + advisory lock Postgres / lock file demo (`withIncidentMutation`, L02-01) dan diuji di `audit-fixes.test.ts`/`wave2b.test.ts` |
| Tool terlalu lambat | Timeout ketat, paralel sebatas jumlah tool per langkah, cache |
| Kuota biaya model membengkak | Hanya berkas yang diunggah, maks 20 gambar/kasus, cache per hash, prompt pendek, fallback parser tanpa LLM |
| Deployment mati sebelum 19 Jan | Uptime monitor, domain/URL tetap, deployment sederhana satu container, CI hijau, cadangan VPS/Compose |

---

## 12. Rencana Sprint 1 (pemetaan singkat)

- Migrasi & seed siap (`db/`), koneksi `pg`, adapter storage lokal.
- Implementasi 7 tool + mode fixture; registry tervalidasi zod.
- Orkestrator 6 langkah (`runAgent` sinkron) + API route §7 + UI integration (Frontend); worker retensi terpisah.
- Test unit status machine, guard approval (`smtp.send` tanpa approval ditolak), tool fixture, alur end-to-end fixture; per 21 Des 2026 suite **226 tes regresi sintetis** lulus (termasuk 3 tes regresi rute: landing di root, redirect `/landing` → `/` dan `/demo` → `/ruang-insiden`, canonical/CTA); live deploy `da91388f…` SUCCESS + CI `50887029529` success (bukan klaim bebas bug/100%); 10 putaran penuh T01–T10 dijadwalkan sebelum 4 Jan 2027 (bersama QA).
- Deploy publik tanpa login + smoke test + uptime monitor (G2 · 28 Des).

---

## 13. Keputusan yang perlu dikonfirmasi di G1

1. Kontrak `ReportDraft` v1.0 sudah terbit di [`EXTRACTION-CONTRACT.md`](EXTRACTION-CONTRACT.md); `src/lib/contracts/report.ts` dan `facts.path` mengikuti kontrak tersebut. Perlu konfirmasi final di G1 hanya untuk pemetaan label verifikasi UI (`UX-FLOW.md`) ke status kontrak.
2. Platform deployment final sudah dipilih owner: **Railway** (dengan volume untuk storage; Postgres Railway opsional). Akun/secrets dipegang pemilik, tidak masuk repo.
3. Apakah `smtp.send` demo mengirim ke inbox demo tim (sandbox) atau hanya outbox lokal.
4. Bentuk retensi audit: **dipilih ikut hapus dengan insiden** (cascade/delete; tidak ada metadata audit tersisa) — lihat §5 dan §9.
5. Daftar field wajib final untuk memblokir Gerbang 2 (usul §6 SPEC).
