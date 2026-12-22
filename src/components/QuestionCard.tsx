"use client";

import { useMemo, useState } from "react";
import type { FieldOption } from "@/lib/contracts/report";
import type { PertanyaanUI } from "@/lib/ui/types";
import {
  LABEL_PRIORITAS,
  labelField,
  opsiPertanyaan,
} from "@/lib/ui/mapping";
import {
  parseRupiahInput,
  susunTanggalJam,
} from "@/lib/ui/format";
import { petakanErrorApi, validasiFileBukti, type AnswerInput } from "@/lib/ui/api";
import { CircleAlert, CircleHelp, Timer } from "./icons";

export interface QuestionCardProps {
  pertanyaan: PertanyaanUI[];
  onSubmit: (answers: AnswerInput[]) => Promise<void>;
  onUploadForQuestion?: (file: File) => Promise<string | null>;
  timerText: string;
}

function qid(id: string): string {
  return `q_${id.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
}

export default function QuestionCard({
  pertanyaan,
  onSubmit,
  onUploadForQuestion,
  timerText,
}: QuestionCardProps) {
  const terbuka = useMemo(
    () =>
      pertanyaan.filter(
        (q) =>
          (q.status === "terbuka" ||
            (q.status as string | undefined) === undefined) &&
          (q.jawaban === null || q.jawaban === undefined),
      ),
    [pertanyaan],
  );
  const tampil = terbuka.slice(0, 3);

  const [nilai, setNilai] = useState<Record<string, string>>({});
  const [tanggal, setTanggal] = useState<Record<string, { date: string; time: string }>>({});
  const [files, setFiles] = useState<Record<string, File | null>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<"kirim" | "lewati" | null>(null);

  if (tampil.length === 0) return null;

  const setError = (id: string, msg?: string) => {
    setErrors((prev) => {
      const next = { ...prev };
      if (msg) next[id] = msg;
      else delete next[id];
      return next;
    });
  };

  const validasiSatu = (
    q: PertanyaanUI,
  ): { ok: true; nilai: FieldOption | string | number | null } | { ok: false; pesan: string } => {
    const id = q.id;
    if (q.jenis === "pilihan") {
      const idxRaw = nilai[id];
      if (idxRaw === undefined || idxRaw === "") {
        return { ok: false, pesan: "Pilih salah satu jawaban." };
      }
      const idx = Number(idxRaw);
      const opts = opsiPertanyaan(q);
      const opt = opts[idx];
      if (!opt) return { ok: false, pesan: "Pilih salah satu jawaban." };
      return { ok: true, nilai: opt.value };
    }
    if (q.jenis === "angka") {
      const parsed = parseRupiahInput(nilai[id] ?? "");
      if (parsed === null) {
        return { ok: false, pesan: "Isi nominal lebih dari Rp0. Contoh: 18.500.000." };
      }
      return { ok: true, nilai: parsed };
    }
    if (q.jenis === "tanggal") {
      const t = tanggal[id] ?? { date: "", time: "" };
      const iso = susunTanggalJam(t.date, t.time);
      if (!iso) {
        return { ok: false, pesan: "Isi tanggal yang valid. Jam opsional (WIB)." };
      }
      return { ok: true, nilai: iso };
    }
    if (q.jenis === "teks") {
      const teks = (nilai[id] ?? "").trim();
      if (!teks) return { ok: false, pesan: "Isi jawaban terlebih dahulu." };
      return { ok: true, nilai: teks };
    }
    // unggah
    const file = files[id];
    if (!file) return { ok: false, pesan: "Pilih berkas bukti terlebih dahulu." };
    const v = validasiFileBukti(file);
    if (!v.ok) return { ok: false, pesan: v.alasan };
    return { ok: true, nilai: "" };
  };

  const kirim = async (mode: "kirim" | "lewati") => {
    setSubmitError(null);
    if (mode === "lewati") {
      const payload: AnswerInput[] = tampil.map((q) => ({
        questionId: q.id,
        field: q.field,
        value: null,
        skipped: true,
      }));
      setSubmitting("lewati");
      try {
        await onSubmit(payload);
      } catch (err) {
        setSubmitError(petakanErrorApi(err).pesan);
      } finally {
        setSubmitting(null);
      }
      return;
    }

    const baruErrors: Record<string, string> = {};
    const payload: AnswerInput[] = [];
    for (const q of tampil) {
      const v = validasiSatu(q);
      if (!v.ok) {
        baruErrors[q.id] = v.pesan;
        continue;
      }
      if (q.jenis === "unggah") {
        const file = files[q.id];
        if (!file || !onUploadForQuestion) {
          baruErrors[q.id] = "Unggah bukti belum tersedia saat ini.";
          continue;
        }
        payload.push({
          questionId: q.id,
          field: q.field,
          value: null, // diisi setelah unggah
        });
        // ditandai khusus di bawah
        (payload[payload.length - 1] as AnswerInput & { _file?: File })._file = file;
      } else {
        payload.push({ questionId: q.id, field: q.field, value: v.nilai });
      }
    }
    setErrors(baruErrors);
    if (Object.keys(baruErrors).length > 0) {
      const first = tampil.find((q) => baruErrors[q.id]);
      if (first) {
        const el = document.getElementById(qid(first.id));
        if (el) el.focus();
      }
      return;
    }

    setSubmitting("kirim");
    try {
      const finalPayload: AnswerInput[] = [];
      for (const p of payload) {
        const withFile = p as AnswerInput & { _file?: File };
        if (withFile._file && onUploadForQuestion) {
          const buktiId = await onUploadForQuestion(withFile._file);
          finalPayload.push({
            questionId: p.questionId,
            field: p.field,
            value: buktiId ? { buktiId } : "Bukti diunggah",
          });
        } else {
          finalPayload.push({
            questionId: p.questionId,
            field: p.field,
            value: p.value,
          });
        }
      }
      await onSubmit(finalPayload);
    } catch (err) {
      setSubmitError(petakanErrorApi(err).pesan);
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <section className="question-panel" id="pertanyaan-askback" aria-labelledby="pertanyaan-title">
      <div className="question-status-banner">
        <span className="chip chip-status status-menunggu">
          <CircleHelp size={16} />
          <span>Menunggu jawaban Anda</span>
        </span>
        <span className="caption muted" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <Timer size={14} aria-hidden="true" /> Timer tetap berjalan {timerText}
        </span>
      </div>

      <div className="question-card">
        <div className="question-card-head">
          <CircleHelp size={24} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <p className="room-eyebrow">Agen menunggu jawaban</p>
            <h2 id="pertanyaan-title" style={{ margin: 0 }}>
              Pertanyaan dari agen
            </h2>
            <p className="small muted" style={{ margin: 0 }}>
              Agen berhenti dan menunggu jawaban Anda. Tidak ada data yang dikarang.
            </p>
          </div>
        </div>

        {submitError ? (
          <p className="field-error" role="alert" style={{ marginBottom: 12 }}>
            <CircleAlert size={16} />
            <span>{submitError}</span>
          </p>
        ) : null}

        <form
          onSubmit={(ev) => {
            ev.preventDefault();
            void kirim("kirim");
          }}
          noValidate
        >
          {tampil.map((q) => {
            const id = q.id;
            const baseId = qid(id);
            const errId = `${baseId}-err`;
            const helpId = `${baseId}-help`;
            const err = errors[id];
            const opts = q.jenis === "pilihan" ? opsiPertanyaan(q) : [];
            const fieldLabel = q.field ? labelField(q.field) : "Pertanyaan";
            return (
              <div key={id} className="question-block">
                <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
                  <legend className="sr-only">{q.question}</legend>
                  <div className="question-field-label">
                    {fieldLabel} · {LABEL_PRIORITAS[q.priority]}
                  </div>
                  <p className="question-title" aria-hidden="true">
                    {q.question}
                  </p>
                  {q.reason ? <p className="question-reason">{q.reason}</p> : null}

                  {q.jenis === "pilihan" ? (
                    <div className="radio-list" role="radiogroup" aria-label={q.question}>
                      {opts.map((opt, idx) => {
                        const selected = nilai[id] === String(idx);
                        return (
                          <label
                            key={`${id}-${idx}`}
                            className={`radio-option${selected ? " is-selected" : ""}`}
                          >
                            <input
                              id={idx === 0 ? baseId : undefined}
                              type="radio"
                              name={baseId}
                              value={String(idx)}
                              checked={selected}
                              aria-describedby={err ? errId : undefined}
                              onChange={() => {
                                setNilai((prev) => ({ ...prev, [id]: String(idx) }));
                                setError(id);
                              }}
                            />
                            <span>{opt.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : null}

                  {q.jenis === "angka" ? (
                    <div>
                      <label htmlFor={baseId} className="sr-only">
                        {q.question}
                      </label>
                      <div className="input-group">
                        <span className="input-group-prefix" aria-hidden="true">
                          Rp
                        </span>
                        <input
                          id={baseId}
                          className="input tabular"
                          inputMode="numeric"
                          placeholder="contoh: 18.500.000"
                          value={nilai[id] ?? ""}
                          autoComplete="off"
                          aria-invalid={Boolean(err)}
                          aria-describedby={`${helpId}${err ? ` ${errId}` : ""}`}
                          onChange={(ev) => {
                            setNilai((prev) => ({ ...prev, [id]: ev.target.value }));
                            setError(id);
                          }}
                        />
                      </div>
                      <p id={helpId} className="field-help">
                        Isi angka tanpa titik atau dengan titik. Contoh: 18.500.000
                      </p>
                    </div>
                  ) : null}

                  {q.jenis === "tanggal" ? (
                    <div className="field-edit-row two-col">
                      <div>
                        <label htmlFor={`${baseId}-date`} className="field-label">
                          Tanggal kejadian
                        </label>
                        <input
                          id={`${baseId}-date`}
                          type="date"
                          className="input"
                          value={tanggal[id]?.date ?? ""}
                          aria-invalid={Boolean(err)}
                          aria-describedby={`${helpId}${err ? ` ${errId}` : ""}`}
                          onChange={(ev) => {
                            const v = ev.target.value;
                            setTanggal((prev) => ({
                              ...prev,
                              [id]: { date: v, time: prev[id]?.time ?? "" },
                            }));
                            setError(id);
                          }}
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
                          value={tanggal[id]?.time ?? ""}
                          onChange={(ev) => {
                            const v = ev.target.value;
                            setTanggal((prev) => ({
                              ...prev,
                              [id]: { date: prev[id]?.date ?? "", time: v },
                            }));
                            setError(id);
                          }}
                        />
                      </div>
                      <p id={helpId} className="field-help">
                        Waktu memakai zona WIB. Kosongkan jam bila Anda tidak ingat.
                      </p>
                    </div>
                  ) : null}

                  {q.jenis === "teks" ? (
                    <div>
                      <label htmlFor={baseId} className="sr-only">
                        {q.question}
                      </label>
                      <input
                        id={baseId}
                        type="text"
                        className="input"
                        value={nilai[id] ?? ""}
                        autoComplete="off"
                        aria-invalid={Boolean(err)}
                        aria-describedby={err ? errId : undefined}
                        onChange={(ev) => {
                          setNilai((prev) => ({ ...prev, [id]: ev.target.value }));
                          setError(id);
                        }}
                      />
                    </div>
                  ) : null}

                  {q.jenis === "unggah" ? (
                    <div>
                      <label htmlFor={`${baseId}-file`} className="field-label">
                        Pilih berkas bukti (JPG, PNG, WEBP, PDF, maks. 10 MB)
                      </label>
                      <input
                        id={`${baseId}-file`}
                        type="file"
                        className="input"
                        accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                        aria-invalid={Boolean(err)}
                        aria-describedby={err ? errId : undefined}
                        onChange={(ev) => {
                          const f = ev.target.files?.[0] ?? null;
                          setFiles((prev) => ({ ...prev, [id]: f }));
                          setError(id);
                        }}
                      />
                      <p className="field-help">
                        Berkas diunggah sebagai bukti baru. Setelah terunggah, agen membaca
                        ulang bukti untuk melengkapi field.
                      </p>
                    </div>
                  ) : null}
                </fieldset>

                {err ? (
                  <p id={errId} className="field-error" role="alert">
                    <CircleAlert size={16} />
                    <span>{err}</span>
                  </p>
                ) : null}
              </div>
            );
          })}

          <p className="field-help" style={{ marginTop: 12 }}>
            Field wajib yang dilewati tetap ditandai belum ada sampai dilengkapi.
          </p>
          <div className="btn-row" style={{ marginTop: 12 }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting !== null}
              aria-disabled={submitting !== null}
            >
              {submitting === "kirim" ? "Mengirim…" : "Kirim jawaban"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={submitting !== null}
              onClick={() => void kirim("lewati")}
            >
              {submitting === "lewati" ? "Melewati…" : "Lewati dulu"}
            </button>
          </div>
          {terbuka.length > 3 ? (
            <p className="field-help">
              Menampilkan 3 dari {terbuka.length} pertanyaan terbuka.
            </p>
          ) : null}
        </form>
      </div>
    </section>
  );
}
