import Link from "next/link";
import IncidentRoom from "../ui/IncidentRoom";

export default function RuangInsidenPage() {
  return (
    <>
      <noscript>
        <style>{`.main-content > div[aria-busy="true"]{display:none}`}</style>
        <div className="noscript-notice" role="alert">
          <strong>JavaScript diperlukan untuk membuka ruang insiden BELA.</strong> Aktifkan
          JavaScript di browser Anda lalu muat ulang halaman ini. Tanpa JavaScript, data
          insiden tidak dapat dimuat.{" "}
          <Link href="/">Kembali ke landing BELA</Link> (bisa dibuka tanpa JavaScript).
        </div>
      </noscript>
      <IncidentRoom />
    </>
  );
}
