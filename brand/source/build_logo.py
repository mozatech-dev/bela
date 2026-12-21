#!/usr/bin/env python3
"""BELA — generator aset logo (Meja Periksa / titik akhir teal).

Menghasilkan master SVG di brand/source/ dan aset siap pakai di
public/landing/brand/. Jalankan dari mana saja:

    python3 brand/source/build_logo.py

Dependensi: fontTools (hanya untuk mengubah wordmark Plus Jakarta Sans Bold
menjadi outline). Font dibaca dari poster/fonts/PlusJakartaSans-Bold.ttf.
Tidak ada dependensi proyek yang ditambah.
"""
from __future__ import annotations

import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
LANDING = os.path.abspath(os.path.join(HERE, "..", ".."))
FONT = os.path.join(LANDING, "poster", "fonts", "PlusJakartaSans-Bold.ttf")
SRC_DIR = HERE
PUB_DIR = os.path.join(LANDING, "public", "landing", "brand")

# Coba fontTools dari environment biasa, lalu dari folder tool lokal saat sesi desain.
try:
    from fontTools.ttLib import TTFont
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
except ImportError:  # pragma: no cover
    sys.path.insert(0, "/tmp/bela-logo-tools/py")
    from fontTools.ttLib import TTFont
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen

os.makedirs(SRC_DIR, exist_ok=True)
os.makedirs(PUB_DIR, exist_ok=True)

# ---------------------------------------------------------------- token warna
INK = "#1A1D21"       # --ink
TEAL = "#0B5563"      # --primary
WHITE = "#FFFFFF"     # --surface
TINT = "#E3F2EF"      # --primary-tint

# ---------------------------------------------------------------- geometri
CAP = 48.0            # tinggi kapital wordmark dalam unit logo
FONT_CAP = 745.0      # sCapHeight Plus Jakarta Sans
S = CAP / FONT_CAP    # skala font-unit -> unit logo
TRACK = -20.0         # tracking -0.02em, sama dengan --tracking wordmark
DOT_R_FONT = 70.0     # radius titik akhir (font unit; periode font 66, diperbesar optis)
DOT_GAP_FONT = 64.0   # jarak tepi kanan A -> tepi kiri titik (font unit)
PERIOD_FONT = 132.0   # periode asli font (dokumentasi)


def fmt(v: float, nd: int = 2) -> str:
    s = f"{v:.{nd}f}".rstrip("0").rstrip(".")
    return s if s not in ("-0", "") else "0"


# ---------------------------------------------------------------- wordmark
class Wordmark:
    def __init__(self) -> None:
        self.font = TTFont(FONT)
        self.gs = self.font.getGlyphSet()
        self.cmap = self.font.getBestCmap()
        self.hmtx = self.font["hmtx"]
        # posisi pen tiap huruf untuk "BELA" dengan tracking TRACK (font unit)
        pen = 0.0
        self.glyphs = []
        for ch in "BELA":
            g = self.cmap[ord(ch)]
            self.glyphs.append((ch, g, pen))
            pen += self.hmtx[g][0] + TRACK
        # tepi tinta kiri B = 72, tepi kanan A = 1769 + 701 = 2470 (font unit)
        self.ink_left_font = 72.0
        self.ink_right_font = 2470.0
        self.width = (self.ink_right_font - self.ink_left_font) * S

    def paths(self, x: float, baseline: float, fill: str, indent: str = "    ") -> str:
        """Path glyph sudah di-scale ke unit logo (cap 48), tinta kiri di x."""
        out = []
        for ch, g, pen in self.glyphs:
            svg_pen = SVGPathPen(
                self.gs, ntos=lambda v: ("%.2f" % v).rstrip("0").rstrip(".")
            )
            tp = TransformPen(
                svg_pen, (S, 0, 0, -S, x + (pen - self.ink_left_font) * S, baseline)
            )
            self.gs[g].draw(tp)
            d = svg_pen.getCommands()
            out.append(f'{indent}<path id="huruf-{ch}" d="{d}"/>')
        return "\n".join(out)


WM = Wordmark()
WM_W = WM.width
DOT_R = DOT_R_FONT * S
DOT_GAP = DOT_GAP_FONT * S
DOT_CY = CAP - DOT_R          # dasar titik menempel baseline


# ---------------------------------------------------------------- mark "B."
def b_mark_d(tx: float = 0.0, ty: float = 0.0, s: float = 1.0) -> str:
    """Monogram B (lembar berkas / formulir) pada grid 37x48, sudut 7/8."""
    def X(v: float) -> str:
        return fmt(tx + v * s)

    def Y(v: float) -> str:
        return fmt(ty + v * s)

    outer = (
        f"M{X(0)} {Y(0)} H{X(26)} Q{X(33)} {Y(0)} {X(33)} {Y(7)} V{Y(17)} "
        f"Q{X(33)} {Y(24)} {X(26)} {Y(24)} L{X(29)} {Y(24)} "
        f"Q{X(37)} {Y(24)} {X(37)} {Y(32)} V{Y(40)} Q{X(37)} {Y(48)} {X(29)} {Y(48)} "
        f"H{X(0)} Z"
    )
    hole_top = (
        f"M{X(10)} {Y(9)} H{X(18)} Q{X(23)} {Y(9)} {X(23)} {Y(14)} "
        f"Q{X(23)} {Y(19)} {X(18)} {Y(19)} H{X(10)} Z"
    )
    hole_bottom = (
        f"M{X(10)} {Y(29)} H{X(22)} Q{X(27)} {Y(29)} {X(27)} {Y(34)} "
        f"Q{X(27)} {Y(39)} {X(22)} {Y(39)} H{X(10)} Z"
    )
    return f"{outer} {hole_top} {hole_bottom}"


MARK_W = 37.0
MARK_DOT_R = 6.0
MARK_DOT_CX = 51.0
MARK_DOT_CY = 42.0
MARK_FULL_W = 57.0

# ---------------------------------------------------------------- lockup
MARK_H = 54.0                       # 1.125 x cap (optis seimbang dengan wordmark)
MARK_SCALE = MARK_H / 48.0
MARK_IN_LOCKUP_W = MARK_W * MARK_SCALE
LOCKUP_GAP = 24.0                   # 0.5 x cap
WM_X = MARK_IN_LOCKUP_W + LOCKUP_GAP
LOCKUP_DOT_CX = WM_X + WM_W + DOT_GAP + DOT_R
LOCKUP_INK_W = LOCKUP_DOT_CX + DOT_R
LOCKUP_TOP = CAP - MARK_H           # -6
LOCKUP_INK_H = CAP - LOCKUP_TOP     # 54
PAD = 2.0

VB_LOCKUP = f"{-PAD} {fmt(LOCKUP_TOP - PAD)} {fmt(LOCKUP_INK_W + 2 * PAD)} {fmt(LOCKUP_INK_H + 2 * PAD)}"
VB_WORDMARK = f"{-PAD} {-PAD} {fmt(WM_W + DOT_GAP + 2 * DOT_R + 2 * PAD)} {fmt(CAP + 2 * PAD)}"
VB_MARK = f"{-PAD} {-PAD} {fmt(MARK_FULL_W + 2 * PAD)} {fmt(CAP + 2 * PAD)}"


def svg_lockup(mark_fill: str, wm_fill: str, dot_fill: str, title: str = "BELA") -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB_LOCKUP}" width="{fmt(LOCKUP_INK_W + 2 * PAD)}" height="{fmt(LOCKUP_INK_H + 2 * PAD)}" role="img" aria-label="{title}">
  <title>{title}</title>
  <g id="monogram-B" transform="translate(0 {fmt(LOCKUP_TOP)}) scale({fmt(MARK_SCALE, 4)})" fill="{mark_fill}">
    <path fill-rule="evenodd" d="{b_mark_d()}"/>
  </g>
  <g id="wordmark-BELA" transform="translate({fmt(WM_X, 3)} {fmt(CAP)})" fill="{wm_fill}">
{WM.paths(0, 0, wm_fill)}
  </g>
  <circle id="titik-akhir" cx="{fmt(LOCKUP_DOT_CX)}" cy="{fmt(DOT_CY)}" r="{fmt(DOT_R)}" fill="{dot_fill}"/>
</svg>
"""


# ---------------------------------------------------------------- lockup ubin (revisi 21 Des 2026)
# Pilihan owner: monogram B dalam ubin teal membulat (sama dengan favicon) +
# wordmark BELA. dengan titik akhir diperbesar (r 5,6 vs 4,51) agar terbaca di
# 24–26px. Varian putih untuk pita teal: ubin putih, B teal, wordmark putih.
TILE = 48.0
TILE_RX = 9.0                      # 6/32 x 48, proporsi favicon
TILE_GAP = 14.0
TILE_WM_X = TILE + TILE_GAP
TILE_DOT_R = 5.6
TILE_DOT_GAP = 4.7
TILE_DOT_CX = TILE_WM_X + WM_W + TILE_DOT_GAP + TILE_DOT_R
TILE_DOT_CY = CAP - TILE_DOT_R
TILE_INK_W = TILE_DOT_CX + TILE_DOT_R
VB_TILE = f"{-PAD} {-PAD} {fmt(TILE_INK_W + 2 * PAD)} {fmt(CAP + 2 * PAD)}"


def svg_tile_lockup(tile_fill: str, mark_fill: str, wm_fill: str, dot_fill: str, title: str = "BELA") -> str:
    fav_s = TILE / 32.0
    bx = FAV_TX * fav_s
    by = FAV_TY * fav_s
    bs = FAV_S * fav_s
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB_TILE}" width="{fmt(TILE_INK_W + 2 * PAD)}" height="{fmt(CAP + 2 * PAD)}" role="img" aria-label="{title}">
  <title>{title}</title>
  <g id="ubin-monogram-B">
    <rect id="ubin" width="{fmt(TILE)}" height="{fmt(TILE)}" rx="{fmt(TILE_RX)}" fill="{tile_fill}"/>
    <path id="monogram-B" fill-rule="evenodd" fill="{mark_fill}" d="{b_mark_d(bx, by, bs)}"/>
  </g>
  <g id="wordmark-BELA" transform="translate({fmt(TILE_WM_X, 3)} {fmt(CAP)})" fill="{wm_fill}">
{WM.paths(0, 0, wm_fill)}
  </g>
  <circle id="titik-akhir" cx="{fmt(TILE_DOT_CX)}" cy="{fmt(TILE_DOT_CY)}" r="{fmt(TILE_DOT_R)}" fill="{dot_fill}"/>
</svg>
"""


def svg_wordmark(wm_fill: str, dot_fill: str, title: str = "BELA") -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB_WORDMARK}" width="{fmt(WM_W + DOT_GAP + 2 * DOT_R + 2 * PAD)}" height="{fmt(CAP + 2 * PAD)}" role="img" aria-label="{title}">
  <title>{title}</title>
  <g id="wordmark-BELA" fill="{wm_fill}">
{WM.paths(0, CAP, wm_fill)}
  </g>
  <circle id="titik-akhir" cx="{fmt(WM_W + DOT_GAP + DOT_R)}" cy="{fmt(DOT_CY)}" r="{fmt(DOT_R)}" fill="{dot_fill}"/>
</svg>
"""


def svg_mark(mark_fill: str, dot_fill: str, title: str = "BELA") -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB_MARK}" width="{fmt(MARK_FULL_W + 2 * PAD)}" height="{fmt(CAP + 2 * PAD)}" role="img" aria-label="{title}">
  <title>{title}</title>
  <g id="monogram-B" fill="{mark_fill}">
    <path fill-rule="evenodd" d="{b_mark_d()}"/>
  </g>
  <circle id="titik-akhir" cx="{fmt(MARK_DOT_CX)}" cy="{fmt(MARK_DOT_CY)}" r="{fmt(MARK_DOT_R)}" fill="{dot_fill}"/>
</svg>
"""


# ---------------------------------------------------------------- favicon / app icon
FAV_H = 18.0
FAV_S = FAV_H / 48.0
FAV_TX = (32.0 - MARK_W * FAV_S) / 2.0
FAV_TY = (32.0 - FAV_H) / 2.0


def svg_favicon(tile: str = TEAL, fg: str = WHITE, size_attr: int = 32) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="{size_attr}" height="{size_attr}" role="img" aria-label="BELA">
  <title>BELA</title>
  <rect id="ubin" width="32" height="32" rx="6" fill="{tile}"/>
  <path id="monogram-B" fill-rule="evenodd" fill="{fg}" d="{b_mark_d(FAV_TX, FAV_TY, FAV_S)}"/>
</svg>
"""


# ---------------------------------------------------------------- tulis file
masters = {
    "bela-logo-primary.source.svg": svg_lockup(INK, INK, TEAL),
    "bela-logo-white.source.svg": svg_lockup(WHITE, WHITE, TINT),
    "bela-logo-teal.source.svg": svg_lockup(TEAL, TEAL, TEAL),
    "bela-logo-mono.source.svg": svg_lockup(INK, INK, INK),
    "bela-logo-mono-white.source.svg": svg_lockup(WHITE, WHITE, WHITE),
    "bela-wordmark.source.svg": svg_wordmark(INK, TEAL),
    "bela-wordmark-white.source.svg": svg_wordmark(WHITE, TINT),
    "bela-mark.source.svg": svg_mark(INK, TEAL),
    "bela-mark-white.source.svg": svg_mark(WHITE, TINT),
    "bela-favicon.source.svg": svg_favicon(),
    "bela-app-icon.source.svg": svg_favicon(size_attr=512),
    "bela-logo-tile.source.svg": svg_tile_lockup(TEAL, WHITE, INK, TEAL),
    "bela-logo-tile-white.source.svg": svg_tile_lockup(WHITE, TEAL, WHITE, TINT),
}

for name, content in masters.items():
    with open(os.path.join(SRC_DIR, name), "w") as f:
        f.write(content)

# Salinan awal untuk publik (dioptimasi SVGO oleh scripts/render_assets.cjs)
public_map = {
    "bela-logo-primary.svg": "bela-logo-primary.source.svg",
    "bela-logo-white.svg": "bela-logo-white.source.svg",
    "bela-logo-teal.svg": "bela-logo-teal.source.svg",
    "bela-logo-mono.svg": "bela-logo-mono.source.svg",
    "bela-logo-mono-white.svg": "bela-logo-mono-white.source.svg",
    "bela-wordmark.svg": "bela-wordmark.source.svg",
    "bela-wordmark-white.svg": "bela-wordmark-white.source.svg",
    "bela-mark.svg": "bela-mark.source.svg",
    "bela-mark-white.svg": "bela-mark-white.source.svg",
    "bela-favicon.svg": "bela-favicon.source.svg",
    "bela-app-icon.svg": "bela-app-icon.source.svg",
    "bela-logo-tile.svg": "bela-logo-tile.source.svg",
    "bela-logo-tile-white.svg": "bela-logo-tile-white.source.svg",
}
for pub, src in public_map.items():
    with open(os.path.join(SRC_DIR, src)) as fh:
        data = fh.read()
    with open(os.path.join(PUB_DIR, pub), "w") as f:
        f.write(data)

# ---------------------------------------------------------------- eksplorasi (dokumen, bukan aset publik)
EXP_DIR = os.path.join(SRC_DIR, "eksplorasi")
os.makedirs(EXP_DIR, exist_ok=True)

# Arah A — "Titik Akhir": wordmark + titik akhir teal.
open(os.path.join(EXP_DIR, "arah-a-titik-akhir.svg"), "w").write(svg_wordmark(INK, TEAL))

# Arah B — "Monogram B. Berkas": monogram B + titik akhir teal.
open(os.path.join(EXP_DIR, "arah-b-monogram-berkas.svg"), "w").write(svg_mark(INK, TEAL))

# Arah C — "Tanda Tangan": wordmark dengan garis paraf dari kaki L + titik akhir.
L_ORIGIN_FONT = 1246.0
SIG_Y = CAP + 2 * S
SIG_X1 = (L_ORIGIN_FONT - 72.0) * S
SIG_X2 = WM_W
SIG_W = 26 * S
C_DOT_CX = WM_W + 90 * S
C_DOT_CY = CAP + 15 * S
C_DOT_R = 72 * S
svg_c = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 172 62" width="172" height="62" role="img" aria-label="BELA">
  <title>Eksplorasi arah C — tanda tangan</title>
  <g id="wordmark-BELA" fill="{INK}">
{WM.paths(0, CAP, INK)}
  </g>
  <path id="garis-paraf" d="M{fmt(SIG_X1)} {fmt(SIG_Y)} H{fmt(SIG_X2)}" stroke="{INK}" stroke-width="{fmt(SIG_W)}" stroke-linecap="round" fill="none"/>
  <circle id="titik-akhir" cx="{fmt(C_DOT_CX)}" cy="{fmt(C_DOT_CY)}" r="{fmt(C_DOT_R)}" fill="{TEAL}"/>
</svg>
"""
open(os.path.join(EXP_DIR, "arah-c-tanda-tangan.svg"), "w").write(svg_c)

print("viewBox lockup :", VB_LOCKUP)
print("viewBox wordmark:", VB_WORDMARK)
print("viewBox mark   :", VB_MARK)
print("lockup ink w/h :", fmt(LOCKUP_INK_W), fmt(LOCKUP_INK_H))
print("wordmark w     :", fmt(WM_W + DOT_GAP + 2 * DOT_R))
print("dot r / gap    :", fmt(DOT_R), fmt(DOT_GAP))
print("favicon tx/ty/s:", fmt(FAV_TX), fmt(FAV_TY), fmt(FAV_S))
print("files written ->", SRC_DIR, PUB_DIR)
