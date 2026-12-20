#!/usr/bin/env python3
"""
BELA — generator poster 4:5 (1080×1350 px) versi Sprint 2.

Sumber acuan: docs/POSTER-CONCEPT.md, docs/DESIGN.md, docs/Poster_4x5_Brief.pdf.
Gambar dibuat sebagai vektor/layout di kanvas 2x (2160×2700) lalu diperkecil
ke 1080×1350 (LANCZOS) agar teks & garis halus. Ekspor PNG sRGB + PDF (embed
2x untuk cetak).

Catatan kejujuran versi 1:
- Bila `screenshot` di config menunjuk file yang ada (mis. tangkapan layar asli
  `docs/assets/review-desktop.png` dari deployment publik), poster memotong crop
  itu sebagai visual utama dengan keterangan "Tangkapan layar asli — layar review
  BELA (deployment publik) · data demo sintetis". Bila tidak ada, generator
  memakai ilustrasi vektor berlabel jujur "Ilustrasi layar review · data demo
  sintetis".
- QR default memakai URL placeholder dari poster/src/config.json
  (`qr_placeholder: true` → label placeholder ikut tampil). Isi `url` dengan
  URL publik final dan set `qr_placeholder: false`, lalu jalankan ulang.

Jalankan dari root repo:
    python3 -I poster/src/generate_poster.py
"""

from __future__ import annotations

import json
import math
import re
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont
import qrcode
from reportlab.pdfgen import canvas as pdfcanvas

ROOT = Path(__file__).resolve().parents[2]
POSTER_DIR = ROOT / "poster"
SRC_DIR = POSTER_DIR / "src"
FONT_DIR = POSTER_DIR / "fonts"

W, H = 1080, 1350
S = 2  # supersample factor

# Token warna — docs/DESIGN.md §1
BG = "#F7F6F3"
SURFACE = "#FFFFFF"
INK = "#1A1D21"
INK2 = "#3F4650"
MUTED = "#55606C"
LINE = "#E3E0DA"
LINE_STRONG = "#8A867C"
PRIMARY = "#0B5563"
PRIMARY_TINT = "#E3F2EF"
SUCCESS = "#1B6B3A"
SUCCESS_TINT = "#E7F4EC"
WARNING = "#7A5000"
WARNING_BG = "#FDF3DC"
INFO = "#1D4F91"
INFO_BG = "#E8F0FB"
DANGER = "#B42318"
DANGER_BG = "#FDECEA"
DISABLED_BG = "#ECEAE4"

FONT_FILES = {
    "regular": "PlusJakartaSans-Regular.ttf",
    "medium": "PlusJakartaSans-Medium.ttf",
    "semibold": "PlusJakartaSans-SemiBold.ttf",
    "bold": "PlusJakartaSans-Bold.ttf",
}


def load_config() -> dict:
    cfg_path = SRC_DIR / "config.json"
    with cfg_path.open(encoding="utf-8") as f:
        return json.load(f)


def load_icons() -> dict:
    with (SRC_DIR / "icons.json").open(encoding="utf-8") as f:
        return json.load(f)["icons"]


def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) for i in (0, 2, 4))


class Poster:
    def __init__(self) -> None:
        self.img = Image.new("RGB", (W * S, H * S), hex_to_rgb(BG))
        self.draw = ImageDraw.Draw(self.img)
        self._fonts: dict[tuple[str, int], ImageFont.FreeTypeFont] = {}
        self.icons = load_icons()

    # ---- primitives (semua koordinat dalam px kanvas 1x) ----
    def font(self, weight: str, size: float) -> ImageFont.FreeTypeFont:
        key = (weight, round(size * S))
        if key not in self._fonts:
            self._fonts[key] = ImageFont.truetype(
                str(FONT_DIR / FONT_FILES[weight]), round(size * S)
            )
        return self._fonts[key]

    def text_w(self, s: str, weight: str, size: float) -> float:
        return self.draw.textlength(s, font=self.font(weight, size)) / S

    def text(
        self,
        x: float,
        y: float,
        s: str,
        weight: str,
        size: float,
        fill: str,
        anchor: str = "lt",
    ) -> None:
        self.draw.text(
            (x * S, y * S),
            s,
            font=self.font(weight, size),
            fill=hex_to_rgb(fill),
            anchor=anchor,
        )

    def wrap(self, s: str, weight: str, size: float, max_w: float) -> list[str]:
        words = s.split()
        lines: list[str] = []
        cur = ""
        for w in words:
            cand = f"{cur} {w}".strip()
            if self.text_w(cand, weight, size) <= max_w or not cur:
                cur = cand
            else:
                lines.append(cur)
                cur = w
        if cur:
            lines.append(cur)
        return lines

    def paragraph(
        self,
        x: float,
        y: float,
        s: str,
        weight: str,
        size: float,
        fill: str,
        max_w: float,
        line_h: float,
        anchor: str = "la",
        max_lines: int | None = None,
    ) -> float:
        lines = self.wrap(s, weight, size, max_w)
        if max_lines is not None:
            lines = lines[:max_lines]
        cy = y
        for ln in lines:
            if anchor == "ra":
                self.text(x, cy, ln, weight, size, fill, anchor="rt")
            else:
                self.text(x, cy, ln, weight, size, fill, anchor="lt")
            cy += line_h
        return cy

    def rrect(
        self,
        x: float,
        y: float,
        w: float,
        h: float,
        r: float,
        fill: str | None = None,
        outline: str | None = None,
        width: float = 1.0,
    ) -> None:
        self.draw.rounded_rectangle(
            [x * S, y * S, (x + w) * S, (y + h) * S],
            radius=r * S,
            fill=hex_to_rgb(fill) if fill else None,
            outline=hex_to_rgb(outline) if outline else None,
            width=max(1, round(width * S)),
        )

    def shadow(self, x: float, y: float, w: float, h: float, r: float) -> None:
        layer = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(layer)
        d.rounded_rectangle(
            [(x + 0) * S, (y + 10) * S, (x + w) * S, (y + h + 10) * S],
            radius=r * S,
            fill=(26, 29, 33, 20),
        )
        layer = layer.filter(ImageFilter.GaussianBlur(14 * S))
        self.img.paste(Image.alpha_composite(self.img.convert("RGBA"), layer).convert("RGB"))
        self.draw = ImageDraw.Draw(self.img)

    def hline(self, x1: float, x2: float, y: float, color: str = LINE, width: float = 1.0) -> None:
        self.draw.line(
            [(x1 * S, y * S), (x2 * S, y * S)],
            fill=hex_to_rgb(color),
            width=max(1, round(width * S)),
        )

    def chip(
        self,
        x: float,
        y: float,
        label: str,
        fg: str,
        bg: str,
        size: float = 9.5,
        weight: str = "semibold",
        outline: str | None = None,
        pad_x: float = 7,
        h: float | None = None,
        icon: str | None = None,
    ) -> float:
        fw = self.text_w(label, weight, size)
        icon_w = (size + 3) if icon else 0
        cw = fw + pad_x * 2 + icon_w
        ch = h if h is not None else size + 9
        self.rrect(x, y, cw, ch, 4, fill=bg, outline=outline, width=1 if outline else 0)
        tx = x + pad_x
        if icon:
            self.icon(icon, tx, y + (ch - size) / 2 - 0.5, size + 1, fg, stroke=2.0)
            tx += icon_w
        self.text(tx, y + (ch - size) / 2 - 1.2, label, weight, size, fg)
        return cw

    # ---- ikon Lucide (dari poster/src/icons.json) ----
    def icon(
        self,
        name: str,
        x: float,
        y: float,
        size: float,
        color: str,
        stroke: float = 1.75,
    ) -> None:
        node = self.icons.get(name)
        if not node:
            return
        col = hex_to_rgb(color)
        lw = max(1, round(stroke * size / 24 * S))
        sc = size / 24
        for tag, attrs in node:
            if tag == "path":
                d = attrs.get("d", "")
                for pts, closed in parse_svg_path(d):
                    xy = [((x + px * sc) * S, (y + py * sc) * S) for px, py in pts]
                    if len(xy) >= 2:
                        self.draw.line(xy, fill=col, width=lw, joint="curve")
                        cap = lw / 2
                        for cx, cy in (xy[0], xy[-1]):
                            self.draw.ellipse(
                                [cx - cap, cy - cap, cx + cap, cy + cap], fill=col
                            )
                    elif len(xy) == 1:
                        cx, cy = xy[0]
                        self.draw.ellipse(
                            [cx - lw / 2, cy - lw / 2, cx + lw / 2, cy + lw / 2], fill=col
                        )
            elif tag == "circle":
                cx = x + float(attrs.get("cx", 12)) * sc
                cy = y + float(attrs.get("cy", 12)) * sc
                r = float(attrs.get("r", 1)) * sc
                self.draw.ellipse(
                    [(cx - r) * S, (cy - r) * S, (cx + r) * S, (cy + r) * S],
                    outline=col,
                    width=lw,
                )
            elif tag == "line":
                x1 = x + float(attrs.get("x1", 0)) * sc
                y1 = y + float(attrs.get("y1", 0)) * sc
                x2 = x + float(attrs.get("x2", 0)) * sc
                y2 = y + float(attrs.get("y2", 0)) * sc
                self.draw.line([(x1 * S, y1 * S), (x2 * S, y2 * S)], fill=col, width=lw)
            elif tag == "rect":
                rx = x + float(attrs.get("x", 0)) * sc
                ry = y + float(attrs.get("y", 0)) * sc
                rw = float(attrs.get("width", 0)) * sc
                rh = float(attrs.get("height", 0)) * sc
                rad = float(attrs.get("rx", 0)) * sc
                self.draw.rounded_rectangle(
                    [rx * S, ry * S, (rx + rw) * S, (ry + rh) * S],
                    radius=rad * S,
                    outline=col,
                    width=lw,
                )


# ---------------------------------------------------------------------------
# SVG path parser minimal (M/L/H/V/C/S/Q/T/A/Z; cukup untuk ikon Lucide)
# ---------------------------------------------------------------------------

TOKEN_RE = re.compile(r"[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?")


def approx_arc(p0, p1, rx, ry, phi_deg, large, sweep):
    phi = math.radians(phi_deg)
    rx, ry = abs(rx), abs(ry)
    if rx == 0 or ry == 0 or p0 == p1:
        return [p1]
    dx = (p0[0] - p1[0]) / 2
    dy = (p0[1] - p1[1]) / 2
    cphi, sphi = math.cos(phi), math.sin(phi)
    x1p = cphi * dx + sphi * dy
    y1p = -sphi * dx + cphi * dy
    lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry)
    if lam > 1:
        s = math.sqrt(lam)
        rx *= s
        ry *= s
    num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p
    den = rx * rx * y1p * y1p + ry * ry * x1p * x1p
    coef = math.sqrt(max(0.0, num / den)) if den else 0.0
    if bool(large) == bool(sweep):
        coef = -coef
    cxp = coef * (rx * y1p / ry)
    cyp = coef * (-ry * x1p / rx)
    cx = cphi * cxp - sphi * cyp + (p0[0] + p1[0]) / 2
    cy = sphi * cxp + cphi * cyp + (p0[1] + p1[1]) / 2
    theta1 = math.atan2((y1p - cyp) / ry, (x1p - cxp) / rx)
    theta2 = math.atan2((-y1p - cyp) / ry, (-x1p - cxp) / rx)
    dtheta = theta2 - theta1
    if sweep and dtheta < 0:
        dtheta += 2 * math.pi
    if not sweep and dtheta > 0:
        dtheta -= 2 * math.pi
    pts = []
    n = 18
    for k in range(1, n + 1):
        th = theta1 + dtheta * k / n
        px = cphi * rx * math.cos(th) - sphi * ry * math.sin(th) + cx
        py = sphi * rx * math.cos(th) + cphi * ry * math.sin(th) + cy
        pts.append((px, py))
    return pts


def parse_svg_path(d: str):
    tokens = TOKEN_RE.findall(d)
    i = 0
    cmd = None
    prev_cmd = None
    cur = (0.0, 0.0)
    start = (0.0, 0.0)
    last_ctrl = None
    subpaths = []
    pts: list[tuple[float, float]] = []

    def num() -> float:
        nonlocal i
        v = float(tokens[i])
        i += 1
        return v

    while i < len(tokens):
        t = tokens[i]
        if t.isalpha():
            cmd = t
            i += 1
            if cmd in "Zz":
                if pts:
                    if start != pts[-1]:
                        pts.append(start)
                    subpaths.append((pts, True))
                    pts = []
                cur = start
                last_ctrl = None
                prev_cmd = "Z"
                continue
        if cmd is None:
            break
        rel = cmd.islower()
        c = cmd.upper()
        if c == "M":
            x, y = num(), num()
            if rel:
                x += cur[0]
                y += cur[1]
            if pts:
                subpaths.append((pts, False))
            pts = [(x, y)]
            cur = (x, y)
            start = cur
            prev_cmd = "M"
            cmd = "l" if rel else "L"
            last_ctrl = None
            continue
        if c == "L":
            x, y = num(), num()
            if rel:
                x += cur[0]
                y += cur[1]
            pts.append((x, y))
            cur = (x, y)
            last_ctrl = None
            prev_cmd = "L"
        elif c == "H":
            x = num()
            if rel:
                x += cur[0]
            pts.append((x, cur[1]))
            cur = (x, cur[1])
            last_ctrl = None
            prev_cmd = "H"
        elif c == "V":
            y = num()
            if rel:
                y += cur[1]
            pts.append((cur[0], y))
            cur = (cur[0], y)
            last_ctrl = None
            prev_cmd = "V"
        elif c == "C":
            x1, y1, x2, y2, x, y = (num() for _ in range(6))
            if rel:
                x1 += cur[0]; y1 += cur[1]
                x2 += cur[0]; y2 += cur[1]
                x += cur[0]; y += cur[1]
            p0 = cur
            for k in range(1, 13):
                tt = k / 12
                bx = (1 - tt) ** 3 * p0[0] + 3 * (1 - tt) ** 2 * tt * x1 + 3 * (1 - tt) * tt * tt * x2 + tt ** 3 * x
                by = (1 - tt) ** 3 * p0[1] + 3 * (1 - tt) ** 2 * tt * y1 + 3 * (1 - tt) * tt * tt * y2 + tt ** 3 * y
                pts.append((bx, by))
            last_ctrl = (x2, y2)
            cur = (x, y)
            prev_cmd = "C"
        elif c == "S":
            x2, y2, x, y = (num() for _ in range(4))
            if rel:
                x2 += cur[0]; y2 += cur[1]
                x += cur[0]; y += cur[1]
            if prev_cmd in ("C", "S") and last_ctrl:
                x1 = 2 * cur[0] - last_ctrl[0]
                y1 = 2 * cur[1] - last_ctrl[1]
            else:
                x1, y1 = cur
            p0 = cur
            for k in range(1, 13):
                tt = k / 12
                bx = (1 - tt) ** 3 * p0[0] + 3 * (1 - tt) ** 2 * tt * x1 + 3 * (1 - tt) * tt * tt * x2 + tt ** 3 * x
                by = (1 - tt) ** 3 * p0[1] + 3 * (1 - tt) ** 2 * tt * y1 + 3 * (1 - tt) * tt * tt * y2 + tt ** 3 * y
                pts.append((bx, by))
            last_ctrl = (x2, y2)
            cur = (x, y)
            prev_cmd = "S"
        elif c == "Q":
            qx, qy, x, y = (num() for _ in range(4))
            if rel:
                qx += cur[0]; qy += cur[1]
                x += cur[0]; y += cur[1]
            p0 = cur
            for k in range(1, 11):
                tt = k / 10
                bx = (1 - tt) ** 2 * p0[0] + 2 * (1 - tt) * tt * qx + tt * tt * x
                by = (1 - tt) ** 2 * p0[1] + 2 * (1 - tt) * tt * qy + tt * tt * y
                pts.append((bx, by))
            last_ctrl = (qx, qy)
            cur = (x, y)
            prev_cmd = "Q"
        elif c == "T":
            x, y = num(), num()
            if rel:
                x += cur[0]; y += cur[1]
            if prev_cmd in ("Q", "T") and last_ctrl:
                qx = 2 * cur[0] - last_ctrl[0]
                qy = 2 * cur[1] - last_ctrl[1]
            else:
                qx, qy = cur
            p0 = cur
            for k in range(1, 11):
                tt = k / 10
                bx = (1 - tt) ** 2 * p0[0] + 2 * (1 - tt) * tt * qx + tt * tt * x
                by = (1 - tt) ** 2 * p0[1] + 2 * (1 - tt) * tt * qy + tt * tt * y
                pts.append((bx, by))
            last_ctrl = (qx, qy)
            cur = (x, y)
            prev_cmd = "T"
        elif c == "A":
            rx, ry, rot, large, sweep, x, y = (num() for _ in range(7))
            if rel:
                x += cur[0]; y += cur[1]
            pts.extend(approx_arc(cur, (x, y), rx, ry, rot, int(large), int(sweep)))
            cur = (x, y)
            last_ctrl = None
            prev_cmd = "A"
        else:
            i += 1
    if pts:
        subpaths.append((pts, False))
    return subpaths


# ---------------------------------------------------------------------------
# Elemen poster
# ---------------------------------------------------------------------------


def draw_identity(p: Poster, cfg: dict) -> None:
    x0, x1 = 72, 1008
    p.text(x0, 64, "BELA", "bold", 40, INK)
    p.text(x0, 109, "Agen tanggap darurat penipuan belanja online", "medium", 14.5, INK2)

    # Identitas tim (placeholder atau final dari config)
    team = cfg.get("team_identity") or "[Nama Tim · ID]"
    p.text(x1, 66, team, "semibold", 17, INK, anchor="rt")
    subteam = "Software Development" if "tech league 2026" in team.lower() else "Tech League 2026"
    p.text(x1, 92, subteam, "medium", 13, MUTED, anchor="rt")


def draw_headline(p: Poster, cfg: dict) -> float:
    x0 = 72
    y = 132
    overline = cfg.get(
        "overline", "SATU RUANG INSIDEN · ENAM LANGKAH AGEN · SATU TOMBOL MANUSIA"
    )
    p.text(x0, y, overline, "semibold", 19.5, PRIMARY)
    y += 27

    headline = cfg.get("headline", "Bukti jadi berkas.")
    # auto-fit headline ke lebar 936
    size = 80
    while p.text_w(headline, "bold", size) > 936 and size > 48:
        size -= 2
    p.text(x0, y, headline, "bold", size, INK)
    y += size * 1.08

    sub = cfg.get("feature_line", "Unggah bukti → agen rakit → Anda yang tekan Setujui.")
    sub_size = 26
    while p.text_w(sub, "medium", sub_size) > 936 and sub_size > 20:
        sub_size -= 1
    p.text(x0, y + 2, sub, "medium", sub_size, INK2)
    return y + 2 + sub_size * 1.35


def draw_features(p: Poster, y: float) -> float:
    x0 = 72
    gap = 16
    card_w = (936 - gap * 2) / 3
    card_h = 90
    feats = [
        ("cloud-upload", "Kumpulkan bukti", "Screenshot chat, bukti transfer, mutasi."),
        ("list-checks", "Enam langkah agen", "Kronologi, cek domain & rekening, rakit 3 dokumen."),
        ("shield-check", "Satu tombol manusia", "Tidak ada berkas keluar sebelum Setujui."),
    ]
    for i, (icon, title, body) in enumerate(feats):
        x = x0 + i * (card_w + gap)
        p.rrect(x, y, card_w, card_h, 8, fill=SURFACE, outline=LINE, width=1)
        p.icon(icon, x + 14, y + 12, 21, PRIMARY, stroke=1.75)
        p.text(x + 43, y + 13, title, "semibold", 19, INK)
        p.paragraph(
            x + 14,
            y + 44,
            body,
            "regular",
            15,
            INK2,
            card_w - 28,
            20,
        )
    return y + card_h


VISUAL_W = 936
VISUAL_H_SCREENSHOT = 500
VISUAL_H_ILLUSTRATION = 430


def _punya_kolase(cfg: dict) -> bool:
    cols = cfg.get("screenshot_columns")
    if not isinstance(cols, list) or not cols:
        return False
    shot = cfg.get("screenshot")
    if not shot or not (ROOT / shot).exists():
        return False
    for col in cols:
        if not isinstance(col, dict):
            return False
        for item in col.get("items", []):
            src = item.get("source", shot) if isinstance(item, dict) else None
            if not src or not (ROOT / src).exists():
                return False
    return True


def _tempel_gambar_bulat(
    p: Poster, img: Image.Image, x: float, y: float, w: float, h: float, radius: float = 6
) -> None:
    img = img.resize((max(1, round(w * S)), max(1, round(h * S))), Image.Resampling.LANCZOS)
    mask = Image.new("L", img.size, 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([0, 0, img.size[0] - 1, img.size[1] - 1], radius=radius * S, fill=255)
    p.img.paste(img, (round(x * S), round(y * S)), mask)
    p.draw = ImageDraw.Draw(p.img)
    p.rrect(x, y, w, h, radius, outline=LINE, width=1)


def draw_screenshot_collage(p: Poster, x0: float, y0: float, w: float, h: float, cfg: dict) -> bool:
    """Komposit panel dari potongan tangkapan layar asli (tanpa mengubah isi)."""
    if not _punya_kolase(cfg):
        return False
    shot_default = cfg["screenshot"]
    cols_cfg = cfg["screenshot_columns"]
    col_gap = float(cfg.get("screenshot_column_gap", 24))
    pad = 6

    # Hitung tinggi tiap kolom pada skala lebar kolom; kecilkan seragam bila perlu.
    prepared = []
    for col in cols_cfg:
        width = float(col["width"])
        gap = float(col.get("gap", 8))
        items = []
        for item in col["items"]:
            x1, y1, x2, y2 = (int(v) for v in item["crop"])
            cw, ch = x2 - x1, y2 - y1
            items.append((item, cw, ch, width * ch / cw))
        total_h = sum(it[3] for it in items) + gap * max(0, len(items) - 1)
        prepared.append({"items": items, "gap": gap, "total_h": total_h, "width": width})

    max_h = h - pad * 2
    max_total_h = max(c["total_h"] for c in prepared)
    shrink = min(1.0, max_h / max_total_h) if max_total_h > 0 else 1.0
    for c in prepared:
        c["width"] *= shrink
        c["gap"] *= shrink
        c["items"] = [
            (item, cw, ch, hh * shrink) for (item, cw, ch, hh) in c["items"]
        ]
        c["total_h"] *= shrink

    total_w = sum(c["width"] for c in prepared) + col_gap * max(0, len(prepared) - 1)
    start_x = x0 + (w - total_w) / 2

    # Latar panel terang + bayangan.
    p.shadow(x0, y0, w, h, 8)
    p.rrect(x0, y0, w, h, 8, fill=BG, outline=LINE, width=1)

    cur_x = start_x
    for c in prepared:
        cur_y = y0 + (h - c["total_h"]) / 2
        for item, cw, ch, th in c["items"]:
            src_path = ROOT / item.get("source", shot_default)
            im = Image.open(src_path).convert("RGB")
            x1, y1, x2, y2 = (int(v) for v in item["crop"])
            crop = im.crop((x1, y1, x2, y2))
            _tempel_gambar_bulat(p, crop, cur_x, cur_y, c["width"], th, radius=6)
            cur_y += th + c["gap"]
        cur_x += c["width"] + col_gap
    return True


def visual_height(cfg: dict) -> int:
    shot = cfg.get("screenshot")
    if shot and (ROOT / shot).exists():
        return VISUAL_H_SCREENSHOT
    return VISUAL_H_ILLUSTRATION


def draw_screenshot_panel(p: Poster, x0: float, y0: float, w: float, h: float, cfg: dict) -> bool:
    """Tempel tangkapan layar asli layar review dari deployment (bila tersedia)."""
    if _punya_kolase(cfg):
        return draw_screenshot_collage(p, x0, y0, w, h, cfg)
    shot = cfg.get("screenshot")
    if not shot:
        return False
    path = ROOT / shot
    if not path.exists():
        return False
    img = Image.open(path).convert("RGB")
    crop = cfg.get("screenshot_crop")
    if isinstance(crop, list) and len(crop) == 4:
        img = img.crop(tuple(int(v) for v in crop))
    else:
        # default: crop atas rasio panel
        ratio = w / h
        ch = int(img.width / ratio)
        img = img.crop((0, 0, img.width, min(img.height, ch)))
    img = img.resize((round(w * S), round(h * S)), Image.Resampling.LANCZOS)

    # Mask sudut membulat + bayangan halus
    p.shadow(x0, y0, w, h, 8)
    mask = Image.new("L", img.size, 0)
    md = ImageDraw.Draw(mask)
    md.rounded_rectangle([0, 0, img.size[0] - 1, img.size[1] - 1], radius=8 * S, fill=255)
    p.img.paste(img, (round(x0 * S), round(y0 * S)), mask)
    p.draw = ImageDraw.Draw(p.img)
    p.rrect(x0, y0, w, h, 8, outline=LINE, width=1)
    return True


def make_ktp_mock(w: int, h: int) -> Image.Image:
    """Kartu identitas sintetis yang langsung diblur (bukan data asli)."""
    img = Image.new("RGB", (w, h), (226, 220, 208))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, w - 1, h - 1], radius=6, fill=(233, 228, 216))
    d.rectangle([10, 12, 52, h - 12], fill=(196, 203, 211))
    d.ellipse([20, 18, 42, 40], fill=(160, 168, 178))
    d.rectangle([62, 14, w - 14, 22], fill=(130, 134, 140))
    d.rectangle([62, 30, w - 28, 36], fill=(160, 160, 158))
    d.rectangle([62, 46, w - 40, 52], fill=(160, 160, 158))
    d.rectangle([62, 62, w - 20, 68], fill=(160, 160, 158))
    return img.filter(ImageFilter.GaussianBlur(9))


def draw_review_preview(p: Poster, x0: float, y0: float, w: float, h: float) -> None:
    """Ilustrasi layar review BELA (R6) — data demo sintetis."""
    # Panel luar (latar halaman) + bayangan halus
    p.shadow(x0, y0, w, h, 8)
    p.rrect(x0, y0, w, h, 8, fill=BG, outline=LINE, width=1)

    # Header bar
    hb_y = y0 + 14
    p.text(x0 + 18, hb_y, "BELA", "bold", 18, INK)
    tw = p.text_w("BELA", "bold", 18)
    p.text(x0 + 18 + tw + 10, hb_y + 4, "Insiden #S-1218 ·", "medium", 10.5, MUTED)
    bx = x0 + 18 + tw + 10 + p.text_w("Insiden #S-1218 ·", "medium", 10.5) + 6
    p.chip(bx, hb_y + 2, "Data sintetis", MUTED, BG, size=8.5, outline=LINE)

    # Kanan: timer + chip status
    status_label = "Menunggu persetujuan Anda"
    chip_w = p.text_w(status_label, "semibold", 10.5) + 16 + 15
    chip_x = x0 + w - 18 - chip_w
    p.chip(
        chip_x,
        hb_y + 0.5,
        status_label,
        INFO,
        INFO_BG,
        size=10.5,
        icon="clock",
        pad_x=8,
        h=22,
    )
    timer = "03:12 · 3 dokumen siap"
    p.text(chip_x - 12, hb_y + 4, timer, "medium", 10.5, MUTED, anchor="rt")

    p.hline(x0 + 1, x0 + w - 1, y0 + 46, LINE, 1)

    # Kolom kiri
    lx = x0 + 18
    col_w = 566
    rx = lx + col_w + 18
    rw = x0 + w - 18 - rx
    body_top = y0 + 58

    p.text(lx, body_top, "Periksa berkas laporan", "bold", 17.5, INK)
    p.text(
        lx,
        body_top + 25,
        "Semua dokumen adalah draft untuk diperiksa sebelum lapor.",
        "medium",
        10.5,
        MUTED,
    )

    # Kartu field
    card_top = body_top + 44
    card_h = 208
    p.rrect(lx, card_top, col_w, card_h, 8, fill=SURFACE, outline=LINE, width=1)
    p.text(lx + 12, card_top + 10, "Pelapor, penjual & rekening tujuan", "semibold", 10.5, INK2)

    rows = [
        ("Nama pelapor", "Rina W.", "Keyakinan 99% (Tinggi)", ["Perlu dicek", "Terbaca otomatis"], None),
        ("Nominal", "Rp18.500.000", "Keyakinan 99% (Tinggi)", ["Perlu dicek", "Terbaca otomatis"], None),
        ("Tanggal & jam", "14 Des 2026 · 19:42 WIB", "Keyakinan 98% (Tinggi)", ["Perlu dicek"], None),
        (
            "Nama pemilik rekening",
            "Budi S.",
            "Keyakinan 58% (Rendah)",
            ["Perlu dikonfirmasi"],
            "alert",
        ),
    ]
    ry = card_top + 30
    for label, value, conf, chips, alert in rows:
        p.text(lx + 12, ry, label, "medium", 9, MUTED)
        p.text(lx + 12, ry + 13, value, "regular", 12.5, INK)
        # metadata di kanan
        meta_x = lx + col_w - 12
        # chips (kanan ke kiri)
        cx = meta_x
        for ch in reversed(chips):
            if ch == "Perlu dikonfirmasi":
                fg, bg, ol = DANGER, DANGER_BG, None
            elif ch == "Terbaca otomatis":
                fg, bg, ol = MUTED, BG, LINE
            else:
                fg, bg, ol = INFO, INFO_BG, None
            cw = p.text_w(ch, "semibold", 8.5) + 14
            cx -= cw
            p.chip(cx, ry + 13, ch, fg, bg, size=8.5, outline=ol, pad_x=7, h=16)
            cx -= 5
        # confidence
        conf_fg = DANGER if alert else INK2
        conf_w = p.text_w(conf, "medium", 9.5)
        if alert:
            p.icon("circle-alert", meta_x - conf_w - 15, ry + 13.5, 10.5, DANGER, stroke=2.0)
        p.text(meta_x, ry + 15, conf, "medium", 9.5, conf_fg, anchor="rt")
        ry += 44

    # Kartu KTP diblur
    ktp_top = card_top + card_h + 10
    ktp_h = 86
    p.rrect(lx, ktp_top, col_w, ktp_h, 8, fill=SURFACE, outline=LINE, width=1)
    ktp_thumb = make_ktp_mock(88 * S, 52 * S)
    p.img.paste(ktp_thumb, (int((lx + 10) * S), int((ktp_top + 10) * S)))
    p.rrect(lx + 10, ktp_top + 10, 88, 52, 4, outline=LINE, width=1)
    tx = lx + 110
    p.icon("eye-off", tx, ktp_top + 12, 13, INK2, stroke=1.75)
    p.text(tx + 18, ktp_top + 11, "KTP diblur — hanya field yang perlu masuk berkas", "semibold", 10.5, INK)
    p.text(
        tx,
        ktp_top + 30,
        "Tidak ditampilkan tajam di layar ini. Hanya field yang perlu masuk dokumen.",
        "regular",
        9,
        MUTED,
    )
    p.text(tx, ktp_top + 53, "Nama: Rina W. · NIK: 32•••••••••01", "medium", 9.5, INK2)
    p.text(lx + col_w - 12, ktp_top + 53, "Ubah", "semibold", 9, PRIMARY, anchor="rt")

    # Panel kanan: Gerbang 1
    rt = body_top
    g1_h = 52
    p.rrect(rx, rt, rw, g1_h, 8, fill=SURFACE, outline=LINE, width=1)
    p.text(rx + 10, rt + 9, "GERBANG 1 · VALIDASI FAKTA", "semibold", 8.5, MUTED)
    p.icon("circle-check", rx + 10, rt + 27, 13, SUCCESS, stroke=2.0)
    p.text(rx + 28, rt + 26, "9 dari 9 field wajib siap", "semibold", 11.5, INK)
    p.text(rx + rw - 10, rt + 29, "0 pertanyaan tinggi", "medium", 8.5, MUTED, anchor="rt")

    # Dokumen
    doc_top = rt + g1_h + 8
    doc_h = 154
    p.rrect(rx, doc_top, rw, doc_h, 8, fill=SURFACE, outline=LINE, width=1)
    p.text(rx + 10, doc_top + 9, "DOKUMEN · 3 DRAF SIAP", "semibold", 8.5, MUTED)
    docs = [
        ("Form IASC", "BCA 8830••••429 · 2 hlm"),
        ("Surat pengaduan bank", "1 hlm · siap diunduh sebagai draf"),
        ("Aduan CekRekening", "1 hlm · siap diunduh sebagai draf"),
    ]
    dy = doc_top + 26
    for title, sub in docs:
        p.icon("file-text", rx + 10, dy + 2, 15, PRIMARY, stroke=1.75)
        p.text(rx + 31, dy, title, "semibold", 11, INK)
        p.text(rx + 31, dy + 15, sub, "regular", 8.5, MUTED)
        p.text(rx + rw - 10, dy + 1, "DRAF", "semibold", 8, WARNING, anchor="rt")
        dy += 42

    # Gerbang 2
    g2_top = doc_top + doc_h + 8
    g2_h = y0 + h - 14 - g2_top
    p.rrect(rx, g2_top, rw, g2_h, 8, fill=SURFACE, outline=LINE, width=1)
    p.text(rx + 10, g2_top + 9, "GERBANG 2 · PERSETUJUAN KIRIM", "semibold", 8.5, MUTED)
    p.text(rx + 10, g2_top + 25, "Belum ada yang dikirim.", "medium", 10, INK2)
    btn_w = rw - 20
    btn_h = 32
    btn_y = g2_top + 42
    p.rrect(rx + 10, btn_y, btn_w, btn_h, 8, fill=PRIMARY)
    label = "Setujui"
    lw_ = p.text_w(label, "semibold", 13)
    p.text(rx + 10 + (btn_w - lw_) / 2, btn_y + 7, label, "semibold", 13, SURFACE)
    p.paragraph(
        rx + 10,
        btn_y + btn_h + 6,
        "Setujui mengunci berkas. Kirim ke bank tetap aksi terpisah.",
        "regular",
        8.5,
        MUTED,
        rw - 20,
        11,
    )



def draw_visual_and_footer(p: Poster, y_visual: float, cfg: dict) -> None:
    x0, xv = 72, 1008
    vw, vh = 936, visual_height(cfg)
    if not draw_screenshot_panel(p, x0, y_visual, vw, vh, cfg):
        draw_review_preview(p, x0, y_visual, VISUAL_W, VISUAL_H_ILLUSTRATION)

    # QR block (352px panel, 312px area → modul ≥7.5px@1x, ≥40 mm pada cetak 150 mm)
    qr_panel = 352
    qr_inner = 312
    qr_x = xv - qr_panel
    qr_y = 1278 - qr_panel

    # Panel QR
    p.rrect(qr_x, qr_y, qr_panel, qr_panel, 8, fill=SURFACE, outline=LINE, width=1)

    url = cfg.get("url", "https://bela.example.invalid")
    placeholder = bool(cfg.get("qr_placeholder", True))
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_Q,
        box_size=1,
        border=4,
    )
    qr.add_data(url)
    qr.make(fit=True)
    matrix = qr.get_matrix()
    n = len(matrix)
    target_px = qr_inner * S
    box = max(1, target_px // n)
    qr_side = box * n
    qr_img = Image.new("RGB", (qr_side, qr_side), hex_to_rgb(SURFACE))
    qd = ImageDraw.Draw(qr_img)
    ink = hex_to_rgb(INK)
    for r, row in enumerate(matrix):
        for c, val in enumerate(row):
            if val:
                qd.rectangle(
                    [c * box, r * box, (c + 1) * box - 1, (r + 1) * box - 1], fill=ink
                )
    pad = (target_px - qr_side) // 2
    p.img.paste(qr_img, (int((qr_x + 20) * S) + pad, int((qr_y + 20) * S) + pad))
    print(f"QR: matriks {n}x{n} (termasuk quiet zone 4 modul), box {box}px@2x, sisi {qr_side/S:.1f}px@1x, area {qr_inner}x{qr_inner}px")

    # Label QR (di kiri panel, rata kanan)
    lx = qr_x - 24
    ly = qr_y + 62
    p.text(lx, ly, "Coba sendiri di", "semibold", 20.5, INK, anchor="rt")
    p.text(lx, ly + 27, "handphone Anda", "semibold", 20.5, INK, anchor="rt")
    display_url = url.replace("https://", "").replace("http://", "").rstrip("/")
    url_lines = p.wrap(display_url, "medium", 14, 224)
    uy = ly + 60
    for ul in url_lines[:3]:
        p.text(lx, uy, ul, "medium", 14, PRIMARY, anchor="rt")
        uy += 18
    if placeholder:
        p.text(lx, uy + 6, "QR placeholder —", "medium", 12.5, WARNING, anchor="rt")
        p.text(lx, uy + 22, "URL publik menyusul", "medium", 12.5, WARNING, anchor="rt")

    # Footer kiri
    fx = 72
    fy = 962
    lines = [
        "Semua dokumen adalah draft untuk",
        "diperiksa. Tidak ada janji hasil.",
        "Data demo sintetis.",
    ]
    for i, ln in enumerate(lines):
        p.text(fx, fy + i * 26, ln, "medium", 19.5, INK2)
    p.text(fx, fy + 3 * 26 + 16, "Tech League 2026 · Software Development", "medium", 13.5, MUTED)
    p.text(fx, fy + 3 * 26 + 36, "Next.js · Postgres · Object storage", "medium", 13.5, MUTED)

    # Garis tipis pemisah blok bawah (dekorasi minimal, 1px)
    p.hline(fx, fx + 330, fy - 14, LINE, 1)


def build_png(cfg: dict, out_png: Path) -> Image.Image:
    p = Poster()
    draw_identity(p, cfg)
    y = draw_headline(p, cfg)
    y = draw_features(p, y + 16)
    y_visual = max(y + 22, 412)
    draw_visual_and_footer(p, y_visual, cfg)
    vh = visual_height(cfg)
    shot_used = bool(cfg.get("screenshot")) and (ROOT / cfg["screenshot"]).exists()

    final = p.img.resize((W, H), Image.Resampling.LANCZOS)
    # Keterangan visual di luar panel (jujur: screenshot asli vs ilustrasi)
    fd = ImageDraw.Draw(final)
    fnt = ImageFont.truetype(str(FONT_DIR / FONT_FILES["medium"]), 13)
    if shot_used:
        caption = "Tangkapan layar asli — layar review BELA (deployment publik) · data demo sintetis"
    else:
        caption = "Ilustrasi layar review · data demo sintetis"
    fd.text((72, y_visual + vh + 6), caption, font=fnt, fill=hex_to_rgb(MUTED))
    # Profil warna sRGB
    try:
        from PIL import ImageCms
        srgb = ImageCms.ImageCmsProfile(ImageCms.createProfile("sRGB")).tobytes()
        final.save(out_png, format="PNG", optimize=True, icc_profile=srgb)
    except Exception:
        final.save(out_png, format="PNG", optimize=True)
    return p.img


def build_pdf(img_2x: Image.Image, out_pdf: Path) -> None:
    # halaman 360×450 pt (rasio 4:5; 127×158.75 mm) dengan gambar 2160×2700
    page_w, page_h = 360, 450
    c = pdfcanvas.Canvas(str(out_pdf), pagesize=(page_w, page_h))
    c.setTitle("BELA — Poster 4:5")
    c.setAuthor("Tim BELA · Tech League 2026")
    c.setSubject("Poster BELA 4:5 1080×1350 — final")
    tmp_png = out_pdf.with_suffix(".2x.png")
    img_2x.save(tmp_png, format="PNG")
    try:
        c.drawImage(str(tmp_png), 0, 0, width=page_w, height=page_h)
        c.showPage()
        c.save()
    finally:
        if tmp_png.exists():
            tmp_png.unlink()


def main() -> None:
    cfg = load_config()
    out_png = ROOT / cfg.get("output_png", "poster/bela-poster-4x5.png")
    out_pdf = ROOT / cfg.get("output_pdf", "poster/bela-poster-4x5.pdf")
    out_png.parent.mkdir(parents=True, exist_ok=True)
    img_2x = build_png(cfg, out_png)
    build_pdf(img_2x, out_pdf)
    print(f"PNG: {out_png} ({out_png.stat().st_size} bytes)")
    print(f"PDF: {out_pdf} ({out_pdf.stat().st_size} bytes)")
    print(f"QR URL: {cfg.get('url')} (placeholder={cfg.get('qr_placeholder')})")


if __name__ == "__main__":
    main()
