#!/usr/bin/env python3
"""BELA — generator brand/brand-sheet.html (self-contained, inline SVG).

    python3 brand/source/build_brand_sheet.py

Membaca SVG final dari public/landing/brand/ lalu menanamkannya inline.
Font memakai ../poster/fonts (Plus Jakarta Sans, OFL).
"""
from __future__ import annotations

import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
LANDING = os.path.abspath(os.path.join(HERE, "..", ".."))
PUB = os.path.join(LANDING, "public", "landing", "brand")
BRAND = os.path.join(LANDING, "brand")

INK = "#1A1D21"
TEAL = "#0B5563"
PAPER = "#F7F6F3"
SURFACE = "#FFFFFF"
TINT = "#E3F2EF"
LINE = "#E3E0DA"
LINE_STRONG = "#8A867C"
MUTED = "#55606C"
INK2 = "#3F4650"
DANGER = "#B42318"


def read_pub(name: str) -> str:
    with open(os.path.join(PUB, name)) as f:
        return f.read()


def parts(name: str):
    txt = read_pub(name)
    vb = re.search(r'viewBox="([^"]+)"', txt).group(1)
    inner = re.search(r"<svg[^>]*>(.*)</svg>", txt, re.S).group(1)
    nums = [float(v) for v in vb.split()]
    return vb, inner, nums[2], nums[3]


def inline(name: str, h: float, deco: bool = True, cls: str = "", label: str = "Logo BELA") -> str:
    vb, inner, vw, vh = parts(name)
    w = h * vw / vh
    klass = f' class="{cls}"' if cls else ""
    a11y = 'aria-hidden="true" focusable="false"' if deco else f'role="img" aria-label="{label}"'
    return (
        f'<svg{klass} xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" '
        f'width="{w:.2f}" height="{h}" {a11y}>{inner}</svg>'
    )


def fsize(name: str) -> str:
    n = os.path.getsize(os.path.join(PUB, name))
    return f"{n / 1024:.1f} KB" if n >= 1024 else f"{n} B"


# ---------------------------------------------------------------- potongan SVG diagram
def diagram_proporsi() -> str:
    """Lockup diskalakan 2x (cap X = 96px) + garis bantu. viewBox 640x270."""
    vb, inner, _, _ = parts("bela-logo-primary.svg")
    k = 2.0
    tx, ty = 84.0, 100.0  # (0,0) unit logo -> kanvas; cap top y=100, baseline 196
    guide = "#8A867C"
    dimc = "#55606C"
    pm = f'<g transform="translate({tx} {ty}) scale({k})">{inner}</g>'
    lines = []
    # garis bantu horizontal: puncak mark (-6), cap (0), baseline (48)
    for y, dash in ((ty - 6 * k, "2 3"), (ty, "4 3"), (ty + 48 * k, "4 3")):
        lines.append(
            f'<line x1="56" y1="{y}" x2="620" y2="{y}" stroke="{guide}" stroke-width="0.75" '
            f'stroke-dasharray="{dash}" opacity="0.75"/>'
        )
    # garis bantu vertikal: tepi mark kiri/kanan, tepi B wordmark, tepi A, tepi titik
    xs = [0, 41.625, 65.625, 220.127, 233.27]
    for x in xs:
        X = tx + x * k
        lines.append(
            f'<line x1="{X:.2f}" y1="84" x2="{X:.2f}" y2="212" stroke="{guide}" '
            f'stroke-width="0.75" stroke-dasharray="2 3" opacity="0.65"/>'
        )
    # label baris atas
    ytop = 44
    lines.append(f'<text x="{tx + 41.625 * k - 5:.2f}" y="{ytop}" text-anchor="end" font-size="11" font-weight="600" fill="{MUTED}">monogram 1,125X</text>')
    gx1 = tx + 41.625 * k
    gx2 = tx + 65.625 * k
    lines.append(
        f'<line x1="{gx1:.2f}" y1="{ytop - 3}" x2="{gx2:.2f}" y2="{ytop - 3}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<line x1="{gx1:.2f}" y1="{ytop - 7}" x2="{gx1:.2f}" y2="{ytop + 1}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<line x1="{gx2:.2f}" y1="{ytop - 7}" x2="{gx2:.2f}" y2="{ytop + 1}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<text x="{(gx1 + gx2) / 2:.2f}" y="{ytop - 8}" text-anchor="middle" font-size="11" font-weight="600" fill="{MUTED}">0,5X</text>'
    )
    # dimensi X di kanan
    xr = 560
    lines.append(
        f'<line x1="{xr}" y1="{ty}" x2="{xr}" y2="{ty + 48 * k}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<line x1="{xr - 4}" y1="{ty}" x2="{xr + 4}" y2="{ty}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<line x1="{xr - 4}" y1="{ty + 48 * k}" x2="{xr + 4}" y2="{ty + 48 * k}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<text x="{xr + 10}" y="{ty + 48 * k / 2 + 4}" font-size="12" font-weight="600" fill="{INK}">X</text>'
        f'<text x="{xr + 10}" y="{ty + 48 * k / 2 + 18}" font-size="10" fill="{MUTED}">= 48</text>'
    )
    # dimensi 1,125X di kiri
    xl = 62
    lines.append(
        f'<line x1="{xl}" y1="{ty - 6 * k}" x2="{xl}" y2="{ty + 48 * k}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<line x1="{xl - 4}" y1="{ty - 6 * k}" x2="{xl + 4}" y2="{ty - 6 * k}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<line x1="{xl - 4}" y1="{ty + 48 * k}" x2="{xl + 4}" y2="{ty + 48 * k}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<text x="{xl - 8}" y="{ty + 40}" text-anchor="end" font-size="10" fill="{MUTED}">54</text>'
    )
    # anotasi titik akhir
    dot_cx = tx + 228.76 * k
    dot_cy = ty + 43.49 * k
    lines.append(
        f'<circle cx="{dot_cx:.1f}" cy="{dot_cy:.1f}" r="12" fill="none" stroke="{dimc}" stroke-width="0.75" stroke-dasharray="2 2"/>'
        f'<line x1="{dot_cx:.1f}" y1="{dot_cy + 12:.1f}" x2="{dot_cx:.1f}" y2="230" stroke="{dimc}" stroke-width="0.75"/>'
        f'<text x="{dot_cx - 14:.1f}" y="244" text-anchor="end" font-size="10.5" fill="{MUTED}">titik akhir: Ø 0,188X · jarak dari tepi A 0,086X</text>'
    )
    return (
        '<svg viewBox="0 0 640 260" width="100%" role="img" aria-label="Diagram proporsi lockup BELA: '
        'monogram 1,125X, jarak 0,5X, titik akhir 0,188X pada tinggi kapital X">'
        + "".join(lines)
        + pm
        + "</svg>"
    )


def diagram_monogram() -> str:
    """Konstruksi monogram B. pada grid 4 unit logo = 16px. viewBox 320x300."""
    vb, inner, _, _ = parts("bela-mark.svg")
    k = 4.0
    tx, ty = 58.0, 44.0  # B: x 58..206, y 44..236 ; titik x 238..286
    grid = []
    # grid 4 unit logo (16 px) menutupi area B + titik: x 0..56, y -4..52
    for gx in range(0, 57, 4):
        X = tx + gx * k
        grid.append(f'<line x1="{X}" y1="{ty - 16}" x2="{X}" y2="{ty + 48 * k + 16}" stroke="#E3E0DA" stroke-width="0.7"/>')
    for gy in range(-4, 53, 4):
        Y = ty + gy * k
        grid.append(f'<line x1="{tx - 16}" y1="{Y}" x2="{tx + 56 * k + 16}" y2="{Y}" stroke="#E3E0DA" stroke-width="0.7"/>')
    guide = "#8A867C"
    dimc = "#55606C"
    extra = [
        # sumbu tengah & baseline
        f'<line x1="{tx - 12}" y1="{ty + 24 * k}" x2="{tx + 43 * k}" y2="{ty + 24 * k}" stroke="{guide}" stroke-width="0.75" stroke-dasharray="3 3" opacity="0.8"/>',
        f'<line x1="{tx - 12}" y1="{ty + 48 * k}" x2="{tx + 56 * k}" y2="{ty + 48 * k}" stroke="{guide}" stroke-width="0.75" stroke-dasharray="3 3" opacity="0.8"/>',
        # dimensi 48 (tinggi B) kiri
        f'<line x1="{tx - 14}" y1="{ty}" x2="{tx - 14}" y2="{ty + 48 * k}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<line x1="{tx - 18}" y1="{ty}" x2="{tx - 10}" y2="{ty}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<line x1="{tx - 18}" y1="{ty + 48 * k}" x2="{tx - 10}" y2="{ty + 48 * k}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<text x="{tx - 24}" y="{ty + 48 * k / 2 + 4}" text-anchor="end" font-size="11" font-weight="600" fill="{INK}">48</text>',
        # dimensi 37 (lebar B) bawah
        f'<line x1="{tx}" y1="{ty + 48 * k + 18}" x2="{tx + 37 * k}" y2="{ty + 48 * k + 18}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<line x1="{tx}" y1="{ty + 48 * k + 14}" x2="{tx}" y2="{ty + 48 * k + 22}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<line x1="{tx + 37 * k}" y1="{ty + 48 * k + 14}" x2="{tx + 37 * k}" y2="{ty + 48 * k + 22}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<text x="{tx + 37 * k / 2}" y="{ty + 48 * k + 36}" text-anchor="middle" font-size="11" font-weight="600" fill="{INK}">37</text>',
        # dimensi 10 (batang) atas
        f'<line x1="{tx}" y1="{ty - 20}" x2="{tx + 10 * k}" y2="{ty - 20}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<line x1="{tx}" y1="{ty - 24}" x2="{tx}" y2="{ty - 16}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<line x1="{tx + 10 * k}" y1="{ty - 24}" x2="{tx + 10 * k}" y2="{ty - 16}" stroke="{dimc}" stroke-width="0.8"/>'
        f'<text x="{tx + 5 * k}" y="{ty - 28}" text-anchor="middle" font-size="11" font-weight="600" fill="{INK}">10</text>',
        # label titik
        f'<text x="{tx + 51 * k}" y="{ty + 48 * k + 36}" text-anchor="middle" font-size="10.5" fill="{MUTED}">titik Ø 12</text>',
        # r 7 / r 8
        f'<text x="{tx + 34 * k}" y="{ty - 2}" font-size="10.5" fill="{MUTED}">r 7</text>',
        f'<text x="{tx + 38 * k}" y="{ty + 34 * k}" font-size="10.5" fill="{MUTED}">r 8</text>',
    ]
    return (
        '<svg viewBox="0 0 320 310" width="100%" role="img" aria-label="Konstruksi monogram B pada grid 48: '
        'tinggi 48, lebar 37, batang 10, titik diameter 12">'
        + "".join(grid)
        + f'<g transform="translate({tx} {ty}) scale({k})">{inner}</g>'
        + "".join(extra)
        + "</svg>"
    )


def diagram_clearspace() -> str:
    """Clear space X/2. viewBox 760x250."""
    vb, inner, _, _ = parts("bela-logo-primary.svg")
    k = 1.5
    # ink 233.27 x 54 -> 349.9 x 81 ; X = 72 ; clear = 36
    ink_w, ink_h = 233.27 * k, 54 * k
    X = 48.0 * k
    cs = X / 2
    outer_x = 168.0
    outer_y = 48.0
    ink_x = outer_x + cs
    ink_y = outer_y + cs
    outer_w = ink_w + 2 * cs
    outer_h = ink_h + 2 * cs
    dimc = "#55606C"
    parts_svg = [
        f'<rect x="{outer_x}" y="{outer_y}" width="{outer_w:.1f}" height="{outer_h:.1f}" fill="none" stroke="{dimc}" stroke-width="1" stroke-dasharray="5 4"/>'
        f'<g transform="translate({ink_x:.1f} {ink_y + 6 * k:.1f}) scale({k})">{inner}</g>'
    ]
    # panah dimensi X/2 atas & kiri
    def hdim(x1, x2, y, label):
        return (
            f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{y}" stroke="{dimc}" stroke-width="0.8"/>'
            f'<line x1="{x1}" y1="{y - 4}" x2="{x1}" y2="{y + 4}" stroke="{dimc}" stroke-width="0.8"/>'
            f'<line x1="{x2}" y1="{y - 4}" x2="{x2}" y2="{y + 4}" stroke="{dimc}" stroke-width="0.8"/>'
            f'<text x="{(x1 + x2) / 2}" y="{y - 6}" text-anchor="middle" font-size="10.5" font-weight="600" fill="{INK}">{label}</text>'
        )

    def vdim(x, y1, y2, label):
        return (
            f'<line x1="{x}" y1="{y1}" x2="{x}" y2="{y2}" stroke="{dimc}" stroke-width="0.8"/>'
            f'<line x1="{x - 4}" y1="{y1}" x2="{x + 4}" y2="{y1}" stroke="{dimc}" stroke-width="0.8"/>'
            f'<line x1="{x - 4}" y1="{y2}" x2="{x + 4}" y2="{y2}" stroke="{dimc}" stroke-width="0.8"/>'
            f'<text x="{x - 7}" y="{(y1 + y2) / 2 + 4}" text-anchor="end" font-size="10.5" font-weight="600" fill="{INK}">{label}</text>'
        )

    parts_svg.append(hdim(outer_x + cs, outer_x + cs + 40, outer_y - 16, "X/2"))
    parts_svg.append(vdim(outer_x - 18, outer_y + cs, outer_y + cs + 30, "X/2"))
    # label kanan
    cx = outer_x + outer_w + 28
    parts_svg.append(f'<text x="{cx:.0f}" y="{outer_y + 18}" font-size="11" font-weight="600" fill="{INK}">clear space</text>')
    parts_svg.append(f'<text x="{cx:.0f}" y="{outer_y + 34}" font-size="10.5" fill="{MUTED}">= X/2 semua sisi</text>')
    parts_svg.append(f'<text x="{cx:.0f}" y="{outer_y + 56}" font-size="10.5" fill="{MUTED}">= 0,41 × tinggi</text>')
    parts_svg.append(f'<text x="{cx:.0f}" y="{outer_y + 70}" font-size="10.5" fill="{MUTED}">gambar lockup</text>')
    return (
        '<svg viewBox="0 0 760 240" width="100%" role="img" aria-label="Diagram clear space: ruang kosong minimum X/2 di semua sisi logo lockup BELA">'
        + "".join(parts_svg)
        + "</svg>"
    )


# ---------------------------------------------------------------- mini ikon UI (mock navbar, Lucide ArrowRight)
ARROW_RIGHT = (
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>'
)


def nav_mock() -> str:
    return f"""
    <div class="mock-window">
      <div class="mock-nav">
        <div class="mock-nav-inner">
          <span class="mock-brand">{inline("bela-logo-primary.svg", 26)}</span>
          <nav class="mock-links" aria-label="Contoh tautan nav">
            <span>Cara kerja</span><span>Dua gerbang</span><span>Tiga dokumen</span><span>Privasi</span>
          </nav>
          <span class="mock-cta">Buka demo live {ARROW_RIGHT}</span>
        </div>
      </div>
    </div>
    """


def nav_mock_mobile() -> str:
    return f"""
    <div class="mock-window mock-phone">
      <div class="mock-nav mock-nav-mobile">
        <div class="mock-nav-inner">
          <span class="mock-brand">{inline("bela-logo-primary.svg", 24)}</span>
          <span class="mock-cta">Buka demo live {ARROW_RIGHT}</span>
        </div>
      </div>
    </div>
    """


def footer_mock() -> str:
    return f"""
    <div class="mock-window">
      <footer class="mock-footer">
        <div class="mock-footer-grid">
          <div class="mock-footer-brand">
            {inline("bela-logo-primary.svg", 30)}
            <p class="mock-tag">Agen tanggap darurat penipuan belanja online</p>
          </div>
          <div class="mock-fcol">
            <p class="mock-fcoltitle">Produk</p>
            <ul><li>Cara kerja</li><li>Dua gerbang</li><li>Tiga dokumen</li><li>Privasi</li><li>FAQ</li></ul>
          </div>
          <div class="mock-fcol">
            <p class="mock-fcoltitle">Coba</p>
            <ul><li>Demo live</li><li>Video demo · 110 detik, tanpa suara</li><li>Proposal teknis · PDF, 6 halaman</li></ul>
          </div>
          <div class="mock-fcol">
            <p class="mock-fcoltitle">Tentang &amp; lisensi</p>
            <ul><li>Tim BELA · Tech League 2026</li><li>Kode: lisensi MIT</li><li>Ikon: Lucide (ISC)</li><li>Font: Plus Jakarta Sans (OFL)</li></ul>
          </div>
        </div>
        <p class="mock-disclaimer">Semua dokumen adalah draft untuk diperiksa sebelum lapor. BELA mempercepat dan melengkapi laporan — berkas siap kirim, Anda yang mengirim. Tidak ada janji hasil.</p>
        <p class="mock-meta">Data demo sintetis berlabel. Tidak ada data pribadi asli. Demo publik direncanakan hidup sampai 19 Jan 2027.</p>
        <p class="mock-meta">© 2026 Tim BELA.</p>
      </footer>
    </div>
    """


def teal_band_mock() -> str:
    return f"""
    <div class="teal-band">
      <div class="teal-inner">
        {inline("bela-logo-white.svg", 30)}
        <p class="teal-line">Berhenti untuk manusia<span class="tint">.</span></p>
        <p class="teal-meta">Varian putih di pita teal: #FFFFFF (8,42:1) · titik #E3F2EF (7,30:1)</p>
      </div>
    </div>
    """


def size_item(name: str, h: int, surface: bool = True) -> str:
    vb, _, vw, vh = parts(name)
    w = h * vw / vh
    return (
        f'<figure class="size-item">'
        f'{inline(name, h)}'
        f'<figcaption><strong>{h} px</strong><span>{w:.0f} × {h} px</span></figcaption>'
        f"</figure>"
    )


# ---------------------------------------------------------------- eksplorasi C inline (dari file sumber)
expc_path = os.path.join(HERE, "eksplorasi", "arah-c-tanda-tangan.svg")
with open(expc_path) as fh:
    expc_txt = fh.read()
expc_vb = re.search(r'viewBox="([^"]+)"', expc_txt).group(1)
expc_inner = re.search(r"<svg[^>]*>(.*)</svg>", expc_txt, re.S).group(1)
expc_nums = [float(v) for v in expc_vb.split()]
inline_expc = (
    f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{expc_vb}" '
    f'width="{44 * expc_nums[2] / expc_nums[3]:.2f}" height="44" aria-hidden="true" focusable="false">{expc_inner}</svg>'
)

# ---------------------------------------------------------------- rakitan halaman
size_px = (16, 24, 32, 48)

explore = f"""
<section class="sec" id="eksplorasi">
  <div class="sec-head">
    <p class="eyebrow">01 · Eksplorasi arah</p>
    <h2>Tiga arah, satu yang bertahan.</h2>
    <p class="sec-lead">Setiap arah diuji pada keterbacaan 16–48px, keunikan, hubungan dengan “Bukti jadi berkas / Meja Periksa / titik akhir teal”, dan kemampuan satu warna. Arah B dipilih karena satu-satunya yang punya bentuk sendiri yang tetap tajam di 16px.</p>
  </div>
  <div class="explore-grid">
    <article class="explore-card">
      <p class="card-kicker">Arah A</p>
      <div class="stage stage-sm">{inline("bela-wordmark.svg", 44)}</div>
      <h3>Titik Akhir</h3>
      <p class="card-text">Wordmark Plus Jakarta Sans Bold ditutup titik akhir teal yang sama dengan H1. Paling setia pada Meja Periksa, tetapi sebagai tanda diri ia hanya teks bertitik — tidak punya bentuk untuk favicon atau ruang sempit.</p>
      <ul class="card-list">
        <li>+ Langsung nyambung ke H1</li>
        <li>+ Bersih di semua ukuran</li>
        <li>− Kurang punya “gambar logo”</li>
      </ul>
    </article>
    <article class="explore-card chosen">
      <div class="card-toprow">
        <p class="card-kicker">Arah B</p>
        <span class="chip-chosen">Dipilih</span>
      </div>
      <div class="stage stage-sm">{inline("bela-mark.svg", 64)}</div>
      <h3>Monogram B. Berkas</h3>
      <p class="card-text">Huruf B disusun dari dua bidang berkas dengan sudut formulir (7/8 pada grid 48), lalu ditutup titik akhir teal di baseline. Berdiri sendiri sebagai “B.” — <em>Berkas.</em> — dan menyatu dengan wordmark sebagai <em>B. BELA.</em></p>
      <ul class="card-list">
        <li>+ Bentuk sendiri yang tetap tajam di 16px</li>
        <li>+ Satu warna: titik boleh ikut warna tinta</li>
        <li>+ Menjadi favicon dan app icon tanpa bikin ulang</li>
      </ul>
    </article>
    <article class="explore-card">
      <p class="card-kicker">Arah C</p>
      <div class="stage stage-sm">{inline_expc}</div>
      <h3>Tanda Tangan</h3>
      <p class="card-text">Wordmark kustom dengan garis paraf yang keluar dari kaki L dan berakhir di titik teal. Ekspresif di ukuran poster, tetapi di 16–20px garisnya menabrak huruf, dan bentuknya dekat dengan klise garis bawah logo.</p>
      <ul class="card-list">
        <li>+ Humanis, terasa “paraf”</li>
        <li>− Ramai di bawah 24px</li>
        <li>− Detail mati di favicon</li>
      </ul>
    </article>
  </div>
</section>
"""

konstruksi = f"""
<section class="sec" id="konstruksi">
  <div class="sec-head">
    <p class="eyebrow">02 · Konstruksi</p>
    <h2>Dua bentuk, satu titik.</h2>
    <p class="sec-lead">Semua ukuran diturunkan dari satu satuan: <strong>X = tinggi kapital wordmark = 48 unit</strong>. Huruf memakai Plus Jakarta Sans Bold (OFL) yang sudah di-outline dengan tracking −0,02em — tanpa dependensi font saat render.</p>
  </div>
  <div class="grid-12">
    <div class="panel span-7">
      <p class="panel-kicker">Proporsi lockup</p>
      {diagram_proporsi()}
      <ul class="spec-list">
        <li><strong>Monogram</strong> 1,125X (54 unit), duduk di baseline yang sama dengan wordmark.</li>
        <li><strong>Jarak monogram → wordmark</strong> 0,5X (24 unit).</li>
        <li><strong>Titik akhir</strong> Ø 0,188X (14 unit), jarak dari tepi A 0,086X (6,4 unit), dasar menempel baseline.</li>
        <li><strong>Wordmark</strong> Plus Jakarta Sans Bold, tracking −0,02em; lebar tinta 3,22X.</li>
      </ul>
    </div>
    <div class="panel span-5">
      <p class="panel-kicker">Monogram B. · grid 48</p>
      {diagram_monogram()}
      <ul class="spec-list">
        <li><strong>Batang</strong> 10 (0,208X); mangkuk atas lebar 33, bawah 37.</li>
        <li><strong>Radius luar</strong> 7 (atas) dan 8 (bawah) — sudut formulir, bukan lingkaran.</li>
        <li><strong>Counter</strong> 13×10 dan 17×10, ujung kapsul 5 — tetap terbuka di 16px.</li>
        <li><strong>Titik</strong> Ø 12 (0,25 × tinggi B), jarak 8 dari B, duduk di baseline.</li>
      </ul>
    </div>
    <div class="panel span-12">
      <div class="clear-grid">
        <div>
          <p class="panel-kicker">Clear space minimum</p>
          {diagram_clearspace()}
        </div>
        <div class="clear-copy">
          <h3>Beri napas setengah kapital.</h3>
          <p>Clear space minimum adalah <strong>X/2</strong> di semua sisi — sekitar <strong>0,41 × tinggi gambar lockup</strong>. Tidak boleh ada teks, garis, ikon, tombol, atau tepi kontainer lain yang masuk ke bidang ini.</p>
          <ul class="spec-list">
            <li>Navbar 72px dengan logo 26px menyisakan 23px atas/bawah &gt; X/2 (10,8px) — aman.</li>
            <li>Di footer, beri jarak ≥ 14px antara logo 30px dan tagline agar napas X/2 (12,4px) tetap terjaga.</li>
            <li>Untuk versi cetak, gunakan aturan yang sama kelipatan dari tinggi kapital.</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
  <div class="min-table-wrap">
    <table class="min-table">
      <caption>Ukuran minimum</caption>
      <thead><tr><th>Bentuk</th><th>Digital</th><th>Cetak</th><th>Catatan</th></tr></thead>
      <tbody>
        <tr><td>Lockup horizontal</td><td>tinggi 16px · lebar ±65px</td><td>lebar 28mm</td><td>Batas bawah; di bawah 16px counter B mulai menutup.</td></tr>
        <tr><td>Wordmark</td><td>tinggi 16px · lebar ±53px</td><td>lebar 22mm</td><td>Titik akhir selalu ikut; jangan dipotong.</td></tr>
        <tr><td>Monogram B.</td><td>tinggi 16px · lebar ±19px</td><td>tinggi 6mm</td><td>Di bawah 16px pakai ubin favicon.</td></tr>
        <tr><td>Favicon / app icon</td><td>16×16px</td><td>—</td><td>Ubin teal dengan B putih; 16px masih terbaca.</td></tr>
      </tbody>
    </table>
  </div>
</section>
"""

ukuran = f"""
<section class="sec" id="ukuran">
  <div class="sec-head">
    <p class="eyebrow">03 · Uji ukuran</p>
    <h2>16 sampai 48 piksel.</h2>
    <p class="sec-lead">Ukuran di bawah adalah tinggi berkas SVG yang dirender (bukan perkiraan). Semua diuji di Playwright Chromium pada piksel nyata; 16px adalah batas bawah lockup.</p>
  </div>
  <div class="size-block">
    <p class="block-label">Lockup horizontal · di permukaan #FFFFFF</p>
    <div class="size-row size-row-light">
      {''.join(size_item('bela-logo-primary.svg', h) for h in size_px)}
    </div>
  </div>
  <div class="size-block">
    <p class="block-label">Lockup horizontal · di kertas #F7F6F3</p>
    <div class="size-row size-row-paper">
      {''.join(size_item('bela-logo-primary.svg', h) for h in size_px)}
    </div>
  </div>
  <div class="size-two">
    <div class="size-block">
      <p class="block-label">Monogram B. · 16–48px</p>
      <div class="size-row size-row-light">
        {''.join(size_item('bela-mark.svg', h) for h in (16, 24, 32, 48))}
      </div>
    </div>
    <div class="size-block">
      <p class="block-label">Wordmark · 16–48px</p>
      <div class="size-row size-row-light">
        {''.join(size_item('bela-wordmark.svg', h) for h in (16, 24, 32, 48))}
      </div>
    </div>
  </div>
</section>
"""

varian_items = [
    ("bela-logo-primary.svg", "Primary", SURFACE, 44,
     "Navbar, footer, dokumen di kertas/putih. Tinta #1A1D21 + titik #0B5563.",
     "ink 15,65:1 (kertas) · 16,91:1 (putih) · titik 7,79:1 / 8,42:1"),
    ("bela-logo-teal.svg", "Teal", PAPER, 44,
     "Satu warna untuk stempel, kop dokumen, atau print di kertas.",
     "teal #0B5563 di kertas 7,79:1"),
    ("bela-logo-white.svg", "White · pita teal", TEAL, 44,
     "Di atas pita teal atau latar gelap. Putih #FFFFFF + titik #E3F2EF.",
     "putih di teal 8,42:1 · titik tint 7,30:1"),
    ("bela-logo-mono.svg", "Monokrom · ink", PAPER, 44,
     "Satu warna gelap untuk fax, bordir, atau cetak satu tinta.",
     "ink #1A1D21 di kertas 15,65:1"),
    ("bela-logo-mono-white.svg", "Monokrom · putih", TEAL, 44,
     "Satu warna terang saat detail titik tidak memungkinkan.",
     "putih #FFFFFF di teal 8,42:1"),
]

varian = f"""
<section class="sec" id="varian">
  <div class="sec-head">
    <p class="eyebrow">05 · Varian warna</p>
    <h2>Hanya dari token.</h2>
    <p class="sec-lead">Tidak ada warna baru: semua varian memakai <code>--ink</code>, <code>--primary</code>, <code>--surface</code>, dan <code>--primary-tint</code>. Kontras dihitung dengan rumus WCAG 2.x.</p>
  </div>
  <div class="variant-grid">
    {''.join(f'''
    <article class="variant-card">
      <div class="variant-stage" style="background:{bg}">{inline(fn, h)}</div>
      <div class="variant-body">
        <h3>{title}</h3>
        <p class="variant-desc">{desc}</p>
        <p class="variant-contrast">{contrast}</p>
        <p class="variant-file"><code>{fn}</code> · {fsize(fn)}</p>
      </div>
    </article>''' for fn, title, bg, h, desc, contrast in varian_items)}
  </div>
</section>
"""

donts = """
<section class="sec" id="jangan">
  <div class="sec-head">
    <p class="eyebrow">06 · Aturan pakai</p>
    <h2>Yang tidak boleh dilakukan.</h2>
    <p class="sec-lead">Logo BELA pendiam. Kekuatannya datang dari tidak berubah: bentuk, titik, dan warna tetap.</p>
  </div>
  <div class="dont-visual-grid">
    <div class="dont-card">
      <div class="dont-stage bad-stretch">__LOGO__</div>
      <p class="dont-title"><span class="x">×</span> Jangan regangkan</p>
      <p class="dont-desc">Selalu skala proporsional; jangan ubah rasio lockup, mark, atau titik.</p>
    </div>
    <div class="dont-card">
      <div class="dont-stage bad-rotate">__LOGO__</div>
      <p class="dont-title"><span class="x">×</span> Jangan putar atau miringkan</p>
      <p class="dont-desc">Logo selalu duduk di baseline horizontal.</p>
    </div>
    <div class="dont-card">
      <div class="dont-stage bad-shadow">__LOGO__</div>
      <p class="dont-title"><span class="x">×</span> Jangan beri bayangan atau glow</p>
      <p class="dont-desc">Bidang rata, tanpa gradien, 3D, bevel, atau tekstur.</p>
    </div>
    <div class="dont-card">
      <div class="dont-stage dont-stage-teal bad-on-teal">__LOGO__</div>
      <p class="dont-title"><span class="x">×</span> Jangan pakai varian ink di atas teal</p>
      <p class="dont-desc">Di pita teal/gelap selalu pakai varian putih.</p>
    </div>
  </div>
  <div class="dont-list">
    <div class="dont-item"><span class="x">×</span><div><h3>Jangan ketik ulang wordmark</h3><p>Selalu pakai SVG. “BELA” sudah di-outline dari Plus Jakarta Sans Bold; jangan ganti font, bobot, atau tracking.</p></div></div>
    <div class="dont-item"><span class="x">×</span><div><h3>Jangan ubah titik akhir</h3><p>Ukuran, posisi, bentuk bulat, dan warnanya tetap. Titik adalah tanda tangan — jangan pindahkan ke dalam huruf, jadikan kotak, atau hilangkan.</p></div></div>
    <div class="dont-item"><span class="x">×</span><div><h3>Jangan bingkai atau beri kartu</h3><p>Tanpa garis luar, kapsul, lencana, atau bentuk latar tambahan. Satu-satunya latar resmi adalah ubin favicon/app icon.</p></div></div>
    <div class="dont-item"><span class="x">×</span><div><h3>Jangan tambah simbol lain</h3><p>Tanpa perisai, centang, gelembung chat, timbangan, robot, globe, kunci, koper, huruf B kedua, atau ikon Lucide yang dicampur ke logo.</p></div></div>
    <div class="dont-item"><span class="x">×</span><div><h3>Jangan pakai putih di atas kertas</h3><p>Varian putih hanya untuk latar teal/gelap. Di kertas dan permukaan putih pakai primary, teal, atau mono ink.</p></div></div>
    <div class="dont-item"><span class="x">×</span><div><h3>Jangan langgar clear space</h3><p>Tidak ada teks, tombol, garis, atau ikon di dalam bidang X/2. Jangan pakai di bawah ukuran minimum.</p></div></div>
  </div>
</section>
"""

favicon = f"""
<section class="sec" id="favicon">
  <div class="sec-head">
    <p class="eyebrow">07 · Favicon &amp; app icon</p>
    <h2>B di ubin teal.</h2>
    <p class="sec-lead">Di 16px, monogram bertitik terlalu rapat. Favicon memakai versi paling tegas: ubin teal <code>#0B5563</code> bersudut 6/32 dengan B putih setinggi 18/32 — satu bentuk, kontras 8,42:1.</p>
  </div>
  <div class="fav-grid">
    <div class="panel fav-panel">
      <p class="panel-kicker">Tab browser · 16px</p>
      <div class="tabbar">
        <div class="tab tab-active">{inline("bela-favicon.svg", 16)}<span>BELA — Bukti jadi berkas.</span></div>
        <div class="tab tab-idle"><span class="tab-dot"></span><span>Tab lain</span></div>
      </div>
      <div class="fav-sizes">
        <figure class="size-item">{inline("bela-favicon.svg", 16)}<figcaption><strong>16 px</strong><span>favicon</span></figcaption></figure>
        <figure class="size-item">{inline("bela-favicon.svg", 24)}<figcaption><strong>24 px</strong><span>tab / bookmark</span></figcaption></figure>
        <figure class="size-item">{inline("bela-favicon.svg", 32)}<figcaption><strong>32 px</strong><span>shortcut</span></figcaption></figure>
        <figure class="size-item">{inline("bela-favicon.svg", 48)}<figcaption><strong>48 px</strong><span>taskbar</span></figcaption></figure>
      </div>
    </div>
    <div class="panel fav-panel">
      <p class="panel-kicker">App icon · 512px</p>
      <div class="appicon-row">
        {inline("bela-app-icon.svg", 112)}
        {inline("bela-app-icon.svg", 56)}
        {inline("bela-app-icon.svg", 32)}
      </div>
      <ul class="spec-list">
        <li>Ubin: <code>#0B5563</code>, radius 6/32 (18,75%), sudut transparan.</li>
        <li>B: <code>#FFFFFF</code>, tinggi 18/32 (56,25%), batang 3,75/32.</li>
        <li>Tanpa titik pada ubin — bentuk B sudah menjadi tanda diri di 16px.</li>
        <li><code>bela-favicon.svg</code> · {fsize('bela-favicon.svg')} · <code>bela-favicon-32.png</code> · {fsize('bela-favicon-32.png')} · <code>bela-favicon-512.png</code> · {fsize('bela-favicon-512.png')}</li>
      </ul>
    </div>
  </div>
</section>
"""

integrasi = f"""
<section class="sec" id="integrasi">
  <div class="sec-head">
    <p class="eyebrow">08 · Integrasi</p>
    <h2>Untuk Landing Engineer.</h2>
    <p class="sec-lead">Aset final sudah di <code>public/landing/brand/</code>. Ganti teks wordmark di header dan footer dengan <code>&lt;img&gt;</code> — tanpa dependensi baru, tanpa mengubah token.</p>
  </div>
  <div class="grid-12">
    <div class="span-5">
      <table class="min-table file-table">
        <caption>Berkas di public/landing/brand/</caption>
        <thead><tr><th>Berkas</th><th>Ukuran</th><th>Pakai di</th></tr></thead>
        <tbody>
          <tr><td><code>bela-logo-primary.svg</code></td><td>{fsize('bela-logo-primary.svg')}</td><td>Header (26px), footer (30px)</td></tr>
          <tr><td><code>bela-logo-white.svg</code></td><td>{fsize('bela-logo-white.svg')}</td><td>Pita teal / latar gelap (30px)</td></tr>
          <tr><td><code>bela-logo-teal.svg</code></td><td>{fsize('bela-logo-teal.svg')}</td><td>Cetak / stempel satu warna</td></tr>
          <tr><td><code>bela-logo-mono.svg</code></td><td>{fsize('bela-logo-mono.svg')}</td><td>Monokrom gelap</td></tr>
          <tr><td><code>bela-logo-mono-white.svg</code></td><td>{fsize('bela-logo-mono-white.svg')}</td><td>Monokrom terang</td></tr>
          <tr><td><code>bela-wordmark.svg</code> / <code>-white</code></td><td>{fsize('bela-wordmark.svg')} / {fsize('bela-wordmark-white.svg')}</td><td>Ruang sempit, dokumen</td></tr>
          <tr><td><code>bela-mark.svg</code> / <code>-white</code></td><td>{fsize('bela-mark.svg')} / {fsize('bela-mark-white.svg')}</td><td>Monogram / sosial</td></tr>
          <tr><td><code>bela-favicon.svg</code></td><td>{fsize('bela-favicon.svg')}</td><td>favicon 16–32px</td></tr>
          <tr><td><code>bela-favicon-32.png</code></td><td>{fsize('bela-favicon-32.png')}</td><td>favicon PNG</td></tr>
          <tr><td><code>bela-favicon-512.png</code></td><td>{fsize('bela-favicon-512.png')}</td><td>app icon / apple-touch</td></tr>
          <tr><td><code>bela-app-icon.svg</code></td><td>{fsize('bela-app-icon.svg')}</td><td>sumber vektor app icon</td></tr>
        </tbody>
      </table>
    </div>
    <div class="span-7 code-col">
      <div class="code-block">
        <p class="code-title">SiteHeader.tsx — ganti <code>.lp-brand-mark</code></p>
<pre><code>&lt;a className="lp-brand" href="#atas" aria-label="BELA — kembali ke atas"&gt;
  &lt;img
    className="lp-brand-logo"
    src="/landing/brand/bela-logo-primary.svg"
    alt="BELA"
    width={{106}} height={{26}}
    decoding="async"
  /&gt;
&lt;/a&gt;</code></pre>
      </div>
      <div class="code-block">
        <p class="code-title">SiteFooter.tsx — ganti <code>.lp-footer-mark</code></p>
<pre><code>&lt;div className="lp-footer-brand"&gt;
  &lt;img
    className="lp-footer-logo"
    src="/landing/brand/bela-logo-primary.svg"
    alt="BELA"
    width={{123}} height={{30}}
    loading="lazy"
    decoding="async"
  /&gt;
  &lt;p className="lp-footer-tag"&gt;Agen tanggap darurat penipuan belanja online&lt;/p&gt;
&lt;/div&gt;</code></pre>
      </div>
      <div class="code-block">
        <p class="code-title">landing.css — tambahan</p>
<pre><code>.lp-brand-logo {{ display: block; height: 24px; width: auto; }}
@media (min-width: 768px) {{ .lp-brand-logo {{ height: 26px; }} }}
.lp-footer-logo {{ display: block; height: 30px; width: auto; margin-bottom: 14px; }}
.lp-footer-brand .lp-footer-mark {{ display: none; }}</code></pre>
      </div>
      <div class="code-block">
        <p class="code-title">Metadata favicon (layout / page landing)</p>
<pre><code>icons: {{
  icon: [
    {{ url: "/landing/brand/bela-favicon.svg", type: "image/svg+xml" }},
    {{ url: "/landing/brand/bela-favicon-32.png", sizes: "32x32", type: "image/png" }},
  ],
  apple: "/landing/brand/bela-favicon-512.png",
}}</code></pre>
      </div>
      <ul class="spec-list code-notes">
        <li>Pertahankan <code>aria-label="BELA — kembali ke atas"</code> pada tautan header; <code>alt="BELA"</code> tidak diulang oleh pembaca layar untuk tautan berlabel.</li>
        <li><code>width</code>/<code>height</code> mencegah CLS; CSS <code>height</code> + <code>width:auto</code> menjaga rasio 4,09:1 (lockup).</li>
        <li>Di pita teal <em>Berhenti untuk manusia.</em> pakai <code>bela-logo-white.svg</code> (bukan primary).</li>
        <li>Jangan ubah file di <code>public/landing/brand/</code> atau membuat ulang wordmark dengan teks CSS.</li>
      </ul>
    </div>
  </div>
</section>
"""

# ---------------------------------------------------------------- CSS
CSS = """
:root{
  --bg:#F7F6F3; --surface:#FFFFFF; --ink:#1A1D21; --ink-2:#3F4650; --muted:#55606C;
  --line:#E3E0DA; --line-strong:#8A867C; --primary:#0B5563; --primary-hover:#094450;
  --primary-tint:#E3F2EF; --danger:#B42318; --danger-tint:#FDECEA;
}
@font-face{font-family:'Plus Jakarta Sans';src:url('../poster/fonts/PlusJakartaSans-Regular.ttf') format('truetype');font-weight:400;font-style:normal;font-display:block}
@font-face{font-family:'Plus Jakarta Sans';src:url('../poster/fonts/PlusJakartaSans-Medium.ttf') format('truetype');font-weight:500;font-style:normal;font-display:block}
@font-face{font-family:'Plus Jakarta Sans';src:url('../poster/fonts/PlusJakartaSans-SemiBold.ttf') format('truetype');font-weight:600;font-style:normal;font-display:block}
@font-face{font-family:'Plus Jakarta Sans';src:url('../poster/fonts/PlusJakartaSans-Bold.ttf') format('truetype');font-weight:700;font-style:normal;font-display:block}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--ink);font-family:'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif;font-size:16px;line-height:26px;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.88em;background:#ECEAE4;color:var(--ink);padding:1px 5px;border-radius:4px;overflow-wrap:anywhere}
.sheet{max-width:1200px;margin:0 auto;padding:0 48px}
.topbar{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:20px 0;border-bottom:1px solid var(--line);font-size:12px;line-height:18px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--primary)}
.topbar .meta{color:var(--muted);letter-spacing:.06em}
.hero{padding:72px 0 64px}
.hero-grid{display:grid;grid-template-columns:minmax(0,7fr) minmax(0,5fr);gap:48px;align-items:end}
.eyebrow{margin:0 0 14px;color:var(--primary);font-size:12px;line-height:18px;font-weight:600;letter-spacing:.08em;text-transform:uppercase}
h1{margin:0;font-size:clamp(44px,6.2vw,80px);line-height:.98;font-weight:700;letter-spacing:-.03em;color:var(--ink)}
h1 .dot{color:var(--primary)}
.hero-lead{margin:24px 0 0;max-width:54ch;font-size:20px;line-height:32px;color:var(--ink-2)}
.hero-meta{margin:28px 0 0;display:flex;flex-wrap:wrap;gap:8px 24px;font-size:13px;line-height:20px;color:var(--muted)}
.hero-side{border-left:1px solid var(--line);padding-left:28px}
.hero-side p{margin:0 0 12px;font-size:14px;line-height:22px;color:var(--muted)}
.hero-side p:last-child{margin-bottom:0}
.hero-side strong{display:block;color:var(--ink);font-size:15px;font-weight:600}
.hero-card{margin-top:44px;background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:64px 40px 36px;display:flex;flex-direction:column;align-items:center;gap:44px}
.hero-card figcaption{width:100%;display:flex;justify-content:space-between;gap:16px;padding-top:20px;border-top:1px solid var(--line);font-size:13px;line-height:20px;color:var(--muted)}
.hero-card figcaption strong{color:var(--ink);font-weight:600}
.sec{padding:88px 0;border-top:1px solid var(--line)}
.sec-head{max-width:760px;margin-bottom:44px}
h2{margin:0;font-size:clamp(32px,3.6vw,48px);line-height:1.05;font-weight:700;letter-spacing:-.025em;color:var(--ink)}
.sec-lead{margin:16px 0 0;font-size:18px;line-height:30px;color:var(--ink-2);max-width:64ch}
h3{margin:0;font-size:20px;line-height:28px;font-weight:600;letter-spacing:-.01em;color:var(--ink)}
.explore-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}
.explore-card{position:relative;display:flex;flex-direction:column;background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:24px}
.explore-card.chosen{border-color:var(--primary);box-shadow:inset 0 3px 0 0 var(--primary)}
.card-toprow{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:14px}
.card-kicker{margin:0 0 14px;font-size:12px;line-height:18px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.card-toprow .card-kicker{margin:0}
.chip-chosen{display:inline-flex;align-items:center;height:22px;padding:0 8px;border-radius:4px;background:var(--primary);color:var(--surface);font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase}
.stage{display:flex;align-items:center;justify-content:center;background:var(--bg);border-radius:8px;margin-bottom:20px}
.stage-sm{height:124px;padding:16px}
.explore-card h3{margin-bottom:8px}
.card-text{margin:0 0 16px;font-size:15px;line-height:24px;color:var(--ink-2)}
.card-list{margin:auto 0 0;padding:14px 0 0;border-top:1px solid var(--line);list-style:none;font-size:13px;line-height:22px;color:var(--muted)}
.grid-12{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:24px}
.span-7{grid-column:span 7}.span-5{grid-column:span 5}.span-12{grid-column:span 12}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:24px}
.panel-kicker{margin:0 0 16px;font-size:12px;line-height:18px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.panel svg{display:block;max-width:100%;height:auto}
.spec-list{margin:16px 0 0;padding:0;list-style:none;font-size:14px;line-height:24px;color:var(--ink-2)}
.spec-list li{position:relative;padding-left:14px;margin-bottom:6px}
.spec-list li::before{content:"";position:absolute;left:0;top:10px;width:5px;height:5px;border-radius:50%;background:var(--primary)}
.spec-list li:last-child{margin-bottom:0}
.spec-list strong{color:var(--ink);font-weight:600}
.clear-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:40px;align-items:center}
.clear-copy h3{margin-bottom:10px}
.clear-copy p{margin:0 0 6px;font-size:15px;line-height:25px;color:var(--ink-2)}
.min-table-wrap{margin-top:24px;overflow-x:auto}
.min-table{width:100%;border-collapse:collapse;background:var(--surface);border:1px solid var(--line);border-radius:8px;font-size:14px;line-height:22px}
.min-table caption{text-align:left;padding:0 0 10px;font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.min-table th{text-align:left;padding:12px 16px;border-bottom:1px solid var(--line);font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);background:var(--bg)}
.min-table td{padding:12px 16px;border-bottom:1px solid var(--line);color:var(--ink-2);vertical-align:top}
.min-table tr:last-child td{border-bottom:0}
.min-table td:first-child{color:var(--ink);font-weight:600}
.size-block{margin-bottom:24px}
.block-label{margin:0 0 10px;font-size:12px;line-height:18px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.size-row{display:flex;align-items:center;gap:48px;flex-wrap:wrap;min-height:104px;padding:24px 32px;border:1px solid var(--line);border-radius:8px}
.size-row-light{background:var(--surface)}
.size-row-paper{background:var(--bg)}
.size-item{margin:0;display:flex;flex-direction:column;align-items:flex-start;gap:12px}
.size-item figcaption{display:flex;flex-direction:column;font-size:12px;line-height:17px;color:var(--muted)}
.size-item figcaption strong{font-weight:600;color:var(--ink)}
.size-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
.size-two .size-row{gap:32px;padding:24px 28px}
.variant-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}
.variant-card{background:var(--surface);border:1px solid var(--line);border-radius:8px;overflow:hidden;display:flex;flex-direction:column}
.variant-stage{display:flex;align-items:center;justify-content:center;min-height:128px;padding:24px;border-bottom:1px solid var(--line)}
.variant-body{padding:20px 22px 22px;display:flex;flex-direction:column;gap:6px}
.variant-desc{margin:0;font-size:14px;line-height:23px;color:var(--ink-2)}
.variant-contrast{margin:0;font-size:13px;line-height:20px;color:var(--primary);font-weight:500}
.variant-file{margin:4px 0 0;font-size:12px;line-height:18px;color:var(--muted)}
.dont-visual-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px;margin-bottom:32px}
.dont-card{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:16px}
.dont-stage{position:relative;height:96px;display:flex;align-items:center;justify-content:center;background:var(--bg);border-radius:6px;margin-bottom:14px;overflow:hidden}
.dont-stage::after{content:"×";position:absolute;right:8px;top:6px;width:22px;height:22px;border-radius:50%;background:var(--danger);color:#fff;font-size:15px;line-height:22px;text-align:center;font-weight:600}
.dont-stage-teal{background:var(--primary)}
.dont-stage-teal::after{background:var(--surface);color:var(--danger)}
.bad-stretch svg{transform:scaleX(1.32)}
.bad-rotate svg{transform:rotate(-9deg)}
.bad-shadow svg{filter:drop-shadow(0 4px 3px rgba(26,29,33,.45))}
.bad-on-teal{background:var(--primary)}
.dont-title{margin:0 0 4px;font-size:15px;line-height:22px;font-weight:600;color:var(--ink);display:flex;gap:8px;align-items:baseline}
.dont-desc{margin:0;font-size:13px;line-height:21px;color:var(--muted)}
.x{color:var(--danger);font-weight:700}
.dont-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 40px}
.dont-item{display:flex;gap:12px;align-items:flex-start;padding:16px 0;border-top:1px solid var(--line)}
.dont-item .x{font-size:18px;line-height:24px;flex:none}
.dont-item h3{font-size:16px;line-height:24px;margin-bottom:2px}
.dont-item p{margin:0;font-size:14px;line-height:23px;color:var(--ink-2)}
.fav-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:24px}
.tabbar{display:flex;align-items:flex-end;gap:4px;background:#ECEAE4;border-radius:8px 8px 0 0;padding:10px 10px 0;margin-bottom:20px}
.tab{display:flex;align-items:center;gap:8px;min-width:0;height:38px;padding:0 14px;border-radius:7px 7px 0 0;font-size:13px;line-height:18px;color:var(--ink-2);max-width:260px}
.tab span:last-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.tab-active{background:var(--surface);font-weight:500;color:var(--ink);box-shadow:0 -1px 0 var(--line),1px 0 0 var(--line),-1px 0 0 var(--line)}
.tab-idle{color:var(--muted)}
.tab-dot{width:16px;height:16px;border-radius:4px;background:#D7D4CC;flex:none}
.fav-sizes{display:flex;gap:32px;align-items:flex-end;flex-wrap:wrap;border:1px solid var(--line);border-radius:8px;padding:20px 24px;background:var(--bg)}
.appicon-row{display:flex;align-items:flex-end;gap:24px;margin-bottom:8px;padding:16px 0}
.file-table{margin-top:0}
.file-table td code{white-space:normal;overflow-wrap:anywhere}
.code-col{display:flex;flex-direction:column;gap:16px}
.code-block{background:var(--surface);border:1px solid var(--line);border-radius:8px;padding:16px 18px}
.code-title{margin:0 0 10px;font-size:12px;line-height:18px;font-weight:600;letter-spacing:.04em;color:var(--muted)}
.code-block pre{margin:0;overflow-x:auto;font-size:12.5px;line-height:20px;color:var(--ink)}
.code-block pre code{background:none;padding:0;font-size:12.5px;line-height:20px;white-space:pre}
.code-notes{margin-top:4px}
.mock-window{border:1px solid var(--line);border-radius:8px;overflow:hidden;background:var(--surface)}
.mock-nav{background:var(--surface);border-bottom:1px solid var(--line)}
.mock-nav-inner{display:flex;align-items:center;justify-content:space-between;gap:24px;min-height:72px;padding:0 40px}
.mock-brand{display:inline-flex;align-items:center}
.mock-links{display:flex;align-items:center;gap:32px;margin-left:auto;font-size:14px;line-height:22px;font-weight:500;color:var(--ink-2)}
.mock-cta{display:inline-flex;align-items:center;gap:6px;height:40px;padding:0 16px;border-radius:8px;background:var(--primary);color:var(--surface);font-size:14px;font-weight:600;white-space:nowrap}
.mock-phone{width:390px;max-width:100%}
.mock-nav-mobile .mock-nav-inner{min-height:64px;padding:0 20px;gap:12px}
.mock-nav-mobile .mock-cta{height:40px;padding:0 12px;font-size:13px}
.mock-footer{background:var(--bg);padding:44px 40px 36px}
.mock-footer-grid{display:grid;grid-template-columns:minmax(0,1.5fr) repeat(3,minmax(0,1fr));gap:32px;padding-bottom:24px}
.mock-footer-brand{display:flex;flex-direction:column;align-items:flex-start}
.mock-tag{margin:14px 0 0;max-width:26ch;font-size:14px;line-height:22px;color:var(--muted)}
.mock-fcoltitle{margin:0 0 6px;font-size:14px;line-height:22px;font-weight:600;color:var(--ink)}
.mock-fcol ul{margin:0;padding:0;list-style:none;font-size:14px;line-height:22px;color:var(--ink-2)}
.mock-disclaimer{margin:20px 0 10px;padding-top:20px;border-top:1px solid var(--line);font-size:15px;line-height:25px;font-weight:600;color:var(--ink-2);max-width:84ch}
.mock-meta{margin:0 0 2px;font-size:13px;line-height:21px;color:var(--muted)}
.teal-band{background:var(--primary);border-radius:8px;padding:56px 48px;display:flex}
.teal-inner{width:100%;display:flex;flex-direction:column;align-items:flex-start;gap:20px}
.teal-line{margin:0;font-size:clamp(32px,4.4vw,56px);line-height:1.04;font-weight:700;letter-spacing:-.025em;color:var(--surface)}
.teal-line .tint{color:var(--primary-tint)}
.teal-meta{margin:0;font-size:13px;line-height:20px;color:var(--primary-tint)}
.page-mocks{display:flex;flex-direction:column;gap:20px}
.mock-caption{margin:8px 0 0;font-size:12px;line-height:18px;letter-spacing:.04em;color:var(--muted)}
.mocks-two{display:grid;grid-template-columns:390px minmax(0,1fr);gap:24px;align-items:start}
.footer-sec .mock-footer{padding:44px 48px 36px}
.sheet-footer{margin-top:24px;padding:28px 0 48px;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:24px;flex-wrap:wrap;font-size:13px;line-height:20px;color:var(--muted)}
.sheet-footer strong{color:var(--ink);font-weight:600}
@media (max-width:1100px){
  .explore-grid{grid-template-columns:1fr}
  .dont-visual-grid{grid-template-columns:repeat(2,1fr)}
  .variant-grid{grid-template-columns:repeat(2,1fr)}
  .mocks-two{grid-template-columns:1fr}
  .mock-phone{width:100%}
}
@media (max-width:860px){
  .sheet{padding:0 24px}
  .hero-grid,.clear-grid,.fav-grid,.size-two{grid-template-columns:1fr}
  .hero-side{border-left:0;padding-left:0;border-top:1px solid var(--line);padding-top:20px}
  .span-7,.span-5,.span-12{grid-column:1/-1}
  .dont-list{grid-template-columns:1fr}
  .mock-links{display:none}
  .mock-footer-grid{grid-template-columns:1fr 1fr}
  .size-row{gap:28px;padding:20px}
}
"""

page = f"""<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>BELA — Brand Sheet Logo · Meja Periksa</title>
<style>{CSS}</style>
</head>
<body>
<div class="sheet">
  <div class="topbar">
    <span>BELA · Identitas Logo</span>
    <span class="meta">Meja Periksa · v1.0 · 20 Des 2026</span>
  </div>

  <header class="hero" id="atas">
    <div class="hero-grid">
      <div>
        <p class="eyebrow">Arah kreatif Meja Periksa · dokumen identitas</p>
        <h1>Bukti jadi berkas<span class="dot">.</span></h1>
        <p class="hero-lead">Logo BELA tumbuh dari kalimat yang sama dengan H1: bukti menjadi berkas, lalu ditutup satu titik akhir. Monogram B disusun dari lembar berkas; titik akhir teal menjadi tanda tangannya.</p>
      </div>
      <div class="hero-side">
        <p><strong>Prinsip</strong>Evolusi Meja Periksa, bukan tempelan. Kertas, tinta, garis rambut, satu aksen teal.</p>
        <p><strong>Rumus</strong>Monogram B. (1,125X) + wordmark BELA. (Plus Jakarta Sans Bold) + titik akhir teal.</p>
        <p><strong>Berkas</strong>brand/LOGO-CONCEPT.md · brand/source/ · public/landing/brand/</p>
      </div>
    </div>
    <figure class="hero-card">
      {inline("bela-logo-primary.svg", 88, deco=False, label="Logo BELA: monogram B dan wordmark BELA dengan titik akhir teal")}
      <figcaption>
        <span><strong>Lockup utama</strong> · bela-logo-primary.svg · {fsize('bela-logo-primary.svg')}</span>
        <span>Tinta #1A1D21 · titik #0B5563 · vektor, tanpa font eksternal</span>
      </figcaption>
    </figure>
  </header>

  {explore}
  {konstruksi}
  {ukuran}

  <section class="sec" id="halaman">
    <div class="sec-head">
      <p class="eyebrow">04 · Di halaman</p>
      <h2>Navbar, footer, dan pita teal.</h2>
      <p class="sec-lead">Lockup utama di header (26px desktop / 24px ponsel) dan footer (30px). Di pita teal <em>Berhenti untuk manusia.</em>, varian putih dengan titik <code>--primary-tint</code> mengikuti aturan H1.</p>
    </div>
    <div class="page-mocks">
      <div>
        {nav_mock()}
        <p class="mock-caption">Navbar desktop · 1440 · permukaan #FFFFFF · logo 26px · garis bawah 1px #E3E0DA</p>
      </div>
      <div class="mocks-two">
        <div>
          {nav_mock_mobile()}
          <p class="mock-caption">Navbar ponsel · 390 · logo 24px · hanya wordmark + CTA</p>
        </div>
        <div class="teal-band">
          <div class="teal-inner">
            {inline("bela-logo-white.svg", 30)}
            <p class="teal-line">Berhenti untuk manusia<span class="tint">.</span></p>
            <p class="teal-meta">bela-logo-white.svg · putih #FFFFFF (8,42:1) · titik #E3F2EF (7,30:1)</p>
          </div>
        </div>
      </div>
      <div class="footer-sec">
        {footer_mock()}
        <p class="mock-caption">Footer · kertas #F7F6F3 · logo 30px + tagline · jarak 14px (≥ X/2) · tiga kolom tautan</p>
      </div>
    </div>
  </section>

  {varian}
  {donts.replace('__LOGO__', inline('bela-logo-primary.svg', 30))}
  {favicon}
  {integrasi}

  <footer class="sheet-footer">
    <span><strong>BELA — Identitas Logo v1.0</strong> · 20 Des 2026 · BELA Brand Designer</span>
    <span>Dokumen lengkap: brand/LOGO-CONCEPT.md · Sumber: brand/source/ · Token: docs/DESIGN.md §1</span>
  </footer>
</div>
</body>
</html>
"""

out = os.path.join(BRAND, "brand-sheet.html")
with open(out, "w") as f:
    f.write(page)
print("written", out, f"{os.path.getsize(out) / 1024:.1f} KB")
