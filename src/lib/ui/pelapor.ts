/**
 * BELA — validasi ringan & pembersihan data pelapor opsional (LEAD-03).
 * Semua field opsional; kosong selalu valid dan tidak dikirim ke API.
 */

export interface PelaporInput {
  name?: string;
  phone?: string;
  email?: string;
}

export interface GalatPelapor {
  name?: string;
  phone?: string;
  email?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function bersihkanPelapor(input: PelaporInput | null | undefined): PelaporInput {
  const out: PelaporInput = {};
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const phone = typeof input?.phone === "string" ? input.phone.trim() : "";
  const email = typeof input?.email === "string" ? input.email.trim() : "";
  if (name) out.name = name;
  if (phone) out.phone = phone;
  if (email) out.email = email;
  return out;
}

export function validasiPelapor(input: PelaporInput | null | undefined): GalatPelapor {
  const bersih = bersihkanPelapor(input);
  const galat: GalatPelapor = {};
  if (bersih.name && bersih.name.length > 120) {
    galat.name = "Nama pelapor maksimal 120 karakter.";
  }
  if (bersih.phone) {
    const digits = bersih.phone.replace(/\D/g, "");
    const formatWajar = /^[+]?[0-9\s().-]+$/.test(bersih.phone);
    if (!formatWajar || digits.length < 8 || digits.length > 15) {
      galat.phone = "Nomor telepon hanya angka, 8–15 digit.";
    }
  }
  if (bersih.email && !EMAIL_RE.test(bersih.email)) {
    galat.email = "Format email belum sesuai, mis. nama@contoh.id.";
  }
  return galat;
}
