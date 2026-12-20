/**
 * BELA — helper unggah: deteksi duplikat (L16-05) dan pemetaan pesan error
 * unggah berdasarkan status insiden (L16-07).
 *
 * Kontrak server saat ini (src/app/api/incidents/[id]/evidence/route.ts):
 * - unggahan baru -> HTTP 201 + envelope insiden;
 * - duplikat -> HTTP 200 + envelope insiden tanpa field `duplikat` eksplisit.
 * Helper ini membaca flag eksplisit bila suatu saat tersedia (beberapa bentuk
 * field/wrapper wajar), dan memakai status HTTP 200 sebagai sinyal fallback
 * yang memang dikirim route unggah untuk duplikat.
 */

type Rec = Record<string, unknown>;

function isRec(v: unknown): v is Rec {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export interface HasilDeteksiDuplikat {
  duplikat: boolean;
  duplikatDari?: string;
  alasan: "flag" | "status" | "http-status" | "tidak";
}

const STATUS_DUPLIKAT = new Set([
  "duplikat",
  "duplicate",
  "duplicated",
  "already_exists",
  "already_uploaded",
]);

function teks(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

function periksaObjek(
  rec: Rec,
  fileName?: string,
): { duplikat: boolean; duplikatDari?: string; tipe: "flag" | "status" } | null {
  const flagKeys = [
    "duplicate",
    "duplikat",
    "isDuplicate",
    "is_duplicate",
    "isDuplikat",
    "is_duplikat",
    "duplicated",
  ];
  let duplikatDari: string | undefined;
  const dariField =
    teks(rec.duplikatDari) ??
    teks(rec.duplicateOf) ??
    teks(rec.duplicate_of) ??
    teks(rec.duplikat_dari) ??
    teks(rec.duplicateId) ??
    teks(rec.duplicate_id);
  if (dariField) duplikatDari = dariField;
  for (const k of flagKeys) {
    if (rec[k] === true) return { duplikat: true, duplikatDari, tipe: "flag" };
  }
  if (dariField) return { duplikat: true, duplikatDari, tipe: "flag" };

  for (const k of ["status", "statusUnggah", "uploadStatus", "result", "state"]) {
    const v = teks(rec[k]);
    if (v && STATUS_DUPLIKAT.has(v.toLowerCase())) {
      return { duplikat: true, duplikatDari, tipe: "status" };
    }
  }

  const err = isRec(rec.error) ? rec.error : null;
  if (err) {
    const code = String(err.code ?? "").toUpperCase();
    if (code.includes("DUP")) return { duplikat: true, duplikatDari, tipe: "flag" };
  }
  const code = String(rec.code ?? "").toUpperCase();
  if (code.includes("DUP")) return { duplikat: true, duplikatDari, tipe: "flag" };

  // Daftar bukti di envelope: cari item dengan nama berkas sama yang ditandai duplikat.
  for (const listKey of ["bukti", "evidence", "buktiList"]) {
    const list = rec[listKey];
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (!isRec(item)) continue;
      const itemDup =
        teks(item.duplikatDari) ??
        teks(item.duplicateOf) ??
        teks(item.duplicate_of) ??
        teks(item.duplikat_dari);
      if (!itemDup) continue;
      const itemName = teks(item.fileName) ?? teks(item.file_name) ?? teks(item.name);
      if (!fileName || !itemName || itemName === fileName) {
        return { duplikat: true, duplikatDari: itemDup, tipe: "flag" };
      }
    }
  }
  return null;
}

function kumpulkanObjek(data: unknown): Rec[] {
  const out: Rec[] = [];
  const lihat = (v: unknown, depth: number) => {
    if (!isRec(v) || depth > 3) return;
    out.push(v);
    for (const k of ["data", "result", "hasil", "upload", "response", "payload"]) {
      const child = v[k];
      if (isRec(child)) lihat(child, depth + 1);
    }
  };
  lihat(data, 0);
  return out;
}

export function deteksiDuplikatUnggahan(
  data: unknown,
  httpStatus?: number,
  fileName?: string,
): HasilDeteksiDuplikat {
  let adaFlagNonDuplikat = false;
  for (const rec of kumpulkanObjek(data)) {
    for (const k of ["duplicate", "duplikat", "isDuplicate", "is_duplicate"]) {
      if (rec[k] === false) adaFlagNonDuplikat = true;
    }
    if (rec.created === true || rec.createdNew === true || rec.baru === true) {
      adaFlagNonDuplikat = true;
    }
    const hit = periksaObjek(rec, fileName);
    if (hit?.duplikat) {
      return {
        duplikat: true,
        ...(hit.duplikatDari ? { duplikatDari: hit.duplikatDari } : {}),
        alasan: hit.tipe,
      };
    }
  }
  // Route unggah mengembalikan 201 untuk berkas baru dan 200 untuk duplikat.
  if (httpStatus === 200 && !adaFlagNonDuplikat) {
    return { duplikat: true, alasan: "http-status" };
  }
  return { duplikat: false, alasan: "tidak" };
}

/**
 * Pesan error unggah yang jujur sesuai status insiden saat ini (L16-07).
 * Backend saat ini masih mengirim pesan "Batalkan persetujuan dulu..." untuk
 * status `terkirim`; UI membedakan sendiri berdasarkan status insiden.
 */
export function pesanUploadDitolak(params: {
  statusInsiden?: string | null;
  code?: string | null;
  httpStatus?: number | null;
  message?: string | null;
}): string {
  const status = String(params.statusInsiden ?? "").toLowerCase();
  const code = String(params.code ?? "").toUpperCase();
  const konflikStatus =
    code === "ILLEGAL_TRANSITION" ||
    code === "APPROVAL_LOCKED" ||
    code === "APPROVAL_REQUIRED" ||
    params.httpStatus === 409;
  if (konflikStatus) {
    const pesanServer = teks(params.message);
    const statusDariPesan = pesanServer
      ? /\(status:\s*([a-z_]+)\)/i.exec(pesanServer)?.[1]?.toLowerCase()
      : undefined;
    const statusEfektif = statusDariPesan || status;
    if (statusEfektif === "terkirim") {
      return "Insiden sudah terkirim; bukti tidak dapat ditambah.";
    }
    if (statusEfektif === "disetujui") {
      return "Batalkan persetujuan dulu sebelum menambah bukti.";
    }
    if (pesanServer) return pesanServer;
    return "Unggahan belum bisa diterima pada status insiden ini.";
  }
  return teks(params.message) ?? "Unggahan belum bisa diterima pada status insiden ini.";
}
