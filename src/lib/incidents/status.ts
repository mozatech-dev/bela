/**
 * BELA — status insiden dan penjaga transisi (Sprint 0).
 *
 * Empat status: menunggu -> memeriksa -> disetujui -> terkirim.
 * Dua transisi bersyarat (gerbang manusia):
 *   - memeriksa -> disetujui  HANYA dengan event `gate2.approved`
 *     (actorId + minimal satu documentHashes yang sudah dirender/disetujui).
 *   - disetujui -> terkirim   HANYA dengan event `delivery.sent`
 *     (toolCallId + channel).
 * `disetujui -> memeriksa` membatalkan persetujuan; perlu Gerbang 2 lagi.
 * `terkirim` terminal. Tidak ada transisi lain.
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

/** Event persetujuan Gerbang 2: manusia menyetujui dokumen tertentu. */
export interface Gate2ApprovedEvent {
  type: "gate2.approved";
  /** ID aktor manusia yang menekan Setujui (bukan agen). */
  actorId: string;
  /** Hash dokumen yang dirender dan disetujui; minimal satu hash tidak kosong. */
  documentHashes: string[];
}

/** Event pengiriman: tool `smtp.send` (atau kanal lain) benar-benar mengirim. */
export interface DeliverySentEvent {
  type: "delivery.sent";
  /** ID tool call yang melakukan pengiriman. */
  toolCallId: string;
  /** Kanal pengiriman, mis. "email". */
  channel: string;
}

export type IncidentEvent = Gate2ApprovedEvent | DeliverySentEvent;

/** Transisi yang diizinkan secara struktural (tanpa memeriksa event). */
export const ALLOWED_TRANSITIONS: Readonly<
  Record<IncidentStatus, readonly IncidentStatus[]>
> = {
  menunggu: ["memeriksa"],
  memeriksa: ["menunggu", "disetujui"],
  disetujui: ["memeriksa", "terkirim"],
  terkirim: [],
};

export type TransitionErrorCode =
  | "illegal_transition"
  | "gate2_approval_required"
  | "invalid_gate2_approval"
  | "delivery_event_required"
  | "invalid_delivery_event";

export interface TransitionSuccess {
  ok: true;
  from: IncidentStatus;
  to: IncidentStatus;
  /**
   * true bila transisi ini membatalkan persetujuan Gerbang 2
   * (disetujui -> memeriksa), sehingga Gerbang 2 wajib diulang.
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

function isGate2ApprovedEvent(event: unknown): event is Gate2ApprovedEvent {
  if (typeof event !== "object" || event === null) return false;
  const e = event as Partial<Gate2ApprovedEvent>;
  return (
    e.type === "gate2.approved" &&
    nonEmptyString(e.actorId) &&
    Array.isArray(e.documentHashes) &&
    e.documentHashes.some((hash) => nonEmptyString(hash))
  );
}

function isDeliverySentEvent(event: unknown): event is DeliverySentEvent {
  if (typeof event !== "object" || event === null) return false;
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
 * Transisi bersyarat (`memeriksa -> disetujui`, `disetujui -> terkirim`)
 * mengembalikan `false` bila `event` tidak diberikan atau tidak valid.
 */
export function canTransition(
  from: IncidentStatus,
  to: IncidentStatus,
  event?: IncidentEvent | null,
): boolean {
  if (!isIncidentStatus(from) || !isIncidentStatus(to)) return false;
  if (!isStructurallyAllowed(from, to)) return false;

  if (from === "memeriksa" && to === "disetujui") {
    return isGate2ApprovedEvent(event);
  }
  if (from === "disetujui" && to === "terkirim") {
    return isDeliverySentEvent(event);
  }
  return true;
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

  if (from === "memeriksa" && to === "disetujui") {
    if (!event || event.type !== "gate2.approved") {
      return {
        ok: false,
        from,
        to,
        code: "gate2_approval_required",
        message:
          "Transisi memeriksa -> disetujui memerlukan event gerbang2.approved.",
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
  }

  return {
    ok: true,
    from,
    to,
    invalidatesApproval: from === "disetujui" && to === "memeriksa",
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
