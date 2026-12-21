import { Check } from "lucide-react";
import { DOCUMENTS, DOCUMENT_RULES } from "@/lib/landing/content";
import LandingDecor from "./LandingDecor";

export default function DocumentsSection() {
  return (
    <section id="tiga-dokumen" className="lp-section" aria-labelledby="dokumen-title">
      <LandingDecor variant="documents" />
      <div className="lp-container">
        <div className="lp-section-head">
          <p className="lp-eyebrow">Paket laporan</p>
          <h2 id="dokumen-title" className="lp-h2">
            Tiga dokumen untuk satu insiden.
          </h2>
          <p className="lp-lead lp-lead-soft">
            Semuanya ditulis dalam Bahasa Indonesia awam, siap Anda periksa, unggah, atau
            kirim sendiri.
          </p>
        </div>

        <ol className="lp-docs">
          {DOCUMENTS.map((doc) => (
            <li key={doc.title} className="lp-doc-sheet">
              <div className="lp-doc-head">
                <span className="lp-doc-index tabular" aria-hidden="true">
                  {doc.index}
                </span>
                <span className="lp-chip">{doc.scope}</span>
              </div>
              <h3 className="lp-doc-title">{doc.title}</h3>
              <ul className="lp-doc-points">
                {doc.points.map((point) => (
                  <li key={point}>
                    <Check size={16} strokeWidth={2} aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <p className="lp-doc-footer">{doc.footer}</p>
            </li>
          ))}
        </ol>

        <div className="lp-doc-rules">
          {DOCUMENT_RULES.map((rule) => (
            <p key={rule}>{rule}</p>
          ))}
        </div>
      </div>
    </section>
  );
}
