/**
 * BELA — status insiden dan penjaga transisi (Sprint 0, selaras SPEC/ARCHITECTURE).
 *
 * Semantik empat status:
 *   - menunggu  : agen tidak berjalan; sistem menunggu tindakan manusia
 *                 (bukti / jawaban ask-back / persetujuan review / retry error).
 *   - memeriksa : run agen aktif (langkah 1–6 dieksekusi).
 *   - disetujui : Gerbang 2 disetujui manusia (tombol Setujui); file terkunci,
 *                 siap untuk aksi eksplisit "Kirim ke bank".
 *   - terkirim  : pengiriman berhasil; terminal.
 *
 * Transisi yang diizinkan (selain ini ilegal):
 *   - menunggu  -> memeriksa  (event `run.started` opsional)
 *   - memeriksa -> menunggu   (event `run.waiting_user` opsional; reason divalidasi bila ada)
 *   - menunggu  -> disetujui  HANYA dengan event `gate2.approved`
 *   - disetujui -> menunggu   HANYA dengan event `approval.revoked` (membatalkan approval)
 *   - disetujui -> terkirim   HANYA dengan event `delivery.sent`
 *   - terkirim  : terminal, tidak ada transisi keluar.
 *
 * `memeriksa -> disetujui` TIDAK diizinkan: agen harus berhenti di `menunggu`
 * untuk review manusia. `disetujui -> memeriksa` TIDAK diizinkan: pencabutan
 * persetujuan kembali ke `menunggu`.
 *
 * Modul ini murni TypeScript tanpa dependensi runtime.
 */

export const INCIDENT_STATUSES = [
  "menunggu",
  "memeriksa",
  "disetujui",
  "terkirim",
] as const;

export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];

/** Event mulai run agen (menunggu -> memeriksa). Opsional. */
export interface RunStartedEvent {
  type: "run.started";
  reason?: string;
}

/** Alasan agen berhenti dan menunggu manusia. */
export type WaitingUserReason = "questions" | "review" | "error";

/** Event agen berhenti menunggu manusia (memeriksa -> menunggu). */
export interface RunWaitingUserEvent {
  type: "run.waiting_user";
  reason: WaitingUserReason;
}

/** Event persetujuan Gerbang 2 oleh manusia. */
export interface Gate2ApprovedEvent {
  type: "gate2.approved";
  /** ID sesi/aktor manusia yang menekan Setujui (bukan agen). */
  actorId: string;
  /** Hash dokumen yang dirender dan disetujui; minimal satu hash tidak kosong. */
  documentHashes: string[];
}

/** Event pencabutan persetujuan Gerbang 2 (edit setelah approval / revoke). */
export interface ApprovalRevokedEvent {
  type: "approval.revoked";
  /** ID sesi/aktor manusia yang mencabut persetujuan. */
  actorId: string;
  /** Alasan pencabutan (wajib). */
  reason: string;
}

/** Event pengiriman: tool `smtp.send` (atau kanal lain) benar-benar mengirim. */
export interface DeliverySentEvent {
  type: "delivery.sent";
  /** ID tool call yang melakukan pengiriman. */
  toolCallId: string;
  /** Kanal pengiriman, mis. "email". */
  channel: string;
}

export type IncidentEvent =
  | RunStartedEvent
  | RunWaitingUserEvent
  | Gate2ApprovedEvent
  | ApprovalRevokedEvent
  | DeliverySentEvent;

/** Transisi yang diizinkan secara struktural (tanpa memeriksa event). */
export const ALLOWED_TRANSITIONS: Readonly<
  Record<IncidentStatus, readonly IncidentStatus[]>
> = {
  menunggu: ["memeriksa", "disetujui"],
  memeriksa: ["menunggu"],
  disetujui: ["menunggu", "terkirim"],
  terkirim: [],
};

export const WAITING_USER_REASONS: readonly WaitingUserReason[] = [
  "questions",
  "review",
  "error",
];

export type TransitionErrorCode =
  | "illegal_transition"
  | "gate2_approval_required"
  | "invalid_gate2_approval"
  | "approval_revocation_required"
  | "invalid_approval_revocation"
  | "delivery_event_required"
  | "invalid_delivery_event";

export interface TransitionSuccess {
  ok: true;
  from: IncidentStatus;
  to: IncidentStatus;
  /**
   * true bila transisi ini membatalkan persetujuan Gerbang 2
   * (disetujui -> menunggu), sehingga Gerbang 2 wajib diulang.
   */
  invalidatesApproval: boolean;
}

export interface TransitionFailure {
  ok: false;
  from: IncidentStatus;
  to: IncidentStatus;
  code: TransitionErrorCode;
  message: string;
}

export type TransitionResult = TransitionSuccess | TransitionFailure;

export class IncidentTransitionError extends Error {
  readonly from: IncidentStatus;
  readonly to: IncidentStatus;
  readonly code: TransitionErrorCode;

  constructor(failure: TransitionFailure) {
    super(failure.message);
    this.name = "IncidentTransitionError";
    this.from = failure.from;
    this.to = failure.to;
    this.code = failure.code;
  }
}

export function isIncidentStatus(value: unknown): value is IncidentStatus {
  return (
    typeof value === "string" &&
    (INCIDENT_STATUSES as readonly string[]).includes(value)
  );
}

/** `terkirim` adalah status terminal. */
export function isTerminalStatus(status: IncidentStatus): boolean {
  return status === "terkirim";
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isRunStartedEvent(event: unknown): event is RunStartedEvent {
  if (!isRecord(event)) return false;
  if (event.type !== "run.started") return false;
  return event.reason === undefined || typeof event.reason === "string";
}

function isRunWaitingUserEvent(event: unknown): event is RunWaitingUserEvent {
  if (!isRecord(event)) return false;
  return (
    event.type === "run.waiting_user" &&
    WAITING_USER_REASONS.includes(event.reason as WaitingUserReason)
  );
}

function isGate2ApprovedEvent(event: unknown): event is Gate2ApprovedEvent {
  if (!isRecord(event)) return false;
  const e = event as Partial<Gate2ApprovedEvent>;
  return (
    e.type === "gate2.approved" &&
    nonEmptyString(e.actorId) &&
    Array.isArray(e.documentHashes) &&
    e.documentHashes.some((hash) => nonEmptyString(hash))
  );
}

function isApprovalRevokedEvent(
  event: unknown,
): event is ApprovalRevokedEvent {
  if (!isRecord(event)) return false;
  const e = event as Partial<ApprovalRevokedEvent>;
  return (
    e.type === "approval.revoked" &&
    nonEmptyString(e.actorId) &&
    nonEmptyString(e.reason)
  );
}

function isDeliverySentEvent(event: unknown): event is DeliverySentEvent {
  if (!isRecord(event)) return false;
  const e = event as Partial<DeliverySentEvent>;
  return (
    e.type === "delivery.sent" &&
    nonEmptyString(e.toolCallId) &&
    nonEmptyString(e.channel)
  );
}

function isStructurallyAllowed(
  from: IncidentStatus,
  to: IncidentStatus,
): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

/**
 * Periksa apakah transisi `from -> to` boleh dilakukan.
 *
 * - `menunggu -> memeriksa` dan `memeriksa -> menunggu` boleh tanpa event;
 *   bila event diberikan, bentuknya divalidasi.
 * - `menunggu -> disetujui` memerlukan `gate2.approved` yang valid.
 * - `disetujui -> menunggu` memerlukan `approval.revoked` yang valid.
 * - `disetujui -> terkirim` memerlukan `delivery.sent` yang valid.
 */
export function canTransition(
  from: IncidentStatus,
  to: IncidentStatus,
  event?: IncidentEvent | null,
): boolean {
  if (!isIncidentStatus(from) || !isIncidentStatus(to)) return false;
  if (!isStructurallyAllowed(from, to)) return false;

  if (from === "menunggu" && to === "memeriksa") {
    return event == null || isRunStartedEvent(event);
  }
  if (from === "memeriksa" && to === "menunggu") {
    return event == null || isRunWaitingUserEvent(event);
  }
  if (from === "menunggu" && to === "disetujui") {
    return isGate2ApprovedEvent(event);
  }
  if (from === "disetujui" && to === "menunggu") {
    return isApprovalRevokedEvent(event);
  }
  if (from === "disetujui" && to === "terkirim") {
    return isDeliverySentEvent(event);
  }
  return false;
}

/**
 * Validasi transisi dan kembalikan hasil terstruktur (tidak melempar).
 */
export function transition(
  from: IncidentStatus,
  to: IncidentStatus,
  event?: IncidentEvent | null,
): TransitionResult {
  if (!isStructurallyAllowed(from, to)) {
    return {
      ok: false,
      from,
      to,
      code: "illegal_transition",
      message: `Transisi ${from} -> ${to} tidak diizinkan.`,
    };
  }

  if (from === "menunggu" && to === "memeriksa") {
    if (event != null && !isRunStartedEvent(event)) {
      return {
        ok: false,
        from,
        to,
        code: "illegal_transition",
        message:
          "Event untuk transisi menunggu -> memeriksa harus bertipe run.started (opsional).",
      };
    }
    return { ok: true, from, to, invalidatesApproval: false };
  }

  if (from === "memeriksa" && to === "menunggu") {
    if (event != null && !isRunWaitingUserEvent(event)) {
      return {
        ok: false,
        from,
        to,
        code: "illegal_transition",
        message:
          'Event run.waiting_user tidak valid: reason harus "questions", "review", atau "error".',
      };
    }
    return { ok: true, from, to, invalidatesApproval: false };
  }

  if (from === "menunggu" && to === "disetujui") {
    if (!event || event.type !== "gate2.approved") {
      return {
        ok: false,
        from,
        to,
        code: "gate2_approval_required",
        message:
          "Transisi menunggu -> disetujui memerlukan event gate2.approved.",
      };
    }
    if (!isGate2ApprovedEvent(event)) {
      return {
        ok: false,
        from,
        to,
        code: "invalid_gate2_approval",
        message:
          "Event gate2.approved tidak valid: actorId wajib dan documentHashes harus berisi minimal satu hash.",
      };
    }
    return { ok: true, from, to, invalidatesApproval: false };
  }

  if (from === "disetujui" && to === "menunggu") {
    if (!event || event.type !== "approval.revoked") {
      return {
        ok: false,
        from,
        to,
        code: "approval_revocation_required",
        message:
          "Transisi disetujui -> menunggu memerlukan event approval.revoked.",
      };
    }
    if (!isApprovalRevokedEvent(event)) {
      return {
        ok: false,
        from,
        to,
        code: "invalid_approval_revocation",
        message:
          "Event approval.revoked tidak valid: actorId dan reason wajib diisi.",
      };
    }
    return { ok: true, from, to, invalidatesApproval: true };
  }

  if (from === "disetujui" && to === "terkirim") {
    if (!event || event.type !== "delivery.sent") {
      return {
        ok: false,
        from,
        to,
        code: "delivery_event_required",
        message:
          "Transisi disetujui -> terkirim memerlukan event delivery.sent.",
      };
    }
    if (!isDeliverySentEvent(event)) {
      return {
        ok: false,
        from,
        to,
        code: "invalid_delivery_event",
        message:
          "Event delivery.sent tidak valid: toolCallId dan channel wajib diisi.",
      };
    }
    return { ok: true, from, to, invalidatesApproval: false };
  }

  // Tidak tercapai: semua edge struktural sudah ditangani di atas.
  return {
    ok: false,
    from,
    to,
    code: "illegal_transition",
    message: `Transisi ${from} -> ${to} tidak diizinkan.`,
  };
}

/**
 * Lempar `IncidentTransitionError` bila transisi tidak sah.
 * Mengembalikan hasil sukses bila sah.
 */
export function assertTransition(
  from: IncidentStatus,
  to: IncidentStatus,
  event?: IncidentEvent | null,
): TransitionSuccess {
  const result = transition(from, to, event);
  if (!result.ok) {
    throw new IncidentTransitionError(result);
  }
  return result;
}
