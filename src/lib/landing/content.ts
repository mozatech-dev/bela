import type { LucideIcon } from "lucide-react";
import {
  FileText,
  Globe,
  ListChecks,
  LoaderCircle,
  Route,
  ShieldCheck,
  Upload,
} from "lucide-react";

export const DEMO_URL = "/ruang-insiden";
export const PROPOSAL_URL = "/landing/BELA-Proposal-Teknis.pdf";
export const VIDEO_URL = "/landing/bela-demo-720p.mp4";
export const VIDEO_POSTER_URL = "/landing/bela-demo-poster.webp";
export const OG_IMAGE_URL = "/landing/og-cover.png";
export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://web-production-25e004d4.up.railway.app";

export const NAV_LINKS = [
  { href: "#cara-kerja", label: "Cara kerja" },
  { href: "#dua-gerbang", label: "Dua gerbang" },
  { href: "#tiga-dokumen", label: "Tiga dokumen" },
  { href: "#privasi", label: "Privasi" },
] as const;

export const FOOTER_PRODUCT_LINKS = [
  { href: "#cara-kerja", label: "Cara kerja" },
  { href: "#dua-gerbang", label: "Dua gerbang" },
  { href: "#tiga-dokumen", label: "Tiga dokumen" },
  { href: "#privasi", label: "Privasi" },
  { href: "#faq", label: "FAQ" },
] as const;

export const HERO_FACTS = [
  { value: "6", label: "langkah agen berurutan" },
  { value: "2", label: "gerbang manusia yang mengikat" },
  { value: "3", label: "dokumen siap kirim: Form IASC, surat bank, aduan CekRekening" },
  { value: "< 5 menit", label: "target dari unggah ke tiga dokumen siap" },
] as const;

export type Stat = {
  value: string;
  text: string;
  source: string;
};

export const STATS: Stat[] = [
  {
    value: "Rp104,3 T",
    text: "kerugian penipuan digital nasional dalam setahun, naik 112% dari 2025.",
    source: "(GASA 2026)",
  },
  {
    value: "80%",
    text: "korban baru melapor ke IASC setelah 12 jam.",
    source: "(IASC/OJK via Kontan, 17 Nov 2026)",
  },
  {
    value: "3%",
    text: "korban yang melapor ke otoritas.",
    source: "(GASA 2026)",
  },
  {
    value: "12%",
    text: "pelapor yang akhirnya menerima uang kembali.",
    source: "(GASA 2026)",
  },
  {
    value: "30–60 menit",
    text: "jendela emas: waktu uang berpindah setelah transfer.",
    source: "(Satgas PASTI OJK via Kontan, 17 Nov 2026)",
  },
];

export type Step = {
  number: string;
  title: string;
  body: string;
  tool: string;
  icon: LucideIcon;
};

export const STEPS: Step[] = [
  {
    number: "01",
    title: "Kumpulkan bukti",
    body: "Anda mengunggah screenshot chat, bukti transfer, mutasi, atau tautan. Agen membaca field-nya dengan tingkat keyakinan. Nominal, nomor rekening, dan tanggal diurai ulang oleh parser deterministik — bukan disalin mentah, bukan ditebak.",
    tool: "vision.extract · parser deterministik",
    icon: Upload,
  },
  {
    number: "02",
    title: "Susun kronologi",
    body: "Fakta disusun ke urutan kejadian. Field yang kosong ditandai; dua bukti yang bertabrakan tidak dipilih diam-diam. Kalau ada data wajib yang kurang, agen bertanya spesifik — maksimal tiga pertanyaan sekaligus.",
    tool: "parser · kontrak laporan v1.0",
    icon: ListChecks,
  },
  {
    number: "03",
    title: "Periksa lawan transaksi",
    body: "Umur domain, verdict URL, dan riwayat laporan rekening atau telepon. Semua temuan ditulis sebagai indikasi, bukan putusan hukum. Kalau alat sedang gagal, layar mengatakannya apa adanya: tidak tersedia bukan berarti aman.",
    tool: "rdap.lookup · webrisk.lookup · laporan.search",
    icon: Globe,
  },
  {
    number: "04",
    title: "Pilih jalur laporan",
    body: "Form IASC untuk setiap rekening tujuan unik, surat pengaduan untuk setiap bank tujuan, dan aduan CekRekening. Tautan ke formulir IASC dan kanal CekRekening disertakan untuk Anda kirim sendiri — BELA tidak mengisi portal mana pun secara otomatis.",
    tool: "aturan jalur deterministik",
    icon: Route,
  },
  {
    number: "05",
    title: "Rakit dokumen",
    body: "Template Bahasa Indonesia awam, PDF ber-watermark DRAF — BELUM DISETUJUI, ringkasan tiga poin per dokumen, dan teks siap salin ke WhatsApp. Setiap versi punya hash sendiri.",
    tool: "pdf.render",
    icon: FileText,
  },
  {
    number: "06",
    title: "Berhenti untuk manusia",
    body: "Agen tidak menekan Setujui dan tidak mengirim. Tiga dokumen menunggu Anda periksa di Gerbang 1, lalu Anda setujui di Gerbang 2.",
    tool: "tanpa tindakan otomatis",
    icon: ShieldCheck,
  },
];

export const STEP_RAIL_FALLBACK = {
  label: "Enam langkah agen",
  note: "Status insiden: memeriksa",
  icon: ListChecks,
} as const;

export const STEP_RAIL_INITIAL = {
  label: "Memeriksa…",
  note: "Status insiden: memeriksa",
  icon: LoaderCircle,
} as const;

export const GATE1_CALLOUTS = [
  "Keyakinan 92% · Sedang — perlu dicek, dan tetap bisa dikoreksi.",
  "KTP diblur — hanya field yang perlu masuk berkas.",
  "Setelah koreksi tersimpan, dokumen dirakit ulang. Versi lama ditandai usang.",
] as const;

export const GATE_FLOW: Array<
  | {
      kind: "state";
      chip: string;
      chipTone: "waiting" | "approved" | "sent";
      text: string;
      action?: string;
    }
  | { kind: "arrow"; label: string }
> = [
  {
    kind: "state",
    chip: "Menunggu persetujuan Anda",
    chipTone: "waiting",
    text: "Di sini agen berhenti.",
    action: "Setujui",
  },
  { kind: "arrow", label: "Anda menekan Setujui" },
  {
    kind: "state",
    chip: "Disetujui · berkas terkunci",
    chipTone: "approved",
    text: "Belum ada yang dikirim.",
    action: "Kirim ke bank",
  },
  { kind: "arrow", label: "Anda menekan Kirim ke bank" },
  {
    kind: "state",
    chip: "Terkirim",
    chipTone: "sent",
    text: "Email ke bank terkirim, follow-up dijadwalkan.",
  },
];

export type DocumentItem = {
  index: string;
  title: string;
  scope: string;
  points: string[];
  footer: string;
};

export const DOCUMENTS: DocumentItem[] = [
  {
    index: "01",
    title: "Form IASC",
    scope: "Satu per rekening tujuan unik",
    points: [
      "Identitas pelapor, kronologi, dan ringkasan insiden.",
      "Data rekening tujuan dan transaksi.",
      "Daftar bukti terlampir dan pernyataan kebenaran.",
    ],
    footer: "Tautan ke formulir IASC disertakan. Anda yang mengunggah.",
  },
  {
    index: "02",
    title: "Surat pengaduan bank",
    scope: "Satu per bank tujuan",
    points: [
      "Ditujukan ke bank penerima rekening tujuan.",
      "Kronologi dan detail transaksi: waktu, nominal, rekening asal ke rekening tujuan.",
      "Permohonan pemeriksaan dan penahanan dana sesuai prosedur bank.",
    ],
    footer: "Dikirim ke email bank hanya setelah Setujui, lalu Kirim ke bank.",
  },
  {
    index: "03",
    title: "Aduan CekRekening",
    scope: "Satu per insiden",
    points: [
      "Data rekening lawan dan dugaan modus.",
      "Kronologi singkat kejadian.",
      "Riwayat temuan laporan: indikasi, bukan putusan hukum.",
    ],
    footer: "Tautan ke kanal CekRekening disertakan. Anda yang mengirim.",
  },
];

export const DOCUMENT_RULES = [
  "Di dalam setiap dokumen: ringkasan 3 poin · tombol Salin ke WhatsApp · nomor versi dan hash · footer “draft untuk diperiksa”.",
  "Dua rekening tujuan? Form IASC dibuat dua, satu per rekening. Dua bank tujuan? Surat pengaduan dibuat dua, satu per bank.",
] as const;

export const PRIVACY_DO = [
  "Consent eksplisit sebelum unggah pertama. Kotaknya tidak tercentang secara default.",
  "Bukti disimpan di ruang privat dan hanya dipakai untuk merakit laporan Anda.",
  "Hapus otomatis 24 jam. Tombol Hapus insiden sekarang tersedia kapan pun.",
  "KTP diblur di semua layar review dan tidak dilampirkan otomatis.",
  "Tanpa login. Tanpa data pribadi di tautan maupun log.",
  "Demo publik memakai data sintetis berlabel. Tidak ada data pribadi asli.",
] as const;

export const PRIVACY_DONT = [
  "Tidak mengirim atau mengisi formulir otomatis ke IASC, CekRekening, atau portal mana pun.",
  "Tidak mengirim email ke bank tanpa Setujui, lalu tanpa Kirim ke bank.",
  "Tidak menjanjikan dana kembali atau hasil tertentu.",
  "Tidak mengklaim afiliasi dengan IASC, OJK, atau bank mana pun.",
  "Bukan pengganti kuasa hukum. Semua keluaran adalah draft untuk diperiksa sebelum lapor.",
  "Temuan pemeriksaan adalah indikasi, bukan putusan hukum.",
] as const;

export const PRIVACY_NOTE =
  "Setelah 24 jam, bukti dan data insiden dihapus otomatis. Jejak audit yang tersisa hanya metadata tanpa gambar atau bukti mentah. Dokumen yang sudah Anda unduh tetap milik Anda.";

export type FaqItem = {
  question: string;
  answer: string;
};

export const FAQS: FaqItem[] = [
  {
    question: "Apakah BELA menjamin dana kembali?",
    answer:
      "Tidak. BELA mempercepat dan melengkapi laporan, bukan mengembalikan uang. BELA tidak menjanjikan hasil apa pun.",
  },
  {
    question: "Apakah BELA terhubung ke IASC, OJK, atau bank?",
    answer:
      "Tidak. BELA tidak tersambung ke IASC, OJK, atau bank mana pun dan tidak mengisi portal mana pun secara otomatis. Berkas disiapkan siap kirim; tautan ke formulir IASC dan kanal CekRekening disertakan untuk Anda kirim sendiri.",
  },
  {
    question: "Apakah dokumen langsung terkirim dari BELA?",
    answer:
      "Tidak. Sebelum Anda menekan Setujui, yang ada hanya draf ber-watermark DRAF — BELUM DISETUJUI. Setujui mengunci berkas; pengiriman ke email bank tetap aksi kedua yang eksplisit, yaitu Kirim ke bank.",
  },
  {
    question: "Apakah BELA memberi nasihat hukum?",
    answer:
      "Tidak. Semua keluaran adalah draft untuk diperiksa sebelum lapor. BELA bukan pengganti kuasa hukum dan tidak memberi nasihat hukum.",
  },
  {
    question: "Berapa lama data saya disimpan? Apakah saya perlu akun?",
    answer:
      "24 jam, lalu dihapus otomatis. Anda juga bisa menghapus insiden seketika kapan pun. Tidak ada akun atau kata sandi: setiap insiden diakses lewat tautan acak yang tidak bisa ditebak.",
  },
  {
    question: "Apakah BELA memakai AI? Jujur saja.",
    answer:
      "Ya. Tapi jujur soal batasnya: di demo publik, screenshot dan dokumen dibaca dari transkrip sintetis (mode mock_vision), bukan model vision live. Adapter model vision sudah ada, tetapi belum diuji ke layanan produksi. Nominal, nomor rekening, dan tanggal diurai ulang oleh parser deterministik, dan setiap field tetap menampilkan sumber serta tingkat keyakinan untuk Anda periksa. Jangan unggah bukti asli ke demo.",
  },
  {
    question: "Untuk kasus apa saja BELA bisa dipakai?",
    answer:
      "Fokus saat ini penipuan belanja online, satu insiden untuk satu pelapor, dalam Bahasa Indonesia. Batasnya: 20 gambar per kasus, 10 MB per berkas, PDF maksimal 10 halaman. Belum untuk semua jenis penipuan.",
  },
];

export const VIDEO_SUMMARY = [
  "Consent dicentang, lalu dua bukti sintetis (screenshot chat + bukti transfer case-03) diunggah. Timer mulai saat bukti pertama diterima.",
  "Enam langkah agen berjalan di timeline, termasuk dua pertanyaan balik identitas pelapor dan jawabannya.",
  "Gerbang 1: satu field nominal dikoreksi; dokumen dirakit ulang.",
  "Gerbang 2: Setujui mengunci berkas. Kirim ke bank adalah aksi kedua. Status menjadi terkirim.",
] as const;

export const JSON_LD_FAQ = FAQS.map((item) => ({
  "@type": "Question",
  name: item.question,
  acceptedAnswer: {
    "@type": "Answer",
    text: item.answer,
  },
}));
