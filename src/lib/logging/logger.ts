/**
 * BELA — log terstruktur tanpa PII/secret. Semua field disanitasi dengan
 * redaktur audit; pesan error dipotong dan dibersihkan dari URL kredensial.
 */

import { redactForAudit } from "../security/redact";

export type LogLevel = "info" | "warn" | "error";

export function sanitizeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error ?? "");
  return raw
    .replace(/postgres(?:ql)?:\/\/[^\s]+/gi, "postgresql://***")
    .replace(/\b(password|passwd|secret|token|authorization)\s*[=:]\s*[^\s,;]+/gi, "$1=***")
    .replace(/[\u0000-\u001f]/g, " ")
    .slice(0, 300);
}

export function logStructured(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown> = {},
): void {
  const sanitized = redactForAudit({
    ...fields,
    ...(fields.errorMessage !== undefined
      ? { errorMessage: sanitizeErrorMessage(fields.errorMessage) }
      : {}),
  }) as Record<string, unknown>;
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    event,
    ...sanitized,
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export function logError(
  event: string,
  error: unknown,
  fields: Record<string, unknown> = {},
): void {
  const pg = error as { code?: unknown; constraint?: unknown; detail?: unknown } | null;
  const pgFields: Record<string, unknown> = {};
  if (pg && typeof pg.code === "string") pgFields.errorCode = pg.code;
  if (pg && typeof pg.constraint === "string") pgFields.errorConstraint = pg.constraint;
  if (pg && typeof pg.detail === "string") {
    pgFields.errorDetail = sanitizeErrorMessage(pg.detail);
  }
  logStructured("error", event, {
    ...fields,
    ...pgFields,
    errorName: error instanceof Error ? error.name : "Error",
    errorMessage: sanitizeErrorMessage(error),
  });
}
