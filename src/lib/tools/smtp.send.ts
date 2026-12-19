/**
 * BELA — tool `smtp.send`.
 *
 * Penjaga keras (di server, bukan UI):
 * 1. insiden berstatus `disetujui` (kecuali replay idempoten yang sudah sukses),
 * 2. approval Gerbang 2 aktif (belum dicabut) cocok dengan `approvalId`,
 * 3. setiap lampiran ada di `approval.documentHashes` dan cocok dengan hash
 *    dokumen FINAL saat ini,
 * 4. `idempotencyKey` yang sudah sukses mengembalikan hasil yang sama tanpa
 *    mengirim/menulis outbox ulang.
 *
 * Mode sandbox (default): hanya menulis outbox demo (tanpa jaringan), dengan
 * allowlist domain `bela.example.invalid`, `demo.invalid`, `example.invalid`,
 * atau persis `config.demoBankEmail`. `BELA_SMTP_FORCE_FAIL=1` memaksa gagal
 * untuk uji E08. Mode live hanya mengirim SMTP nyata bila
 * `BELA_DELIVERY_MODE=live` dan SMTP env terkonfigurasi; kegagalan tidak
 * pernah dipalsukan sebagai sukses.
 */

import { createHash, randomUUID } from "node:crypto";

import nodemailer from "nodemailer";
import { z } from "zod";

import type { SmtpSendInput, SmtpSendOutput } from "../contracts/tools";
import type {
  ApprovalRecord,
  DeliveryRecord,
  DocumentRecord,
  IncidentRecord,
} from "../domain/types";
import { ToolError } from "./errors";
import type { ToolImpl } from "./tool";

const SANDBOX_ALLOWED_DOMAINS = new Set([
  "bela.example.invalid",
  "demo.invalid",
  "example.invalid",
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SMTP_TIMEOUT_MS = 15000;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isSandboxAllowedRecipient(
  email: string,
  demoBankEmail: string,
): boolean {
  const norm = normalizeEmail(email);
  if (!EMAIL_RE.test(norm)) return false;
  if (norm === normalizeEmail(demoBankEmail)) return true;
  const domain = norm.split("@")[1] ?? "";
  return SANDBOX_ALLOWED_DOMAINS.has(domain);
}

function isEmailValid(email: string): boolean {
  return EMAIL_RE.test(normalizeEmail(email));
}

function approvalHashMatches(
  approval: ApprovalRecord,
  documentId: string,
  sha256: string,
  version: number | null,
): boolean {
  const raw = approval.documentHashes as unknown;
  if (!Array.isArray(raw)) return false;
  return raw.some((entry) => {
    if (typeof entry === "string") return entry === sha256;
    if (!entry || typeof entry !== "object") return false;
    const e = entry as Record<string, unknown>;
    const id = e.dokumenId ?? e.documentId;
    const hash = e.sha256 ?? e.hash;
    const ver = e.version;
    if (id !== documentId || hash !== sha256) return false;
    if (version !== null && typeof ver === "number" && ver !== version) {
      return false;
    }
    return true;
  });
}

function findSentDelivery(
  incident: IncidentRecord,
  idempotencyKey: string,
): DeliveryRecord | null {
  return (
    incident.deliveries.find(
      (d) =>
        d.idempotencyKey === idempotencyKey &&
        d.status === "sent" &&
        typeof d.messageId === "string" &&
        d.messageId.length > 0,
    ) ?? null
  );
}

function nextAttempt(incident: IncidentRecord, idempotencyKey: string): number {
  const attempts = incident.deliveries.filter(
    (d) => d.idempotencyKey === idempotencyKey,
  ).length;
  return attempts + 1;
}

function recordFailure(
  incident: IncidentRecord,
  input: SmtpSendInput,
  error: string,
  nowIso: string,
): void {
  const rec: DeliveryRecord = {
    id: `del_${randomUUID()}`,
    approvalId: input.approvalId,
    channel: "smtp_bank",
    toAddresses: input.to,
    subject: input.subject,
    documentIds: input.attachments.map((a) => a.documentId),
    idempotencyKey: input.idempotencyKey,
    status: "failed",
    error,
    attempt: nextAttempt(incident, input.idempotencyKey),
    sentAt: undefined,
  };
  void nowIso;
  incident.deliveries.push(rec);
}

function validateGuards(
  input: SmtpSendInput,
  incident: IncidentRecord,
): { approval: ApprovalRecord; documents: Map<string, DocumentRecord> } {
  // 1. status insiden
  if (incident.status !== "disetujui") {
    throw new ToolError(
      "approval_required",
      `Insiden berstatus "${incident.status}"; pengiriman hanya diizinkan setelah disetujui (Gerbang 2).`,
    );
  }

  // 2. approval Gerbang 2 aktif cocok approvalId
  const approval =
    incident.approvals.find((a) => a.id === input.approvalId) ?? null;
  if (!approval || approval.gate !== 2) {
    throw new ToolError(
      "approval_required",
      `Persetujuan Gerbang 2 dengan id "${input.approvalId}" tidak ditemukan untuk insiden ini.`,
    );
  }
  if (approval.revokedAt) {
    throw new ToolError(
      "approval_required",
      `Persetujuan "${input.approvalId}" sudah dicabut${
        approval.revokeReason ? ` (${approval.revokeReason})` : ""
      }; dokumen tidak boleh dikirim.`,
    );
  }

  // 3. lampiran ada di approval.documentHashes dan cocok dengan dokumen FINAL saat ini
  const documents = new Map<string, DocumentRecord>();
  for (const attachment of input.attachments) {
    const doc = incident.documents.find((d) => d.id === attachment.documentId);
    if (!doc) {
      throw new ToolError(
        "hash_mismatch",
        `Dokumen "${attachment.documentId}" tidak ditemukan pada insiden.`,
      );
    }
    if (doc.watermark !== "FINAL" || doc.status === "usang") {
      throw new ToolError(
        "approval_required",
        `Dokumen "${attachment.documentId}" belum berstatus FINAL/berlaku; render FINAL setelah persetujuan diperlukan.`,
      );
    }
    if (doc.sha256 !== attachment.sha256) {
      throw new ToolError(
        "hash_mismatch",
        `Hash lampiran "${attachment.documentId}" tidak cocok dengan dokumen saat ini; persetujuan mungkin basi.`,
      );
    }
    if (
      !approvalHashMatches(
        approval,
        attachment.documentId,
        attachment.sha256,
        doc.version,
      )
    ) {
      throw new ToolError(
        "hash_mismatch",
        `Lampiran "${attachment.documentId}" (sha256 ${attachment.sha256.slice(0, 12)}…) tidak termasuk dokumen yang disetujui pada approval "${input.approvalId}".`,
      );
    }
    documents.set(doc.id, doc);
  }
  return { approval, documents };
}

export const smtpSendTool: ToolImpl<SmtpSendInput, SmtpSendOutput> = {
  id: "smtp.send",
  description:
    "Kirim dokumen yang sudah disetujui Gerbang 2 ke email bank (hanya setelah approval).",
  status: "implemented",
  cacheable: false,
  liveCapable: true,
  autoFallback: false,
  resolveMode: (config) => (config.deliveryMode === "live" ? "live" : "fixture"),
  inputSchema: z.object({
    incidentId: z.string().min(1),
    approvalId: z.string().min(1),
    to: z.array(z.string().min(1)).min(1, "minimal satu penerima"),
    subject: z.string(),
    bodyText: z.string(),
    attachments: z.array(
      z.object({
        documentId: z.string().min(1),
        sha256: z.string().min(1),
      }),
    ),
    idempotencyKey: z.string().min(1),
  }),
  async run(input, ctx) {
    const nowIso = ctx.now().toISOString();
    const incident = ctx.incident;
    if (!incident) {
      throw new ToolError(
        "approval_required",
        "smtp.send memerlukan konteks insiden untuk memeriksa status dan persetujuan.",
      );
    }
    if (incident.id !== input.incidentId) {
      throw new ToolError(
        "invalid_input",
        `incidentId "${input.incidentId}" tidak cocok dengan insiden pada konteks.`,
      );
    }

    // 4 (awal). Replay idempoten: sudah sukses dengan key yang sama.
    const existing = findSentDelivery(incident, input.idempotencyKey);
    if (existing && existing.messageId) {
      return {
        messageId: existing.messageId,
        accepted: [...existing.toAddresses],
        rejected: [],
        sentAt: existing.sentAt ?? nowIso,
      };
    }

    const { documents } = validateGuards(input, incident);

    const accepted: string[] = [];
    const rejected: string[] = [];
    const seen = new Set<string>();
    for (const raw of input.to) {
      const email = normalizeEmail(raw);
      if (seen.has(email)) continue;
      seen.add(email);
      if (!isEmailValid(email)) {
        rejected.push(raw);
        continue;
      }
      if (ctx.mode === "fixture") {
        if (isSandboxAllowedRecipient(email, ctx.config.demoBankEmail)) {
          accepted.push(email);
        } else {
          rejected.push(raw);
        }
      } else {
        accepted.push(email);
      }
    }

    if (ctx.mode === "fixture") {
      if (accepted.length === 0) {
        const message =
          "Mode sandbox hanya mengirim ke alamat email demo; tidak mengirim ke alamat bank asli.";
        recordFailure(incident, input, message, nowIso);
        throw new ToolError("delivery_failed", message, {
          retryable: false,
          details: { rejected, accepted: [], mode: "sandbox" },
        });
      }
      if (ctx.config.smtpForceFail) {
        const message =
          "Simulasi kegagalan pengiriman SMTP (BELA_SMTP_FORCE_FAIL=1); tidak ada email terkirim.";
        recordFailure(incident, input, message, nowIso);
        throw new ToolError("delivery_failed", message, {
          retryable: true,
          details: { forcedFailure: true, rejected, accepted, mode: "sandbox" },
        });
      }

      const messageId = `demo-${randomUUID()}@bela.invalid`;
      const outboxId = `out_${randomUUID()}`;
      try {
        await ctx.repo.appendOutbox({
          id: outboxId,
          incidentId: input.incidentId,
          approvalId: input.approvalId,
          to: accepted,
          subject: input.subject,
          bodyText: input.bodyText,
          attachments: input.attachments.map((a) => a.documentId),
          messageId,
          createdAt: nowIso,
        });
      } catch (err) {
        const message = `Gagal menulis outbox demo: ${
          err instanceof Error ? err.message : String(err)
        }`;
        recordFailure(incident, input, message, nowIso);
        throw new ToolError("delivery_failed", message, {
          retryable: true,
          cause: err,
          details: { rejected, accepted, mode: "sandbox" },
        });
      }

      const attempt = nextAttempt(incident, input.idempotencyKey);
      incident.deliveries.push({
        id: `del_${randomUUID()}`,
        approvalId: input.approvalId,
        channel: "smtp_bank",
        toAddresses: accepted,
        subject: input.subject,
        documentIds: input.attachments.map((a) => a.documentId),
        idempotencyKey: input.idempotencyKey,
        status: "sent",
        messageId,
        attempt,
        sentAt: nowIso,
      });

      return { messageId, accepted, rejected, sentAt: nowIso };
    }

    // --- Mode live: SMTP nyata via nodemailer ---
    if (!ctx.config.smtp.configured || !ctx.config.smtp.host) {
      const message =
        "Mode pengiriman live memerlukan konfigurasi SMTP (SMTP_HOST, SMTP_PORT, dll.); email tidak dikirim.";
      recordFailure(incident, input, message, nowIso);
      throw new ToolError("not_configured", message, {
        retryable: false,
        details: { accepted, rejected, mode: "live" },
      });
    }
    if (accepted.length === 0) {
      const message =
        "Tidak ada alamat penerima yang valid untuk pengiriman live.";
      recordFailure(incident, input, message, nowIso);
      throw new ToolError("delivery_failed", message, {
        retryable: false,
        details: { rejected, accepted: [], mode: "live" },
      });
    }
    if (ctx.config.smtpForceFail) {
      const message =
        "Simulasi kegagalan pengiriman SMTP (BELA_SMTP_FORCE_FAIL=1); tidak ada email terkirim.";
      recordFailure(incident, input, message, nowIso);
      throw new ToolError("delivery_failed", message, {
        retryable: true,
        details: { forcedFailure: true, rejected, accepted, mode: "live" },
      });
    }

    const attachments: Array<{
      filename: string;
      content: Buffer;
      contentType: string;
    }> = [];
    for (const attachment of input.attachments) {
      const doc = documents.get(attachment.documentId);
      if (!doc) {
        throw new ToolError(
          "hash_mismatch",
          `Dokumen "${attachment.documentId}" tidak tersedia untuk dilampirkan.`,
        );
      }
      const data = await ctx.storage.get(doc.storageKey);
      if (!data) {
        const message = `Berkas dokumen "${attachment.documentId}" tidak ditemukan di storage (${doc.storageKey}).`;
        recordFailure(incident, input, message, nowIso);
        throw new ToolError("delivery_failed", message, {
          retryable: false,
          details: { documentId: attachment.documentId, accepted, rejected },
        });
      }
      const actualSha = createHash("sha256").update(data).digest("hex");
      if (actualSha !== attachment.sha256) {
        const message = `Hash berkas dokumen "${attachment.documentId}" di storage tidak cocok dengan hash persetujuan.`;
        recordFailure(incident, input, message, nowIso);
        throw new ToolError("hash_mismatch", message, {
          details: { documentId: attachment.documentId, expected: attachment.sha256, actual: actualSha },
        });
      }
      attachments.push({
        filename: `${doc.id}-FINAL.pdf`,
        content: data,
        contentType: "application/pdf",
      });
    }

    const transportOptions: {
      host: string;
      port: number;
      secure: boolean;
      connectionTimeout: number;
      greetingTimeout: number;
      socketTimeout: number;
      auth?: { user: string; pass: string };
    } = {
      host: ctx.config.smtp.host,
      port: ctx.config.smtp.port,
      secure: ctx.config.smtp.secure,
      connectionTimeout: SMTP_TIMEOUT_MS,
      greetingTimeout: SMTP_TIMEOUT_MS,
      socketTimeout: SMTP_TIMEOUT_MS,
    };
    if (ctx.config.smtp.user) {
      transportOptions.auth = {
        user: ctx.config.smtp.user,
        pass: ctx.config.smtp.password ?? "",
      };
    }
    const transporter = nodemailer.createTransport(transportOptions);
    try {
      const info = await transporter.sendMail({
        from: ctx.config.mailFrom,
        to: accepted,
        subject: input.subject,
        text: input.bodyText,
        attachments,
      });
      const infoAccepted = Array.isArray(info.accepted)
        ? info.accepted.map(String)
        : accepted;
      const infoRejected = Array.isArray(info.rejected)
        ? info.rejected.map(String)
        : [];
      if (infoAccepted.length === 0) {
        const message =
          "SMTP tidak menerima satu pun penerima; email tidak terkirim.";
        recordFailure(incident, input, message, nowIso);
        throw new ToolError("delivery_failed", message, {
          retryable: true,
          details: { accepted: infoAccepted, rejected: [...rejected, ...infoRejected] },
        });
      }
      const messageId =
        typeof info.messageId === "string" && info.messageId.trim()
          ? info.messageId
          : infoRejected.length === 0
            ? `smtp-${randomUUID()}@bela.invalid`
            : "";
      if (!messageId) {
        const message = "SMTP tidak mengembalikan messageId; status pengiriman tidak pasti.";
        recordFailure(incident, input, message, nowIso);
        throw new ToolError("delivery_failed", message, {
          retryable: true,
          details: { accepted: infoAccepted, rejected: infoRejected },
        });
      }
      const attempt = nextAttempt(incident, input.idempotencyKey);
      incident.deliveries.push({
        id: `del_${randomUUID()}`,
        approvalId: input.approvalId,
        channel: "smtp_bank",
        toAddresses: infoAccepted,
        subject: input.subject,
        documentIds: input.attachments.map((a) => a.documentId),
        idempotencyKey: input.idempotencyKey,
        status: "sent",
        messageId,
        attempt,
        sentAt: nowIso,
      });
      return {
        messageId,
        accepted: infoAccepted,
        rejected: [...rejected, ...infoRejected],
        sentAt: nowIso,
      };
    } catch (err) {
      if (err instanceof ToolError) throw err;
      const message = `Pengiriman SMTP gagal: ${
        err instanceof Error ? err.message : String(err)
      }`;
      recordFailure(incident, input, message, nowIso);
      throw new ToolError("delivery_failed", message, {
        retryable: true,
        cause: err,
        details: { accepted, rejected },
      });
    }
  },
};
