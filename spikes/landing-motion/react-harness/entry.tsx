import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/app/globals.css";
import "@/app/landing/landing.css";
import "./harness.css";
import GateDemo from "@/components/landing/motion/GateDemo";
import StepsProgress from "@/components/landing/motion/StepsProgress";
import Reveal from "@/components/landing/motion/Reveal";
import StepsSection from "@/components/landing/StepsSection";

function Harness() {
  return (
    <div className="lp">
      <main>
        <section className="lp-hero" aria-labelledby="hero-title">
          <div className="lp-container">
            <div className="lp-hero-grid">
              <div className="lp-hero-copy">
                <p className="lp-eyebrow lp-eyebrow-hero">
                  Agen tanggap darurat penipuan belanja online
                </p>
                <h1 id="hero-title" className="lp-hero-title">
                  Bukti jadi berkas
                  <span className="lp-hero-dot" aria-hidden="true">
                    .
                  </span>
                </h1>
                <p className="lp-lead">
                  Harness uji komponen motion. Kolom kiri hanya pengisi tata letak
                  hero; komponen final ada di kolom kanan dan section cara kerja.
                </p>
              </div>
              <div className="lp-hero-demo" data-harness="gatedemo">
                <GateDemo />
              </div>
            </div>
          </div>
        </section>

        <div data-harness="steps">
          <StepsSection>
            <StepsProgress />
          </StepsSection>
        </div>

        <section className="lp-section" aria-label="Uji reveal">
          <div className="lp-container">
            <Reveal as="div" className="harness-reveal">
              Reveal 1 — hanya opacity + translateY, sekali jalan.
            </Reveal>
            <div className="harness-spacer" aria-hidden="true" />
            <Reveal as="div" delay={80} className="harness-reveal">
              Reveal 2 — dipicu setelah masuk viewport.
            </Reveal>
          </div>
        </section>
      </main>
    </div>
  );
}

const container = document.getElementById("root");
if (container) {
  createRoot(container).render(
    <StrictMode>
      <Harness />
    </StrictMode>
  );
}
