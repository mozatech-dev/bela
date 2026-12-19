/**
 * BELA — tool `calendar.schedule`.
 *
 * Membuat tindak lanjut terjadwal dan berkas `.ics` lokal di object storage.
 * Guard: insiden wajib ada di konteks, berstatus `disetujui` atau `terkirim`,
 * dan memiliki approval Gerbang 2 aktif yang cocok dengan `approvalId`.
 * Caller (orkestrator/service) yang menyimpan FollowupRecord ke agregat.
 */

import { randomUUID } from "node:crypto";

import { z } from "zod";

import type {
  CalendarScheduleInput,
  CalendarScheduleOutput,
} from "../contracts/tools";
import { ToolError } from "./errors";
import type { ToolImpl } from "./tool";

const ISO_DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})?$/;

export interface BuildIcsInput {
  uid: string;
  title: string;
  scheduledFor: string;
  now: Date;
  note?: string;
  durationMinutes?: number;
}

function icsEscape(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function toIcsUtc(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

/** Bangun konten ICS deterministik (diberikan uid + now + scheduledFor). */
export function buildIcs(input: BuildIcsInput): string {
  const start = new Date(input.scheduledFor);
  if (Number.isNaN(start.getTime())) {
    throw new Error(`scheduledFor tidak valid: ${input.scheduledFor}`);
  }
  const durationMinutes = input.durationMinutes ?? 30;
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
  const descParts = [
    `Pengingat tindak lanjut laporan BELA: ${input.title}`,
    "Cek status tindak lanjut laporan Anda.",
  ];
  if (input.note && input.note.trim()) {
    descParts.push(input.note.trim());
  }
  descParts.push("Data sintetis/demo — jangan masukkan PII asli.");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BELA//Tindak Lanjut Laporan//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${icsEscape(input.uid)}`,
    `DTSTAMP:${toIcsUtc(input.now)}`,
    `DTSTART:${toIcsUtc(start)}`,
    `DTEND:${toIcsUtc(end)}`,
    `SUMMARY:${icsEscape(`Tindak lanjut laporan BELA - ${input.title}`)}`,
    `DESCRIPTION:${icsEscape(descParts.join(" "))}`,
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.join("\r\n")}\r\n`;
}

const inputSchema = z.object({
  incidentId: z.string().min(1),
  approvalId: z.string().min(1),
  title: z.string().min(1),
  scheduledFor: z.string().min(1),
  channel: z.enum(["email_reminder", "ics_download"]),
  note: z.string().optional(),
});

export const calendarScheduleTool: ToolImpl<
  CalendarScheduleInput,
  CalendarScheduleOutput
> = {
  id: "calendar.schedule",
  description: "Jadwalkan follow up tindak lanjut laporan.",
  status: "implemented",
  cacheable: false,
  liveCapable: false,
  autoFallback: false,
  inputSchema,
  async run(input, ctx) {
    const incident = ctx.incident;
    if (!incident) {
      throw new ToolError(
        "approval_required",
        "calendar.schedule memerlukan konteks insiden dengan approval Gerbang 2 yang valid.",
      );
    }
    if (incident.id !== input.incidentId) {
      throw new ToolError(
        "invalid_input",
        `incidentId "${input.incidentId}" tidak cocok dengan insiden pada konteks.`,
      );
    }
    if (incident.status !== "disetujui" && incident.status !== "terkirim") {
      throw new ToolError(
        "approval_required",
        `Insiden berstatus "${incident.status}"; tindak lanjut hanya untuk laporan yang sudah disetujui.`,
      );
    }
    const approval =
      incident.approvals.find((a) => a.id === input.approvalId) ?? null;
    if (!approval || approval.gate !== 2) {
      throw new ToolError(
        "approval_required",
        `Persetujuan Gerbang 2 dengan id "${input.approvalId}" tidak ditemukan.`,
      );
    }
    if (approval.revokedAt) {
      throw new ToolError(
        "approval_required",
        `Persetujuan "${input.approvalId}" sudah dicabut; tindak lanjut dibatalkan.`,
      );
    }

    const scheduledFor = input.scheduledFor.trim();
    if (
      !ISO_DATETIME_RE.test(scheduledFor) ||
      Number.isNaN(Date.parse(scheduledFor))
    ) {
      throw new ToolError(
        "invalid_input",
        `scheduledFor harus berupa tanggal ISO-8601 dengan zona waktu (didapat "${input.scheduledFor}").`,
      );
    }

    const now = ctx.now();
    const followupId = `fu_${randomUUID()}`;
    const uid = `${followupId}@bela.invalid`;
    let ics: string;
    try {
      ics = buildIcs({
        uid,
        title: input.title,
        scheduledFor,
        now,
        note: input.note,
      });
    } catch (err) {
      throw new ToolError(
        "invalid_input",
        err instanceof Error ? err.message : "scheduledFor tidak valid.",
        { cause: err },
      );
    }
    const storageKey = `incidents/${input.incidentId}/followups/${followupId}.ics`;
    await ctx.storage.put(
      storageKey,
      ics,
      "text/calendar; charset=utf-8",
    );
    return {
      followupId,
      scheduledFor,
      channel: input.channel,
      status: "scheduled",
      icsToken: storageKey,
    };
  },
};
