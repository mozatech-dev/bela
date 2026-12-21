// Lapisan dekoratif artistik landing (kontur topografi "Meja Periksa").
// Murni visual: aria-hidden, pointer-events none, tidak mengubah layout atau copy.

export type LandingDecorVariant =
  | "problem"
  | "statement"
  | "steps"
  | "stopband"
  | "gates"
  | "documents"
  | "tour"
  | "privacy"
  | "faq"
  | "cta"
  | "footer";

const FLOW_VARIANTS = new Set<LandingDecorVariant>([
  "statement",
  "steps",
  "stopband",
  "cta",
  "footer",
]);

// Garis kontur memanjang yang melanjutkan bahasa visual HeroBackdrop.
const FLOW_PATHS = [
  "M-120 640 C130 530 330 670 570 590 C790 518 960 620 1160 550 C1320 495 1410 560 1560 520",
  "M-120 590 C130 485 330 620 565 542 C785 472 955 570 1155 502 C1315 450 1410 510 1560 472",
  "M-120 540 C130 440 330 570 560 495 C780 428 950 522 1150 457 C1310 406 1410 462 1560 426",
  "M-120 490 C130 395 330 520 555 448 C775 384 945 474 1145 412 C1305 364 1410 415 1560 382",
  "M-120 440 C130 350 330 470 550 401 C770 340 940 426 1140 367 C1300 322 1410 370 1560 338",
];

// Pulau kontur tertutup (topografi) untuk sudut kanan atas.
const RING_PATHS = [
  "M1060 236 C1085 150 1200 110 1290 150 C1380 192 1400 292 1322 348 C1238 408 1120 392 1072 318 C1044 276 1046 258 1060 236 Z",
  "M1092 252 C1112 184 1200 150 1272 180 C1340 210 1352 282 1296 324 C1238 368 1148 356 1112 302 C1090 272 1086 264 1092 252 Z",
  "M1124 268 C1138 214 1200 186 1254 208 C1302 232 1310 282 1270 310 C1228 340 1164 332 1138 294 C1122 274 1120 276 1124 268 Z",
  "M1156 284 C1166 244 1210 224 1246 240 C1280 258 1284 290 1256 308 C1222 328 1180 322 1162 298 Z",
];

// Kontur sudut untuk seksi terang yang lebih tenang.
const CORNER_PATHS = [
  "M1010 -70 C1140 40 1300 25 1540 150",
  "M980 -35 C1120 80 1295 72 1540 205",
  "M950 0 C1095 120 1290 118 1540 260",
  "M920 40 C1070 165 1285 170 1540 315",
  "M890 80 C1045 210 1280 225 1540 370",
  "M-110 700 C120 620 280 730 470 665",
  "M-110 655 C115 580 290 685 480 620",
  "M-110 610 C110 540 300 640 490 575",
  "M-110 565 C105 500 310 595 500 530",
];

export default function LandingDecor({
  variant,
}: {
  variant: LandingDecorVariant;
}) {
  const flow = FLOW_VARIANTS.has(variant);
  return (
    <div className={`lp-decor lp-decor-${variant}`} aria-hidden="true">
      <svg
        className="lp-decor-lines"
        viewBox="0 0 1440 800"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <g fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
          {(flow ? FLOW_PATHS : CORNER_PATHS).map((d, index) => (
            <path key={index} d={d} />
          ))}
          {flow
            ? RING_PATHS.map((d, index) => <path key={`ring-${index}`} d={d} />)
            : null}
        </g>
      </svg>
    </div>
  );
}
