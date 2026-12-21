# BELA Landing Motion (`src/components/landing/motion/`)

Pemilik: **BELA Motion Engineer**. Semua komponen mengikuti arah **Meja Periksa**
(`docs/landing/CONCEPT.md` §6–§9) dan copy final `docs/landing/COPY.md` §2.1.
Tanpa dependency baru (hanya `react` + `lucide-react` yang sudah ada).

| File | Peran |
|---|---|
| `GateDemo.tsx` + `GateDemo.module.css` | Client component kartu hero Simulasi Gerbang 2 |
| `StepsProgress.tsx` + `StepsProgress.module.css` | Client rail enam langkah + IntersectionObserver |
| `Reveal.tsx` + `Reveal.module.css` | Wrapper reveal ringan (opacity + translateY) |
| `index.ts` | Barrel export |

## GateDemo

```tsx
import GateDemo from "@/components/landing/motion/GateDemo";

<div className="lp-hero-demo">
  <GateDemo />                      {/* demoHref default "/" sesuai COPY §2.1 */}
  {/* <GateDemo demoHref={DEMO_URL} /> bila perlu URL absolut */}
</div>
```

- Props: `demoHref?: string` (default `"/"`), `className?: string`.
- State: `menunggu` → `disetujui` → `terkirim`, plus `Batalkan persetujuan`
  (`disetujui → menunggu`) dan `Ulangi simulasi` (`terkirim → menunggu`).
- SSR merender state `menunggu`; hidrasi memakai `useSyncExternalStore` sehingga
  tidak ada hydration mismatch. Sebelum hidrasi (dan tanpa JS) tombol berada di
  dalam `<fieldset disabled>` + teks alasan "Aktifkan JavaScript…" + tautan demo.
- `aria-live="polite"` (`role="status"`, `aria-atomic="true"`) satu elemen;
  teks pengumuman persis COPY §2.1 untuk tiap transisi.
- Fokus: `Setujui` → `Kirim ke bank` → `Ulangi simulasi`; `Batalkan persetujuan`
  dan `Ulangi simulasi` → `Setujui`.
- Stempel: hanya `opacity` + `transform`. DRAF keluar 320ms
  (`translateY 0→-4px`, `scale 1→0.98`), FINAL masuk 240ms delay 80ms.
  `prefers-reduced-motion: reduce` membuat semua transisi/animasi instan.
- Tinggi lembar, status, hash, helper, dan baris timer dicadangkan
  (`min-height` / `visibility` / slot absolut) sehingga transisi tanpa layout shift.
- Ikon Lucide: `Clock`, `FileText`, `Lock`, `RotateCw`, `Send`, `ShieldCheck`, `Timer`.

## StepsProgress

Pemakaian utama (sudah dipasang Landing Engineer di `StepsSection.tsx`):

```tsx
// di dalam .lp-split-aside, menggantikan rail statis:
<StepsProgress steps={STEP_SUMMARY} />
```

atau satu baris tanpa props (judul dibaca dari `article.lp-step h3` di section yang sama):

```tsx
<StepsProgress />
```

Props: `steps?: readonly { number?; title; description?; tag? }[]`,
`children?: ReactNode` (mode pembungkus opsional), `className?: string`.

- **Desktop ≥1024px & non-reduced-motion**: rail aktif (`data-mode="active"`):
  chip `Memeriksa…` sebelum langkah pertama, lalu
  `Langkah N dari 6 · <judul>`; track 6 node + isi garis (`scaleY`);
  artikel aktif mendapat `aria-current="step"`; observer `IntersectionObserver`
  dengan `rootMargin: "-45% 0px -45% 0px"` (titik tengah viewport).
  Rail `aria-hidden="true"` (status aksesibel ada di `aria-current` artikel).
- **<1024px atau `prefers-reduced-motion: reduce`**: rail statis
  `Enam langkah agen` + `Status insiden: memeriksa`; tidak ada observer,
  tidak ada `aria-current`.
- Sticky murni CSS dari `.lp-split-aside` milik Landing Engineer (tanpa pinning
  JS, tanpa scroll-jacking, tanpa listener scroll).
- Saat mode aktif, judul/ikon/nomor artikel aktif diwarnai `--primary` /
  `--primary-tint` lewat CSS module (`:global(.lp-step[aria-current="step"])`).
- Ikon Lucide: `LoaderCircle` (statis, tanpa spin), `ListChecks`.

## Reveal

```tsx
import { Reveal } from "@/components/landing/motion";

<Reveal as="div" delay={80}>
  …konten section…
</Reveal>
```

- Hanya `opacity` + `translateY(12px)`, 240ms, `cubic-bezier(0.2, 0, 0, 1)`,
  sekali jalan; `delay` untuk stagger.
- Elemen yang sudah terlihat saat mount (termasuk kandidat LCP) tidak
  disembunyikan. `prefers-reduced-motion: reduce` atau tanpa
  `IntersectionObserver` → langsung terlihat, observer tidak dibuat.
- Pita "Berhenti untuk manusia." tetap komponen server milik Landing Engineer
  (`StopBand.tsx`); `Reveal` tinggal dipakai bila ingin fade masuk.

## Verifikasi

- `npx tsc --noEmit` — lulus.
- `npx eslint src/components/landing/motion/*.tsx src/components/landing/motion/*.ts` — 0 error, 0 warning.
- Playwright Chromium (`/opt/data/.local/pw`, executable Chromium lokal):
  `node spikes/landing-motion/test-react.cjs` → **98/98 pemeriksaan lulus**
  (3 state + fokus + aria-live + keyboard + SSR tanpa JS + reduced-motion +
  StepsProgress desktop/768/390 + Reveal + 320/390/1440 overflow).
- Integrasi nyata landing (dulu `/landing`, kini `/`) diuji pada server preview Next Landing Engineer:
  hidrasi, transisi state, fokus, rail langkah aktif (`langkah-03`), dan rail
  statis mobile berjalan tanpa console error.
- Ukuran (gzip level 9): JS komponen minified di luar React/lucide-react
  **±4,3 KB**, CSS module total **±4,0 KB**. Tidak ada dependency baru.

Laporan lengkap & tangkapan layar: `spikes/landing-motion/evidence/react-report.json`
dan `spikes/landing-motion/evidence/react-*.png`,
`spikes/landing-motion/evidence/next-landing-*.png`.
