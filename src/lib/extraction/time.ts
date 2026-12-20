/**
 * BELA — utilitas tanggal acuan dengan timezone eksplisit (L3-11).
 *
 * Default memakai Asia/Jakarta (WIB) agar tanggal acuan tidak bergantung pada
 * timezone host/server (mis. UTC di Railway). Env `BELA_REFERENCE_TIMEZONE`
 * dapat meng-override timezone (nama IANA, mis. "UTC") bila diperlukan.
 */

export const DEFAULT_REFERENCE_TIMEZONE = "Asia/Jakarta";

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date(0));
    return true;
  } catch {
    return false;
  }
}

export function resolveReferenceTimeZone(explicit?: string | null): string {
  const candidate = (explicit ?? process.env.BELA_REFERENCE_TIMEZONE ?? "").trim();
  if (candidate && isValidTimeZone(candidate)) return candidate;
  return DEFAULT_REFERENCE_TIMEZONE;
}

/** Format tanggal YYYY-MM-DD pada timezone yang diberikan (default Asia/Jakarta). */
export function formatReferenceDate(
  date: Date,
  timeZone?: string | null,
): string {
  const tz = resolveReferenceTimeZone(timeZone);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const pick = (type: string): string =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}
