import { Plus } from "lucide-react";
import { FAQS } from "@/lib/landing/content";
import LandingDecor from "./LandingDecor";

export default function FaqSection() {
  return (
    <section id="faq" className="lp-section" aria-labelledby="faq-title">
      <LandingDecor variant="faq" />
      <div className="lp-container">
        <div className="lp-split">
          <div className="lp-split-aside">
            <p className="lp-eyebrow">FAQ</p>
            <h2 id="faq-title" className="lp-h2">
              Pertanyaan yang wajar ditanyakan.
            </h2>
            <p className="lp-lead lp-lead-soft">Jawaban singkat, tanpa diputar-putar.</p>
          </div>

          <div className="lp-split-body">
            <div className="lp-faq-list">
              {FAQS.map((faq) => (
                <details key={faq.question} className="lp-faq-item">
                  <summary>
                    <span>{faq.question}</span>
                    <Plus
                      className="lp-faq-icon"
                      size={20}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </summary>
                  <p className="lp-faq-answer">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
