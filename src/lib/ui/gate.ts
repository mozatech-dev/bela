/**
 * BELA — aturan Gerbang 1 & Gerbang 2 (UX-FLOW §4, §10.5; EXTRAKSI §4).
 *
 * Gerbang 1 lulus = kelengkapan.siapGerbang1:
 *   - tidak ada field wajib belum_ada / konflik
 *   - tidak ada pertanyaan prioritas tinggi terbuka
 *   - field wajib berkeyakinan Rendah (< 70%) wajib sudah dikonfirmasi/dikoreksi
 * Field belum_diverifikasi berkeyakinan Tinggi/Sedang boleh tetap `perlu_dicek`
 * dan TIDAK memblokir Gerbang 1.
 */

import type { ReportDraft } from "../contracts/report";
import { buildFieldRows, labelField, REQUIRED_PATHS } from "./mapping";
import type { DokumenUI, OpenQuestion, PertanyaanUI } from "./types";

export interface Gate1Blocker {
  path?: string;
  label: string;
  alasan: "belum_ada" | "konflik" | "rendah" | "pertanyaan_tinggi" | "server";
  detail: string;
}

export interface Gate1Evaluation {
  totalFieldWajib: number;
  fieldSelesai: number;
  wajibKosong: string[];
  wajibKonflik: string[];
  pertanyaanTinggiTerbuka: number;
  lulus: boolean;
  blockers: Gate1Blocker[];
  teksProgres: string;
  teksBantuan: string;
}

export function pertanyaanTerbuka(
  q: Pick<OpenQuestion, "priority"> & {
    status?: string;
    jawaban?: unknown;
    jawabanValue?: unknown;
  },
): boolean {
  const st = String(q.status ?? "terbuka").toLowerCase();
  if (["dijawab", "dilewati", "answered", "skipped", "closed"].includes(st)) return false;
  if ("jawaban" in q && q.jawaban !== undefined && q.jawaban !== null) return false;
  if (q.jawabanValue !== undefined && q.jawabanValue !== null) return false;
  return true;
}

export function pertanyaanUntukGate(
  draft: ReportDraft,
  questions?: PertanyaanUI[],
): Array<Pick<OpenQuestion, "id" | "field" | "priority" | "question"> & { status?: string; jawaban?: unknown }> {
  if (questions && questions.length > 0) return questions;
  const draftQuestions = Array.isArray(draft.openQuestions) ? draft.openQuestions : [];
  return draftQuestions.map((q) => ({ ...q, status: "terbuka" }));
}

export interface Gerbang1ServerHint {
  totalFieldWajib?: number;
  fieldSelesai?: number;
  wajibKosong?: string[];
  wajibKonflik?: string[];
  pertanyaanTinggiTerbuka?: number;
  lulus?: boolean;
}

export interface EvaluasiGerbang1Input {
  draft: ReportDraft;
  pertanyaan?: PertanyaanUI[];
  /**
   * Ringkasan Gerbang 1 dari server (bila ada). Server membatasi daftar
   * `pertanyaan` terbuka untuk tampilan (maks. 3), sehingga jumlah pertanyaan
   * tinggi terbuka yang sebenarnya diambil dari ringkasan server.
   */
  gerbangServer?: Gerbang1ServerHint | null;
}

export function evaluasiGerbang1({
  draft,
  pertanyaan,
  gerbangServer,
}: EvaluasiGerbang1Input): Gate1Evaluation {
  const rows = buildFieldRows(draft);
  const required = rows.filter((r) => r.wajib);

  const kosongSet = new Set<string>(draft.kelengkapan?.wajibKosong ?? []);
  const konflikSet = new Set<string>(draft.kelengkapan?.wajibKonflik ?? []);

  for (const r of required) {
    if (r.statusUI === "konflik") {
      konflikSet.add(r.path);
    } else if (r.statusUI === "belum_ada" || r.field.value === null || r.field.value === undefined) {
      kosongSet.add(r.path);
    }
  }
  // Path di wajibKonflik tidak dihitung kosong.
  for (const p of konflikSet) kosongSet.delete(p);

  const wajibKosong = [...kosongSet];
  const wajibKonflik = [...konflikSet];

  const openQuestions = pertanyaanUntukGate(draft, pertanyaan).filter((q) => pertanyaanTerbuka(q));
  const pertanyaanTinggiLokal = openQuestions.filter((q) => q.priority === "tinggi").length;
  const pertanyaanTinggiServer = gerbangServer?.pertanyaanTinggiTerbuka;
  const pertanyaanTinggiTerbuka = Math.max(
    pertanyaanTinggiLokal,
    typeof pertanyaanTinggiServer === "number" && Number.isFinite(pertanyaanTinggiServer)
      ? Math.max(0, Math.round(pertanyaanTinggiServer))
      : 0,
  );

  const rendahRows = required.filter(
    (r) =>
      r.statusUI === "perlu_dicek" &&
      r.tingkat === "rendah" &&
      r.field.value !== null &&
      r.field.value !== undefined,
  );

  let fieldSelesai = 0;
  const blockers: Gate1Blocker[] = [];

  for (const p of wajibKosong) {
    blockers.push({
      path: p,
      label: labelField(p),
      alasan: "belum_ada",
      detail: `${labelField(p)} belum ada`,
    });
  }
  for (const p of wajibKonflik) {
    blockers.push({
      path: p,
      label: labelField(p),
      alasan: "konflik",
      detail: `${labelField(p)} perlu Anda pilih`,
    });
  }
  for (const r of required) {
    if (konflikSet.has(r.path) || kosongSet.has(r.path)) continue;
    const adaNilai = r.field.value !== null && r.field.value !== undefined;
    const siap =
      adaNilai &&
      (r.statusUI === "terverifikasi" ||
        r.statusUI === "dikoreksi_manusia" ||
        (r.statusUI === "perlu_dicek" && r.tingkat !== "rendah"));
    if (siap) fieldSelesai += 1;
  }
  for (const r of rendahRows) {
    blockers.push({
      path: r.path,
      label: r.label,
      alasan: "rendah",
      detail: `${r.label} berkeyakinan rendah — perlu dikonfirmasi atau dikoreksi`,
    });
  }
  if (pertanyaanTinggiTerbuka > 0) {
    blockers.push({
      label: `${pertanyaanTinggiTerbuka} pertanyaan wajib terbuka`,
      alasan: "pertanyaan_tinggi",
      detail: `${pertanyaanTinggiTerbuka} pertanyaan wajib masih menunggu jawaban Anda`,
    });
  }

  const serverSiap = draft.kelengkapan?.siapGerbang1;
  const serverLulus = gerbangServer?.lulus;
  if ((serverSiap === false || serverLulus === false) && blockers.length === 0) {
    blockers.push({
      label: "Kelengkapan laporan belum memenuhi Gerbang 1",
      alasan: "server",
      detail: "Lengkapi field wajib dan jawab pertanyaan wajib terlebih dahulu.",
    });
  }

  const lulus = serverSiap !== false && serverLulus !== false && blockers.length === 0;
  const totalFieldWajib = REQUIRED_PATHS.length;

  const teksProgres = `Gerbang 1 · Validasi fakta — ${fieldSelesai} dari ${totalFieldWajib} field wajib siap; ${pertanyaanTinggiTerbuka} pertanyaan tinggi terbuka`;

  let teksBantuan: string;
  if (lulus) {
    teksBantuan = "Semua field wajib siap. Periksa dokumen, lalu tekan Setujui.";
  } else {
    const labels = blockers.map((b) => b.label);
    teksBantuan = `Setujui aktif setelah selesai: ${labels.join("; ")}.`;
  }

  return {
    totalFieldWajib,
    fieldSelesai,
    wajibKosong,
    wajibKonflik,
    pertanyaanTinggiTerbuka,
    lulus,
    blockers,
    teksProgres,
    teksBantuan,
  };
}

export interface KesiapanDokumen {
  siap: boolean;
  dokumenSiap: number;
  dokumenTotal: number;
  alasan: string[];
}

/** Guard Gerbang 2: semua dokumen siap (bukan usang/belum_ada) dan ber-watermark DRAFT. */
export function evaluasiDokumenSiap(docs: DokumenUI[]): KesiapanDokumen {
  if (!docs || docs.length === 0) {
    return {
      siap: false,
      dokumenSiap: 0,
      dokumenTotal: 0,
      alasan: ["Dokumen belum dibuat — tunggu agen selesai merakit dokumen."],
    };
  }
  const alasan: string[] = [];
  let siapCount = 0;
  for (const d of docs) {
    if (d.error) {
      alasan.push(`${d.judul || "Dokumen"} gagal dirakit — coba rakit ulang.`);
      continue;
    }
    if (d.status === "usang") {
      alasan.push(`${d.judul || "Dokumen"} perlu dirakit ulang karena ada koreksi.`);
      continue;
    }
    if (d.status === "belum_ada") {
      alasan.push(`${d.judul || "Dokumen"} belum dibuat.`);
      continue;
    }
    if (d.watermark === "FINAL") {
      // Sebelum Setujui seharusnya masih DRAFT; jangan anggap siap untuk approval baru.
      siapCount += 1;
      continue;
    }
    if (d.status === "siap" || d.status === "draft") {
      siapCount += 1;
    } else {
      alasan.push(`${d.judul || "Dokumen"} belum siap.`);
    }
  }
  const siap = siapCount === docs.length && alasan.length === 0;
  return { siap, dokumenSiap: siapCount, dokumenTotal: docs.length, alasan };
}

export function dapatMenyetujui(
  gate1: Gate1Evaluation,
  docs: DokumenUI[],
): { boleh: boolean; alasan: string[] } {
  const docReady = evaluasiDokumenSiap(docs);
  const alasan: string[] = [];
  if (!gate1.lulus) {
    for (const b of gate1.blockers) alasan.push(b.detail);
  }
  if (!docReady.siap) alasan.push(...docReady.alasan);
  return { boleh: gate1.lulus && docReady.siap, alasan };
}
