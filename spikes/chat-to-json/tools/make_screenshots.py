#!/usr/bin/env python3
"""Render screenshot SINTETIS (ilustrasi) dari fixture.

PENTING: PNG ini hanya ilustrasi visual untuk demo/review. Mock vision pada
spike TIDAK membaca piksel PNG; ia membaca `mock_vision.lines` / `ocr_text`
dari fixture JSON. Label SINTETIS tercetak di setiap gambar.

Jalankan dari root repo:
  python3 spikes/chat-to-json/tools/make_screenshots.py
"""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
FIXTURES = ROOT / "fixtures"

FONT_REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"


def wrap(draw, text, font, max_w):
    words = text.split(" ")
    lines, cur = [], ""
    for w in words:
        test = (cur + " " + w).strip()
        if draw.textlength(test, font=font) <= max_w:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines or [""]


def render(path: Path, title: str, lines: list[str], kind: str) -> None:
    W = 780
    pad = 36
    f_title = ImageFont.truetype(FONT_BOLD, 22)
    f_body = ImageFont.truetype(FONT_REG, 17)
    f_small = ImageFont.truetype(FONT_BOLD, 13)
    f_mono = ImageFont.truetype(FONT_MONO, 16)

    # hitung tinggi
    line_h = 26
    body_h = 0
    for ln in lines:
        body_h += line_h * len(wrap(ImageDraw.Draw(Image.new("RGB", (10, 10))), ln, f_body, W - 2 * pad - 28)) + 10
    H = 120 + 44 + body_h + 70

    img = Image.new("RGB", (W, H), "#F3F4F6")
    d = ImageDraw.Draw(img)

    # banner SINTETIS
    d.rectangle([0, 0, W, 46], fill="#991B1B")
    d.text((pad, 13), "SINTETIS — BUKAN DATA ASLI", font=f_small, fill="#FFFFFF")
    d.text((W - 250, 13), "BELA · fixture uji", font=f_small, fill="#FECACA")

    # header
    d.text((pad, 66), title, font=f_title, fill="#111827")
    d.text((pad, 96), "Ilustrasi bukti sintetis" if kind != "ocr" else "Ilustrasi bukti transfer (OCR teks sintetis)",
           font=ImageFont.truetype(FONT_REG, 13), fill="#6B7280")

    y = 128
    for ln in lines:
        wrapped = wrap(d, ln, f_body, W - 2 * pad - 28)
        block_h = line_h * len(wrapped) + 10
        is_self = ln.startswith("Pembeli:")
        if kind == "ocr":
            d.rectangle([pad, y, W - pad, y + block_h], fill="#FFFFFF", outline="#D1D5DB")
        else:
            color = "#DCF8C6" if is_self else "#FFFFFF"
            x0 = W - pad - 500 if is_self else pad
            x1 = W - pad if is_self else pad + 500
            d.rectangle([x0, y, x1, y + block_h], fill=color, outline="#E5E7EB")
        font_use = f_mono if kind == "ocr" else f_body
        ty = y + 6
        for part in wrapped:
            d.text((pad + 14, ty), part, font=font_use, fill="#111827")
            ty += line_h
        y += block_h + 8

    d.text((pad, H - 44), "Data fiktif untuk pengujian BELA. Mock vision membaca transkrip fixture, bukan piksel PNG.",
           font=ImageFont.truetype(FONT_REG, 12), fill="#6B7280")

    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, "PNG")


def main() -> int:
    for fx in sorted(FIXTURES.glob("case-*.json")):
        data = json.loads(fx.read_text(encoding="utf-8"))
        for ev in data["input"]["evidence"]:
            target = ev.get("file")
            if not target:
                continue
            mv = ev.get("mock_vision") or {}
            if mv.get("status", "ok") == "ok":
                lines = mv.get("lines", [])
                kind = "chat"
            else:
                lines = ev.get("ocr_text", [])
                kind = "ocr"
            render(ROOT / target, ev["evidence_id"] + " · " + ev["sumber"], lines, kind)
            print("OK", target)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
