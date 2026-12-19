"use client";

import { useCallback, useEffect, useState } from "react";
import { getAudit, petakanErrorApi } from "@/lib/ui/api";
import Banner from "./Banner";
import Dialog from "./Dialog";
import { Download, FileSearch, RotateCw } from "./icons";

function isRec(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export default function AuditDialog({
  incidentId,
  onClose,
}: {
  incidentId: string;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getAudit(incidentId)
      .then((result) => {
        if (cancelled) return;
        setData(result);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(petakanErrorApi(err).pesan);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [incidentId, attempt]);

  const muatUlang = useCallback(() => {
    setLoading(true);
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  const rek = isRec(data) ? data : {};
  const events = Array.isArray(rek.events) ? rek.events : [];
  const toolCalls = Array.isArray(rek.toolCalls) ? rek.toolCalls : [];
  const agentSteps = Array.isArray(rek.agentSteps) ? rek.agentSteps : [];

  const unduhJson = () => {
    if (data === null) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bela-audit-${incidentId}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog title="Jejak audit lengkap" onClose={onClose} maxWidth={720}>
      <div className="dialog-body">
        {loading ? (
          <div className="stack" aria-live="polite">
            <p className="small muted">
              <RotateCw size={16} className="spin" aria-hidden="true" /> Memuat jejak audit…
            </p>
            <div className="skeleton" />
            <div className="skeleton skeleton-line-mid" />
            <div className="skeleton" />
          </div>
        ) : error ? (
          <Banner
            variant="error"
            title="Jejak audit belum bisa dimuat"
            actions={
              <button type="button" className="btn btn-secondary btn-sm" onClick={muatUlang}>
                <RotateCw size={16} /> Coba lagi
              </button>
            }
          >
            {error} Data insiden Anda tidak hilang.
          </Banner>
        ) : (
          <>
            <p className="small muted" style={{ marginBottom: 8 }}>
              <FileSearch size={16} aria-hidden="true" /> Urutan kejadian dari server,
              termasuk langkah agen, panggilan tool, pertanyaan, persetujuan, dan pengiriman.
            </p>
            <div className="row-wrap" style={{ marginBottom: 12 }}>
              <span className="chip chip-source">Event: {events.length}</span>
              <span className="chip chip-source">Tool call: {toolCalls.length}</span>
              <span className="chip chip-source">Langkah agen: {agentSteps.length}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={unduhJson}
              >
                <Download size={16} /> Unduh JSON
              </button>
            </div>
            <pre className="audit-pre">{JSON.stringify(data, null, 2)}</pre>
          </>
        )}
      </div>
    </Dialog>
  );
}
