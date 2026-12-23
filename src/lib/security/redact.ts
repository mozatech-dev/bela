/**
 * BELA: redaksi PII/teks mentah untuk jejak audit & toolCalls (L04-04/J-07,
 * SEC-10). Modul murni tanpa I/O; dipakai saat menulis audit/toolCall dan
 * sekali lagi saat mengekspor /audit untuk melindungi data lama.
 */

import { createHash } from "node:crypto";

const SECRET_KEY_RE =
  /password|passwd|secret|token|authorization|cookie|sessionHash|session_hash/i;
const STORAGE_KEY_RE = /^(storageKey|storage_key|icsStorageKey|ics_storage_key|icsToken|imageBase64|image_base64)$/i;
const SNAPSHOT_KEY_RE = /^(dataSnapshot|data_snapshot|snapshot)$/i;
const RAW_TEXT_KEY_RE = /^(rawText|raw_text|ocrText|ocr_text|rawOcr|textContent|text_content)$/i;
const LINES_KEY_RE = /^(lines|ocrLines|visionLines)$/i;
const NAME_KEY_RE =
  /^(name|nama|victimName|sellerName|accountHolder|holderName|pelaporName|counterpartyName|pemilikRekening)$/i;
const PHONE_KEY_RE = /^(phone|telepon|telp|wa|whatsapp|phoneNumber|nomorTelepon)$/i;
const ACCOUNT_KEY_RE = /^(accountNumber|account_number|accountNo|account_no|norek|rekening|cardNumber)$/i;
const EMAIL_KEY_RE = /^(email|surel|emailAddress)$/i;
const EMAIL_LIST_KEY_RE = /^(to|toAddresses|to_addresses|accepted|emailBank|email_bank)$/i;
const BODY_KEY_RE = /^(bodyText|body_text|body|rawLabel)$/i;
const OMIT_VALUE_KEY_RE = /^(newValue|new_value|oldValue|old_value)$/i;
const SUMMARY_KEY_RE = /^(oldValueSummary|newValueSummary|valueSummary)$/i;

function hashText(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function maskName(value: unknown): string {
  if (typeof value !== "string") return "[nama disamarkan]";
  const trimmed = value.trim();
  if (!trimmed) return "[nama disamarkan]";
  return trimmed
    .split(/\s+/)
    .map((part) => {
      const clean = part.replace(/[^\p{L}\p{N}]/gu, "");
      if (!clean) return "";
      return `${clean[0]}${"•".repeat(Math.min(6, Math.max(2, clean.length - 1)))}`;
    })
    .filter(Boolean)
    .join(" ") || "[nama disamarkan]";
}

export function maskAccount(value: unknown): string {
  const digits = String(value ?? "").replace(/\D+/g, "");
  if (!digits) return "[rekening disamarkan]";
  if (digits.length <= 4) return "••••";
  return `${digits.slice(0, 4)}••••${digits.slice(-3)}`;
}

export function maskPhone(value: unknown): string {
  const digits = String(value ?? "").replace(/\D+/g, "");
  if (!digits) return "[telepon disamarkan]";
  if (digits.length <= 4) return "••••";
  return `${digits.slice(0, 4)}••••${digits.slice(-3)}`;
}

export function maskEmail(value: unknown): string {
  const raw = String(value ?? "").trim();
  const at = raw.indexOf("@");
  if (at <= 0) return "[email disamarkan]";
  const local = raw.slice(0, at);
  const domain = raw.slice(at + 1);
  return `${local[0]}***@${domain}`;
}

export function summarizeText(value: unknown): string {
  if (Array.isArray(value)) {
    const text = value.map((v) => String(v)).join("\n");
    return `[${value.length} baris teks mentah dihapus; sha256=${hashText(text).slice(0, 16)}]`;
  }
  const text = typeof value === "string" ? value : JSON.stringify(value ?? null);
  return `[teks mentah dihapus; ${text.length} karakter; sha256=${hashText(text).slice(0, 16)}]`;
}

function scrubString(text: string, max = 500): string {
  let out = text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, (m) =>
      maskEmail(m),
    )
    .replace(/\b\d{8,}\b/g, (m) => maskAccount(m));
  if (out.length > max) out = `${out.slice(0, max - 3)}...`;
  return out;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function redactScalarByPath(path: string | null, value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (path) {
    if (/accountNumber|account_number|accountNo|norek|rekening/i.test(path)) {
      return maskAccount(value);
    }
    if (/(^|\.)phone$|telepon|phoneNumber/i.test(path)) {
      return maskPhone(value);
    }
    if (/(^|\.)email$|emailAddress/i.test(path)) {
      return maskEmail(value);
    }
    if (/\.(name|accountHolder|sellerName)$/i.test(path)) {
      return maskName(value);
    }
  }
  if (typeof value === "string") return scrubString(value, 160);
  if (typeof value === "number" || typeof value === "boolean") return value;
  return summarizeText(value);
}

function redactValueInternal(
  value: unknown,
  depth: number,
  contextPath: string | null,
): unknown {
  if (depth > 7) return "[truncated]";
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    return "[binary omitted]";
  }
  if (typeof value === "string") return scrubString(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((v) => redactValueInternal(v, depth + 1, contextPath));
  }
  if (isPlainObject(value)) {
    const localPath =
      typeof value.path === "string" && value.path.length > 0
        ? value.path
        : contextPath;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (STORAGE_KEY_RE.test(k)) continue; // SEC-10: jangan bocorkan storageKey internal
      if (SNAPSHOT_KEY_RE.test(k)) continue; // dataSnapshot tidak disimpan mentah
      if (OMIT_VALUE_KEY_RE.test(k)) continue; // newValue mentah -> cukup *Summary
      if (SECRET_KEY_RE.test(k)) {
        out[k] = "[redacted]";
        continue;
      }
      if (RAW_TEXT_KEY_RE.test(k)) {
        out[k] = summarizeText(v);
        continue;
      }
      if (LINES_KEY_RE.test(k) && Array.isArray(v)) {
        out[k] = summarizeText(v);
        continue;
      }
      if (BODY_KEY_RE.test(k) && typeof v === "string") {
        out[k] = summarizeText(v);
        continue;
      }
      if (ACCOUNT_KEY_RE.test(k)) {
        out[k] = maskAccount(v);
        continue;
      }
      if (PHONE_KEY_RE.test(k)) {
        out[k] = maskPhone(v);
        continue;
      }
      if (EMAIL_KEY_RE.test(k)) {
        out[k] = maskEmail(v);
        continue;
      }
      if (EMAIL_LIST_KEY_RE.test(k)) {
        if (Array.isArray(v)) out[k] = v.map((x) => maskEmail(x));
        else out[k] = maskEmail(v);
        continue;
      }
      if (NAME_KEY_RE.test(k)) {
        out[k] = maskName(v);
        continue;
      }
      if (SUMMARY_KEY_RE.test(k)) {
        out[k] = redactScalarByPath(localPath, v);
        continue;
      }
      if (k === "raw" && typeof v === "string") {
        out[k] = summarizeText(v);
        continue;
      }
      if (k === "value" && localPath) {
        out[k] = isPlainObject(v) || Array.isArray(v)
          ? redactValueInternal(v, depth + 1, localPath)
          : redactScalarByPath(localPath, v);
        continue;
      }
      out[k] = redactValueInternal(v, depth + 1, localPath);
    }
    return out;
  }
  return value;
}

/** Redaksi generik untuk payload audit, output tool, dan metadata langkah. */
export function redactForAudit(value: unknown): unknown {
  return redactValueInternal(value, 0, null);
}

export function redactAuditPayload(
  payload: Record<string, unknown> | undefined,
): Record<string, unknown> {
  if (!payload) return {};
  const redacted = redactValueInternal(payload, 0, null);
  return isPlainObject(redacted) ? redacted : {};
}

/** Ringkasan aman untuk nilai field (dipakai auditValueSummary & fact.corrected). */
export function safeFieldSummary(path: string, value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (/accountNumber/i.test(path)) return maskAccount(value);
  if (/(^|\.)phone$|telepon/i.test(path)) return maskPhone(value);
  if (/(^|\.)email$|emailAddress/i.test(path)) return maskEmail(value);
  if (/\.(name|accountHolder|sellerName)$/i.test(path)) return maskName(value);
  if (isPlainObject(value) || Array.isArray(value)) {
    const redacted = redactForAudit(value);
    const text = JSON.stringify(redacted);
    return text.length > 120 ? `${text.slice(0, 117)}...` : text;
  }
  const text =
    typeof value === "string"
      ? scrubString(value, 120)
      : typeof value === "number" || typeof value === "boolean"
        ? String(value)
        : JSON.stringify(value);
  return text.length > 120 ? `${text.slice(0, 117)}...` : text;
}
