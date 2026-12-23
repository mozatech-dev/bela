"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { FieldOption } from "@/lib/contracts/report";
import type {
  BarisField,
  DokumenUI,
  InsidenUI,
  PertanyaanUI,
  TemuanLawanTransaksi,
} from "@/lib/ui/types";
import {
  barisPerGrup,
  buildFieldRows,
  formatNilaiField,
  getFieldDef,
  labelKeyakinan,
  labelStatusField,
  labelSumber,
  optionFieldLabel,
} from "@/lib/ui/mapping";
import {
  formatRupiah,
  formatTanggalWaktuPendek,
  maskRekening,
  parseRupiahInput,
  pisahTanggalJam,
  susunTanggalJam,
} from "@/lib/ui/format";
import { dapatMenyetujui, evaluasiDokumenSiap, evaluasiGerbang1 } from "@/lib/ui/gate";
import {
  ApiError,
  documentDownloadUrl,
  petakanErrorApi,
  type PatchFactBody,
} from "@/lib/ui/api";
import Banner from "./Banner";
import Dialog from "./Dialog";
import TimelineAgen from "./TimelineAgen";
import {
  CalendarClock,
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Copy,
  Database,
  Download,
  ExternalLink,
  EyeOff,
  FileSearch,
  FileText,
  Gauge,
  Globe,
  Info,
  Lock,
  Minus,
  ShieldAlert,
  ShieldCheck,
} from "./icons";

const IASC_URL = "https://iasc.ojk.go.id/";
const CEKREKENING_URL = "https://cekrekening.id/";

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function errorSimpan(err: unknown): string {
  if (err instanceof ApiError) {
    const code = String(err.code).toUpperCase();
    if (err.status === 404) {
      return "Perubahan belum tersimpan: field tidak ditemukan di server. Muat ulang lalu coba lagi.";
    }
    if (
      code === "NETWORK_ERROR" ||
      code === "TIMEOUT" ||
      code === "INTERNAL_ERROR" ||
      code === "UNKNOWN"
    ) {
      return "Perubahan belum tersimpan. Periksa koneksi lalu coba lagi.";
    }
    if (code === "APPROVAL_LOCKED" || code === "ILLEGAL_TRANSITION") {
      return petakanErrorApi(err).pesan;
    }
    return petakanErrorApi(err).pesan;
  }
  return "Perubahan belum tersimpan. Periksa koneksi lalu coba lagi.";
}

// ---------------------------------------------------------------------------
// Baris field dengan edit inline (Gerbang 1)
// ---------------------------------------------------------------------------

interface FieldRowProps {
  row: BarisField;
  insiden: InsidenUI;
  baselineValue: unknown;
  onPatchFact: (path: string, body: PatchFactBody) => Promise<void>;
  onTambahBukti: () => void;
  onLihatPertanyaan?: () => void;
  locked: boolean;
}

function FieldRow({
  row,
  insiden,
  baselineValue,
  onPatchFact,
  onTambahBukti,
  onLihatPertanyaan,
  locked,
}: FieldRowProps) {
  const f = row.field;
  const baseId = `edit-${row.path.replace(/[^a-zA-Z0-9]/g, "-")}`;
  const errId = `${baseId}-err`;
  const [editing, setEditing] = useState(false);
  const [teks, setTeks] = useState("");
  const [pilihan, setPilihan] = useState("");
  const [tgl, setTgl] = useState({ date: "", time: "" });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [saved, setSaved] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (savedTimer.current) clearTimeout(savedTimer.current);
    };
  }, []);

  const tandaiTersimpan = () => {
    setSaved(true);
    if (savedTimer.current) clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 3000);
  };

  const adaNilai = f.value !== null && f.value !== undefined;
  const isLow = row.statusUI === "perlu_dicek" && row.tingkat === "rendah";
  const isMissing = row.statusUI === "belum_ada";
  const isConflict = row.statusUI === "konflik";
  const pilihanDef = getFieldDef(row.path)?.pilihan ?? [];

  const buktiSumber = useMemo(() => {
    const ids = [
      ...(f.evidenceId ? [f.evidenceId] : []),
      ...(Array.isArray(f.evidenceIds) ? f.evidenceIds : []),
    ];
    for (const id of ids) {
      const b = insiden.bukti.find((x) => x.id === id);
      if (b) return b;
    }
    return null;
  }, [f.evidenceId, f.evidenceIds, insiden.bukti]);

  const bukaEdit = () => {
    setError(null);
    if (row.tipe === "tanggal") {
      setTgl(pisahTanggalJam(typeof f.value === "string" ? f.value : null));
    } else if (row.tipe === "pilihan") {
      setPilihan(typeof f.value === "string" ? f.value : "");
    } else if (row.tipe === "nominal") {
      setTeks(
        typeof f.value === "number"
          ? formatRupiah(f.value).replace(/^Rp/, "")
          : typeof f.value === "string"
            ? f.value
            : "",
      );
    } else if (row.tipe === "rekening") {
      setTeks(typeof f.value === "string" || typeof f.value === "number" ? String(f.value).replace(/\D/g, "") : "");
    } else {
      setTeks(typeof f.value === "string" || typeof f.value === "number" ? String(f.value) : "");
    }
    setEditing(true);
  };

  const batalEdit = () => {
    setEditing(false);
    setError(null);
  };

  const nilaiEditValid = (): { ok: true; value: string | number | null } | { ok: false; pesan: string } => {
    if (row.tipe === "nominal") {
      const n = parseRupiahInput(teks);
      if (n === null) return { ok: false, pesan: "Isi nominal lebih dari Rp0. Contoh: 18.500.000." };
      return { ok: true, value: n };
    }
    if (row.tipe === "rekening") {
      const digits = teks.replace(/\s/g, "");
      if (!/^\d{6,20}$/.test(digits)) {
        return { ok: false, pesan: "Nomor rekening hanya angka, 6–20 digit." };
      }
      return { ok: true, value: digits };
    }
    if (row.tipe === "tanggal") {
      const iso = susunTanggalJam(tgl.date, tgl.time);
      if (!iso) return { ok: false, pesan: "Tanggal belum valid. Contoh: 2026-12-14." };
      return { ok: true, value: iso };
    }
    if (row.tipe === "pilihan") {
      if (!pilihan) {
        return {
          ok: false,
          pesan: row.wajib ? "Pilih salah satu opsi." : "Pilih opsi atau kosongkan bila opsional.",
        };
      }
      return { ok: true, value: pilihan };
    }
    if (row.tipe === "telepon") {
      const trimmed = teks.trim();
      if (!trimmed && !row.wajib) return { ok: true, value: null };
      const digits = trimmed.replace(/\D/g, "");
      if (digits.length < 8 || digits.length > 16) {
        return { ok: false, pesan: "Isi nomor telepon 8–16 digit. Contoh: 0812-0000-0001." };
      }
      return { ok: true, value: trimmed };
    }
    if (row.path === "victim.email") {
      const trimmed = teks.trim();
      if (!trimmed) return { ok: true, value: null };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        return { ok: false, pesan: "Format email belum sesuai. Contoh: nama@contoh.test." };
      }
      return { ok: true, value: trimmed };
    }
    const trimmed = teks.trim();
    if (!trimmed) {
      if (!row.wajib) return { ok: true, value: null };
      return { ok: false, pesan: `Isi ${row.label.toLowerCase()} terlebih dahulu.` };
    }
    return { ok: true, value: trimmed };
  };

  const simpanKoreksi = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const v = nilaiEditValid();
    if (!v.ok) {
      setError(v.pesan);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onPatchFact(row.path, { value: v.value });
      setEditing(false);
      tandaiTersimpan();
    } catch (err) {
      setError(errorSimpan(err));
    } finally {
      setSaving(false);
    }
  };

  const konfirmasiBenar = async () => {
    setError(null);
    setConfirming(true);
    try {
      await onPatchFact(row.path, { value: f.value as string | number | null, confirm: true });
      tandaiTersimpan();
    } catch (err) {
      setError(errorSimpan(err));
    } finally {
      setConfirming(false);
    }
  };

  const pilihOpsiKonflik = async (option: FieldOption, optionIndex: number) => {
    setError(null);
    setSaving(true);
    try {
      // Kontrak PATCH /facts: { value, optionIndex? }. Sub-field rekening memakai
      // nilai sub-field; field skalar konflik dapat memilih opsi berdasarkan indeks.
      await onPatchFact(
        row.path,
        row.path.startsWith("incident.bankTargets")
          ? { value: option }
          : { value: option, optionIndex },
      );
      tandaiTersimpan();
    } catch (err) {
      setError(errorSimpan(err));
    } finally {
      setSaving(false);
    }
  };

  const kembalikanKeBukti = () => {
    setError(null);
    if (row.tipe === "tanggal") {
      setTgl(pisahTanggalJam(typeof baselineValue === "string" ? baselineValue : null));
    } else if (row.tipe === "nominal") {
      setTeks(typeof baselineValue === "number" ? formatRupiah(baselineValue).replace(/^Rp/, "") : "");
    } else if (row.tipe === "pilihan") {
      setPilihan(typeof baselineValue === "string" ? baselineValue : "");
    } else if (row.tipe === "rekening") {
      setTeks(typeof baselineValue === "string" ? baselineValue.replace(/\D/g, "") : "");
    } else {
      setTeks(
        typeof baselineValue === "string" || typeof baselineValue === "number"
          ? String(baselineValue)
          : "",
      );
    }
  };

  const baselineTampil =
    baselineValue !== undefined
      ? formatNilaiField(row.path, row.tipe, baselineValue)
      : null;
  const bedaDariBaseline =
    baselineValue !== undefined && !deepEqual(f.value, baselineValue);

  return (
    <div
      className={`field-row${isLow ? " is-low" : ""}${isMissing && row.wajib ? " is-missing" : ""}${isConflict ? " is-conflict" : ""}`}
      data-field-path={row.path}
      id={`field-${row.path.replace(/[^a-zA-Z0-9]/g, "-")}`}
    >
      <div className="field-head">
        <div style={{ minWidth: 0 }}>
          <p className="field-label-text">
            {row.label}
            {!row.wajib ? <span className="muted"> · opsional</span> : null}
          </p>
          <p className={`field-value${!adaNilai ? " is-empty" : ""}`}>
            {isMissing
              ? row.wajib
                ? "Belum ada, jawab pertanyaan atau tambah bukti."
                : "Belum diisi (opsional)."
              : isConflict
                ? "Ada nilai berbeda di bukti. Pilih salah satu atau koreksi manual."
                : formatNilaiField(row.path, row.tipe, f.value)}
          </p>
        </div>
        {!editing && !locked && !isConflict ? (
          <div className="btn-row">
            {isLow ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void konfirmasiBenar()}
                disabled={saving || confirming}
              >
                {confirming ? "Menyimpan…" : "Ya, ini benar"}
              </button>
            ) : null}
            {!isMissing ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={bukaEdit}
                aria-label={`Ubah ${row.label}`}
                disabled={saving || confirming}
              >
                Ubah
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {!adaNilai || isConflict ? null : (
        <div className="field-meta">
          {f.verification !== "belum_ada" && f.verification !== "konflik" ? (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <Gauge size={14} aria-hidden="true" />
              {labelKeyakinan(f.confidence)}
            </span>
          ) : null}
          {isLow ? (
            <span className="is-low-text">
              <CircleAlert size={14} aria-hidden="true" /> Perlu Anda periksa
            </span>
          ) : null}
          <span className={`status-badge st-${row.statusUI}`}>
            {labelStatusField(row.statusUI, row.tingkat)}
          </span>
          {row.badgeKeyakinan === "terbaca_otomatis" ? (
            <span className="badge-auto">Terbaca otomatis</span>
          ) : null}
        </div>
      )}

      {isMissing && !isConflict ? (
        <div className="field-meta" style={{ marginBottom: 4 }}>
          <span className="status-badge st-belum_ada">Belum ada</span>
        </div>
      ) : null}

      {isConflict ? (
        <div>
          <div className="field-meta" style={{ marginBottom: 4 }}>
            <span className="status-badge st-konflik">
              <CircleAlert size={12} aria-hidden="true" /> Perlu Anda pilih
            </span>
          </div>
          <div className="conflict-options" role="group" aria-label={`Pilihan nilai ${row.label}`}>
            {(row.options ?? []).map((opt, idx) => (
              <button
                key={`${row.path}-opt-${idx}`}
                type="button"
                className="conflict-option"
                disabled={saving || locked}
                onClick={() => void pilihOpsiKonflik(opt, idx)}
              >
                <span className="conflict-option-value">
                  {optionFieldLabel(row.path, row.tipe, opt)}
                </span>
                <span className="caption muted">
                  <FileSearch size={12} aria-hidden="true" /> Sumber:{" "}
                  {labelSumber(f.source)}
                  {f.raw ? ` · “${f.raw}”` : ""}
                </span>
              </button>
            ))}
          </div>
          {!locked ? (
            <div className="field-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={bukaEdit}>
                Koreksi manual
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {adaNilai && !isConflict ? (
        <div className="field-source-line">
          <span className="chip-source">
            <FileSearch size={12} aria-hidden="true" />
            <span>
              {labelSumber(f.source)}
              {buktiSumber?.fileName
                ? ` · ${buktiSumber.fileName}`
                : f.evidenceId
                  ? ` · ${f.evidenceId}`
                  : f.source === "user_input"
                    ? " · formulir/Anda"
                    : ""}
              {buktiSumber?.uploadedAt
                ? ` · ${formatTanggalWaktuPendek(buktiSumber.uploadedAt)}`
                : ""}
            </span>
          </span>
          {f.raw ? (
            <span className="caption muted">“{f.raw}”</span>
          ) : null}
        </div>
      ) : null}

      {f.warning ? (
        <p className="field-warning">
          <CircleAlert size={14} aria-hidden="true" /> {f.warning}
        </p>
      ) : null}

      {isMissing && !editing && !locked ? (
        <div className="field-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onTambahBukti}>
            Tambah bukti
          </button>
          {onLihatPertanyaan ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onLihatPertanyaan}>
              Lihat pertanyaan
            </button>
          ) : null}
          <button type="button" className="btn btn-ghost btn-sm" onClick={bukaEdit}>
            Isi manual
          </button>
        </div>
      ) : null}

      {editing ? (
        <form className="field-edit" onSubmit={(ev) => void simpanKoreksi(ev)} noValidate>
          {row.tipe === "nominal" ? (
            <div>
              <label htmlFor={baseId} className="field-label">
                {row.label}
              </label>
              <div className="input-group">
                <span className="input-group-prefix" aria-hidden="true">
                  Rp
                </span>
                <input
                  id={baseId}
                  className="input tabular"
                  inputMode="numeric"
                  value={teks}
                  autoComplete="off"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? errId : undefined}
                  onChange={(ev) => setTeks(ev.target.value)}
                />
              </div>
              <p className="field-help">Contoh: 18.500.000</p>
            </div>
          ) : null}

          {row.tipe === "rekening" ? (
            <div>
              <label htmlFor={baseId} className="field-label">
                {row.label}
              </label>
              <input
                id={baseId}
                className="input tabular"
                inputMode="numeric"
                value={teks}
                autoComplete="off"
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errId : undefined}
                onChange={(ev) => setTeks(ev.target.value)}
              />
              <p className="field-help">
                Hanya angka, 6–20 digit. Nomor lengkap hanya dipakai untuk dokumen dan tidak
                ditampilkan penuh di luar mode ubah.
              </p>
            </div>
          ) : null}

          {row.tipe === "tanggal" ? (
            <div className="field-edit-row two-col">
              <div>
                <label htmlFor={`${baseId}-date`} className="field-label">
                  Tanggal
                </label>
                <input
                  id={`${baseId}-date`}
                  type="date"
                  className="input"
                  value={tgl.date}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? errId : undefined}
                  onChange={(ev) => setTgl((p) => ({ ...p, date: ev.target.value }))}
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-time`} className="field-label">
                  Jam (WIB, opsional)
                </label>
                <input
                  id={`${baseId}-time`}
                  type="time"
                  className="input"
                  value={tgl.time}
                  onChange={(ev) => setTgl((p) => ({ ...p, time: ev.target.value }))}
                />
              </div>
              <p className="field-help">Waktu memakai zona WIB.</p>
            </div>
          ) : null}

          {row.tipe === "pilihan" ? (
            <div>
              <label htmlFor={baseId} className="field-label">
                {row.label}
              </label>
              <select
                id={baseId}
                className="input"
                value={pilihan}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errId : undefined}
                onChange={(ev) => setPilihan(ev.target.value)}
              >
                {!row.wajib ? <option value="">Kosongkan (opsional)</option> : null}
                {pilihanDef.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {row.tipe === "teks" || row.tipe === "telepon" || row.tipe === "url" ? (
            <div>
              <label htmlFor={baseId} className="field-label">
                {row.label}
              </label>
              <input
                id={baseId}
                type={row.tipe === "telepon" ? "tel" : "text"}
                className="input"
                value={teks}
                autoComplete={row.tipe === "telepon" ? "tel" : "off"}
                inputMode={row.tipe === "telepon" ? "tel" : undefined}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? errId : undefined}
                onChange={(ev) => setTeks(ev.target.value)}
              />
            </div>
          ) : null}

          {error ? (
            <p id={errId} className="field-error" role="alert">
              <CircleAlert size={16} />
              <span>{error}</span>
            </p>
          ) : null}

          {baselineTampil ? (
            <p className="field-help" style={{ margin: 0 }}>
              Nilai dari bukti: <strong>{baselineTampil}</strong>{" "}
              <button
                type="button"
                className="link-button"
                onClick={kembalikanKeBukti}
                disabled={saving}
              >
                Kembalikan ke nilai bukti
              </button>
              {bedaDariBaseline ? (
                <span className="caption muted"> · nilai saat ini berbeda dari nilai bukti</span>
              ) : null}
            </p>
          ) : null}

          <div className="btn-row">
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={saving}
              aria-disabled={saving}
            >
              {saving ? "Menyimpan…" : "Simpan koreksi"}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={batalEdit}
              disabled={saving}
            >
              Batal
            </button>
            <span className="field-save-state" aria-live="polite">
              {saved && !saving ? (
                <>
                  <CircleCheck size={14} aria-hidden="true" /> Tersimpan
                </>
              ) : null}
            </span>
          </div>
        </form>
      ) : (
        <div className="field-actions">
          {saved ? (
            <span className="field-save-state" aria-live="polite">
              <CircleCheck size={14} aria-hidden="true" /> Tersimpan
            </span>
          ) : null}
          {error && !editing ? (
            <span className="field-error" role="alert">
              <CircleAlert size={16} />
              <span>{error}</span>
            </span>
          ) : null}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Temuan
// ---------------------------------------------------------------------------

function TemuanBlock({ temuan }: { temuan: TemuanLawanTransaksi | null }) {
  if (!temuan) {
    return (
      <div className="temuan-item">
        <Minus size={18} aria-hidden="true" />
        <span>Belum diperiksa</span>
      </div>
    );
  }
  return (
    <div>
      <div className="row-wrap" style={{ marginBottom: 8 }}>
        {temuan.statusRingkas === "lengkap" ? (
          <span className="status-badge st-terverifikasi">
            <CircleCheck size={12} aria-hidden="true" /> Pemeriksaan lengkap
          </span>
        ) : (
          <span className="status-badge st-belum_ada">
            <CircleAlert size={12} aria-hidden="true" />{" "}
            {temuan.statusRingkas === "gagal" ? "Pemeriksaan gagal" : "Pemeriksaan sebagian"}
          </span>
        )}
      </div>
      {temuan.domain ? (
        <p className="temuan-item">
          <Globe size={18} aria-hidden="true" />
          <span>
            {temuan.domain.status === "ok" ? (
              <>
                <strong>{temuan.domain.nilai || "Domain"}</strong>
                {temuan.domain.umurHari !== null
                  ? ` · umur domain ${temuan.domain.umurHari} hari`
                  : " · umur domain tidak diketahui"}{" "}
                <span className="caption muted">({temuan.domain.sumber})</span>
              </>
            ) : (
              <>
                {temuan.domain.catatan
                  ? temuan.domain.catatan
                  : "Pemeriksaan umur domain tidak tersedia saat ini (RDAP)."}{" "}
                <span className="caption muted">Tidak ada hasil yang dikarang.</span>
              </>
            )}
          </span>
        </p>
      ) : null}
      {temuan.webRisk ? (
        <p className="temuan-item">
          <ShieldAlert size={18} aria-hidden="true" />
          <span>
            {temuan.webRisk.tingkat === "tidak_ada_temuan"
              ? "Web Risk: tidak ada temuan"
              : temuan.webRisk.tingkat === "ada_temuan"
                ? `Web Risk: ada temuan${temuan.webRisk.detail ? `: ${temuan.webRisk.detail}` : ""}`
                : "Web Risk: tidak tersedia saat ini"}
            {temuan.webRisk.tingkat === "tidak_tersedia" && temuan.webRisk.detail
              ? `: ${temuan.webRisk.detail}`
              : ""}{" "}
            <span className="caption muted">({temuan.webRisk.sumber})</span>
          </span>
        </p>
      ) : null}
      {temuan.laporanRekening ? (
        <p className="temuan-item">
          <Database size={18} aria-hidden="true" />
          <span>
            {temuan.laporanRekening.jumlahCocok === null
              ? "Basis data laporan sintetis tidak tersedia saat ini."
              : temuan.laporanRekening.jumlahCocok > 0
                ? `Basis data laporan sintetis: ${temuan.laporanRekening.jumlahCocok} laporan cocok`
                : "Basis data laporan sintetis: tidak ada laporan cocok"}{" "}
            <span className="caption muted">({temuan.laporanRekening.sumber})</span>
            <br />
            <span className="caption muted">{temuan.laporanRekening.catatan}</span>
          </span>
        </p>
      ) : null}
      <p className="field-help">
        Sumber ditandai per temuan. Temuan bersifat indikasi untuk membantu pemeriksaan,
        bukan putusan hukum.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Panel dokumen
// ---------------------------------------------------------------------------

interface DocCardProps {
  insiden: InsidenUI;
  doc: DokumenUI;
  mode: "draft" | "final";
  onCopyDoc: (doc: DokumenUI) => void;
  copying: boolean;
  onRenderDocs?: () => void;
  busyRender?: boolean;
}

export function DocCard({
  insiden,
  doc,
  mode,
  onCopyDoc,
  copying,
  onRenderDocs,
  busyRender,
}: DocCardProps) {
  const isFinal = mode === "final";
  const hrefPreview =
    (isFinal ? doc.pdfFinalUrl : doc.pratinjauUrl) ??
    documentDownloadUrl(insiden.id, doc.id, isFinal ? "final" : "draft");
  const hrefDownload =
    (isFinal ? doc.pdfFinalUrl : null) ??
    documentDownloadUrl(insiden.id, doc.id, isFinal ? "final" : "draft");
  const usang = doc.status === "usang";
  const iascHref = doc.deepLinkIasc ?? (doc.docType === "form_iasc" ? IASC_URL : null);
  const cekHref =
    doc.deepLinkCekrekening ?? (doc.docType === "aduan_cekrekening" ? CEKREKENING_URL : null);

  return (
    <article className="doc-card">
      <div className="doc-card-head">
        <FileText size={20} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
        <div style={{ minWidth: 0 }}>
          <h3 className="doc-title">{doc.judul}</h3>
          <div className="doc-meta">
            {isFinal ? (
              <span className="badge-locked">
                <Lock size={12} aria-hidden="true" /> v{doc.version} · terkunci
              </span>
            ) : (
              <span>v{doc.version}</span>
            )}
            {doc.rekeningTujuan ? <span>{doc.rekeningTujuan}</span> : null}
            {doc.pageCount !== null ? <span>{doc.pageCount} halaman</span> : null}
          </div>
        </div>
      </div>

      {!isFinal ? (
        <span className="watermark-label">DRAF: BELUM DISETUJUI</span>
      ) : null}

      {usang ? (
        <div style={{ marginTop: 8 }}>
          <Banner
            variant="warning"
            title="Dokumen perlu dirakit ulang"
            actions={
              onRenderDocs ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onRenderDocs}
                  disabled={busyRender}
                >
                  {busyRender ? "Merakit ulang draf…" : "Rakit ulang draf"}
                </button>
              ) : null
            }
          >
            Ada koreksi fakta setelah dokumen ini dibuat.
          </Banner>
        </div>
      ) : null}

      {doc.error ? (
        <div style={{ marginTop: 8 }}>
          <Banner
            variant="error"
            title="Dokumen belum bisa dirakit"
            actions={
              onRenderDocs ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onRenderDocs}
                  disabled={busyRender}
                >
                  {busyRender ? "Merakit ulang draf…" : "Rakit ulang draf"}
                </button>
              ) : null
            }
          >
            {doc.error} Data laporan Anda aman.
          </Banner>
        </div>
      ) : null}

      {doc.ringkasanTigaPoin.length > 0 ? (
        <ul className="doc-points">
          {doc.ringkasanTigaPoin.slice(0, 3).map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      ) : (
        <p className="field-help" style={{ marginTop: 8 }}>
          Ringkasan 3 poin belum tersedia.
        </p>
      )}

      <div className="doc-actions">
        <a
          className="btn btn-secondary btn-sm"
          href={hrefPreview}
          target="_blank"
          rel="noopener noreferrer"
        >
          <FileText size={16} aria-hidden="true" /> Pratinjau
        </a>
        <a className="btn btn-secondary btn-sm" href={hrefDownload} download>
          <Download size={16} aria-hidden="true" /> {isFinal ? "Unduh PDF" : "Unduh draf"}
        </a>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => onCopyDoc(doc)}
          disabled={copying}
        >
          <Copy size={16} aria-hidden="true" />{" "}
          {copying ? "Menyalin…" : "Salin ke WhatsApp"}
        </button>
        {iascHref ? (
          <a
            className="btn btn-ghost btn-sm"
            href={iascHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={16} aria-hidden="true" /> Buka formulir IASC
          </a>
        ) : null}
        {cekHref ? (
          <a
            className="btn btn-ghost btn-sm"
            href={cekHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={16} aria-hidden="true" /> Buka CekRekening
          </a>
        ) : null}
      </div>
      {doc.sha256 ? (
        <p className="caption muted" style={{ margin: "8px 0 0" }}>
          SHA-256: <span className="hash-text">{doc.sha256}</span>
        </p>
      ) : null}
    </article>
  );
}

// ---------------------------------------------------------------------------
// Layar review
// ---------------------------------------------------------------------------

export interface ReviewScreenProps {
  insiden: InsidenUI;
  baselineNilai: Record<string, unknown>;
  onPatchFact: (path: string, body: PatchFactBody) => Promise<void>;
  onRenderDocs?: () => Promise<void>;
  onApprove: () => Promise<void>;
  onCopyDoc: (doc: DokumenUI) => void;
  copyingDocId: string | null;
  onTambahBukti: () => void;
  onLihatPertanyaan: () => void;
  onOpenAudit: () => void;
  busyRender: boolean;
  busyApprove: boolean;
  bannerRevoked: string | null;
  nowMs: number;
}

export default function ReviewScreen({
  insiden,
  baselineNilai,
  onPatchFact,
  onRenderDocs,
  onApprove,
  onCopyDoc,
  copyingDocId,
  onTambahBukti,
  onLihatPertanyaan,
  onOpenAudit,
  busyRender,
  busyApprove,
  bannerRevoked,
  nowMs,
}: ReviewScreenProps) {
  const rows = useMemo(() => buildFieldRows(insiden.laporan), [insiden.laporan]);
  const grup = useMemo(() => barisPerGrup(rows), [rows]);
  const gate = useMemo(
    () =>
      evaluasiGerbang1({
        draft: insiden.laporan,
        pertanyaan: insiden.pertanyaan,
        gerbangServer: insiden.gerbang.gerbang1,
      }),
    [insiden.laporan, insiden.pertanyaan, insiden.gerbang.gerbang1],
  );
  const docReady = useMemo(() => evaluasiDokumenSiap(insiden.dokumen), [insiden.dokumen]);
  const approval = useMemo(
    () => dapatMenyetujui(gate, insiden.dokumen),
    [gate, insiden.dokumen],
  );
  const locked = insiden.status !== "menunggu";
  const ktpList = insiden.bukti.filter((b) => b.kind === "ktp" || b.diblur);
  const [approveOpen, setApproveOpen] = useState(false);
  const [approveError, setApproveError] = useState<string | null>(null);
  const [approving, setApproving] = useState(false);
  const pendingQuestions = insiden.pertanyaan.filter(
    (q: PertanyaanUI) => q.status === "terbuka",
  );
  // Backend membatasi daftar pertanyaan tampil (maks. 3); jumlah blocker
  // pertanyaan tinggi yang sebenarnya diambil dari ringkasan Gerbang 1 server.
  const jumlahPertanyaanTerbuka = Math.max(
    pendingQuestions.length,
    gate.pertanyaanTinggiTerbuka,
  );

  const akunTarget = (() => {
    const bt = insiden.laporan.incident.bankTargets.value;
    if (!Array.isArray(bt)) return [] as string[];
    return bt.map((t) =>
      [t.bank, t.accountNumber ? maskRekening(t.accountNumber) : null, t.accountHolder ? `a.n ${t.accountHolder}` : null]
        .filter(Boolean)
        .join(" "),
    );
  })();

  const bukaDialogApprove = () => {
    setApproveError(null);
    setApproveOpen(true);
  };

  const konfirmasiApprove = async () => {
    if (approving || busyApprove) return;
    setApproving(true);
    setApproveError(null);
    try {
      await onApprove();
      setApproveOpen(false);
    } catch (err) {
      setApproveError(petakanErrorApi(err).pesan);
    } finally {
      setApproving(false);
    }
  };

  return (
    <>
      <div className="layout-two-col">
        <div>
          {bannerRevoked ? (
            <Banner variant="warning" title="Persetujuan sebelumnya dicabut">
              {bannerRevoked}
            </Banner>
          ) : null}

          <p className="room-eyebrow">Ruang insiden · gerbang 1</p>
          <h1 className="room-page-title">Periksa berkas laporan</h1>
          <p className="prose room-lead">
            Semua dokumen adalah draft untuk diperiksa sebelum lapor. Belum ada yang dikirim
            ke bank atau portal.
          </p>

          <section className="section" aria-labelledby="field-review-title">
            <p className="room-eyebrow">Fakta laporan</p>
            <h2 id="field-review-title">Data laporan</h2>
            <div className="card review-fields-card">
              {grup.map((g) => (
                <div key={g.grup}>
                  <h3 className="field-group-title">{g.label}</h3>
                  {g.rows.map((row) => (
                    <FieldRow
                      key={row.path}
                      row={row}
                      insiden={insiden}
                      baselineValue={baselineNilai[row.path]}
                      onPatchFact={onPatchFact}
                      onTambahBukti={onTambahBukti}
                      onLihatPertanyaan={
                        pendingQuestions.length > 0 ? onLihatPertanyaan : undefined
                      }
                      locked={locked}
                    />
                  ))}
                </div>
              ))}
              {insiden.laporan.incident.bankTargets.value &&
              Array.isArray(insiden.laporan.incident.bankTargets.value) &&
              insiden.laporan.incident.bankTargets.value.length > 1 ? (
                <p className="field-help">
                  Terdapat {insiden.laporan.incident.bankTargets.value.length} rekening tujuan.
                  Form IASC dibuat satu per rekening; periksa juga dokumen per rekening.
                </p>
              ) : null}
            </div>
            {pendingQuestions.length > 0 ? (
              <p className="field-help" style={{ marginTop: 8 }}>
                Masih ada {jumlahPertanyaanTerbuka} pertanyaan terbuka.{" "}
                <button type="button" className="link-button" onClick={onLihatPertanyaan}>
                  Lihat pertanyaan
                </button>
              </p>
            ) : null}
          </section>

          <section className="section" aria-labelledby="ktp-title">
            <p className="room-eyebrow">Identitas · diblur</p>
            <h2 id="ktp-title">Bukti identitas (KTP diblur)</h2>
            <div className="card ktp-card">
              {ktpList.length === 0 ? (
                <p className="muted small" style={{ margin: 0 }}>
                  Belum ada bukti KTP. Jika ada, pratinjaunya selalu diblur dan hanya field
                  yang perlu yang masuk berkas.
                </p>
              ) : (
                <div className="stack">
                  {ktpList.map((b) => (
                    <div key={b.id} className="ktp-block">
                      <div className="ktp-preview" aria-label="Pratinjau KTP diblur">
                        {b.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={b.thumbnailUrl}
                            alt="Pratinjau KTP diblur"
                            draggable={false}
                          />
                        ) : (
                          <EyeOff size={36} aria-hidden="true" />
                        )}
                      </div>
                      <div>
                        <p className="ktp-blur-label">
                          <EyeOff size={18} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
                          <span>
                            KTP diblur, hanya field yang perlu masuk berkas. Tidak
                            ditampilkan tajam di layar ini.
                          </span>
                        </p>
                        <p className="field-help">
                          {b.fileName ? `Berkas: ${b.fileName}. ` : ""}
                          Gambar KTP tidak dilampirkan otomatis ke dokumen. Field seperti nama
                          pelapor dapat diperiksa dan dikoreksi di bagian Pelapor.
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="section" aria-labelledby="kronologi-title">
            <p className="room-eyebrow">Urutan kejadian</p>
            <h2 id="kronologi-title">Kronologi singkat</h2>
            <div className="card">
              {insiden.kronologi.length === 0 ? (
                <p className="muted small" style={{ margin: 0 }}>
                  Kronologi belum disusun. Kronologi diperbarui otomatis dari fakta yang
                  Anda periksa.
                </p>
              ) : (
                <ul className="kronologi-list">
                  {insiden.kronologi.map((ev, i) => (
                    <li key={`${ev.label}-${i}`} className="kronologi-item">
                      <span className="kronologi-time">
                        <CalendarClock size={12} aria-hidden="true" />{" "}
                        {ev.at ? formatTanggalWaktuPendek(ev.at) : "Waktu belum ada"}
                      </span>
                      <span className="kronologi-label">{ev.label}</span>
                      <span className="kronologi-detail">{ev.detail}</span>
                      <span className="caption muted">
                        {labelSumber(ev.source)} · {labelKeyakinan(ev.confidence)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="field-help">
                Kronologi diturunkan dari fakta; ubah fakta di atas untuk memperbaruinya.
              </p>
            </div>
          </section>

          <section className="section" aria-labelledby="temuan-title">
            <p className="room-eyebrow">Pemeriksaan lawan transaksi</p>
            <h2 id="temuan-title">Temuan pemeriksaan</h2>
            <div className="card">
              <p className="caption muted" style={{ marginTop: 0 }}>
                Temuan, bukan putusan hukum.
              </p>
              <TemuanBlock temuan={insiden.temuan} />
            </div>
          </section>

          <details className="disclosure" style={{ marginBottom: 16 }}>
            <summary>
              <ChevronDown size={16} aria-hidden="true" /> Jejak agen (6 langkah)
            </summary>
            <div className="card" style={{ marginTop: 8 }}>
              <TimelineAgen insiden={insiden} nowMs={nowMs} />
            </div>
          </details>

          <p className="small muted">
            Semua dokumen adalah draft untuk diperiksa sebelum lapor.{" "}
            <button type="button" className="link-button" onClick={onOpenAudit}>
              Lihat jejak audit lengkap
            </button>
          </p>
        </div>

        <aside className="aside-sticky" aria-label="Ringkasan gerbang dan dokumen">
          <section className="card gate-card" aria-labelledby="gate1-title">
            <p className="room-eyebrow">Gerbang 1</p>
            <h2 id="gate1-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {gate.lulus ? (
                <CircleCheck size={20} aria-hidden="true" style={{ color: "var(--success)" }} />
              ) : (
                <CircleAlert size={20} aria-hidden="true" style={{ color: "var(--warning)" }} />
              )}
              Gerbang 1 · Validasi fakta
            </h2>
            <p className="gate-progress" aria-live="polite">
              {gate.fieldSelesai} dari {gate.totalFieldWajib} field wajib siap;{" "}
              {gate.pertanyaanTinggiTerbuka} pertanyaan tinggi terbuka
            </p>
            {gate.lulus ? (
              <p className="small" style={{ margin: 0, color: "var(--success)" }}>
                <CircleCheck size={14} aria-hidden="true" /> Semua field wajib siap.
              </p>
            ) : (
              <>
                <p className="small muted" style={{ margin: "0 0 4px" }}>
                  Masih ada yang perlu diselesaikan:
                </p>
                <ul className="gate-blocker-list">
                  {gate.blockers.map((b, i) => (
                    <li key={`${b.alasan}-${b.path ?? i}`}>
                      {b.path ? (
                        <button
                          type="button"
                          className="link-button"
                          onClick={() => {
                            const el = document.getElementById(
                              `field-${String(b.path).replace(/[^a-zA-Z0-9]/g, "-")}`,
                            );
                            el?.scrollIntoView({ block: "center" });
                            const first = el?.querySelector<HTMLElement>("input,select,button");
                            first?.focus();
                          }}
                        >
                          {b.label}
                        </button>
                      ) : (
                        b.label
                      )}
                      {b.alasan === "pertanyaan_tinggi" ? (
                        <>
                          {" "}
                          <button type="button" className="link-button" onClick={onLihatPertanyaan}>
                            Lihat pertanyaan
                          </button>
                        </>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="gate-help">
              Field berkeyakinan Tinggi/Sedang berstatus &ldquo;Perlu dicek&rdquo; boleh tetap
              belum dikonfirmasi manual dan tidak memblokir Gerbang 1.
            </p>
          </section>

          <section className="card docs-card" aria-labelledby="docs-title">
            <p className="room-eyebrow">Tiga dokumen</p>
            <h2 id="docs-title">
              Dokumen ·{" "}
              {insiden.dokumen.length === 0
                ? "belum dibuat"
                : `${docReady.dokumenSiap} dari ${docReady.dokumenTotal} draf siap`}
            </h2>
            {insiden.dokumen.length === 0 ? (
              <div className="doc-list">
                <div className="doc-placeholder">
                  Belum ada dokumen. Dokumen dirakit setelah Langkah 5 selesai.
                </div>
              </div>
            ) : (
              <div className="doc-list">
                {insiden.dokumen.map((doc) => (
                  <DocCard
                    key={doc.id}
                    insiden={insiden}
                    doc={doc}
                    mode="draft"
                    onCopyDoc={onCopyDoc}
                    copying={copyingDocId === doc.id}
                    onRenderDocs={onRenderDocs ? () => void onRenderDocs() : undefined}
                    busyRender={busyRender}
                  />
                ))}
              </div>
            )}
            <p className="field-help">
              Draft siap unggah, belum dikirim. Unduhan sebelum Setujui selalu versi draf
              ber-watermark.
            </p>
          </section>

          <section className="card gate-card" aria-labelledby="gate2-title">
            <p className="room-eyebrow">Gerbang 2</p>
            <h2 id="gate2-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <ShieldCheck size={20} aria-hidden="true" /> Gerbang 2 · Persetujuan kirim
            </h2>
            <p className="small muted" style={{ marginTop: 0 }}>
              Belum ada yang dikirim. Setujui mengunci berkas; kirim ke bank adalah langkah
              terpisah setelahnya.
            </p>
            <button
              type="button"
              className="btn btn-primary btn-block desktop-approve-button"
              disabled={!approval.boleh || busyApprove || approving}
              aria-disabled={!approval.boleh || busyApprove || approving}
              aria-describedby="gate2-help"
              onClick={bukaDialogApprove}
            >
              {busyApprove || approving ? "Memproses…" : "Setujui"}
            </button>
            <p id="gate2-help" className="gate-help">
              {approval.boleh
                ? "Setujui akan membuka dialog konfirmasi. Tidak ada yang dikirim otomatis."
                : gate.teksBantuan +
                  (docReady.siap ? "" : ` ${docReady.alasan.join(" ")}`)}
            </p>
            {!approval.boleh && approval.alasan.length > 0 ? (
              <ul className="gate-blocker-list">
                {approval.alasan.slice(0, 4).map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            ) : null}
            <p className="panel-locked" style={{ marginTop: 8 }}>
              Kirim ke bank tersedia setelah Anda menekan Setujui.
            </p>
            <p className="caption muted" style={{ marginBottom: 0 }}>
              <Info size={12} aria-hidden="true" /> Semua dokumen adalah draft untuk
              diperiksa sebelum lapor.
            </p>
          </section>
        </aside>
      </div>

      {/* Action bar ponsel */}
      <div className="action-bar" role="region" aria-label="Aksi persetujuan">
        <div className="gate-summary">
          {gate.lulus ? (
            <>
              <CircleCheck size={16} aria-hidden="true" />
              <span>
                Gerbang 1: {gate.fieldSelesai} dari {gate.totalFieldWajib} field siap
              </span>
            </>
          ) : (
            <>
              <CircleAlert size={16} aria-hidden="true" />
              <span>
                Gerbang 1: {gate.fieldSelesai} dari {gate.totalFieldWajib} field siap
              </span>
            </>
          )}
        </div>
        <button
          type="button"
          className="btn btn-primary btn-block"
          disabled={!approval.boleh || busyApprove || approving}
          aria-disabled={!approval.boleh || busyApprove || approving}
          aria-describedby="mobile-gate2-help"
          onClick={bukaDialogApprove}
        >
          {busyApprove || approving ? "Memproses…" : "Setujui"}
        </button>
        <p id="mobile-gate2-help" className="action-help">
          {approval.boleh
            ? "Belum ada yang dikirim. Setujui mengunci berkas; kirim ke bank langkah terpisah."
            : gate.teksBantuan}
        </p>
        {pendingQuestions.length > 0 ? (
          <p className="action-help">
            Masih ada pertanyaan terbuka?{" "}
            <button type="button" className="link-button" onClick={onLihatPertanyaan}>
              Lihat pertanyaan
            </button>
          </p>
        ) : null}
      </div>

      {approveOpen ? (
        <Dialog
          title="Setujui berkas ini?"
          onClose={() => {
            if (!approving) setApproveOpen(false);
          }}
          disableClose={approving}
        >
          <div className="dialog-body">
            <p>
              Anda akan mengunci {insiden.dokumen.length} dokumen dengan data yang sudah Anda
              periksa:
            </p>
            <ul className="approval-dialog-list">
              {insiden.dokumen.map((d) => (
                <li key={d.id}>
                  <FileText size={16} aria-hidden="true" style={{ marginTop: 3, flexShrink: 0 }} />
                  <span>
                    {d.judul}
                    {d.pageCount !== null ? ` · ${d.pageCount} halaman` : ""}
                  </span>
                </li>
              ))}
            </ul>
            {akunTarget.length > 0 ? (
              <p>
                Rekening tujuan: <strong>{akunTarget.join("; ")}</strong>
              </p>
            ) : null}
            <p>
              <strong>
                Belum ada yang dikirim. Setelah disetujui, Anda masih perlu menekan
                &ldquo;Kirim ke bank&rdquo; untuk mengirim email pengaduan.
              </strong>{" "}
              Dokumen tetap draft untuk diperiksa sebelum lapor.
            </p>
            {approveError ? (
              <Banner variant="error" title="Persetujuan belum berhasil">
                {approveError}
              </Banner>
            ) : null}
            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn-secondary"
                data-autofocus
                onClick={() => setApproveOpen(false)}
                disabled={approving || busyApprove}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void konfirmasiApprove()}
                disabled={approving || busyApprove}
                aria-disabled={approving || busyApprove}
              >
                {approving || busyApprove ? "Memproses…" : "Setujui"}
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}
