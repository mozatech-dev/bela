/**
 * BELA — repository Postgres (pg Pool) untuk produksi/demo dengan DB.
 *
 * Build-safe: modul ini TIDAK membuat koneksi saat import; Pool dibuat malas
 * pada pemanggilan method pertama. Agregat insiden disimpan lengkap di
 * `incidents.state` (jsonb) dan dicerminkan best-effort ke tabel ternormalisasi
 * di dalam satu transaksi.
 */

import { createHash } from "node:crypto";
import { Pool, type PoolClient } from "pg";

import type { IncidentRecord } from "../domain/types";
import type { LaporanSearchMatch } from "../contracts/tools";
import {
  matchLaporanRows,
  type BelaRepository,
  type LaporanSeedRow,
  type OutboxMessage,
} from "./repository";

export interface PostgresRepositoryOptions {
  connectionString: string;
  /** Pool injectable untuk test (tanpa koneksi nyata). */
  pool?: Pool;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Mapping id domain (mis. "ev_01") ke UUID deterministik untuk kolom uuid. */
export function toPgUuid(id: string): string {
  if (UUID_RE.test(id)) return id.toLowerCase();
  const hex = createHash("md5").update(id).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

/**
 * ID turunan yang hanya unik di dalam satu insiden (mis. `ev_01`, `q_01`)
 * harus di-scope ke id insiden sebelum dipetakan ke kolom uuid global;
 * tanpa ini baris mirror antar-insiden saling menimpa dan memicu pelanggaran
 * UNIQUE (incident_id, sha256) / PRIMARY KEY.
 */
function scopedUuid(incidentId: string, kind: string, id: string): string {
  return toPgUuid(`${incidentId}:${kind}:${id}`);
}

function toIso(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  return String(value);
}

function json(value: unknown): string {
  return JSON.stringify(value ?? null);
}

function rowToOutbox(row: Record<string, unknown>): OutboxMessage {
  const attachmentsRaw = row.attachments;
  const attachments = Array.isArray(attachmentsRaw)
    ? (attachmentsRaw as unknown[]).map((x) => String(x))
    : [];
  return {
    id: String(row.id),
    incidentId: row.incident_id ? String(row.incident_id) : "",
    approvalId: row.approval_id ? String(row.approval_id) : "",
    to: Array.isArray(row.to_addresses)
      ? (row.to_addresses as unknown[]).map((x) => String(x))
      : [],
    subject: (row.subject as string | null) ?? "",
    bodyText: (row.body_text as string | null) ?? "",
    attachments,
    messageId: (row.message_id as string | null) ?? "",
    createdAt: toIso(row.created_at) ?? new Date(0).toISOString(),
  };
}

function reportFieldEntries(rec: IncidentRecord): Array<[string, unknown]> {
  const r = rec.reportDraft;
  return [
    ["victim.name", r.victim.name],
    ["victim.phone", r.victim.phone],
    ["victim.email", r.victim.email],
    ["counterparty.sellerName", r.counterparty.sellerName],
    ["counterparty.platform", r.counterparty.platform],
    ["incident.occurredAt", r.incident.occurredAt],
    ["incident.channel", r.incident.channel],
    ["incident.modus", r.incident.modus],
    ["incident.lossAmount", r.incident.lossAmount],
    ["incident.paymentMethod", r.incident.paymentMethod],
    ["incident.referenceNumber", r.incident.referenceNumber],
    ["incident.bankTargets", r.incident.bankTargets],
  ];
}

export class PostgresRepository implements BelaRepository {
  private readonly connectionString: string;
  private pool: Pool | null;
  private incidentLocks = new Map<string, Promise<void>>();
  private activeLockSlots = 0;
  private lockSlotWaiters: Array<() => void> = [];

  constructor(options: PostgresRepositoryOptions) {
    this.connectionString = options.connectionString;
    this.pool = options.pool ?? null;
  }

  private getPool(): Pool {
    if (!this.pool) {
      if (!this.connectionString) {
        throw new Error("DATABASE_URL belum diatur untuk repository Postgres.");
      }
      this.pool = new Pool({ connectionString: this.connectionString, max: 5 });
    }
    return this.pool;
  }

  private incidentColumnValues(rec: IncidentRecord): unknown[] {
    const draft = rec.reportDraft;
    return [
      toPgUuid(rec.id),
      rec.caseId,
      rec.status,
      rec.sessionHash,
      rec.consentAt,
      draft.counterparty.sellerName.value ?? null,
      draft.incident.channel.value ?? null,
      draft.incident.modus.value ?? null,
      draft.incident.occurredAt.value ?? null,
      draft.incident.lossAmount.value ?? null,
      json(rec.routePlan),
      rec.lastError ? json(rec.lastError) : null,
      rec.expiresAt,
      rec.createdAt,
      rec.updatedAt,
      json(rec),
      rec.subStatus,
      rec.timer.startedAt,
      rec.timer.stoppedAt,
    ];
  }

  private static readonly INCIDENT_COLUMNS =
    "id, case_id, status, session_hash, consent_at, title, channel, modus, occurred_at, loss_amount, route_plan, last_error, expires_at, created_at, updated_at, state, sub_status, timer_started_at, timer_stopped_at";

  /**
   * Batasi koneksi yang memegang advisory lock agar tidak menghabiskan pool
   * utama (max 5) saat query di dalam fn membutuhkan koneksi lain. Slot
   * dilepas setelah unlock; penunggu lain antre tanpa memegang koneksi.
   */
  private async acquireLockSlot(): Promise<void> {
    if (this.activeLockSlots < 2) {
      this.activeLockSlots += 1;
      return;
    }
    await new Promise<void>((resolve) => {
      this.lockSlotWaiters.push(resolve);
    });
  }

  private releaseLockSlot(): void {
    const next = this.lockSlotWaiters.shift();
    if (next) {
      next();
    } else {
      this.activeLockSlots = Math.max(0, this.activeLockSlots - 1);
    }
  }

  async withIncidentLock<T>(
    incidentId: string,
    fn: () => Promise<T>,
  ): Promise<T> {
    // Serialisasi in-process dulu agar tidak menghabiskan koneksi pool untuk
    // penunggu pada insiden yang sama; advisory lock menjaga antar-proses.
    const prev = this.incidentLocks.get(incidentId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = prev.then(
      () => gate,
      () => gate,
    );
    this.incidentLocks.set(incidentId, tail);
    await prev.catch(() => undefined);
    await this.acquireLockSlot();
    let client: PoolClient | null = null;
    let locked = false;
    try {
      const pool = this.getPool();
      client = await pool.connect();
      await client.query(
        "SELECT pg_advisory_lock(hashtext($1), hashtext($2))",
        ["bela-incident", incidentId],
      );
      locked = true;
      return await fn();
    } finally {
      if (client && locked) {
        await client
          .query("SELECT pg_advisory_unlock(hashtext($1), hashtext($2))", [
            "bela-incident",
            incidentId,
          ])
          .catch(() => undefined);
      }
      client?.release();
      this.releaseLockSlot();
      release();
      if (this.incidentLocks.get(incidentId) === tail) {
        this.incidentLocks.delete(incidentId);
      }
    }
  }

  async ping(): Promise<void> {
    await this.getPool().query("SELECT 1");
  }

  async createIncident(rec: IncidentRecord): Promise<void> {
    const pool = this.getPool();
    const values = this.incidentColumnValues(rec);
    const placeholders = values
      .map((_, i) => {
        const n = i + 1;
        if (i === 0) return `$${n}::uuid`;
        if (i === 4 || i === 8 || i === 12 || i === 13 || i === 14 || i === 17 || i === 18)
          return `$${n}::timestamptz`;
        if (i === 9) return `$${n}::numeric`;
        if (i === 10 || i === 11 || i === 15) return `$${n}::jsonb`;
        return `$${n}`;
      })
      .join(", ");
    await pool.query(
      `INSERT INTO incidents (${PostgresRepository.INCIDENT_COLUMNS}) VALUES (${placeholders})`,
      values,
    );
  }

  async getIncident(id: string): Promise<IncidentRecord | null> {
    const pool = this.getPool();
    const res = await pool.query(
      "SELECT state FROM incidents WHERE id = $1::uuid OR case_id = $2 LIMIT 1",
      [toPgUuid(id), id],
    );
    const row = res.rows[0] as { state?: unknown } | undefined;
    if (!row || !row.state || typeof row.state !== "object") return null;
    const state = row.state as Partial<IncidentRecord>;
    if (!state.id || !state.reportDraft) return null;
    return state as IncidentRecord;
  }

  async saveIncident(rec: IncidentRecord): Promise<void> {
    const pool = this.getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const values = this.incidentColumnValues(rec);
      const columns = PostgresRepository.INCIDENT_COLUMNS.split(", ");
      const castFor = (i: number): string => {
        if (i === 0) return "::uuid";
        if (i === 4 || i === 8 || i === 12 || i === 13 || i === 14 || i === 17 || i === 18)
          return "::timestamptz";
        if (i === 9) return "::numeric";
        if (i === 10 || i === 11 || i === 15) return "::jsonb";
        return "";
      };
      // L04-03: UPDATE-only; baris yang sudah dihapus/dipurge tidak boleh
      // dihidupkan kembali oleh state basi.
      const updateSet = columns
        .map((c, i) => (i === 0 ? null : `${c} = $${i + 1}${castFor(i)}`))
        .filter((x): x is string => x !== null)
        .join(", ");
      const updated = await client.query(
        `UPDATE incidents SET ${updateSet} WHERE id = $1::uuid`,
        values,
      );
      if ((updated.rowCount ?? 0) === 0) {
        throw new Error(
          `Insiden ${rec.id} tidak ditemukan; save ditolak (update-only).`,
        );
      }
      await this.writeNormalized(client, rec);
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  private async writeNormalized(
    client: PoolClient,
    rec: IncidentRecord,
  ): Promise<void> {
    const incidentUuid = toPgUuid(rec.id);
    const nonKtp = rec.evidences.filter((e) => e.kind !== "ktp");
    const evidenceIds = new Set(nonKtp.map((e) => e.id));

    // Evidence: sinkronkan baris aktif (hapus yang sudah dihapus pengguna),
    // lalu upsert; tidak ada error mirror yang ditelan diam-diam.
    if (nonKtp.length === 0) {
      await client.query("DELETE FROM evidence WHERE incident_id = $1::uuid", [
        incidentUuid,
      ]);
    } else {
      await client.query(
        "DELETE FROM evidence WHERE incident_id = $1::uuid AND NOT (id = ANY($2::uuid[]))",
        [incidentUuid, nonKtp.map((e) => scopedUuid(rec.id, "evidence", e.id))],
      );
    }
    for (const ev of nonKtp) {
      await client.query(
        `INSERT INTO evidence (id, incident_id, kind, file_name, mime_type, size_bytes, sha256, storage_key, uploaded_at, metadata)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6::bigint, $7, $8, $9::timestamptz, $10::jsonb)
         ON CONFLICT (id) DO UPDATE SET
           kind = EXCLUDED.kind,
           file_name = EXCLUDED.file_name,
           mime_type = EXCLUDED.mime_type,
           size_bytes = EXCLUDED.size_bytes,
           sha256 = EXCLUDED.sha256,
           storage_key = EXCLUDED.storage_key,
           uploaded_at = EXCLUDED.uploaded_at,
           metadata = EXCLUDED.metadata`,
        [
          scopedUuid(rec.id, "evidence", ev.id),
          incidentUuid,
          ev.kind,
          ev.fileName || `${ev.id}.bin`,
          ev.mimeType || null,
          ev.sizeBytes,
          ev.sha256,
          ev.storageKey,
          ev.uploadedAt,
          json({
            recordId: ev.id,
            extractionMode: ev.extractionMode ?? null,
            ok: ev.ok ?? null,
            lineCount: ev.lineCount ?? null,
            diblur: ev.diblur,
            statusUnggah: ev.statusUnggah,
            error: ev.error ?? null,
          }),
        ],
      );
    }

    // Approvals: append-only; satu-satunya mutasi adalah pencabutan.
    for (const appr of rec.approvals) {
      await client.query(
        `INSERT INTO approvals (id, incident_id, gate, actor_session, document_hashes, facts_snapshot_hash, created_at, revoked_at, revoke_reason)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5::text[], $6, $7::timestamptz, $8::timestamptz, $9)
         ON CONFLICT (id) DO UPDATE SET
           revoked_at = COALESCE(EXCLUDED.revoked_at, approvals.revoked_at),
           revoke_reason = COALESCE(EXCLUDED.revoke_reason, approvals.revoke_reason)`,
        [
          toPgUuid(appr.id),
          incidentUuid,
          appr.gate,
          appr.actorSession,
          appr.documentHashes.map((h) => JSON.stringify(h)),
          appr.factsSnapshotHash,
          appr.createdAt,
          appr.revokedAt ?? null,
          appr.revokeReason ?? null,
        ],
      );
    }

    // Facts & pertanyaan adalah mirror state saat ini (bukan log append-only).
    await client.query("DELETE FROM facts WHERE incident_id = $1::uuid", [
      incidentUuid,
    ]);
    for (const [path, fieldRaw] of reportFieldEntries(rec)) {
      const field = fieldRaw as {
        value?: unknown;
        raw?: string | null;
        confidence?: number;
        source?: string | null;
        evidenceId?: string | null;
        evidenceIds?: string[];
        verification?: string;
        warning?: string | null;
        note?: string | null;
        options?: unknown;
      };
      await client.query(
        `INSERT INTO facts (incident_id, path, value, raw, confidence, source, evidence_id, evidence_ids, verification, warning, note, options)
         VALUES ($1::uuid, $2, $3::jsonb, $4, $5::numeric, $6, $7::uuid, $8::text[], $9, $10, $11, $12::jsonb)`,
        [
          incidentUuid,
          path,
          field.value === undefined || field.value === null
            ? null
            : json(field.value),
          field.raw ?? null,
          typeof field.confidence === "number" ? field.confidence : 0,
          field.source ?? null,
          field.evidenceId && evidenceIds.has(field.evidenceId)
            ? scopedUuid(rec.id, "evidence", field.evidenceId)
            : null,
          field.evidenceIds ?? [],
          field.verification ?? "belum_ada",
          field.warning ?? null,
          field.note ?? null,
          field.options === undefined ? null : json(field.options),
        ],
      );
    }

    await client.query(
      "DELETE FROM open_questions WHERE incident_id = $1::uuid",
      [incidentUuid],
    );
    for (const q of rec.questions) {
      const status =
        q.status === "dijawab"
          ? "answered"
          : q.status === "dilewati"
            ? "skipped"
            : "open";
      await client.query(
        `INSERT INTO open_questions (id, incident_id, field, question, reason, status, answer_value, asked_at, answered_at)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7::jsonb, $8::timestamptz, $9::timestamptz)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           answer_value = EXCLUDED.answer_value,
           answered_at = EXCLUDED.answered_at`,
        [
          scopedUuid(rec.id, "question", q.id),
          incidentUuid,
          q.field,
          q.question,
          q.reason,
          status,
          q.jawaban === null ? null : json(q.jawaban),
          rec.createdAt,
          q.dijawabPada,
        ],
      );
    }

    for (const run of rec.runs) {
      await client.query(
        `INSERT INTO agent_runs (id, incident_id, status, current_step, started_at, finished_at, error, created_at)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5::timestamptz, $6::timestamptz, $7::jsonb, $8::timestamptz)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           current_step = EXCLUDED.current_step,
           started_at = EXCLUDED.started_at,
           finished_at = EXCLUDED.finished_at,
           error = EXCLUDED.error`,
        [
          toPgUuid(run.id),
          incidentUuid,
          run.status,
          run.currentStep ?? null,
          run.startedAt ?? null,
          run.finishedAt ?? null,
          run.error ? json(run.error) : null,
          run.createdAt,
        ],
      );
    }

    for (const step of rec.steps) {
      await client.query(
        `INSERT INTO agent_steps (id, run_id, incident_id, step_no, name, status, summary, input, output, started_at, finished_at)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7, $8::jsonb, $9::jsonb, $10::timestamptz, $11::timestamptz)
         ON CONFLICT (id) DO UPDATE SET
           status = EXCLUDED.status,
           summary = EXCLUDED.summary,
           input = EXCLUDED.input,
           output = EXCLUDED.output,
           started_at = EXCLUDED.started_at,
           finished_at = EXCLUDED.finished_at`,
        [
          toPgUuid(step.id),
          toPgUuid(step.runId),
          incidentUuid,
          step.stepNo,
          step.name,
          step.status,
          step.summary ?? null,
          step.input === undefined ? null : json(step.input),
          step.output === undefined ? null : json(step.output),
          step.startedAt ?? null,
          step.finishedAt ?? null,
        ],
      );
    }

    for (const tc of rec.toolCalls) {
      await client.query(
        `INSERT INTO tool_calls (id, incident_id, run_id, step_no, tool, input_redacted, output, status, error_code, duration_ms, cached, created_at)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6::jsonb, $7::jsonb, $8, $9, $10, $11, $12::timestamptz)
         ON CONFLICT (id) DO UPDATE SET
           input_redacted = EXCLUDED.input_redacted,
           output = EXCLUDED.output,
           status = EXCLUDED.status,
           error_code = EXCLUDED.error_code,
           duration_ms = EXCLUDED.duration_ms,
           cached = EXCLUDED.cached`,
        [
          toPgUuid(tc.id),
          incidentUuid,
          tc.runId ? toPgUuid(tc.runId) : null,
          tc.stepNo ?? null,
          tc.tool,
          json(tc.inputRedacted),
          tc.output === undefined ? null : json(tc.output),
          tc.status,
          tc.errorCode ?? null,
          tc.durationMs ?? null,
          tc.cached,
          tc.createdAt,
        ],
      );
    }

    // Documents: append/upsert per id; status usang disimpan, baris lama tidak
    // dihapus, dan UNIQUE lama sudah dilepas di migrasi 0004.
    for (const doc of rec.documents) {
      await client.query(
        `INSERT INTO documents (id, incident_id, doc_type, version, watermark, file_name, sha256, storage_key, template_version, snapshot_hash, page_count, rendered_at, approval_id, status, created_at, updated_at)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::timestamptz, $13::uuid, $14, $12::timestamptz, $12::timestamptz)
         ON CONFLICT (id) DO UPDATE SET
           sha256 = EXCLUDED.sha256,
           storage_key = EXCLUDED.storage_key,
           template_version = EXCLUDED.template_version,
           snapshot_hash = EXCLUDED.snapshot_hash,
           page_count = EXCLUDED.page_count,
           rendered_at = EXCLUDED.rendered_at,
           approval_id = EXCLUDED.approval_id,
           status = EXCLUDED.status,
           updated_at = EXCLUDED.updated_at`,
        [
          toPgUuid(doc.id),
          incidentUuid,
          doc.docType,
          doc.version,
          doc.watermark,
          `${doc.id}.pdf`,
          doc.sha256,
          doc.storageKey,
          doc.templateVersion,
          doc.snapshotHash,
          doc.pageCount,
          doc.renderedAt,
          doc.approvalId ? toPgUuid(doc.approvalId) : null,
          doc.status,
        ],
      );
    }

    // Deliveries: append-only per id (percobaan gagal & sukses boleh punya
    // idempotency_key sama setelah unique global dilepas di migrasi 0004).
    for (const d of rec.deliveries) {
      await client.query(
        `INSERT INTO deliveries (id, incident_id, approval_id, tool_call_id, channel, to_addresses, subject, document_ids, idempotency_key, status, message_id, error, attempt, sent_at, created_at)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4::uuid, $5, $6::text[], $7, $8::uuid[], $9, $10, $11, $12, $13, $14::timestamptz, $15::timestamptz)
         ON CONFLICT (id) DO UPDATE SET
           tool_call_id = COALESCE(EXCLUDED.tool_call_id, deliveries.tool_call_id),
           status = EXCLUDED.status,
           message_id = EXCLUDED.message_id,
           error = EXCLUDED.error,
           attempt = EXCLUDED.attempt,
           sent_at = EXCLUDED.sent_at`,
        [
          toPgUuid(d.id),
          incidentUuid,
          toPgUuid(d.approvalId),
          d.toolCallId ? toPgUuid(d.toolCallId) : null,
          d.channel,
          d.toAddresses,
          d.subject,
          d.documentIds.map(toPgUuid),
          d.idempotencyKey,
          d.status,
          d.messageId ?? null,
          d.error ?? null,
          d.attempt,
          d.sentAt ?? null,
          rec.createdAt,
        ],
      );
    }

    for (const f of rec.followups) {
      await client.query(
        `INSERT INTO followups (id, incident_id, approval_id, title, scheduled_for, channel, status, note, created_at, ics_storage_key)
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5::timestamptz, $6, $7, $8, $9::timestamptz, $10)
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title,
           scheduled_for = EXCLUDED.scheduled_for,
           channel = EXCLUDED.channel,
           status = EXCLUDED.status,
           note = EXCLUDED.note,
           ics_storage_key = EXCLUDED.ics_storage_key`,
        [
          toPgUuid(f.id),
          incidentUuid,
          toPgUuid(f.approvalId),
          f.title,
          f.scheduledFor,
          f.channel,
          f.status,
          f.note ?? null,
          f.createdAt,
          f.icsStorageKey ?? null,
        ],
      );
    }

    // Audit append-only: event_id unik per insiden; event yang sudah ada tidak
    // ditulis ulang/diduplikasi.
    for (const ev of rec.auditEvents) {
      await client.query(
        `INSERT INTO audit_events (incident_id, event_id, actor_type, actor_ref, event_type, payload, created_at)
         VALUES ($1::uuid, $2, $3, $4, $5, $6::jsonb, $7::timestamptz)
         ON CONFLICT DO NOTHING`,
        [
          incidentUuid,
          ev.id,
          ev.actorType,
          ev.actorRef ?? null,
          ev.eventType,
          json(ev.payload),
          ev.createdAt,
        ],
      );
    }
  }

  async deleteIncident(id: string): Promise<void> {
    const pool = this.getPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // L04-02: hapus outbox + cache tool terkait sebelum insiden (FK cascade
      // tetap menjadi pengaman tambahan setelah migrasi 0003).
      const lookup =
        "SELECT id FROM incidents WHERE id = $1::uuid OR case_id = $2";
      await client.query(
        `DELETE FROM outbox_messages WHERE incident_id IN (${lookup})`,
        [toPgUuid(id), id],
      );
      await client.query(
        `DELETE FROM tool_cache WHERE incident_id IN (${lookup})`,
        [toPgUuid(id), id],
      );
      await client.query(
        "DELETE FROM incidents WHERE id = $1::uuid OR case_id = $2",
        [toPgUuid(id), id],
      );
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
  }

  async listExpiredIncidentIds(nowIso: string): Promise<string[]> {
    const pool = this.getPool();
    const res = await pool.query(
      `SELECT COALESCE(state->>'id', case_id, id::text) AS incident_id
       FROM incidents
       WHERE expires_at < $1::timestamptz
       ORDER BY expires_at ASC`,
      [nowIso],
    );
    return res.rows.map((r: Record<string, unknown>) => String(r.incident_id));
  }

  async searchLaporan(
    input: Parameters<BelaRepository["searchLaporan"]>[0],
  ): Promise<LaporanSearchMatch[]> {
    const accounts = (input.accounts ?? [])
      .map((a) => a.accountNumber.replace(/\D+/g, ""))
      .filter(Boolean);
    const phoneVariants = new Set<string>();
    for (const p of input.phones ?? []) {
      const d = p.replace(/\D+/g, "");
      if (!d) continue;
      phoneVariants.add(p);
      const norm = d.startsWith("62") ? `0${d.slice(2)}` : d;
      phoneVariants.add(norm);
      if (norm.startsWith("0")) {
        phoneVariants.add(`62${norm.slice(1)}`);
        phoneVariants.add(`+62${norm.slice(1)}`);
      }
    }
    if (accounts.length === 0 && phoneVariants.size === 0) return [];

    const pool = this.getPool();
    const res = await pool.query(
      `SELECT id::text AS id, kind, bank, account_number, phone, report_count,
              first_reported_at, last_reported_at, categories, source, is_synthetic, note
       FROM laporan
       WHERE (kind = 'account' AND account_number = ANY($1::text[]))
          OR (kind = 'phone' AND phone = ANY($2::text[]))`,
      [accounts, [...phoneVariants]],
    );
    const rows: LaporanSeedRow[] = res.rows.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      kind: r.kind === "phone" ? "phone" : "account",
      bank: (r.bank as string | null) ?? null,
      accountNumber: (r.account_number as string | null) ?? null,
      phone: (r.phone as string | null) ?? null,
      reportCount: Number(r.report_count ?? 0),
      firstReportedAt: toIso(r.first_reported_at),
      lastReportedAt: toIso(r.last_reported_at),
      categories: Array.isArray(r.categories)
        ? (r.categories as unknown[]).map(String)
        : [],
      source: String(r.source ?? "synthetic_demo_db"),
      isSynthetic: true,
      note: String(r.note ?? ""),
    }));
    return matchLaporanRows(rows, input);
  }

  async getToolCache(key: string, tool: string): Promise<unknown | null> {
    const pool = this.getPool();
    const res = await pool.query(
      "SELECT payload FROM tool_cache WHERE key = $1 AND tool = $2 AND expires_at > now() LIMIT 1",
      [key, tool],
    );
    const row = res.rows[0] as { payload?: unknown } | undefined;
    return row ? (row.payload ?? null) : null;
  }

  async setToolCache(
    key: string,
    tool: string,
    payload: unknown,
    expiresAtIso: string,
    incidentId?: string | null,
  ): Promise<void> {
    const pool = this.getPool();
    await pool.query(
      `INSERT INTO tool_cache (key, tool, payload, expires_at, incident_id)
       VALUES ($1, $2, $3::jsonb, $4::timestamptz, $5::uuid)
       ON CONFLICT (key) DO UPDATE
       SET tool = EXCLUDED.tool, payload = EXCLUDED.payload, expires_at = EXCLUDED.expires_at,
           incident_id = COALESCE(EXCLUDED.incident_id, tool_cache.incident_id),
           created_at = now()`,
      [
        key,
        tool,
        json(payload),
        expiresAtIso,
        incidentId ? toPgUuid(incidentId) : null,
      ],
    );
  }

  async purgeExpiredToolCache(nowIso: string): Promise<number> {
    const pool = this.getPool();
    const res = await pool.query(
      "DELETE FROM tool_cache WHERE expires_at <= $1::timestamptz",
      [nowIso],
    );
    return res.rowCount ?? 0;
  }

  async appendOutbox(msg: OutboxMessage): Promise<void> {
    const pool = this.getPool();
    await pool.query(
      `INSERT INTO outbox_messages (id, incident_id, approval_id, to_addresses, subject, body_text, attachments, message_id, created_at)
       VALUES ($1, $2::uuid, $3, $4::text[], $5, $6, $7::jsonb, $8, $9::timestamptz)
       ON CONFLICT DO NOTHING`,
      [
        msg.id,
        toPgUuid(msg.incidentId),
        msg.approvalId,
        msg.to,
        msg.subject,
        msg.bodyText,
        json(msg.attachments),
        msg.messageId,
        msg.createdAt,
      ],
    );
  }

  async listOutbox(): Promise<OutboxMessage[]> {
    const pool = this.getPool();
    const res = await pool.query(
      `SELECT id, incident_id::text AS incident_id, approval_id, to_addresses, subject, body_text, attachments, message_id, created_at
       FROM outbox_messages ORDER BY created_at ASC, id ASC`,
    );
    return res.rows.map((r: Record<string, unknown>) => rowToOutbox(r));
  }

  async getOutbox(id: string): Promise<OutboxMessage | null> {
    const pool = this.getPool();
    const res = await pool.query(
      `SELECT id, incident_id::text AS incident_id, approval_id, to_addresses, subject, body_text, attachments, message_id, created_at
       FROM outbox_messages WHERE id = $1 LIMIT 1`,
      [id],
    );
    const row = res.rows[0] as Record<string, unknown> | undefined;
    return row ? rowToOutbox(row) : null;
  }
}

export function createPostgresRepository(
  options: PostgresRepositoryOptions,
): PostgresRepository {
  return new PostgresRepository(options);
}
