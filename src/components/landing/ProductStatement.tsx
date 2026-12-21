import LandingDecor from "./LandingDecor";

export default function ProductStatement() {
  return (
    <section className="lp-statement" aria-labelledby="statement-title">
      <LandingDecor variant="statement" />
      <div className="lp-container">
        <h2 id="statement-title" className="lp-sr">
          Kalimat produk
        </h2>
        <div className="lp-statement-lines">
          <p>Satu ruang insiden.</p>
          <p>Enam langkah agen.</p>
          <p>Satu tombol manusia.</p>
        </div>
      </div>
    </section>
  );
}
