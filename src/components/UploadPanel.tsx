"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ApiError,
  MAKS_BUKTI,
  petakanErrorApi,
  tebakJenisBukti,
  uploadEvidence,
  validasiFileBukti,
} from "@/lib/ui/api";
import { formatUkuran } from "@/lib/ui/format";
import type { StatusInsiden } from "@/lib/ui/types";
import {
  deteksiDuplikatUnggahan,
  pesanUploadDitolak,
} from "@/lib/ui/upload";
import {
  CircleAlert,
  CircleCheck,
  FileText,
  LoaderCircle,
  RotateCw,
  Trash2,
  Upload,
  X,
} from "./icons";

export interface UploadPanelProps {
  incidentId: string;
  existingCount: number;
  onUploaded: () => Promise<void> | void;
  onBatchDone: () => Promise<void> | void;
  disabled?: boolean;
  disabledReason?: string;
  incidentStatus?: StatusInsiden;
}

type TaskStatus =
  | "menunggu"
  | "mengunggah"
  | "selesai"
  | "gagal"
  | "duplikat"
  | "dibatalkan";

interface UploadTask {
  id: string;
  file: File;
  kind?: string;
  progress: number | null;
  status: TaskStatus;
  error?: string;
}

const KINDS: Array<{ value: string; label: string }> = [
  { value: "", label: "Deteksi otomatis" },
  { value: "screenshot_chat", label: "Screenshot chat" },
  { value: "bukti_transfer", label: "Bukti transfer" },
  { value: "mutasi", label: "Mutasi rekening" },
  { value: "tautan", label: "Tautan" },
  { value: "ktp", label: "KTP (diblur di layar review)" },
];

function buatId(): string {
  return `up_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function UploadPanel({
  incidentId,
  existingCount,
  onUploaded,
  onBatchDone,
  disabled = false,
  disabledReason,
  incidentStatus,
}: UploadPanelProps) {
  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const [kind, setKind] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [limitNotice, setLimitNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const batchCounterRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    const controllers = controllersRef.current;
    return () => {
      mountedRef.current = false;
      for (const c of controllers.values()) c.abort();
      controllers.clear();
    };
  }, []);

  const perbaruiTask = useCallback((id: string, patch: Partial<UploadTask>) => {
    if (!mountedRef.current) return;
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const unggahSatu = useCallback(
    async (task: UploadTask): Promise<boolean> => {
      const controller = new AbortController();
      controllersRef.current.set(task.id, controller);
      perbaruiTask(task.id, { status: "mengunggah", progress: 0, error: undefined });
      try {
        const { data: hasil, status: httpStatus } = await uploadEvidence(
          incidentId,
          task.file,
          {
            kind: task.kind || undefined,
            signal: controller.signal,
            onProgress: (p) => {
              perbaruiTask(task.id, { progress: p });
            },
          },
        );
        const duplikat = deteksiDuplikatUnggahan(hasil, httpStatus, task.file.name);
        if (duplikat.duplikat) {
          perbaruiTask(task.id, {
            status: "duplikat",
            error:
              "Duplikat, tidak ditambahkan. Berkas ini sama dengan yang sudah diunggah.",
          });
          await onUploaded();
          return false;
        }
        perbaruiTask(task.id, { status: "selesai", progress: 100 });
        await onUploaded();
        return true;
      } catch (err) {
        const apiErr = err instanceof ApiError ? err : new ApiError({ message: String(err) });
        const code = String(apiErr.code).toUpperCase();
        if (code === "ABORTED") {
          perbaruiTask(task.id, { status: "dibatalkan", error: "Unggahan dibatalkan." });
          return false;
        }
        if (code.includes("DUP") || /duplikat|duplicate/i.test(apiErr.message)) {
          perbaruiTask(task.id, {
            status: "duplikat",
            error:
              "Duplikat, tidak ditambahkan. Berkas ini sama dengan yang sudah diunggah.",
          });
          return false;
        }
        let pesan: string;
        if (code === "UNSUPPORTED_MEDIA_TYPE" || code === "UNSUPPORTED_FILE_TYPE") {
          pesan = `File ${task.file.name} tidak bisa dibaca. Format yang didukung: JPG, PNG, PDF, maks. 10 MB.`;
        } else if (code === "UPLOAD_TOO_LARGE" || apiErr.status === 413) {
          pesan = `File ${task.file.name} melebihi 10 MB. Pilih file yang lebih kecil.`;
        } else if (code === "UPLOAD_LIMIT_REACHED") {
          pesan = "Batas 20 gambar per kasus tercapai. Hapus satu bukti atau mulai insiden baru.";
        } else if (code === "NETWORK_ERROR") {
          pesan = `Unggah ${task.file.name} terputus. Belum tersimpan di BELA.`;
        } else if (code === "TIMEOUT") {
          pesan = `Unggah ${task.file.name} terlalu lama. Belum tersimpan di BELA.`;
        } else if (code === "ILLEGAL_TRANSITION" || code === "APPROVAL_LOCKED" || apiErr.status === 409) {
          pesan = pesanUploadDitolak({
            statusInsiden: incidentStatus,
            code,
            httpStatus: apiErr.status,
            message: apiErr.message,
          });
        } else {
          const mapped = petakanErrorApi(apiErr);
          pesan = mapped.pesan;
        }
        perbaruiTask(task.id, { status: "gagal", error: pesan });
        return false;
      } finally {
        controllersRef.current.delete(task.id);
      }
    },
    [incidentId, incidentStatus, onUploaded, perbaruiTask],
  );

  const prosesAntrean = useCallback(
    async (list: UploadTask[]) => {
      batchCounterRef.current += 1;
      const myBatch = batchCounterRef.current;
      let adaSukses = false;
      for (const t of list) {
        if (!mountedRef.current) return;
        const ok = await unggahSatu(t);
        if (ok) adaSukses = true;
      }
      if (adaSukses && myBatch === batchCounterRef.current && mountedRef.current) {
        await onBatchDone();
      }
    },
    [onBatchDone, unggahSatu],
  );

  const tambahFile = useCallback(
    (fileList: FileList | File[]) => {
      if (disabled) return;
      setLimitNotice(null);
      const files = Array.from(fileList);
      if (files.length === 0) return;
      const aktifSebelumnya =
        existingCount +
        tasks.filter((t) => t.status === "menunggu" || t.status === "mengunggah").length;
      const baru: UploadTask[] = [];
      let slot = Math.max(0, MAKS_BUKTI - aktifSebelumnya);
      let kenaBatas = false;
      for (const file of files) {
        const validasi = validasiFileBukti(file);
        const chosenKind = kind || tebakJenisBukti(file.name);
        if (!validasi.ok) {
          baru.push({
            id: buatId(),
            file,
            kind: chosenKind,
            progress: null,
            status: "gagal",
            error: validasi.alasan,
          });
          continue;
        }
        if (slot <= 0) {
          kenaBatas = true;
          continue;
        }
        slot -= 1;
        baru.push({
          id: buatId(),
          file,
          kind: chosenKind,
          progress: null,
          status: "menunggu",
        });
      }
      if (kenaBatas) {
        setLimitNotice(
          "Batas 20 gambar per kasus tercapai. Hapus satu bukti atau mulai insiden baru.",
        );
      }
      if (baru.length === 0) return;
      setTasks((prev) => [...prev, ...baru]);
      const siapUpload = baru.filter((t) => t.status === "menunggu");
      if (siapUpload.length > 0) {
        void prosesAntrean(siapUpload);
      }
    },
    [disabled, existingCount, kind, prosesAntrean, tasks],
  );

  const bukaPicker = () => {
    if (disabled) return;
    inputRef.current?.click();
  };

  const retryTask = (task: UploadTask) => {
    if (disabled || task.status === "mengunggah") return;
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: "menunggu", error: undefined } : t)),
    );
    void unggahSatu(task).then(async (ok) => {
      if (ok && mountedRef.current) await onBatchDone();
    });
  };

  const batalkanTask = (id: string) => {
    controllersRef.current.get(id)?.abort();
  };

  const buangTask = (id: string) => {
    const c = controllersRef.current.get(id);
    if (c) c.abort();
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div className="card upload-panel">
      <p className="room-eyebrow">Panel unggah</p>
      <div className="kind-select-row">
        <label className="field-label" htmlFor="upload-kind">
          Jenis bukti (opsional)
        </label>
        <select
          id="upload-kind"
          className="input"
          value={kind}
          onChange={(ev) => setKind(ev.target.value)}
          disabled={disabled}
        >
          {KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </select>
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(ev) => {
          if (ev.target.files) tambahFile(ev.target.files);
          ev.target.value = "";
        }}
      />

      {disabled ? (
        <div className="banner banner-warning" role="note">
          <div className="banner-body">
            <p className="banner-title">Unggah bukti tidak tersedia</p>
            <p className="banner-text">
              {disabledReason ?? "Bukti tidak dapat ditambah pada status insiden ini."}
            </p>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={`dropzone${dragActive ? " is-drag" : ""}`}
          onClick={bukaPicker}
          onDragOver={(ev) => {
            ev.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(ev) => {
            ev.preventDefault();
            setDragActive(false);
            if (ev.dataTransfer?.files?.length) tambahFile(ev.dataTransfer.files);
          }}
          aria-label="Tarik file ke sini atau pilih dari perangkat"
        >
          <Upload size={24} />
          <span className="dropzone-title">Tarik file ke sini atau pilih dari perangkat</span>
          <span className="small muted">
            JPG · PNG · WEBP · PDF · maks. 10 MB/file · 20 berkas per kasus
          </span>
        </button>
      )}

      <p className="field-help">
        Batas: 20 berkas per kasus. File yang gagal tidak tersimpan setengah jadi.
        {KINDS.length > 0 ? " Pilih jenis bukti bila agen perlu tahu jenisnya, mis. bukti transfer atau KTP." : ""}
      </p>

      {limitNotice ? (
        <p className="upload-error" role="alert">
          <CircleAlert size={16} aria-hidden="true" />
          <span>{limitNotice}</span>
        </p>
      ) : null}

      {tasks.length > 0 ? (
        <>
          <h3 className="small" style={{ marginTop: 16, marginBottom: 0 }}>
            Antrean unggah ({tasks.length})
          </h3>
          <ul className="upload-list">
            {tasks.map((t) => (
              <li key={t.id} className="upload-row">
                <div className="upload-row-head">
                  <div>
                    <div className="upload-file-name">
                      <FileText size={16} aria-hidden="true" /> {t.file.name}
                    </div>
                    <div className="evidence-meta">
                      {formatUkuran(t.file.size)}
                      {t.kind ? ` · ${t.kind}` : ""}
                    </div>
                  </div>
                  <div className="btn-row">
                    {t.status === "mengunggah" ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => batalkanTask(t.id)}
                      >
                        Batalkan
                      </button>
                    ) : null}
                    {t.status === "gagal" || t.status === "dibatalkan" ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => retryTask(t)}
                        disabled={disabled}
                      >
                        <RotateCw size={16} />
                        Coba unggah lagi
                      </button>
                    ) : null}
                    {t.status !== "mengunggah" ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-icon"
                        aria-label={
                          t.status === "duplikat"
                            ? `Lewati ${t.file.name}`
                            : `Tutup ${t.file.name} dari daftar`
                        }
                        onClick={() => buangTask(t.id)}
                      >
                        {t.status === "duplikat" ? <X size={16} /> : <Trash2 size={16} />}
                      </button>
                    ) : null}
                  </div>
                </div>

                {t.status === "mengunggah" ? (
                  <div>
                    {t.progress !== null ? (
                      <>
                        <div
                          className="progress"
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={t.progress}
                          aria-label={`Progres unggah ${t.file.name}`}
                        >
                          <div
                            className="progress-bar"
                            style={{ width: `${t.progress}%` }}
                          />
                        </div>
                        <span className="caption muted">{t.progress}%</span>
                      </>
                    ) : (
                      <p className="caption muted" style={{ marginTop: 6 }}>
                        <LoaderCircle size={14} className="spin" aria-hidden="true" /> Mengunggah…
                      </p>
                    )}
                  </div>
                ) : null}

                {t.status === "selesai" ? (
                  <p className="evidence-status st-selesai">
                    <CircleCheck size={16} />
                    <span>Selesai diunggah</span>
                  </p>
                ) : null}

                {t.status === "duplikat" ? (
                  <p className="upload-error" role="status">
                    <CircleAlert size={16} />
                    <span>
                      {t.error} Tekan tombol silang untuk melewati berkas ini.
                    </span>
                  </p>
                ) : null}

                {t.status === "dibatalkan" ? (
                  <p className="upload-error" role="status">
                    <CircleAlert size={16} />
                    <span>Unggahan dibatalkan. Berkas lain tidak terpengaruh.</span>
                  </p>
                ) : null}

                {t.status === "gagal" && t.error ? (
                  <p className="upload-error" role="alert">
                    <CircleAlert size={16} />
                    <span>{t.error}</span>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
