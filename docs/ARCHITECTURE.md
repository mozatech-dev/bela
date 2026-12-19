# BELA — Arsitektur Sistem (ARCHITECTURE)

> Versi: 0.1 — Sprint 0 (G1, 21 Des 2026) · Pemilik: BELA Backend
> Pasangan dokumen: [SPEC.md](SPEC.md) (produk), [SPRINT-0.md](SPRINT-0.md) (gate & pembagian).
> Semua nama, nomor rekening, domain, dan data di contoh **sintetis**.

---

## 1. Prinsip arsitektur

1. **Satu aplikasi Next.js** (App Router, TypeScript): UI ruang insiden + API route + orkestrator agen + tool layer, satu repo, satu deploy.
2. **Tool layer terpisah dan deterministik**: setiap tool punya kontrak input/output tervalidasi (zod), timeout, cache, dan jejak audit; orkestrator hanya memanggil lewat registry tool.
3. **Orkestrator agen stateful**: enam langkah, persist ke Postgres, bisa pause untuk bertanya balik dan resume; LLM hanya dipakai untuk ekstraksi (vision) dan penulisan narasi, dengan validasi + confidence per field; parser deterministik mengalahkan tebakan.
4. **Gerbang manusia ditegakkan di server**: `smtp.send` dan unduhan final menolak tanpa token persetujuan Gerbang 2 yang cocok dengan hash dokumen. Agen tidak pernah menekan kirim.
5. **Jejak audit lengkap**: setiap langkah, panggilan tool, koreksi fakta, persetujuan, dan pengiriman tercatat append-only untuk audit dan demo.
6. **Publik tanpa login, aman secara default**: akses lewat ID insiden acak + cookie sesi HttpOnly; object storage privat; consent, minimisasi data, auto-hapus 24 jam.
7. **Hemat sumber daya**: mesin pengembangan 4 vCPU / 3,8 GB RAM; render PDF tanpa browser headless, satu worker per bot, satu proses aplikasi + satu worker antrean ringan.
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
│  Postgres (data + antrean job,     agent_runs,            │   │ smtp.send (butuh approval)│         │
│  audit append-only, approval)      steps, tool_calls)     │   │ calendar.schedule        │         │
│        │                                                  │   └───────────┬──────────────┘         │
│        ▼                                                  ▼               ▼                        │
│  Object storage privat (bukti input, PDF draf/final)  SMTP / kalender   RDAP / Web Risk / cache   │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

Komponen runtime:
- **Web/API process** (Next.js `next start`) — melayani UI & route handlers.
- **Queue worker** (proses Node kecil di container yang sama, `src/worker.ts`, dijalankan bersama web via `npm run start:all` atau satu entrypoint) — mengambil job `agent_runs` dengan `SELECT … FOR UPDATE SKIP LOCKED`, menjalankan langkah agen, retry/timeout.
- **Postgres** — sumber kebenaran (aksi manusia, status, persetujuan, audit).
- **Object storage S3-compatible** — berkas bukti & dokumen (privat, terenkripsi, lifecycle 24 jam).

---

## 3. Struktur repo dan modul

```
bela/
├─ package.json  tsconfig.json  next.config.ts  eslint.config.mjs  .env.example
├─ db/
│  ├─ migrations/0001_init.sql       # skema awal Postgres
│  ├─ seed/laporan_demo.sql          # laporan SINTETIS berlabel
│  └─ README.md
├─ .github/workflows/ci.yml          # lint · typecheck · test · build
├─ docs/                             # SPEC, ARCHITECTURE, UX, EXTRACTION-CONTRACT, …
├─ fixtures/                         # 3 kasus sintetis (BELA AI)
├─ spikes/chat-to-json/              # spike screenshot→JSON (BELA AI)
└─ src/
   ├─ app/
   │  ├─ layout.tsx  page.tsx                    # scaffold / landing (UI final milik Frontend)
   │  └─ api/health/route.ts                     # GET /api/health
   │  ui/…                                        # (Sprint 1, milik Frontend)
   ├─ lib/
   │  ├─ incidents/status.ts                     # 4 status + guard transisi + event
   │  ├─ contracts/report.ts                     # tipe ReportDraft v1.0 (docs/EXTRACTION-CONTRACT.md)
   │  ├─ contracts/tools.ts                      # tipe/registry 7 tool
   │  ├─ orchestrator/…                          # run engine, step handlers (Sprint 1)
   │  ├─ tools/…                                 # implementasi 7 tool (Sprint 1)
   │  ├─ db/…                                    # pool pg, query, migrasi (Sprint 1)
   │  └─ storage/…                               # adapter object storage (Sprint 1)
   └─ worker.ts                                  # loop antrean (Sprint 1)
```

Scaffold Sprint 0 sudah menyertakan `status.ts` + unit test, `contracts/report.ts`, `contracts/tools.ts`, route health, skema SQL, CI. Implementasi orkestrator/tool masuk Sprint 1 sesuai pembagian.

---

## 4. Tool layer

### 4.1 Konvensi umum
- Semua tool didefinisikan di registry `src/lib/contracts/tools.ts` → implementasi `src/lib/tools/<tool>/index.ts`.
- Kontrak: `{ name, description, inputSchema, outputSchema, timeoutMs, retries, cacheable, requiresApproval }`.
- **Tidak ada pemanggilan tool dari UI**; hanya orkestrator / route delivery yang terotorisasi.
- Setiap panggilan dicatat di `tool_calls`: `id`, `incident_id`, `run_id`, `step`, `tool`, `input_redacted` (JSONB, tanpa byte/gambar/PII mentah berlebih), `output` (JSONB), `status` (`ok|error|unavailable`), `error_code`, `duration_ms`, `cached`, `created_at`.
- **Mode tool**: env `BELA_TOOL_MODE=live|fixture|auto` (default `auto`: coba live dengan timeout lalu fixture/cache; setiap fallback ditandai `source: "fixture"`). Demo memakai `fixture` agar dapat diulang.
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
- **Fallback jujur:** vision gagal + ada teks OCR → `fallback_deterministic`, semua confidence `<= 0.70` + `warning`; vision gagal tanpa OCR → bukti `extractionMode: "gagal"`, `ok: false`, field `null` + pertanyaan, `extraction.errors`/`warnings` terisi. Tidak ada nilai karangan.
- **Batasan/keamanan:** hanya berkas yang diunggah; maks. 20 gambar/kasus; tidak menyimpan gambar di log; provider dipilih dengan kebijakan tidak melatih model dari input (config env).
- **Timeout:** 30 dtk/gambar; retry 1×.
- **Approval:** tidak perlu (hanya ekstraksi; tidak ada efek keluar).

### 4.3 `rdap.lookup`
- **Input:** `{ domain: string }` (sudah dinormalkan: lowercase, tanpa skema/path).
- **Output:** `{ domain, registeredAt: string|null, ageDays: number|null, registrar: string|null, statuses: string[], source: "rdap", fetchedAt, error?: "unavailable"|"not_found" }`.
- **Proses:** RDAP bootstrap IANA → endpoint TLD, GET `domain/<domain>`; hitung `ageDays` dari `registeredAt` vs waktu Jakarta sekarang.
- **Determinisme:** read-only; cache 24 jam; timeout 5 dtk; retry 1×. Gagal = `unavailable`, **bukan** "tidak ada domain".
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
- **Proses:** query tabel `laporan` di Postgres (demo: seed sintetis berlabel `SINTETIS`; produksi: impor sumber publik/kemitraan dengan atribusi sumber). Pencocokan nomor: digit saja, exact match; tampilan selalu tersamar. Tidak pernah mengembalikan data pribadi pemilik rekening asli di demo.
- **Determinisme:** read-only; timeout 3 dtk. Gagal DB → `unavailable`, bukan "tidak ada laporan".
- **Approval:** tidak perlu.

### 4.6 `pdf.render`
- **Input:** `{ incidentId, docType: "form_iasc"|"surat_bank"|"aduan_cekrekening", templateVersion, dataSnapshot (ReportDraft + route + temuan), watermark: "DRAFT"|"FINAL", approvalId?: string }`.
- **Output:** `{ documentId, docType, version, sha256, pageCount, storageKey, watermark, renderedAt }`.
- **Proses:** template HTML/JSX deterministik → renderer `@react-pdf/renderer` (tanpa Chromium/headless agar hemat RAM) → stream ke object storage privat → hitung SHA-256 isi berkas → simpan baris `documents`.
  - `watermark: "DRAFT"` untuk pratinjau sebelum Setujui: setiap halaman bertanda **"DRAF — BELUM DISETUJUI"**, footer disclaimer.
  - `watermark: "FINAL"` **hanya** boleh dipanggil setelah Gerbang 2 (`approvalId` valid, status `disetujui`, snapshot/fakta sama dengan yang disetujui). Nama berkas: `BELA_{docType}_{incidentShort}_{docSha8}.pdf`.
- **Determinisme:** input sama → isi byte identik (tanggal render dari snapshot/fixed metadata; hindari timestamp acak di dalam PDF agar hash stabil dan cocok dengan persetujuan). Bila renderer tidak bisa deterministik sempurna, hash yang diikat ke persetujuan adalah hash **snapshot kanonik + templateVersion** dan PDF final disimpan sekali (tidak dirender ulang setelah approval).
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
- **Output:** `{ followupId, scheduledFor, channel, status: "scheduled", icsToken? }`.
- **Efek:** menulis `followups`; jadwal pengingat diproses oleh cron/queue worker (mengirim email pengingat ke korban atau menyediakan tautan ICS), tercatat di audit. Tidak mengirim dokumen apa pun.
- **Approval: WAJIB** (mengacu ke persetujuan yang sama).

---

## 5. Basis data (Postgres)

Migrasi awal: `db/migrations/0001_init.sql` (Postgres 15+, `gen_random_uuid()`). Ringkasan tabel:

| Tabel | Isi utama |
|---|---|
| `incidents` | `id uuid pk`, `status text check in (menunggu, memeriksa, disetujui, terkirim)`, `session_hash`, `consent_at`, `created_at`, `updated_at`, `expires_at` (created_at + 24 jam), `last_error jsonb`, `route_plan jsonb` |
| `evidence` | `id`, `incident_id fk`, `kind`, `file_name`, `mime_type`, `size_bytes`, `sha256`, `storage_key`, `uploaded_at` |
| `facts` | field terekstrak per insiden (kontrak `ReportDraft` v1.0): `id`, `incident_id`, `path` (mis. `incident.lossAmount`, `incident.bankTargets[0].accountNumber`), `value jsonb`, `raw text`, `confidence numeric(4,3) check 0..1`, `source` check (`screenshot_chat|bukti_transfer|mutasi|user_input`, nullable saat `value` null), `evidence_id`, `evidence_ids text[]`, `verification` check (`belum_ada|belum_diverifikasi|terkonfirmasi|dikoreksi|konflik`), `warning text`, `note text`, `options jsonb` (hanya saat konflik), `corrected_by`, `corrected_at` |
| `open_questions` | `id`, `incident_id`, `field`, `question`, `reason`, `status` (`open|answered|skipped`), `answer_value jsonb`, `asked_at`, `answered_at` |
| `agent_runs` | `id`, `incident_id`, `status` (`queued|running|waiting_user|done|failed`), `current_step`, `started_at`, `finished_at`, `error jsonb` |
| `agent_steps` | `id`, `run_id`, `step_no` (1..6), `name`, `status`, `summary`, `started_at`, `finished_at` |
| `tool_calls` | `id`, `incident_id`, `run_id`, `step_no`, `tool`, `input_redacted jsonb`, `output jsonb`, `status`, `error_code`, `duration_ms`, `cached`, `created_at` |
| `tool_cache` | `key pk`, `tool`, `payload jsonb`, `expires_at` |
| `documents` | `id`, `incident_id`, `doc_type` (`form_iasc|surat_bank|aduan_cekrekening`), `version int`, `watermark` (`DRAFT|FINAL`), `sha256`, `storage_key`, `template_version`, `snapshot_hash`, `page_count`, `rendered_at`, `approval_id` |
| `approvals` | `id`, `incident_id`, `gate` (`1|2`), `actor_session`, `document_hashes text[]`, `facts_snapshot_hash`, `created_at`, `revoked_at`, `revoke_reason` |
| `deliveries` | `id`, `incident_id`, `approval_id`, `channel` (`smtp_bank`), `to_addresses text[]`, `subject`, `document_ids uuid[]`, `idempotency_key`, `status` (`sent|failed`), `message_id`, `error`, `attempt`, `sent_at` |
| `followups` | `id`, `incident_id`, `approval_id`, `title`, `scheduled_for timestamptz`, `channel`, `status` (`scheduled|sent|cancelled`), `created_at` |
| `audit_events` | append-only: `id bigserial`, `incident_id`, `actor_type` (`human|agent|tool|system`), `actor_ref`, `event_type`, `payload jsonb`, `created_at`; index `(incident_id, created_at)` |
| `laporan` | basis data rujukan demo (SINTETIS): `id`, `kind` (`account|phone`), `bank`, `account_number` (digit), `phone`, `report_count`, `last_reported_at`, `categories text[]`, `source` (`synthetic_demo_db`), `note` |

**Aturan:**
- Status & transisi ditegakkan di kode domain *dan* CHECK constraint di DB; trigger/audit minimal di kode.
- `approvals` Gerbang 2 yang aktif = `revoked_at IS NULL` terbaru; menambah `approvals` baru (koreksi) mencabut yang lama dalam transaksi yang sama.
- Retensi: job periodik menghapus insiden dengan `expires_at < now()` → hapus object storage (bukti + dokumen), cascade baris terkait; `audit_events` ikut terhapus per insiden (usul backend, §15 SPEC) atau dianonimkan.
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
| `GET /api/health` | health check publik | 200 `{status:"ok", service:"bela", version, time}` |
| `POST /api/incidents` | buat insiden + consent | → `menunggu`; set cookie sesi HttpOnly; mengembalikan `id` |
| `GET /api/incidents/:id` | state lengkap untuk UI (status, bukti, fakta, pertanyaan, dokumen, temuan, audit ringkas) | hanya pemilik sesi |
| `DELETE /api/incidents/:id` | hapus seketika (bukti + dokumen + data) | hanya pemilik sesi |
| `POST /api/incidents/:id/evidence` | unggah multipart (gambar/PDF); validasi tipe/ukuran/batas 20 | tidak di `terkirim` |
| `POST /api/incidents/:id/run` | mulai/lanjutkan agen (idempoten per run) | `menunggu`/`memeriksa` |
| `POST /api/incidents/:id/answers` | jawab `open_questions` | `menunggu` → `memeriksa` bila lengkap |
| `PATCH /api/incidents/:id/facts/:factId` | Gerbang 1 koreksi field | mencatat audit & render ulang; bila `disetujui` → `approval.revoked` → `menunggu` (wajib Setujui ulang) |
| `POST /api/incidents/:id/documents/render` | rakit/render ulang draf (DRAFT) | `menunggu` (review) / `memeriksa` |
| `GET /api/incidents/:id/documents/:docId/download` | unduh: DRAFT sebelum Setujui (ber-watermark), FINAL hanya dengan persetujuan aktif & hash cocok | 403 sebelum approval untuk FINAL |
| `POST /api/incidents/:id/approve` | **Gerbang 2 — Setujui**: event `gate2.approved`, cap persetujuan + render FINAL | `menunggu` → `disetujui`, tanpa blocker |
| `POST /api/incidents/:id/revoke` | batalkan persetujuan (`approval.revoked`) | `disetujui` → `menunggu` |
| `POST /api/incidents/:id/deliver` | kirim email bank (`smtp.send`) + `calendar.schedule` opsional | `disetujui` + approval valid; sukses → `terkirim` |
| `GET /api/incidents/:id/audit` | ekspor jejak audit insiden | hanya pemilik sesi |
| `GET /api/incidents/:id/documents/:docId/summary` | ringkasan 3 poin + teks salin WhatsApp | semua status (isi publik terbatas) |

Rate limit: per IP + per sesi pada create/upload/deliver (mis. 10 create/jam/IP, 60 upload/jam/sesi); body limit unggahan 10 MB/berkas. Semua route memvalidasi input dengan zod.

---

## 8. Jejak audit

Sumber: `audit_events` (append-only, per insiden) + `agent_runs`, `agent_steps`, `tool_calls`, `approvals`, `deliveries`, `followups` untuk detail operasional.

Yang dicatat:
- **Agen:** mulai/selesai per langkah, ringkasan output, error; pertanyaan ask-back & jawaban; panggilan tool (nama, input teredaksi, output, status, durasi, cached/fixture).
- **Manusia:** consent, koreksi fakta (nilai lama → baru, field, sesi anonim), jawaban pertanyaan, pilihan dokumen, **Setujui** (hash dokumen + snapshot fakta), batal persetujuan, permintaan kirim, hapus insiden.
- **Sistem:** transisi status (dari→ke, event, aktor), penolakan transisi ilegal, penolakan `smtp.send` tanpa approval, render dokumen, retensi/hapus.

Aturan:
- Append-only (tidak ada UPDATE/DELETE aplikasi; penghapusan hanya lewat job retensi/hapus sekarang per insiden).
- Tidak menyimpan gambar, byte berkas, email/nama lengkap yang tidak perlu di `audit_events`; payload sensitif diredaksi/ID-referenced.
- Tiap baris: `id`, `incident_id`, `actor_type`, `actor_ref`, `event_type`, `payload`, `created_at`.
- Diekspor lewat `GET /api/incidents/:id/audit` untuk demo/juri: urutan waktu yang bisa ditelusuri (bukti → ekstraksi → tool → gerbang → kirim).

---

## 9. Privasi dan keamanan

- **Sesi anonim tanpa login:** saat `POST /api/incidents`, server membuat `incidentId` (UUIDv4/ULID 128-bit) + token sesi acak 256-bit; token disimpan hash-nya (`session_hash`) dan dikirim sebagai cookie `HttpOnly; Secure; SameSite=Lax; Path=/`. Akses insiden wajib cocok sesi. Tidak ada PII di URL; tautan tidak dapat ditebak; tidak ada endpoint daftar insiden.
- **Object storage privat:** bucket tidak publik; akses hanya via signed URL berumur pendek (≤ 5 menit) yang diterbitkan route setelah cek sesi; kunci objek: `incidents/{id}/evidence/{evidenceId}` dan `incidents/{id}/documents/{docId}-{watermark}.pdf`; enkripsi at-rest (SSE) dari provider.
- **Unggah aman:** cek magic bytes, MIME whitelist, ukuran maks 10 MB/berkas & 20 gambar/kasus, nama berkas disanitasi, tanpa eksekusi; PDF/gambar diproses di memori terbatas.
- **Data minimization & consent:** hanya field yang perlu masuk berkas; KTP diblur di layar review (frontend) dan tidak pernah ikut ke dokumen/PDF/lampiran tanpa kebutuhan; checkbox consent sebelum unggah.
- **Retensi 24 jam:** `expires_at = created_at + interval '24 hours'`; job pembersih menghapus object storage + baris terkait; tombol Hapus sekarang menjalankan hal yang sama seketika. Lifecycle rule bucket juga 1 hari sebagai jaring kedua.
- **Rahasia:** semua kunci di env (`.env.example` hanya nama variabel + placeholder); tidak ada secret di repo/CI/log; log server tidak memuat isi bukti atau PII.
- **Anti-penyalahgunaan:** rate limit, batas ukuran, verifikasi owner sesi di setiap route, `smtp.send` hanya ke alamat demo/terkonfigurasi saat mode sandbox, tidak ada auto-submit.
- **Integritas persetujuan:** hash dokumen + snapshot fakta disimpan di `approvals`; `smtp.send`/unduhan final memverifikasi ulang hash berkas aktual.
- **Tool eksternal:** hanya data yang diperlukan dikirim (domain/URL ke RDAP/Web Risk; gambar ke provider vision dengan kebijakan tanpa pelatihan); mode fixture tersedia agar demo tidak bergantung internet.

---

## 10. Rencana deployment publik tanpa login

**Target:** URL publik HTTPS yang bisa dibuka siapa saja tanpa akun, hidup sampai **19 Jan 2027**; deploy otomatis dari `main`; reset/bersih-bersih data otomatis tiap 24 jam.

**Bentuk deploy (rekomendasi):** satu container aplikasi (Next.js standalone + proses worker antrean di entrypoint yang sama) + Postgres terkelola + object storage S3-compatible.

| Komponen | Pilihan utama | Alternatif cadangan |
|---|---|---|
| Aplikasi | **Fly.io** (region `sin`/`sgp`), 1 mesin `shared-cpu-1x` 1 GB, auto-stop off untuk demo, health check `/api/health` | VPS kecil (mis. 1 vCPU/1 GB) + Docker Compose + Caddy (TLS otomatis) |
| Postgres | **Neon** free tier (region Singapore) atau Fly Postgres | Postgres di VPS yang sama (Compose) |
| Object storage | **Cloudflare R2** (S3 API, private bucket, lifecycle 1 hari) | MinIO di VPS / Supabase Storage privat |
| SMTP (mode sandbox) | kredensial SMTP demo (mis. Resend/Mailtrap/akun demo) hanya ke alamat demo | outbox lokal (tidak mengirim keluar) saat demo offline |
| CI/CD | GitHub Actions CI (lint/typecheck/test/build) + deploy job/steps ke Fly via token di secrets | deploy manual `fly deploy` dari mesin tim; CI tetap wajib hijau |

**Langkah rilis:**
1. `Dockerfile` multi-stage (deps → build → runner `node:server.js` standalone, non-root), `fly.toml` (health check, `min_machines_running=1`, env non-rahasia).
2. Secrets diatur di platform (bukan repo): `DATABASE_URL`, `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`, `SMTP_HOST/PORT/USER/PASS`, `MAIL_FROM`, `BELA_DEMO_RECIPIENT`, `WEBRISK_API_KEY`, `VISION_API_KEY`, `SESSION_SECRET`, `BELA_TOOL_MODE`, `BELA_DELIVERY_MODE`.
3. Migrasi DB dijalankan saat rilis (`npm run db:migrate` idempoten) + seed `laporan_demo.sql`.
4. Deploy dari `main` setelah CI hijau; smoke test publik: `GET /api/health` 200, buat insiden dengan fixture, 3 dokumen terender, tombol Setujui, mode sandbox.
5. Cron/job di worker: pembersih retensi 24 jam (interval 15 menit), pemroses `agent_runs`, pengingat follow-up.
6. Operasi sampai 19 Jan 2027: uptime monitor eksternal (cek `/api/health` tiap 5 menit, alert ke tim), log tanpa PII, kuota/rate limit, banner "demo — data sintetis/otomatis dihapus 24 jam", mode fixture bila API eksternal down. Anggaran: $0–10/bulan; jadwalkan review biaya/uptime tiap gate.

**Alternatif tanpa layanan terkelola (cadangan):** satu VPS + Docker Compose (`app`, `postgres`, `minio`, `caddy`) — semua di satu mesin; tetap URL HTTPS publik, tanpa login, retensi sama. Dipilih bila layanan terkelola bermasalah atau tim butuh kontrol penuh saat demo.

**Variabel lingkungan (`.env.example`, tanpa nilai rahasia):** `DATABASE_URL`, `STORAGE_*`, `SESSION_SECRET`, `BELA_TOOL_MODE`, `BELA_DELIVERY_MODE`, `SMTP_*`, `MAIL_FROM`, `BELA_DEMO_RECIPIENT`, `VISION_API_KEY`, `WEBRISK_API_KEY`, `APP_BASE_URL`, `NEXT_PUBLIC_APP_NAME`.

---

## 11. Risiko teknis dan mitigasi

| Risiko | Mitigasi |
|---|---|
| API eksternal (RDAP/Web Risk/vision) gagal saat demo | Mode `fixture`/cache + timeout + fallback parser; label sumber; 3 skenario fixture lokal; video cadangan |
| LLM salah baca screenshot | Confidence per field, parser deterministik untuk nominal/rekening/tanggal, konflik ditandai, Gerbang 1 wajib |
| Dokumen keluar tanpa persetujuan | Guard state machine + cek approval di `smtp.send`/unduh final + hash cocok + test (0 dokumen tanpa Setujui) |
| Persetujuan basi setelah koreksi | Persetujuan terikat hash snapshot; edit → `approval.revoked` → `menunggu` (review) |
| Data pribadi bocor | Storage privat, signed URL pendek, tanpa login tapi ID acak, auto-hapus 24 jam, KTP diblur, log tanpa PII, data demo sintetis |
| RAM 3,8 GB / build & PDF berat | Next.js ringan, tanpa browser headless, `NODE_OPTIONS` dibatasi, 1 worker aktif per bot, rate limit & batas unggahan |
| Race condition dua permintaan kirim | Idempotency key + transaksi DB (`SELECT … FOR UPDATE`) pada insiden & approval |
| Tool terlalu lambat | Timeout ketat, paralel sebatas jumlah tool per langkah, cache |
| Kuota biaya model membengkak | Hanya berkas yang diunggah, maks 20 gambar/kasus, cache per hash, prompt pendek, fallback parser tanpa LLM |
| Deployment mati sebelum 19 Jan | Uptime monitor, domain/URL tetap, deployment sederhana satu container, CI hijau, cadangan VPS/Compose |

---

## 12. Rencana Sprint 1 (pemetaan singkat)

- Migrasi & seed siap (`db/`), koneksi `pg`, adapter object storage.
- Implementasi 7 tool + mode fixture; registry tervalidasi zod.
- Orkestrator 6 langkah + worker antrean + API route §7 + UI integration (Frontend).
- Test unit status machine, guard approval (`smtp.send` tanpa approval ditolak), tool fixture, alur end-to-end fixture, 10 latihan alur inti (bersama QA).
- Deploy publik tanpa login + smoke test + uptime monitor (G2 · 28 Des).

---

## 13. Keputusan yang perlu dikonfirmasi di G1

1. Kontrak `ReportDraft` v1.0 sudah terbit di [`EXTRACTION-CONTRACT.md`](EXTRACTION-CONTRACT.md); `src/lib/contracts/report.ts` dan `facts.path` mengikuti kontrak tersebut. Perlu konfirmasi final di G1 hanya untuk pemetaan label verifikasi UI (`UX-FLOW.md`) ke status kontrak.
2. Platform deployment final (Fly.io + Neon/R2 vs VPS Compose) dan siapa memegang akun/secrets (tidak masuk repo).
3. Apakah `smtp.send` demo mengirim ke inbox demo tim (sandbox) atau hanya outbox lokal.
4. Bentuk retensi audit: ikut hapus dengan insiden (usul backend) vs anonimisasi metadata.
5. Daftar field wajib final untuk memblokir Gerbang 2 (usul §6 SPEC).
