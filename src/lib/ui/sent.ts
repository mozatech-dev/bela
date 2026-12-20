/**
 * BELA — helper follow-up/ICS (L16-06) dan teks atribusi Sent screen (X-01).
 */

type Rec = Record<string, unknown>;

function isRec(v: unknown): v is Rec {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/**
 * Ambil URL unduhan .ics dari objek followUp hanya bila URL same-origin yang
 * aman (path diawali "/" dan bukan "//"). Jangan mengarang endpoint; bila
 * server belum mengirim field URL, hasilnya null.
 */
export function urlIcsAman(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s) return null;
  if (s.startsWith("/") && !s.startsWith("//") && !s.includes("\\")) return s;
  return null;
}

/** Baca field ICS dari beberapa bentuk wajar (`icsUrl`, `icsDownloadUrl`, `ics.url`, ...). */
export function ambilUrlIcs(fuRaw: unknown): string | null {
  if (!isRec(fuRaw)) return null;
  const candidates: unknown[] = [
    fuRaw.icsUrl,
    fuRaw.ics_url,
    fuRaw.icsDownloadUrl,
    fuRaw.ics_download_url,
    fuRaw.kalenderUrl,
    fuRaw.kalender_url,
    fuRaw.downloadUrl,
    fuRaw.download_url,
    fuRaw.urlIcs,
    fuRaw.url_ics,
  ];
  if (typeof fuRaw.ics === "string") candidates.push(fuRaw.ics);
  if (isRec(fuRaw.ics)) {
    candidates.push(fuRaw.ics.url, fuRaw.ics.href, fuRaw.ics.downloadUrl);
  }
  if (isRec(fuRaw.kalender)) {
    candidates.push(fuRaw.kalender.url, fuRaw.kalender.href);
  }
  for (const c of candidates) {
    const url = urlIcsAman(c);
    if (url) return url;
  }
  return null;
}

/** Atribusi angka pembanding di layar terkirim — selaras dengan landing/README. */
export const CAPTION_WAKTU_LAPOR =
  "80% korban baru melapor ke IASC setelah 12 jam (IASC/OJK via Kontan, 17 Nov 2026). Angka timer dari timestamp server; tidak diedit.";

export const FOLLOWUP_INFO_TANPA_ICS =
  "Pengingat follow-up tercatat di BELA. Unduhan kalender (.ics) belum tersedia saat ini.";

export const FOLLOWUP_INFO_DENGAN_ICS =
  "Pengingat follow-up tercatat di BELA. Unduh berkas kalender (.ics) untuk menambahkan pengingat.";
