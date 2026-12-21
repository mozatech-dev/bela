import type { ReactNode } from "react";
import { STEPS } from "@/lib/landing/content";
import { StepsProgress } from "./motion";
import LandingDecor from "./LandingDecor";

const STEP_SUMMARY = STEPS.map(({ number, title, body, tool }) => ({
  number,
  title,
  description: body,
  tag: tool,
}));

export default function StepsSection({
  children,
}: {
  children?: ReactNode;
}) {
  return (
    <section id="cara-kerja" className="lp-section" aria-labelledby="cara-kerja-title">
      <LandingDecor variant="steps" />
      <div className="lp-container">
        <div className="lp-split">
          <div className="lp-split-aside">
            <p className="lp-eyebrow">Cara kerja</p>
            <h2 id="cara-kerja-title" className="lp-h2">
              Enam langkah. Berurutan. Bisa dibaca di jejak audit.
            </h2>
            <p className="lp-lead lp-lead-soft">
              Setiap langkah menjalankan alatnya sendiri dan meninggalkan catatan. Tidak ada
              yang dilompati, termasuk berhenti.
            </p>

            {children ?? <StepsProgress steps={STEP_SUMMARY} />}
          </div>

          <div className="lp-split-body">
            <ol className="lp-steps">
              {STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <li key={step.number} className="lp-step-item">
                    <article
                      className="lp-step"
                      id={`langkah-${step.number}`}
                      data-lp-step={step.number}
                      aria-label={`Langkah ${step.number}: ${step.title}`}
                    >
                      <div className="lp-step-head">
                        <span className="lp-step-num tabular">{step.number}</span>
                        <span className="lp-step-icon" aria-hidden="true">
                          <Icon size={22} strokeWidth={1.75} />
                        </span>
                        <h3 className="lp-step-title">{step.title}</h3>
                      </div>
                      <p className="lp-step-body">{step.body}</p>
                      <p className="lp-step-tool">{step.tool}</p>
                    </article>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}
