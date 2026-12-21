import { CircleCheck, Minus } from "lucide-react";
import { PRIVACY_DO, PRIVACY_DONT, PRIVACY_NOTE } from "@/lib/landing/content";
import LandingDecor from "./LandingDecor";

export default function PrivacySection() {
  return (
    <section id="privasi" className="lp-section" aria-labelledby="privasi-title">
      <LandingDecor variant="privacy" />
      <div className="lp-container">
        <div className="lp-section-head">
          <p className="lp-eyebrow">Privasi &amp; etika</p>
          <h2 id="privasi-title" className="lp-h2">
            Data Anda tinggal 24 jam. Sesudah itu, tidak ada.
          </h2>
          <p className="lp-lead lp-lead-soft">
            Bukti penipuan berisi hal paling pribadi: nama, nomor rekening, potongan KTP. BELA
            dirancang menyimpan sesedikit mungkin, sesingkat mungkin.
          </p>
        </div>

        <div className="lp-ledger">
          <div className="lp-ledger-col">
            <h3 className="lp-ledger-title">
              <CircleCheck size={20} strokeWidth={1.75} aria-hidden="true" />
              Yang BELA lakukan
            </h3>
            <ul className="lp-ledger-list lp-ledger-do">
              {PRIVACY_DO.map((item) => (
                <li key={item}>
                  <CircleCheck size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="lp-ledger-col">
            <h3 className="lp-ledger-title">
              <Minus size={20} strokeWidth={1.75} aria-hidden="true" />
              Yang tidak BELA lakukan
            </h3>
            <ul className="lp-ledger-list lp-ledger-dont">
              {PRIVACY_DONT.map((item) => (
                <li key={item}>
                  <Minus size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <p className="lp-fineprint">{PRIVACY_NOTE}</p>
      </div>
    </section>
  );
}
