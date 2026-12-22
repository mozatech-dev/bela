// Lapisan dekoratif ruang insiden: gradasi mint/seafoam, kontur topografi,
// dan pola titik/ledger. Murni visual: aria-hidden, pointer-events none,
// tidak mengubah layout, copy, fokus, dialog, atau tampilan cetak.
// Bahasa visual sama dengan landing "Meja Periksa" tanpa memuat landing.css.

const FLOW_PATHS = [
  "M-120 660 C140 548 330 706 570 620 C790 542 960 650 1160 578 C1320 522 1420 596 1560 548",
  "M-120 606 C140 500 330 654 565 568 C785 494 955 598 1155 530 C1315 476 1420 542 1560 496",
  "M-120 552 C140 452 330 600 560 518 C780 448 950 548 1150 482 C1310 430 1420 488 1560 444",
  "M-120 498 C140 404 330 546 555 468 C775 402 945 496 1145 432 C1305 384 1420 436 1560 394",
  "M-120 444 C140 356 330 492 550 418 C770 356 940 444 1140 384 C1300 338 1420 384 1560 344",
];

const RING_PATHS = [
  "M1010 250 C1042 148 1188 92 1300 142 C1404 190 1428 312 1332 374 C1232 438 1092 412 1042 324 C1010 272 1000 280 1010 250 Z",
  "M1048 266 C1074 184 1188 138 1280 178 C1364 214 1380 310 1306 356 C1228 404 1122 384 1082 314 C1054 274 1042 280 1048 266 Z",
  "M1086 282 C1106 220 1188 184 1258 214 C1320 242 1332 308 1278 340 C1220 374 1150 360 1118 308 C1096 282 1082 290 1086 282 Z",
];

const CORNER_PATHS = [
  "M980 -80 C1115 52 1280 38 1550 178",
  "M946 -42 C1090 94 1265 84 1550 232",
  "M912 0 C1065 142 1250 136 1550 290",
  "M878 44 C1038 194 1235 196 1550 352",
  "-70 140 C130 232 288 172 470 270",
  "-70 92 C125 180 296 122 486 218",
  "-70 44 C120 128 304 74 502 168",
];

const BOTTOM_PATHS = [
  "M-120 430 C170 330 360 478 600 392 C820 314 1000 424 1210 356 C1360 306 1480 374 1580 332",
  "M-120 386 C160 290 370 430 595 348 C812 272 995 376 1205 310 C1355 262 1480 326 1580 286",
  "M-120 342 C150 250 380 382 590 304 C804 230 990 328 1200 266 C1350 220 1480 280 1580 242",
  "M-120 298 C140 210 390 334 585 260 C796 190 985 280 1195 222 C1345 178 1480 234 1580 198",
  "M940 620 C1080 520 1240 548 1540 430",
  "M900 650 C1050 560 1230 592 1540 486",
];

const FOOTER_PATHS = [
  "M-120 250 C200 150 420 288 700 210 C980 132 1190 248 1560 138",
  "M-120 208 C190 112 430 240 710 168 C990 96 1195 204 1560 102",
  "M-120 166 C180 76 440 194 720 128 C1000 62 1200 162 1560 66",
  "M1040 -40 C1140 58 1300 44 1540 154",
  "M1000 -12 C1110 84 1290 74 1540 192",
];

export type RoomDecorVariant = "page" | "footer";

export default function RoomDecor({ variant = "page" }: { variant?: RoomDecorVariant }) {
  if (variant === "footer") {
    return (
      <div className="room-decor room-decor-footer" aria-hidden="true">
        <svg
          className="room-decor-svg room-decor-svg-footer"
          viewBox="0 0 1440 280"
          preserveAspectRatio="xMidYMid slice"
          focusable="false"
        >
          <g fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round">
            {FOOTER_PATHS.map((d, index) => (
              <path key={index} d={d} />
            ))}
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div className="room-decor room-decor-page" aria-hidden="true">
      <svg
        className="room-decor-svg room-decor-svg-top"
        viewBox="0 0 1440 760"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <g fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
          {CORNER_PATHS.map((d, index) => (
            <path key={`corner-${index}`} d={d} />
          ))}
          {FLOW_PATHS.map((d, index) => (
            <path key={`flow-${index}`} d={d} />
          ))}
          {RING_PATHS.map((d, index) => (
            <path key={`ring-${index}`} d={d} />
          ))}
        </g>
      </svg>
      <svg
        className="room-decor-svg room-decor-svg-bottom"
        viewBox="0 0 1440 700"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
      >
        <g fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round">
          {BOTTOM_PATHS.map((d, index) => (
            <path key={index} d={d} />
          ))}
        </g>
      </svg>
    </div>
  );
}
