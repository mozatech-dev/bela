/**
 * BELA — tipe domain agregat insiden (persisted) yang selaras dengan
 * docs/UX-FLOW.md §10.4 dan §10.1 serta src/lib/contracts/report.ts (v1.0).
 *
 * Semua data demo bersifat sintetis. Modul ini murni tipe + helper audit tanpa
 * I/O jaringan.
 */

import type {
  DocumentType,
  FollowupChannel,
  LaporanSearchAccountInput,
  LaporanSearchInput,
  LaporanSearchMatch,
  ToolName,
} from "../contracts/tools";
import { redactAuditPayload } from "../security/redact";
import type {
  FieldOption,
  IncidentStatus,
  QuestionPriority,
  ReportDraft,
  ReportEvidence,
} from "../contracts/report";

export type {
  DocumentType,
  FollowupChannel,
  ToolName,
  LaporanSearchAccountInput,
  LaporanSearchInput,
  LaporanSearchMatch,
};

export type SubStatus =
  | "menunggu_bukti"
  | "menunggu_jawaban"
  | "menunggu_persetujuan"
  | "terhenti"
  | "siap_dikirim"
  | "sedang_mengirim";

export type EvidenceKindDomain = ReportEvidence["kind"] | "ktp";

export type EvidenceUploadStatus =
  | "mengunggah"
  | "diproses"
  | "selesai"
  | "gagal"
  | "duplikat";

export interface EvidenceRecord {
  /** "ev_01" style, berurutan per insiden. */
  id: string;
  kind: EvidenceKindDomain;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  storageKey: string;
  uploadedAt: string;
  extractionMode?: ReportEvidence["extractionMode"];
  ok?: boolean;
  lineCount?: number;
  /** true untuk KTP (selalu diblur). */
  diblur: boolean;
  statusUnggah: EvidenceUploadStatus;
  error?: string;
}

export type QuestionAnswer =
  | string
  | number
  | { buktiId: string }
  | null;

export interface QuestionRecord {
  /** Dari ReportDraft/OpenQuestion, mis. "q_01". */
  id: string;
  field: string;
  question: string;
  reason: string;
  priority: QuestionPriority;
  options?: FieldOption[];
  status: "terbuka" | "dijawab" | "dilewati" | "antrean";
  jawaban: QuestionAnswer;
  dijawabPada: string | null;
}

export type DocumentRecordStatus = "draft" | "siap" | "usang" | "final";

export interface DocumentRecord {
  id: string;
  docType: DocumentType;
  judul: string;
  rekeningTujuan?: string;
  version: number;
  watermark: "DRAFT" | "FINAL";
  sha256: string;
  storageKey: string;
  pageCount: number;
  renderedAt: string;
  approvalId?: string;
  status: DocumentRecordStatus;
  snapshotHash: string;
  ringkasanTigaPoin: [string, string, string];
  teksWhatsapp: string;
  deepLinkIasc?: string;
  templateVersion: string;
}

export interface ApprovalDocumentHash {
  dokumenId: string;
  version: number;
  sha256: string;
}

export interface ApprovalRecord {
  id: string;
  gate: 1 | 2;
  actorSession: string;
  documentHashes: ApprovalDocumentHash[];
  factsSnapshotHash: string | null;
  createdAt: string;
  revokedAt?: string | null;
  revokeReason?: string | null;
}

export interface DeliveryRecord {
  id: string;
  approvalId: string;
  toolCallId?: string;
  channel: "smtp_bank";
  toAddresses: string[];
  subject: string;
  documentIds: string[];
  idempotencyKey: string;
  status: "sent" | "failed";
  messageId?: string;
  error?: string;
  attempt: number;
  sentAt?: string;
}

export interface FollowupRecord {
  id: string;
  approvalId: string;
  title: string;
  scheduledFor: string;
  channel: FollowupChannel;
  status: "scheduled" | "sent" | "cancelled";
  icsStorageKey?: string;
  note?: string;
  createdAt: string;
}

export type AuditActorType = "human" | "agent" | "tool" | "system";

export interface AuditEvent {
  id: string;
  incidentId: string;
  actorType: AuditActorType;
  actorRef: string | null;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export type ToolCallStatus =
  | "ok"
  | "error"
  | "unavailable"
  | "pending"
  | "running";

export interface ToolCallRecord {
  id: string;
  incidentId: string;
  runId?: string;
  stepNo?: number;
  tool: ToolName;
  inputRedacted: Record<string, unknown>;
  output?: unknown;
  status: ToolCallStatus;
  errorCode?: string;
  modeUsed?: string;
  warning?: string;
  durationMs?: number;
  cached: boolean;
  createdAt: string;
}

export type AgentRunStatus =
  | "queued"
  | "running"
  | "waiting_user"
  | "done"
  | "failed";

export interface AgentRunRecord {
  id: string;
  incidentId: string;
  status: AgentRunStatus;
  currentStep?: number | null;
  startedAt?: string | null;
  finishedAt?: string | null;
  error?: { code: string; message: string } | null;
  createdAt: string;
}

export type AgentStepStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "skipped";

export interface AgentStepRecord {
  id: string;
  incidentId: string;
  runId: string;
  stepNo: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  status: AgentStepStatus;
  summary?: string | null;
  input?: unknown;
  output?: unknown;
  startedAt?: string | null;
  finishedAt?: string | null;
}

export interface TemuanDomain {
  nilai: string;
  umurHari: number | null;
  status: "ok" | "tidak_tersedia";
  sumber: "rdap.lookup";
  catatan?: string;
  /** Mode eksekusi tool: live | fixture | fixture_fallback | ... */
  modeUsed?: string;
  /** true bila hasil berasal dari fixture/fallback (bukan layanan live). */
  fallback?: boolean;
  warning?: string;
}

export interface TemuanWebRisk {
  tingkat: "tidak_ada_temuan" | "ada_temuan" | "tidak_tersedia";
  detail?: string;
  sumber: "webrisk.lookup";
  modeUsed?: string;
  fallback?: boolean;
  warning?: string;
}

export interface TemuanLaporanRekening {
  jumlahCocok: number | null;
  sumber: "laporan.search";
  catatan: string;
  modeUsed?: string;
  fallback?: boolean;
  warning?: string;
}

/** Selaras docs/UX-FLOW.md §10.4. */
export interface Temuan {
  domain?: TemuanDomain;
  webRisk?: TemuanWebRisk;
  laporanRekening?: TemuanLaporanRekening;
  statusRingkas: "lengkap" | "sebagian" | "gagal";
}

export interface RoutePlanItem {
  docType: DocumentType;
  judul: string;
  rekeningTujuan?: string;
  deepLinkIasc?: string;
  selected: boolean;
}

export interface IncidentTimer {
  startedAt: string | null;
  stoppedAt: string | null;
}

export interface IncidentError {
  code: string;
  message: string;
  at: string;
}

export interface IncidentRecord {
  id: string;
  /** = id (laporan.caseId). */
  caseId: string;
  status: IncidentStatus;
  subStatus: SubStatus | null;
  sessionHash: string;
  consentAt: string;
  createdAt: string;
  updatedAt: string;
  /** createdAt + 24 jam. */
  expiresAt: string;
  reportDraft: ReportDraft;
  evidences: EvidenceRecord[];
  questions: QuestionRecord[];
  routePlan: RoutePlanItem[];
  documents: DocumentRecord[];
  approvals: ApprovalRecord[];
  deliveries: DeliveryRecord[];
  followups: FollowupRecord[];
  temuan: Temuan;
  timer: IncidentTimer;
  auditEvents: AuditEvent[];
  toolCalls: ToolCallRecord[];
  runs: AgentRunRecord[];
  steps: AgentStepRecord[];
  lastError: IncidentError | null;
  modeDemoSintetis: boolean;
  meta: Record<string, unknown>;
}

export interface AppendAuditInput {
  actorType: AuditActorType;
  actorRef?: string | null;
  eventType: string;
  payload?: Record<string, unknown>;
  createdAt?: string;
}

export interface AuditHost {
  id: string;
  auditEvents: AuditEvent[];
}

function clonePayload(payload: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!payload) return {};
  // L04-04/J-07: payload audit tidak boleh menyimpan PII/teks mentah.
  return redactAuditPayload(payload);
}

function nextAuditNumber(existing: AuditEvent[]): number {
  let max = 0;
  for (const ev of existing) {
    const m = /^aud-(\d+)$/.exec(ev.id);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return max + 1;
}

/**
 * Tambahkan event audit ke `record.auditEvents` dengan id monotonik
 * (`aud-0001`, `aud-0002`, ...) dan `createdAt` dari `now` (injectable).
 * Event lama tidak pernah diubah/dihapus. Mengembalikan event yang ditambahkan.
 */
export function appendAudit(
  record: AuditHost,
  partial: AppendAuditInput,
  now: () => Date = () => new Date(),
): AuditEvent {
  if (!Array.isArray(record.auditEvents)) {
    record.auditEvents = [];
  }
  const event: AuditEvent = {
    id: `aud-${String(nextAuditNumber(record.auditEvents)).padStart(4, "0")}`,
    incidentId: record.id,
    actorType: partial.actorType,
    actorRef: partial.actorRef ?? null,
    eventType: partial.eventType,
    payload: clonePayload(partial.payload),
    createdAt: partial.createdAt ?? now().toISOString(),
  };
  record.auditEvents.push(event);
  return event;
}
