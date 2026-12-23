"use client";

import Link from "next/link";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { BuktiUI, DokumenUI, InsidenUI } from "@/lib/ui/types";
import {
  ApiError,
  approveIncident,
  createIncident,
  deleteEvidence,
  deleteIncident,
  deliverIncident,
  getDocumentSummary,
  getIncident,
  patchFact,
  petakanErrorApi,
  renderDocuments,
  revokeApproval,
  runIncidentStream,
  submitAnswers,
  tebakJenisBukti,
  uploadEvidence,
  type AgentStreamStep,
  type AnswerInput,
  type PatchFactBody,
} from "@/lib/ui/api";
import { buildFieldRows } from "@/lib/ui/mapping";
import { formatTimer } from "@/lib/ui/format";
import { hitungTimerMs, timerSedangBerjalan } from "@/lib/ui/timer";
import { factIdUntukPath, normalisasiInsidenResponse } from "@/lib/ui/normalize";
import {
  INTERVAL_POLLING_PENGIRIMAN_MS,
  lanjutkanPollingSetelahRespons,
  perluPollingPengiriman,
  sedangMengirimServer,
} from "@/lib/ui/pengiriman";
import type { PelaporInput } from "@/lib/ui/pelapor";

import AuditDialog from "@/components/AuditDialog";
import ApprovedScreen from "@/components/ApprovedScreen";
import Banner from "@/components/Banner";
import Dialog from "@/components/Dialog";
import ErrorScreen, { LoadingRoom } from "@/components/ErrorScreens";
import EvidencePanel from "@/components/EvidencePanel";
import QuestionCard from "@/components/QuestionCard";
import ReviewScreen from "@/components/ReviewScreen";
import RoomDecor from "@/components/RoomDecor";
import RoomHeader from "@/components/RoomHeader";
import SentScreen from "@/components/SentScreen";
import StartPanel from "@/components/StartPanel";
import TimelineAgen from "@/components/TimelineAgen";
import Toast from "@/components/Toast";
import UploadPanel from "@/components/UploadPanel";
import { ArrowLeft, CircleCheck, LoaderCircle, RotateCw } from "@/components/icons";

const STORAGE_KEY = "bela.incidentId";
const ROOM_PATH = "/ruang-insiden";

type JenisErrorHalaman = "not_found" | "expired" | "general" | "session_invalid";

interface LoadingErrorState {
  jenis: JenisErrorHalaman;
  pesan: string;
}

interface BannerErrorState {
  judul: string;
  pesan: string;
  aksi?: "refresh" | "run" | "render" | "none";
}

type BusyAction =
  | "run"
  | "render"
  | "approve"
  | "deliver"
  | "revoke"
  | "delete"
  | "delete-evidence"
  | "upload"
  | null;

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function unwrapData(data: unknown): unknown {
  if (isRec(data) && isRec(data.data) && !("status" in data) && !("laporan" in data)) {
    return data.data;
  }
  return data;
}

function hasFullIncidentState(data: unknown): boolean {
  const root = unwrapData(data);
  if (!isRec(root)) return false;
  if (isRec(root.laporan) || isRec(root.report)) return true;
  if (isRec(root.victim) && isRec(root.incident)) return true;
  if (Array.isArray(root.dokumen) || Array.isArray(root.documents)) return true;
  if (isRec(root.incident) && (isRec(root.incident.laporan) || isRec(root.incident.report))) {
    return true;
  }
  return false;
}

function ambilIdCreate(data: unknown): string | null {
  if (!isRec(data)) return null;
  const direct = data.id ?? data.incidentId ?? data.incident_id;
  if (typeof direct === "string" && direct.length > 0) return direct;
  if (isRec(data.incident)) {
    const v = data.incident.id ?? data.incident.incidentId;
    if (typeof v === "string" && v.length > 0) return v;
  }
  if (isRec(data.data)) return ambilIdCreate(data.data);
  return null;
}

function extractTeksWhatsapp(data: unknown): string | null {
  if (!isRec(data)) return null;
  const direct =
    data.teksWhatsapp ??
    data.teks_whatsapp ??
    data.whatsappText ??
    data.teks ??
    data.text;
  if (typeof direct === "string" && direct.trim()) return direct;
  const pts = data.ringkasanTigaPoin ?? data.ringkasan ?? data.summaryPoints;
  if (Array.isArray(pts)) {
    const clean = pts.filter((p): p is string => typeof p === "string" && p.trim().length > 0);
    if (clean.length > 0) return clean.map((p, i) => `${i + 1}. ${p}`).join("\n");
  }
  if (isRec(data.data)) return extractTeksWhatsapp(data.data);
  return null;
}

async function salinKeClipboard(teks: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(teks);
      return true;
    }
  } catch {
    // jatuh ke fallback
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = teks;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export default function IncidentRoom() {
  const [insiden, setInsiden] = useState<InsidenUI | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingError, setLoadingError] = useState<LoadingErrorState | null>(null);

  const [consent, setConsent] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [bannerError, setBannerError] = useState<BannerErrorState | null>(null);
  const [pollingError, setPollingError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [bannerRevoked, setBannerRevoked] = useState<string | null>(null);
  const [liveSteps, setLiveSteps] = useState<Record<number, AgentStreamStep>>({});
  const [jawabanAnnounce, setJawabanAnnounce] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);
  const [busyAction, setBusyAction] = useState<BusyAction>(null);
  const [copyingDocId, setCopyingDocId] = useState<string | null>(null);

  const [auditOpen, setAuditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteTargetBukti, setDeleteTargetBukti] = useState<BuktiUI | null>(null);
  const [deleteBuktiError, setDeleteBuktiError] = useState<string | null>(null);

  const [baselineNilai, setBaselineNilai] = useState<Record<string, unknown>>({});
  const baselineRef = useRef<{ id: string; map: Record<string, unknown> } | null>(null);
  const insidenRef = useRef<InsidenUI | null>(null);
  const idRef = useRef<string | null>(null);
  const busyRef = useRef(false);
  const deliverInFlightRef = useRef(false);
  const announceRef = useRef<HTMLDivElement>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const tutupToast = useCallback(() => setToast(null), []);

  const terapkanInsiden = useCallback((next: InsidenUI) => {
    insidenRef.current = next;
    if (next.id) idRef.current = next.id;
    setInsiden(next);
    setNowMs(Date.now());
    const masukReview =
      next.status === "menunggu" &&
      next.dokumen.length > 0 &&
      next.dokumen.some(
        (d) =>
          d.status === "siap" ||
          d.status === "draft" ||
          d.status === "final" ||
          d.status === "usang",
      );
    if (masukReview && baselineRef.current?.id !== next.id) {
      const map: Record<string, unknown> = {};
      for (const row of buildFieldRows(next.laporan)) {
        if (
          row.field.value !== null &&
          row.field.value !== undefined &&
          row.field.verification !== "konflik"
        ) {
          map[row.path] = row.field.value;
        }
      }
      baselineRef.current = { id: next.id, map };
      setBaselineNilai(map);
    }
  }, []);

  const hapusIdTersimpan = useCallback(() => {
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // abaikan bila storage diblokir
    }
  }, []);

  const tanganiErrorSesi = useCallback(
    (err: unknown, opsi?: { notFound?: boolean }): boolean => {
      if (!(err instanceof ApiError)) return false;
      const code = String(err.code).toUpperCase();
      const izinkanNotFound = opsi?.notFound !== false;
      if (izinkanNotFound && (err.status === 404 || code === "NOT_FOUND")) {
        insidenRef.current = null;
        idRef.current = null;
        hapusIdTersimpan();
        setInsiden(null);
        setLoadingError({ jenis: "not_found", pesan: petakanErrorApi(err).pesan });
        return true;
      }
      if (err.status === 401 || code === "SESSION_INVALID") {
        insidenRef.current = null;
        idRef.current = null;
        hapusIdTersimpan();
        setInsiden(null);
        setLoadingError({ jenis: "session_invalid", pesan: petakanErrorApi(err).pesan });
        return true;
      }
      if (err.status === 410 || code === "INCIDENT_EXPIRED") {
        insidenRef.current = null;
        idRef.current = null;
        hapusIdTersimpan();
        setInsiden(null);
        setLoadingError({ jenis: "expired", pesan: petakanErrorApi(err).pesan });
        return true;
      }
      return false;
    },
    [hapusIdTersimpan],
  );

  const refreshIncident = useCallback(async (): Promise<InsidenUI | null> => {
    const id = idRef.current;
    if (!id) return null;
    try {
      const data = await getIncident(id);
      const next = normalisasiInsidenResponse(data, id);
      terapkanInsiden(next);
      setPollingError(null);
      return next;
    } catch (err) {
      if (tanganiErrorSesi(err)) return null;
      const mapped = petakanErrorApi(err);
      setBannerError({
        judul: mapped.judul,
        pesan: `${mapped.pesan} Data terakhir yang dimuat tetap ditampilkan.`,
        aksi: "refresh",
      });
      return null;
    }
  }, [tanganiErrorSesi, terapkanInsiden]);

  const muatAwal = useCallback(
    async (id: string) => {
      setLoading(true);
      setLoadingError(null);
      try {
        const data = await getIncident(id);
        const next = normalisasiInsidenResponse(data, id);
        terapkanInsiden(next);
        setLoading(false);
      } catch (err) {
        setLoading(false);
        if (tanganiErrorSesi(err)) return;
        const mapped = petakanErrorApi(err);
        setLoadingError({ jenis: "general", pesan: mapped.pesan });
      }
    },
    [tanganiErrorSesi, terapkanInsiden],
  );

  // Muat insiden dari URL/sessionStorage saat pertama kali.
  useEffect(() => {
    let id: string | null = null;
    try {
      const params = new URLSearchParams(window.location.search);
      id = params.get("id") || window.sessionStorage.getItem(STORAGE_KEY);
    } catch {
      id = null;
    }
    if (!id) {
      const t = setTimeout(() => setLoading(false), 0);
      return () => clearTimeout(t);
    }
    idRef.current = id;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, id);
    } catch {
      // abaikan
    }
    const urlId = new URLSearchParams(window.location.search).get("id");
    if (urlId !== id) {
      window.history.replaceState(null, "", `${ROOM_PATH}?id=${encodeURIComponent(id)}`);
    }
    const t = setTimeout(() => {
      void muatAwal(id);
    }, 0);
    return () => clearTimeout(t);
  }, [muatAwal]);

  const statusInsiden = insiden?.status;
  const insidenId = insiden?.id;

  // Polling saat status memeriksa (~1.5 detik).
  useEffect(() => {
    if (!insidenId || statusInsiden !== "memeriksa") return;
    const id = insidenId;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      try {
        const data = await getIncident(id);
        if (cancelled) return;
        terapkanInsiden(normalisasiInsidenResponse(data, id));
        setPollingError(null);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && [401, 404, 410].includes(err.status)) {
          tanganiErrorSesi(err);
          return;
        }
        const mapped = petakanErrorApi(err);
        setPollingError(`${mapped.pesan} Data terakhir tetap ditampilkan.`);
      }
      if (!cancelled) timer = setTimeout(tick, 1500);
    };
    timer = setTimeout(tick, 1500);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [insidenId, statusInsiden, tanganiErrorSesi, terapkanInsiden]);

  // L16-04: polling saat pengiriman sedang berjalan di server (mis. setelah
  // refresh di tengah kirim) sampai status terkirim atau gagal/perubahan status.
  const perluPollingKirim = insiden ? perluPollingPengiriman(insiden) : false;
  useEffect(() => {
    if (!insidenId || !perluPollingKirim) return;
    const id = insidenId;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const tick = async () => {
      let lanjut = true;
      try {
        const data = await getIncident(id);
        if (cancelled) return;
        const next = normalisasiInsidenResponse(data, id);
        terapkanInsiden(next);
        setPollingError(null);
        lanjut = lanjutkanPollingSetelahRespons(next);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && [401, 404, 410].includes(err.status)) {
          tanganiErrorSesi(err);
          return;
        }
        const mapped = petakanErrorApi(err);
        setPollingError(`${mapped.pesan} Data terakhir tetap ditampilkan.`);
      }
      if (!cancelled && lanjut) {
        timer = setTimeout(tick, INTERVAL_POLLING_PENGIRIMAN_MS);
      }
    };
    timer = setTimeout(tick, INTERVAL_POLLING_PENGIRIMAN_MS);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [insidenId, perluPollingKirim, tanganiErrorSesi, terapkanInsiden]);

  // Timer berdetak tiap detik hanya saat berjalan.
  const timerKey = insiden
    ? `${insiden.timer.mulaiPada ?? ""}|${insiden.timer.berhentiPada ?? ""}|${insiden.timer.durasiMs ?? ""}|${insiden.status}`
    : "none";
  const perluTick = insiden
    ? timerSedangBerjalan(insiden.timer) || insiden.status === "memeriksa"
    : false;
  useEffect(() => {
    if (!perluTick) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [perluTick, timerKey]);

  useEffect(() => {
    if (jawabanAnnounce) announceRef.current?.focus();
  }, [jawabanAnnounce]);

  const resetKeR0 = useCallback(() => {
    idRef.current = null;
    insidenRef.current = null;
    baselineRef.current = null;
    setInsiden(null);
    setBaselineNilai({});
    setLoadingError(null);
    setBannerError(null);
    setPollingError(null);
    setBannerRevoked(null);
    setShowUpload(false);
    setConsent(false);
    setCreateError(null);
    setDeleteOpen(false);
    setDeleteError(null);
    setDeleteTargetBukti(null);
    setDeleteBuktiError(null);
    setAuditOpen(false);
    setJawabanAnnounce(null);
    setBusyAction(null);
    setLoading(false);
    hapusIdTersimpan();
    try {
      window.history.replaceState(null, "", ROOM_PATH);
    } catch {
      // abaikan
    }
  }, [hapusIdTersimpan]);

  const jalankanAgen = useCallback(async () => {
    const id = idRef.current;
    if (!id || busyRef.current) return;
    busyRef.current = true;
    setBusyAction("run");
    setBannerError(null);
    setLiveSteps({});
    try {
      const data = await runIncidentStream(id, {
        onStep: (step) => {
          setLiveSteps((prev) => ({ ...prev, [step.stepNo]: step }));
        },
      });
      if (hasFullIncidentState(data)) {
        terapkanInsiden(normalisasiInsidenResponse(data, id));
      } else {
        await refreshIncident();
      }
    } catch (err) {
      if (tanganiErrorSesi(err, { notFound: false })) return;
      if (
        err instanceof ApiError &&
        (err.status === 409 || String(err.code).toUpperCase() === "ILLEGAL_TRANSITION")
      ) {
        await refreshIncident();
      } else {
        const mapped = petakanErrorApi(err);
        setBannerError({
          judul: "Agen belum bisa dijalankan",
          pesan: `${mapped.pesan} Bukti Anda tetap aman.`,
          aksi: "run",
        });
      }
    } finally {
      busyRef.current = false;
      setLiveSteps({});
      setBusyAction((prev) => (prev === "run" ? null : prev));
    }
  }, [refreshIncident, tanganiErrorSesi, terapkanInsiden]);

  const handleStart = useCallback(async (pelapor?: PelaporInput) => {
    if (!consent || creating) return;
    setCreating(true);
    setCreateError(null);
    try {
      const data = await createIncident(true, pelapor);
      const id = ambilIdCreate(data);
      if (!id) {
        throw new ApiError({
          code: "INTERNAL_ERROR",
          message: "Ruang insiden belum mengembalikan ID. Coba lagi.",
        });
      }
      idRef.current = id;
      try {
        window.sessionStorage.setItem(STORAGE_KEY, id);
      } catch {
        // abaikan
      }
      window.history.replaceState(null, "", `${ROOM_PATH}?id=${encodeURIComponent(id)}`);
      const awal = normalisasiInsidenResponse(data, id);
      terapkanInsiden(awal);
      setShowUpload(true);
      setLoading(false);
      const penuh = await refreshIncident();
      if (penuh) setShowUpload(true);
    } catch (err) {
      if (tanganiErrorSesi(err, { notFound: false })) return;
      const mapped = petakanErrorApi(err);
      setCreateError(mapped.pesan);
    } finally {
      setCreating(false);
    }
  }, [consent, creating, refreshIncident, tanganiErrorSesi, terapkanInsiden]);

  const handleUploaded = useCallback(async () => {
    await refreshIncident();
  }, [refreshIncident]);

  const handleBatchDone = useCallback(async () => {
    const latest = await refreshIncident();
    const cur = latest ?? insidenRef.current;
    if (!cur) return;
    // Unggah bukti baru membuat server menandai status "memeriksa" (run.started);
    // karena run agen sinkron, UI wajib memanggil POST /run untuk melanjutkannya.
    if (cur.status === "menunggu" || cur.status === "memeriksa") {
      await jalankanAgen();
    }
    setShowUpload(false);
  }, [jalankanAgen, refreshIncident]);

  const handleUploadForQuestion = useCallback(
    async (file: File): Promise<string | null> => {
      const id = idRef.current;
      if (!id) throw new ApiError({ code: "SESSION_INVALID", message: "Sesi tidak berlaku." });
      setBusyAction("upload");
      try {
        await uploadEvidence(id, file, { kind: tebakJenisBukti(file.name) });
        const latest = await refreshIncident();
        const found = latest?.bukti.find((b) => b.fileName === file.name);
        return found?.id ?? null;
      } finally {
        setBusyAction((prev) => (prev === "upload" ? null : prev));
      }
    },
    [refreshIncident],
  );

  const handleAnswers = useCallback(
    async (answers: AnswerInput[]) => {
      const id = idRef.current;
      if (!id) throw new ApiError({ code: "SESSION_INVALID", message: "Sesi tidak berlaku." });
      setJawabanAnnounce(null);
      try {
        const data = await submitAnswers(id, answers);
        if (hasFullIncidentState(data)) {
          terapkanInsiden(normalisasiInsidenResponse(data, id));
        } else {
          await refreshIncident();
        }
        let latest = insidenRef.current;
        if (latest && latest.status === "menunggu") {
          const masihAda = latest.pertanyaan.some(
            (q) =>
              q.status === "terbuka" && (q.jawaban === null || q.jawaban === undefined),
          );
          if (!masihAda) {
            const refreshed = await refreshIncident();
            latest = refreshed ?? insidenRef.current;
            if (
              latest &&
              latest.status === "menunggu" &&
              latest.dokumen.length === 0 &&
              latest.pertanyaan.filter((q) => q.status === "terbuka").length === 0
            ) {
              await jalankanAgen();
            }
          }
        }
        setJawabanAnnounce("Jawaban tersimpan. Agen melanjutkan.");
      } catch (err) {
        if (tanganiErrorSesi(err, { notFound: false })) return;
        throw err;
      }
    },
    [jalankanAgen, refreshIncident, tanganiErrorSesi, terapkanInsiden],
  );

  const handlePatchFact = useCallback(
    async (path: string, body: PatchFactBody) => {
      const id = idRef.current;
      const cur = insidenRef.current;
      if (!id || !cur) {
        throw new ApiError({ code: "SESSION_INVALID", message: "Sesi tidak berlaku." });
      }
      const factId = factIdUntukPath(cur, path);
      const sebelumnyaDisetujui =
        cur.status === "disetujui" ||
        cur.gerbang.gerbang2.disetujui ||
        Boolean(cur.gerbang.gerbang2.pada);
      try {
        const data = await patchFact(id, factId, body);
        if (hasFullIncidentState(data)) {
          terapkanInsiden(normalisasiInsidenResponse(data, id));
        }
        // L02-02: selalu muat ulang state & dokumen terbaru dari server agar
        // judul/isi dokumen mengikuti fakta yang baru dikoreksi.
        const latest = await refreshIncident();
        const after = latest ?? insidenRef.current;
        const teksRespons =
          data && typeof data === "object" ? JSON.stringify(data) : "";
        if (
          (sebelumnyaDisetujui ||
            /approval\.revoked/i.test(teksRespons) ||
            /"revoked"\s*:\s*true/i.test(teksRespons)) &&
          after &&
          after.status === "menunggu"
        ) {
          setBannerRevoked(
            "Persetujuan sebelumnya dicabut karena ada koreksi fakta. Periksa ulang lalu setujui kembali.",
          );
        }
      } catch (err) {
        if (tanganiErrorSesi(err, { notFound: false })) throw err;
        throw err;
      }
    },
    [refreshIncident, tanganiErrorSesi, terapkanInsiden],
  );

  const handleRenderDocs = useCallback(async () => {
    const id = idRef.current;
    if (!id) return;
    setBusyAction("render");
    setBannerError(null);
    try {
      const data = await renderDocuments(id);
      if (hasFullIncidentState(data)) {
        terapkanInsiden(normalisasiInsidenResponse(data, id));
      }
      await refreshIncident();
    } catch (err) {
      if (tanganiErrorSesi(err, { notFound: false })) return;
      const mapped = petakanErrorApi(err);
      setBannerError({
        judul: "Dokumen belum bisa dirakit (PDF).",
        pesan: `${mapped.pesan} Data laporan Anda aman.`,
        aksi: "render",
      });
    } finally {
      setBusyAction((prev) => (prev === "render" ? null : prev));
    }
  }, [refreshIncident, tanganiErrorSesi, terapkanInsiden]);

  const handleApprove = useCallback(async () => {
    const id = idRef.current;
    if (!id) return;
    setBusyAction("approve");
    setBannerRevoked(null);
    try {
      const data = await approveIncident(id);
      if (hasFullIncidentState(data)) {
        terapkanInsiden(normalisasiInsidenResponse(data, id));
      }
      let latest = hasFullIncidentState(data)
        ? insidenRef.current
        : await refreshIncident();
      if (latest?.status !== "disetujui") {
        latest = await refreshIncident();
      }
      const after = latest ?? insidenRef.current;
      if (!after) {
        throw new ApiError({
          code: "NETWORK_ERROR",
          message: "Status persetujuan belum bisa dimuat ulang. Periksa koneksi lalu coba lagi.",
        });
      }
      if (after.status !== "disetujui") {
        throw new ApiError({
          code: "GATE1_NOT_PASSED",
          message: "Persetujuan belum aktif. Periksa status lalu coba lagi.",
        });
      }
    } catch (err) {
      if (tanganiErrorSesi(err, { notFound: false })) throw err;
      throw err;
    } finally {
      setBusyAction((prev) => (prev === "approve" ? null : prev));
    }
  }, [refreshIncident, tanganiErrorSesi, terapkanInsiden]);

  const handleDeliver = useCallback(async () => {
    const id = idRef.current;
    if (!id) return;
    if (deliverInFlightRef.current) return;
    if (insidenRef.current && sedangMengirimServer(insidenRef.current)) return;
    deliverInFlightRef.current = true;
    setBusyAction("deliver");
    try {
      const data = await deliverIncident(id, {});
      if (hasFullIncidentState(data)) {
        terapkanInsiden(normalisasiInsidenResponse(data, id));
      }
      let latest = hasFullIncidentState(data)
        ? insidenRef.current
        : await refreshIncident();
      if (latest?.status !== "terkirim") latest = await refreshIncident();
      const after = latest ?? insidenRef.current;
      if (!after || after.status !== "terkirim") {
        throw new ApiError({
          code: "SMTP_FAILED",
          message: "Email ke bank belum terkirim",
        });
      }
    } catch (err) {
      if (tanganiErrorSesi(err, { notFound: false })) throw err;
      if (
        err instanceof ApiError &&
        (String(err.code).toUpperCase() === "SMTP_FAILED" || err.status === 502)
      ) {
        await refreshIncident();
      }
      throw err;
    } finally {
      deliverInFlightRef.current = false;
      setBusyAction((prev) => (prev === "deliver" ? null : prev));
    }
  }, [refreshIncident, tanganiErrorSesi, terapkanInsiden]);

  const handleRevoke = useCallback(
    async (reason?: string) => {
      const id = idRef.current;
      if (!id) return;
      if (insidenRef.current && sedangMengirimServer(insidenRef.current)) return;
      setBusyAction("revoke");
      try {
        const data = await revokeApproval(id, reason);
        if (hasFullIncidentState(data)) {
          terapkanInsiden(normalisasiInsidenResponse(data, id));
        }
        let latest = hasFullIncidentState(data)
          ? insidenRef.current
          : await refreshIncident();
        if (latest?.status === "disetujui") latest = await refreshIncident();
        const after = latest ?? insidenRef.current;
        if (after && after.status === "menunggu") {
          setBannerRevoked(
            "Persetujuan dibatalkan. Berkas kembali menjadi draft; periksa lalu setujui ulang.",
          );
        }
      } catch (err) {
        if (tanganiErrorSesi(err, { notFound: false })) throw err;
        throw err;
      } finally {
        setBusyAction((prev) => (prev === "revoke" ? null : prev));
      }
    },
    [refreshIncident, tanganiErrorSesi, terapkanInsiden],
  );

  const handleCopyDoc = useCallback(async (doc: DokumenUI) => {
    const id = idRef.current;
    if (!id || copyingDocId) return;
    setCopyingDocId(doc.id);
    try {
      let teks = doc.teksWhatsapp?.trim() || null;
      if (!teks) {
        try {
          const summary = await getDocumentSummary(id, doc.id);
          teks = extractTeksWhatsapp(summary);
        } catch {
          teks = null;
        }
      }
      if (!teks && doc.ringkasanTigaPoin.length > 0) {
        teks = `${doc.judul}\n${doc.ringkasanTigaPoin
          .slice(0, 3)
          .map((p, i) => `${i + 1}. ${p}`)
          .join("\n")}`;
      }
      if (!teks) {
        setBannerError({
          judul: "Ringkasan WhatsApp belum tersedia",
          pesan:
            "Server belum menyediakan teks salin WhatsApp untuk dokumen ini. Salin manual dari ringkasan tiga poin di kartu dokumen.",
          aksi: "none",
        });
        return;
      }
      const ok = await salinKeClipboard(teks);
      if (ok) {
        setToast("Tersalin");
      } else {
        setBannerError({
          judul: "Teks belum bisa disalin otomatis",
          pesan:
            "Browser menolak akses papan klip. Pilih teks ringkasan secara manual lalu salin.",
          aksi: "none",
        });
      }
    } finally {
      setCopyingDocId(null);
    }
  }, [copyingDocId]);

  const konfirmasiHapus = useCallback(async () => {
    const id = idRef.current;
    if (!id) return;
    setBusyAction("delete");
    setDeleteError(null);
    try {
      await deleteIncident(id);
      setDeleteOpen(false);
      resetKeR0();
    } catch (err) {
      if (tanganiErrorSesi(err, { notFound: false })) {
        setDeleteOpen(false);
        return;
      }
      setDeleteError(petakanErrorApi(err).pesan);
    } finally {
      setBusyAction((prev) => (prev === "delete" ? null : prev));
    }
  }, [resetKeR0, tanganiErrorSesi]);

  const konfirmasiHapusBukti = useCallback(async () => {
    const id = idRef.current;
    const b = deleteTargetBukti;
    if (!id || !b) return;
    setBusyAction("delete-evidence");
    setDeleteBuktiError(null);
    try {
      await deleteEvidence(id, b.id);
      setDeleteTargetBukti(null);
      await refreshIncident();
    } catch (err) {
      if (tanganiErrorSesi(err, { notFound: false })) {
        setDeleteTargetBukti(null);
        return;
      }
      if (err instanceof ApiError && (err.status === 404 || err.status === 405)) {
        setDeleteBuktiError(
          "Hapus bukti belum didukung server saat ini. Bukti tetap tersimpan.",
        );
      } else {
        setDeleteBuktiError(petakanErrorApi(err).pesan);
      }
    } finally {
      setBusyAction((prev) => (prev === "delete-evidence" ? null : prev));
    }
  }, [deleteTargetBukti, refreshIncident, tanganiErrorSesi]);

  const terbukA = useMemo(() => {
    if (!insiden) return [];
    return insiden.pertanyaan.filter(
      (q) =>
        q.status === "terbuka" && (q.jawaban === null || q.jawaban === undefined),
    );
  }, [insiden]);

  const timerMs = insiden ? hitungTimerMs(insiden.timer, nowMs) : 0;
  const serverSedangMengirim = insiden ? sedangMengirimServer(insiden) : false;

  const tampilReview = Boolean(
    insiden &&
      insiden.status === "menunggu" &&
      terbukA.length === 0 &&
      (insiden.subStatus === "menunggu_persetujuan" || insiden.dokumen.length > 0),
  );

  const nonKtpBukti = insiden
    ? insiden.bukti.filter((b) => b.kind !== "ktp")
    : [];
  const semuaBuktiGagalEkstrak = Boolean(
    insiden &&
      insiden.status === "menunggu" &&
      nonKtpBukti.length > 0 &&
      nonKtpBukti.every((b) => b.ok === false) &&
      insiden.gerbang.gerbang1.fieldSelesai === 0,
  );
  const alasanGagalEkstrak = nonKtpBukti
    .map((b) => b.error)
    .filter((e): e is string => typeof e === "string" && e.trim().length > 0)[0] ?? null;

  const gagalEvents = insiden
    ? insiden.timelineAgen.filter((e) => e.status === "gagal" || e.status === "sebagian")
    : [];
  const langkah1Gagal = gagalEvents.some((e) => e.langkah === 1 && e.status === "gagal");
  const adaGagal = gagalEvents.some((e) => e.status === "gagal");
  const terhenti = insiden?.subStatus === "terhenti";
  const tampilBannerRun = Boolean(
    insiden &&
      (insiden.status === "menunggu" || insiden.status === "memeriksa") &&
      (gagalEvents.length > 0 || terhenti),
  );

  const bukaTambahBukti = () => {
    setShowUpload(true);
    setTimeout(() => {
      const el = document.getElementById("upload-panel");
      if (el) {
        el.scrollIntoView({ block: "start" });
        const first = el.querySelector<HTMLElement>("button, select, input");
        first?.focus();
      }
    }, 0);
  };

  const lihatPertanyaan = () => {
    const el = document.getElementById("pertanyaan-askback");
    if (el) {
      el.scrollIntoView({ block: "start" });
      const first = el.querySelector<HTMLElement>("input, select, button");
      first?.focus();
    } else {
      const field = document.querySelector<HTMLElement>(".field-row.is-missing, .field-row.is-conflict");
      field?.scrollIntoView({ block: "center" });
    }
  };

  return (
    <div className="app-shell">
      <RoomDecor />
      <a className="skip-link" href="#konten-utama">
        Lewati ke konten utama
      </a>
      <RoomHeader
        insiden={insiden}
        timerMs={timerMs}
        sedangMengirim={busyAction === "deliver" || serverSedangMengirim}
        onDelete={
          insiden
            ? () => {
                setDeleteError(null);
                setDeleteOpen(true);
              }
            : undefined
        }
      />

      <main
        id="konten-utama"
        className={`main-content${tampilReview ? " has-actionbar" : ""}`}
      >
        {loading ? (
          <LoadingRoom />
        ) : loadingError ? (
          <ErrorScreen
            jenis={loadingError.jenis}
            pesan={loadingError.pesan}
            onMulaiBaru={resetKeR0}
            onMuatUlang={() => {
              const id = idRef.current;
              if (id) void muatAwal(id);
              else window.location.reload();
            }}
          />
        ) : !insiden ? (
          <StartPanel
            consent={consent}
            onConsentChange={setConsent}
            onStart={(pelapor) => void handleStart(pelapor)}
            creating={creating}
            error={createError}
          />
        ) : (
          <>
            {bannerError ? (
              <Banner
                variant="error"
                title={bannerError.judul}
                actions={
                  <>
                    {bannerError.aksi !== "none" ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyAction === "run" || busyAction === "render"}
                        onClick={() => {
                          const aksi = bannerError.aksi;
                          setBannerError(null);
                          if (aksi === "run") void jalankanAgen();
                          else if (aksi === "render") void handleRenderDocs();
                          else void refreshIncident();
                        }}
                      >
                        <RotateCw size={16} /> Coba lagi
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setBannerError(null)}
                    >
                      Tutup
                    </button>
                  </>
                }
              >
                {bannerError.pesan}
              </Banner>
            ) : null}

            {pollingError ? (
              <Banner
                variant="warning"
                title="Memuat status agen terputus"
                actions={
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setPollingError(null);
                      void refreshIncident();
                    }}
                  >
                    <RotateCw size={16} /> Coba lagi
                  </button>
                }
              >
                {pollingError}
              </Banner>
            ) : null}

            {busyAction === "run" ? (
              <section
                className="card"
                role="status"
                aria-live="polite"
                style={{ marginBottom: 16 }}
              >
                <p className="room-eyebrow" style={{ marginBottom: 4 }}>
                  Progres agen real-time
                </p>
                <p className="small" style={{ margin: "0 0 10px", display: "flex", alignItems: "center", gap: 8 }}>
                  <LoaderCircle size={16} className="spin" aria-hidden="true" />
                  <strong>Agen sedang menjalankan 6 langkah pemeriksaan…</strong>
                </p>
                <ol
                  style={{
                    listStyle: "none",
                    padding: 0,
                    margin: 0,
                    display: "grid",
                    gap: 6,
                  }}
                >
                  {[
                    [1, "Kumpulkan bukti"],
                    [2, "Susun kronologi"],
                    [3, "Periksa lawan transaksi"],
                    [4, "Pilih jalur laporan"],
                    [5, "Rakit dokumen"],
                    [6, "Berhenti untuk manusia"],
                  ].map(([num, label]) => {
                    const step: AgentStreamStep | undefined = liveSteps[num as number];
                    const isPending = !step;
                    const status = step?.status;
                    return (
                      <li
                        key={num}
                        className="small"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          opacity: isPending ? 0.55 : 1,
                        }}
                      >
                        {status === "running" ? (
                          <LoaderCircle size={14} className="spin" aria-hidden="true" />
                        ) : status === "completed" ? (
                          <CircleCheck size={14} aria-hidden="true" />
                        ) : (
                          <span aria-hidden="true">·</span>
                        )}
                        <span>
                          <strong>Langkah {num}:</strong> {step?.name ?? label}
                          {step?.summary ? (
                            <span className="caption muted"> — {step.summary}</span>
                          ) : null}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ) : null}

            {semuaBuktiGagalEkstrak ? (
              <Banner
                variant="warning"
                title="Bukti belum berhasil dibaca otomatis (0 dari 9 data wajib terbaca)"
                actions={
                  <>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        const el = document.querySelector<HTMLElement>(".upload-panel");
                        el?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }}
                    >
                      Unggah bukti lain / contoh sintetis
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => void jalankanAgen()}
                      disabled={busyAction === "run"}
                    >
                      <RotateCw size={16} /> Coba baca ulang
                    </button>
                  </>
                }
              >
                {alasanGagalEkstrak
                  ? `Detail ekstraktor: ${alasanGagalEkstrak}. `
                  : ""}
                BELA tidak mengarang data yang tidak terbaca. Anda dapat mengunggah gambar yang
                lebih jelas, menempel tautan/teks chat, mencoba contoh kasus sintetis, atau tetap
                melanjutkan pengisian lewat pertanyaan di bawah.
              </Banner>
            ) : null}

            {tampilBannerRun ? (
              <Banner
                variant={adaGagal || terhenti ? "error" : "warning"}
                title={
                  langkah1Gagal
                    ? "Kami belum bisa membaca bukti ini. Agen berhenti di Langkah 1."
                    : adaGagal || terhenti
                      ? "Agen berhenti sebelum selesai."
                      : "Sebagian pemeriksaan tidak tersedia saat ini."
                }
                actions={
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => void jalankanAgen()}
                    disabled={busyAction === "run"}
                  >
                    <RotateCw size={16} /> {busyAction === "run" ? "Menjalankan…" : "Coba lagi"}
                  </button>
                }
              >
                {gagalEvents.map((e) => `${e.judul}: ${e.detail ?? (e.status === "sebagian" ? "Sebagian hasil tidak tersedia." : "Langkah gagal.")}`).join(" ")}{" "}
                {terhenti && gagalEvents.length === 0
                  ? "Agen berhenti dan menunggu Anda mencoba lagi. "
                  : ""}
                Tidak ada hasil yang dikarang; bukti Anda tetap aman.
              </Banner>
            ) : null}

            {jawabanAnnounce ? (
              <div
                ref={announceRef}
                tabIndex={-1}
                role="status"
                aria-live="polite"
                className="banner banner-success"
              >
                <CircleCheck size={20} className="banner-icon" aria-hidden="true" />
                <div className="banner-body">
                  <p className="banner-title" style={{ margin: 0 }}>
                    {jawabanAnnounce}
                  </p>
                </div>
              </div>
            ) : null}

            {tampilReview ? (
              <>
                {showUpload ? (
                  <div id="upload-panel" className="section">
                    <div
                      className="row-wrap"
                      style={{ justifyContent: "space-between", marginBottom: 8 }}
                    >
                      <h2 style={{ margin: 0 }}>Tambah bukti</h2>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setShowUpload(false)}
                      >
                        Tutup panel unggah
                      </button>
                    </div>
                    <UploadPanel
                      key={insiden.id}
                      incidentId={insiden.id}
                      existingCount={insiden.bukti.length}
                      onUploaded={handleUploaded}
                      onBatchDone={handleBatchDone}
                      incidentStatus={insiden.status}
                    />
                  </div>
                ) : null}
                <ReviewScreen
                  insiden={insiden}
                  baselineNilai={baselineNilai}
                  onPatchFact={handlePatchFact}
                  onRenderDocs={handleRenderDocs}
                  onApprove={handleApprove}
                  onCopyDoc={(doc) => void handleCopyDoc(doc)}
                  copyingDocId={copyingDocId}
                  onTambahBukti={bukaTambahBukti}
                  onLihatPertanyaan={lihatPertanyaan}
                  onOpenAudit={() => setAuditOpen(true)}
                  busyRender={busyAction === "render"}
                  busyApprove={busyAction === "approve"}
                  bannerRevoked={bannerRevoked}
                  nowMs={nowMs}
                />
              </>
            ) : insiden.status === "disetujui" ? (
              <ApprovedScreen
                insiden={insiden}
                onDeliver={handleDeliver}
                onRevoke={handleRevoke}
                onCopyDoc={(doc) => void handleCopyDoc(doc)}
                copyingDocId={copyingDocId}
                onOpenAudit={() => setAuditOpen(true)}
                onRefresh={async () => {
                  await refreshIncident();
                }}
                busy={
                  busyAction === "deliver" || busyAction === "revoke"
                    ? busyAction
                    : null
                }
              />
            ) : insiden.status === "terkirim" ? (
              <SentScreen
                insiden={insiden}
                onCopyDoc={(doc) => void handleCopyDoc(doc)}
                copyingDocId={copyingDocId}
                onOpenAudit={() => setAuditOpen(true)}
                onDeleteRequest={() => {
                  setDeleteError(null);
                  setDeleteOpen(true);
                }}
              />
            ) : (
              <div className="layout-two-col workflow-screen">
                <div>
                  <p className="room-eyebrow">Ruang insiden · tanpa login</p>
                  <h1 className="room-page-title">Ruang insiden</h1>
                  <p className="prose room-lead">
                    {terbukA.length > 0
                      ? "Agen berhenti dan menunggu jawaban Anda. Anda bisa menambah bukti kapan saja."
                      : insiden.status === "memeriksa"
                        ? "Agen sedang memeriksa bukti Anda. Anda bisa menambah bukti kapan saja; bukti baru masuk antrean."
                        : insiden.bukti.length === 0 && insiden.laporan.evidence.length === 0
                          ? "Unggah bukti yang Anda punya. Timer mulai saat bukti pertama diunggah."
                          : "Agen tidak sedang berjalan. Tambah bukti bila masih ada yang kurang."}
                  </p>

                  {terbukA.length > 0 ? (
                    <QuestionCard
                      pertanyaan={insiden.pertanyaan}
                      onSubmit={handleAnswers}
                      onUploadForQuestion={handleUploadForQuestion}
                      timerText={formatTimer(timerMs)}
                    />
                  ) : null}

                  {showUpload || (insiden.bukti.length === 0 && insiden.laporan.evidence.length === 0) ? (
                    <div id="upload-panel" className="section">
                      {showUpload && insiden.bukti.length > 0 ? (
                        <div
                          className="row-wrap"
                          style={{ justifyContent: "space-between", marginBottom: 8 }}
                        >
                          <h2 style={{ margin: 0 }}>Tambah bukti</h2>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            onClick={() => setShowUpload(false)}
                          >
                            Tutup panel unggah
                          </button>
                        </div>
                      ) : null}
                      <UploadPanel
                        key={insiden.id}
                        incidentId={insiden.id}
                        existingCount={insiden.bukti.length}
                        onUploaded={handleUploaded}
                        onBatchDone={handleBatchDone}
                        incidentStatus={insiden.status}
                      />
                    </div>
                  ) : null}

                  <div className="card section">
                    <TimelineAgen insiden={insiden} nowMs={nowMs} />
                  </div>
                </div>

                <aside className="aside-sticky">
                  <EvidencePanel
                    insiden={insiden}
                    showTambah={insiden.status === "menunggu" || insiden.status === "memeriksa"}
                    onTambahBukti={showUpload ? undefined : bukaTambahBukti}
                    onHapusBukti={(b) => {
                      setDeleteBuktiError(null);
                      setDeleteTargetBukti(b);
                    }}
                  />
                  <section className="card about-card" aria-labelledby="tentang-ruang-title">
                    <p className="room-eyebrow">Konteks</p>
                    <h2 id="tentang-ruang-title" className="small">
                      Tentang ruang insiden ini
                    </h2>
                    {!insiden.timer.mulaiPada ? (
                      <p className="small" style={{ marginBottom: 8 }}>
                        Timer mulai saat bukti pertama diunggah.
                      </p>
                    ) : null}
                    <p className="small muted">
                      Bukti dibaca agen; Anda tetap yang memeriksa fakta dan menekan
                      Setujui. Tidak ada dokumen yang dikirim otomatis.
                    </p>
                    <p className="caption muted" style={{ marginBottom: 0 }}>
                      Data dihapus otomatis setelah 24 jam. Anda dapat menghapus insiden
                      kapan pun dari tombol hapus di header.
                    </p>
                  </section>
                </aside>
              </div>
            )}
          </>
        )}
      </main>

      <footer className={`site-footer${tampilReview ? " has-actionbar" : ""}`}>
        <RoomDecor variant="footer" />
        <div className="site-footer-inner">
          <div className="site-footer-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="site-footer-logo"
              src="/landing/brand/bela-logo-tile-white.svg"
              alt="BELA"
              width={136}
              height={30}
              loading="lazy"
              decoding="async"
            />
            <p className="site-footer-note">
              BELA: draft untuk diperiksa sebelum lapor. Berkas siap kirim, Anda yang
              mengirim.
            </p>
          </div>
          <Link className="site-footer-link" href="/">
            <ArrowLeft size={16} strokeWidth={2} aria-hidden="true" />
            Kembali ke landing BELA
          </Link>
        </div>
        <p className="site-footer-meta">
          Data demo sintetis berlabel. Tidak ada data pribadi asli. Sesi terhapus otomatis
          dalam 24 jam.
        </p>
      </footer>

      {auditOpen && insiden ? (
        <AuditDialog incidentId={insiden.id} onClose={() => setAuditOpen(false)} />
      ) : null}

      {deleteOpen && insiden ? (
        <Dialog
          title="Hapus insiden ini sekarang?"
          onClose={() => {
            if (busyAction !== "delete") setDeleteOpen(false);
          }}
          disableClose={busyAction === "delete"}
        >
          <div className="dialog-body">
            <p>
              Semua bukti, dokumen, dan jawaban di insiden ini akan dihapus dari BELA dan
              tidak bisa dikembalikan. File yang sudah Anda unduh tetap ada di perangkat
              Anda.
            </p>
            {deleteError ? (
              <Banner variant="error" title="Insiden belum bisa dihapus">
                {deleteError} Data insiden Anda belum terhapus.
              </Banner>
            ) : null}
            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn-secondary"
                data-autofocus
                onClick={() => setDeleteOpen(false)}
                disabled={busyAction === "delete"}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => void konfirmasiHapus()}
                disabled={busyAction === "delete"}
              >
                {busyAction === "delete" ? "Menghapus…" : "Hapus insiden"}
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}

      {deleteTargetBukti ? (
        <Dialog
          title="Hapus bukti ini?"
          onClose={() => {
            if (busyAction !== "delete-evidence") setDeleteTargetBukti(null);
          }}
          disableClose={busyAction === "delete-evidence"}
        >
          <div className="dialog-body">
            <p>
              Field yang hanya bersumber dari bukti{" "}
              <strong>{deleteTargetBukti.fileName ?? deleteTargetBukti.id}</strong> akan
              ditandai belum ada. Bukti lain tidak terpengaruh.
            </p>
            {deleteTargetBukti.kind === "ktp" || deleteTargetBukti.diblur ? (
              <p className="small muted">
                Bukti KTP tidak ditampilkan tajam dan akan dihapus dari BELA.
              </p>
            ) : null}
            {deleteBuktiError ? (
              <Banner variant="error" title="Bukti belum bisa dihapus">
                {deleteBuktiError}
              </Banner>
            ) : null}
            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn-secondary"
                data-autofocus
                onClick={() => setDeleteTargetBukti(null)}
                disabled={busyAction === "delete-evidence"}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => void konfirmasiHapusBukti()}
                disabled={busyAction === "delete-evidence"}
              >
                {busyAction === "delete-evidence" ? "Menghapus…" : "Hapus bukti"}
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}

      <Toast message={toast} onDone={tutupToast} />
    </div>
  );
}
