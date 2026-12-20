# spikes/landing-motion — Riset & bukti prototipe motion BELA

Sprint Landing 0 · Pemilik: **BELA Motion Engineer**.

Folder ini berisi dua lapis pekerjaan:

1. **Komponen final "Meja Periksa"** (`src/components/landing/motion/**`) —
   `GateDemo`, `StepsProgress`, `Reveal` — plus **harness React** yang menguji
   komponen asli bersama `StepsSection` dan `landing.css` milik Landing Engineer.
2. **Prototipe eksplorasi standalone** (`index.html` + `*.css` + `*.js`) —
   riset hero hidup dan scroll storytelling sebelum `CONCEPT.md` ada. Prototipe
   ini **tidak diintegrasikan**; arah final yang disetujui adalah "Meja Periksa"
   (hero `GateDemo` interaktif + rail langkah + pita Berhenti). Disimpan sebagai
   bukti eksplorasi sesuai handoff.

## A. Komponen final & harness React

File final:

- `src/components/landing/motion/GateDemo.tsx` + `GateDemo.module.css`
- `src/components/landing/motion/StepsProgress.tsx` + `StepsProgress.module.css`
- `src/components/landing/motion/Reveal.tsx` + `Reveal.module.css`
- `src/components/landing/motion/index.ts`, `README.md`

Integrasi yang sudah dipakai Landing Engineer:

```tsx
// Hero.tsx
import GateDemo from "./motion/GateDemo";
<GateDemo />

// StepsSection.tsx
import { StepsProgress } from "./motion";
<StepsProgress steps={STEP_SUMMARY} />
```

Harness (`react-harness/`):

```bash
# dari root repo /opt/data/orca/workspaces/bela/landing
node spikes/landing-motion/react-harness/build.mjs       # bundle -> react-preview/
node spikes/landing-motion/react-harness/build-ssr.mjs   # SSR tanpa-JS -> react-preview/ssr.html
node spikes/landing-motion/test-react.cjs                # 98 pemeriksaan Playwright
```

- `react-preview/index.html` — harness React (GateDemo + StepsSection + StepsProgress + Reveal).
  Jalankan server statis dari root repo lalu buka
  `http://127.0.0.1:<port>/spikes/landing-motion/react-preview/index.html`.
- `react-preview/ssr.html` — HTML SSR `GateDemo` (tanpa bundle JS) untuk membuktikan
  state `menunggu`, fieldset disabled, stempel DRAF, dan teks alasan tanpa JavaScript.
- `test-react.cjs` — uji 3 state + batal/ulang, keyboard Tab/Enter, fokus, aria-live,
  stempel (320ms/240ms, hanya opacity/transform), reduced-motion, SSR/no-JS,
  StepsProgress (desktop aktif, 768/390 statis, `aria-current`, node aktif, sticky CSS),
  Reveal, overflow 320/390/768/1440, audit CSS, ukuran.
- `evidence/react-report.json` + `evidence/react-*.png` — hasil uji dan tangkapan layar.
- `evidence/next-landing-*.png` — verifikasi integrasi nyata pada `/landing`
  di server preview Next Landing Engineer (1440 / 390, state disetujui, rail langkah aktif).
- `react-harness/size-entry.ts` — entry pengukuran ukuran komponen (JS minified
  ±4,3 KB gzip di luar React/lucide-react; CSS module ±4,0 KB gzip).

## B. Prototipe eksplorasi standalone (pre-CONCEPT)

- `index.html` — satu halaman berisi:
  - **Hero "Meja bukti → berkas siap"**: 4 kartu bukti berserakan (chat, transfer,
    mutasi, tautan) dipindai garis `--primary`, larut ke 3 lembar dokumen
    ber-watermark `DRAF — BELUM DISETUJUI`, lalu kursor manusia menekan `Setujui`
    di Gerbang 2 → stempel `FINAL`, tombol `Putar ulang`/`Lewati animasi`.
    Timeline 2,9 dtk CSS keyframes (hanya `transform`/`opacity`), state default =
    state akhir statis untuk reduced-motion/tanpa JS.
  - **Scroll storytelling "Jendela emas 30–60 menit"**: track 340vh + sticky
    native (tanpa scroll-jacking), scrub lewat satu CSS variable `--p` yang
    diperbarui rAF-throttled hanya saat section terlihat (IntersectionObserver).
    Skala 0–5 menit diperbesar 30% lebar, 5–60 menit sisanya; 6 langkah menyala,
    3 dokumen DRAF→FINAL, Gerbang 2 `Setujui`, hitungan menit 00→60.
  - **Enam langkah + dua gerbang**: accordion 6 langkah dengan keyboard panah
    + simulasi Gerbang 1 (konfirmasi fakta Rendah) dan Gerbang 2 (Setujui ↔
    tinjau ulang) dengan `aria-live`.
  - Reveal section via IntersectionObserver (`.isPre`/`.isIn`).
- `styles.css`, `hero.css`, `golden.css`, `steps.css`, `reveal.js`, `hero.js`,
  `golden.js`, `steps.js`.

Cara membuka (disarankan lewat server statis dari root repo agar font lokal termuat):

```bash
cd /opt/data/orca/workspaces/bela/landing
python3 -m http.server 8765
# buka http://127.0.0.1:8765/spikes/landing-motion/index.html
```

`index.html` juga bisa dibuka langsung via `file://` (fallback font sistem).

Bukti visual: `evidence/d-gw-*.png` (desktop 1440), `evidence/m-gw-*.png` &
`evidence/m-steps.png` (390), `evidence/react-reduced-*.png` (reduced motion).
Prototipe diuji dengan Playwright Chromium 1254 (di `/opt/hermes/tools`):
tanpa overflow di 320/390/1440, tanpa console error, reduced-motion tanpa animasi
berjalan, sticky tanpa scroll-jacking.
