"""Parser deterministik BELA — nominal, nomor rekening, tanggal/waktu, dan field pendukung.

Prinsip:
- Tidak ada nilai yang diarang tanpa teks bukti (`raw` selalu kutipan baris).
- Setiap kandidat membawa `confidence`, `evidence_id`, dan asal baris.
- Kandidat ambigu tidak dipaksa menjadi nilai; dikembalikan sebagai `ambiguous`.
- Modul ini murni Python stdlib, tanpa panggilan jaringan/LLM.
"""

from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Any

# ---------------------------------------------------------------------------
# Bank & e-wallet yang dikenali (kata kunci tampilan bukti, bukan validasi bank)
# ---------------------------------------------------------------------------

BANKS: list[tuple[str, re.Pattern[str]]] = [
    ("BCA", re.compile(r"\bBCA\b", re.I)),
    ("BRI", re.compile(r"\bBRI\b", re.I)),
    ("BNI", re.compile(r"\bBNI\b", re.I)),
    ("Mandiri", re.compile(r"\bMandiri\b", re.I)),
    ("BSI", re.compile(r"\bBSI\b", re.I)),
    ("BTN", re.compile(r"\bBTN\b", re.I)),
    ("CIMB", re.compile(r"\bCIMB(?:\s+Niaga)?\b", re.I)),
    ("Permata", re.compile(r"\bPermata(?:Bank)?\b", re.I)),
    ("Danamon", re.compile(r"\bDanamon\b", re.I)),
    ("OCBC", re.compile(r"\bOCBC\b", re.I)),
    ("UOB", re.compile(r"\bUOB\b", re.I)),
    ("Maybank", re.compile(r"\bMaybank\b", re.I)),
    ("Panin", re.compile(r"\bPanin\b", re.I)),
    ("BTPN", re.compile(r"\bBTPN\b", re.I)),
    ("SeaBank", re.compile(r"\bSeaBank\b", re.I)),
    ("Bank Jago", re.compile(r"\bBank\s+Jago\b|\bJago\b", re.I)),
    ("Jenius", re.compile(r"\bJenius\b", re.I)),
    ("Muamalat", re.compile(r"\bMuamalat\b", re.I)),
    ("Bukopin", re.compile(r"\bBukopin\b", re.I)),
]

EWALLETS: list[tuple[str, re.Pattern[str]]] = [
    ("DANA", re.compile(r"\bDANA\b", re.I)),
    ("OVO", re.compile(r"\bOVO\b", re.I)),
    ("GoPay", re.compile(r"\bGoPay\b", re.I)),
    ("ShopeePay", re.compile(r"\bShopeePay\b", re.I)),
    ("LinkAja", re.compile(r"\bLinkAja\b", re.I)),
]

MONTHS: dict[str, int] = {
    "jan": 1, "januari": 1, "january": 1,
    "feb": 2, "februari": 2, "february": 2,
    "mar": 3, "maret": 3, "march": 3,
    "apr": 4, "april": 4,
    "mei": 5, "may": 5,
    "jun": 6, "juni": 6, "june": 6,
    "jul": 7, "juli": 7, "july": 7,
    "agu": 8, "agt": 8, "agus": 8, "agustus": 8, "aug": 8, "august": 8,
    "sep": 9, "sept": 9, "september": 9,
    "okt": 10, "oktober": 10, "oct": 10, "october": 10,
    "nov": 11, "nop": 11, "november": 11,
    "des": 12, "desember": 12, "dec": 12, "december": 12,
}

# ---------------------------------------------------------------------------
# Utilitas
# ---------------------------------------------------------------------------


def _norm(line: str) -> str:
    return re.sub(r"\s+", " ", line.replace("\u00a0", " ")).strip()


def _cap(conf: float, via_fallback: bool) -> float:
    """Fallback deterministik tidak boleh lebih yakin dari 0,70."""
    return round(min(conf, 0.70), 2) if via_fallback else round(min(conf, 0.98), 2)


def _cand(
    value: Any,
    raw: str,
    confidence: float,
    evidence_id: str,
    sumber: str,
    via_fallback: bool,
    **extra: Any,
) -> dict[str, Any]:
    out = {
        "value": value,
        "raw": raw,
        "confidence": _cap(confidence, via_fallback),
        "evidence_id": evidence_id,
        "sumber": sumber,
        "via_fallback": via_fallback,
    }
    out.update(extra)
    return out


# ---------------------------------------------------------------------------
# Nominal
# ---------------------------------------------------------------------------

_CURRENCY_RE = re.compile(r"(?:Rp\.?\s*|IDR\s*)(\d[\d.,]*)", re.I)
_SUFFIX_RE = re.compile(r"\b(\d+(?:[.,]\d+)?)\s*(rb|ribu|jt|juta|k)\b", re.I)
_BARE_THOUSANDS_RE = re.compile(r"(?<![\d.,])(\d{1,3}(?:\.\d{3})+)(?![\d.,])")

_EXCLUDE_CTX = re.compile(r"\b(saldo|sisa|biaya\s+admin|biaya|admin|fee|kembalian|limit|diskon)\b", re.I)
_TRANSFER_CTX = re.compile(
    r"\b(transfer|kirim|bayar|dibayar|tf|nominal|jumlah|mentransfer|total)\b", re.I
)
_PRICE_CTX = re.compile(r"\b(harga|aja|saja|nego|ongkos|satuan|/pcs|per\s*pcs)\b", re.I)


def _parse_amount_token(num: str, suffix: str | None) -> dict[str, Any]:
    """Ubah token angka Indonesia menjadi integer rupiah, atau tandai ambigu."""
    num = num.strip().rstrip(".,-")
    if not num:
        return {"ok": False, "ambiguous": True, "reason": "token kosong"}

    if suffix:
        s = suffix.lower()
        if "." in num and "," in num:
            # 1.500,5jt — format Indonesia: titik ribuan, koma desimal
            if not re.fullmatch(r"\d{1,3}(?:\.\d{3})+,\d+", num):
                return {"ok": False, "ambiguous": True, "reason": f"angka tidak dikenali: {num}{s}"}
            val = float(num.replace(".", "").replace(",", "."))
        elif "," in num:
            val = float(num.replace(",", "."))
        elif "." in num:
            # "1.5jt" non-standar Indonesia; tolak daripada menebak 15jt vs 1,5jt
            return {"ok": False, "ambiguous": True, "reason": f"pemisah desimal tidak lazim: {num}{s}"}
        else:
            val = float(num)
        if s in ("jt", "juta"):
            value, conf = val * 1_000_000, 0.80
        elif s in ("rb", "ribu"):
            value, conf = val * 1_000, 0.85
        else:  # "k"
            value, conf = val * 1_000, 0.70
        if abs(value - round(value)) > 1e-6:
            return {"ok": False, "ambiguous": True, "reason": "nominal pecahan rupiah tidak didukung"}
        return {"ok": True, "value": int(round(value)), "confidence": conf, "note": f"sufiks {s}"}

    # tanpa sufiks
    if "." in num and "," in num:
        if not re.fullmatch(r"\d{1,3}(?:\.\d{3})+,\d+", num):
            return {"ok": False, "ambiguous": True, "reason": f"pemisah ambigu: {num}"}
        value = float(num.replace(".", "").replace(",", "."))
        return {"ok": True, "value": int(round(value)), "confidence": 0.92, "note": "format Indonesia"}
    if "." in num:
        if re.fullmatch(r"\d{1,3}(?:\.\d{3})+", num):
            return {"ok": True, "value": int(num.replace(".", "")), "confidence": 0.95, "note": "titik ribuan"}
        return {"ok": False, "ambiguous": True, "reason": f"titik tidak membentuk ribuan: {num}"}
    if "," in num:
        return {"ok": False, "ambiguous": True, "reason": f"koma tanpa sufiks ambigu: {num}"}
    if re.fullmatch(r"\d+", num):
        return {"ok": True, "value": int(num), "confidence": 0.75, "note": "digit polos"}
    return {"ok": False, "ambiguous": True, "reason": f"tidak dikenali: {num}"}


def parse_nominals(lines: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Kembalikan (kandidat_valid, kandidat_ambigu) dari baris bukti."""
    valid: list[dict[str, Any]] = []
    ambiguous: list[dict[str, Any]] = []

    for ln in lines:
        text = _norm(ln["text"])
        low = text.lower()
        excluded = bool(_EXCLUDE_CTX.search(low)) and not bool(_TRANSFER_CTX.search(low))
        if excluded:
            continue
        if _PRICE_CTX.search(low) and not _TRANSFER_CTX.search(low):
            ctx = "penawaran"
        elif _TRANSFER_CTX.search(low):
            ctx = "transaksi"
        else:
            ctx = "umum"

        spans: list[tuple[int, int]] = []
        found: list[tuple[str, str | None, str]] = []  # (num, suffix, raw)

        for m in _CURRENCY_RE.finditer(text):
            found.append((m.group(1), None, m.group(0)))
            spans.append(m.span())
        for m in _SUFFIX_RE.finditer(text):
            overlap = any(not (m.end() <= a or m.start() >= b) for a, b in spans)
            if overlap:
                continue
            # jangan tangkap "2k" di dalam rekening/angka lebih panjang
            found.append((m.group(1), m.group(2), m.group(0)))
            spans.append(m.span())
        for m in _BARE_THOUSANDS_RE.finditer(text):
            overlap = any(not (m.end() <= a or m.start() >= b) for a, b in spans)
            if overlap:
                continue
            if ctx in ("transaksi", "penawaran"):
                found.append((m.group(1), None, m.group(0)))
                spans.append(m.span())

        for num, suffix, raw in found:
            parsed = _parse_amount_token(num, suffix)
            if parsed.get("ok"):
                conf = parsed["confidence"]
                if ctx == "transaksi":
                    conf += 0.03
                elif ctx == "penawaran":
                    conf = min(conf, 0.55)
                cand = _cand(
                    parsed["value"],
                    raw.strip(),
                    conf,
                    ln["evidence_id"],
                    ln["sumber"],
                    ln.get("via_fallback", False),
                    context=ctx,
                    line=text,
                    note=parsed.get("note", ""),
                )
                if ctx == "penawaran":
                    cand["warning"] = "nominal berasal dari konteks harga/penawaran, bukan bukti transfer"
                valid.append(cand)
            else:
                ambiguous.append(
                    {
                        "raw": raw.strip(),
                        "reason": parsed.get("reason", "ambigu"),
                        "evidence_id": ln["evidence_id"],
                        "sumber": ln["sumber"],
                        "line": text,
                    }
                )
    return valid, ambiguous


# ---------------------------------------------------------------------------
# Nomor rekening & bank
# ---------------------------------------------------------------------------

_ACCOUNT_TOKEN_RE = re.compile(r"(?<![\w+])(\+?62[\d\s-]{7,17}\d|\d[\d .\-]{5,25}\d)")
_HOLDER_RE = re.compile(
    r"(?i:(?<![A-Za-z])a\.\s*n\.?|(?<![A-Za-z])a/n\.?|(?<![A-Za-z])an\.|(?<![A-Za-z])a\.n\.?|atas\s+nama)"
    r"\s*[:.]?\s*"
    r"([A-Z][A-Za-z.'\-]*(?:\s+[A-Z][A-Za-z.'\-]*){0,4}"
    r"|[A-Za-z][A-Za-z.'\-]*(?:\s+[A-Za-z][A-Za-z.'\-]*){0,4})"
)
_HOLDER_STOP = {
    "ya", "kak", "kakak", "segera", "ditunggu", "tolong", "terima", "kasih",
    "dan", "dengan", "sebelum", "paling", "lambat", "sudah", "udah", "buat",
    "untuk", "via", "di", "ke", "dari", "halaman", "ini",
}
_THOUSANDS_ONLY = re.compile(r"^\d{1,3}(?:\.\d{3})+$")
_ROLE_SELF = re.compile(r"\b(dari|rek(?:ening)?\s+saya|sumber|pengirim|akun\s+saya)\b", re.I)
_ROLE_TARGET = re.compile(r"\b(ke|tujuan|penerima|kirim\s+ke|transfer\s+ke|bank\s+tujuan)\b", re.I)
_REF_CTX = re.compile(r"\b(no\.?\s*ref|referensi|no\.?\s*transaksi|id\.?\s*transaksi|order\s*id|invoice)\b", re.I)


def _find_bank(text: str) -> tuple[str | None, str]:
    for name, rx in BANKS:
        if rx.search(text):
            return name, "bank"
    for name, rx in EWALLETS:
        if rx.search(text):
            return name, "ewallet"
    return None, ""


def _clean_holder(raw: str) -> str:
    words = re.sub(r"\s+", " ", raw).strip(" .,:;-").split(" ")
    while len(words) > 1 and words[-1].lower() in _HOLDER_STOP:
        words.pop()
    return " ".join(words).strip(" .,:;-")


def parse_accounts(
    lines: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[str]]:
    """Kembalikan (kandidat_rekening, kandidat_bank, peringatan)."""
    accounts: list[dict[str, Any]] = []
    banks: list[dict[str, Any]] = []
    warnings: list[str] = []
    seen_bank_ev: set[tuple[str, str]] = set()

    for ln in lines:
        text = _norm(ln["text"])
        low = text.lower()
        ev = ln["evidence_id"]
        sumber = ln["sumber"]
        via_fb = ln.get("via_fallback", False)

        bank_name, bank_kind = _find_bank(text)
        if bank_name and not _REF_CTX.search(low):
            # hanya ambil sinyal bank bila konteksnya transaksi/rekening
            if re.search(r"\b(bank|rek(?:ening)?|transfer|kirim|tujuan|ke)\b", low):
                key = (bank_name, ev)
                if key not in seen_bank_ev:
                    seen_bank_ev.add(key)
                    conf = 0.90 if re.search(r"\b(bank\s+tujuan|transfer\s+ke|ke\s+" + re.escape(bank_name) + r"|rek(?:ening)?)\b", low) else 0.80
                    banks.append(
                        _cand(bank_name, bank_name, conf, ev, sumber, via_fb, kind=bank_kind, line=text)
                    )

        for m in _ACCOUNT_TOKEN_RE.finditer(text):
            token = m.group(1).strip()
            before = text[: m.start()].lower()
            after = text[m.end():].lower()
            # lewati nominal berprefiks mata uang
            if re.search(r"(rp\.?|idr)\s*$", before):
                continue
            if re.match(r"^\s*(rb|ribu|jt|juta|k)\b", after):
                continue
            digits = re.sub(r"\D", "", token)
            if not (8 <= len(digits) <= 16):
                continue
            if _THOUSANDS_ONLY.match(token):
                continue
            if len(set(digits)) == 1:
                warnings.append(f"{ev}: deret angka '{token}' tampak placeholder, diabaikan")
                continue
            if _REF_CTX.search(low) and not re.search(r"\b(rek(?:ening)?|a\.?n\.?|bank)\b", low):
                continue

            is_phone = token.startswith("+62") or digits.startswith("62") or digits.startswith("08")
            holder_m = _HOLDER_RE.search(text)
            holder = _clean_holder(holder_m.group(1)) if holder_m else None

            if is_phone:
                if bank_kind == "ewallet":
                    role = "tujuan" if _ROLE_TARGET.search(low) and not _ROLE_SELF.search(low) else (
                        "sendiri" if _ROLE_SELF.search(low) else "tidak_diketahui"
                    )
                    accounts.append(
                        _cand(
                            digits, token.strip(), 0.85, ev, sumber, via_fb,
                            jenis="ewallet", bank=bank_name, pemilik=holder,
                            role=role, line=text, note="nomor e-wallet",
                        )
                    )
                continue

            if _ROLE_SELF.search(low) and not _ROLE_TARGET.search(low):
                role = "sendiri"
            elif _ROLE_TARGET.search(low):
                role = "tujuan"
            else:
                role = "tidak_diketahui"

            conf = 0.88
            if re.search(r"\b(rek(?:ening)?|a\.?n\.?|atas\s+nama)\b", low):
                conf = 0.92
            if role == "tidak_diketahui":
                conf = 0.75
            if bank_name:
                conf += 0.02

            accounts.append(
                _cand(
                    digits, token.strip(), conf, ev, sumber, via_fb,
                    jenis="rekening_bank", bank=bank_name, pemilik=holder,
                    role=role, line=text,
                )
            )
    return accounts, banks, warnings


# ---------------------------------------------------------------------------
# Tanggal & waktu
# ---------------------------------------------------------------------------

_ISO_DATE_RE = re.compile(r"\b(20\d{2})-(\d{1,2})-(\d{1,2})\b")
_DMY_DATE_RE = re.compile(r"(?<![\d./-])(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})(?![\d./-])")
_NAMED_DATE_RE = re.compile(r"\b(\d{1,2})\s+([A-Za-z]+)\s+(\d{2,4})\b")
_REL_DATE_RE = re.compile(
    r"\b(hari\s+ini|kemarin|tadi\s+(?:pagi|siang|sore|malam)|(?:(\d+)\s+)?hari\s+lalu)\b", re.I
)
_TIME_RE = re.compile(r"(?<![\d./:])(\d{1,2})[:.](\d{2})(?::\d{2})?(?![\d./])(?:\s*(WIB|WITA|WIT))?", re.I)
_TIME_CTX = re.compile(r"\b(pukul|jam|wib|wita|wit)\b", re.I)


def parse_reference_date(value: str | None) -> date | None:
    if not value:
        return None
    m = re.fullmatch(r"(\d{4})-(\d{2})-(\d{2})", value.strip())
    if not m:
        raise ValueError(f"reference_date harus YYYY-MM-DD, dapat: {value!r}")
    return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))


def _safe_date(y: int, m: int, d: int) -> date | None:
    try:
        return date(y, m, d)
    except ValueError:
        return None


def parse_dates(
    lines: list[dict[str, Any]], reference_date: date | None
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Kembalikan (kandidat_tanggal, kandidat_ambigu)."""
    valid: list[dict[str, Any]] = []
    ambiguous: list[dict[str, Any]] = []

    for ln in lines:
        text = _norm(ln["text"])
        ev, sumber, via_fb = ln["evidence_id"], ln["sumber"], ln.get("via_fallback", False)
        matched_spans: list[tuple[int, int]] = []

        def overlaps(a: int, b: int) -> bool:
            return any(not (b <= x or a >= y) for x, y in matched_spans)

        for m in _ISO_DATE_RE.finditer(text):
            d = _safe_date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            if d:
                matched_spans.append(m.span())
                valid.append(_cand(d.isoformat(), m.group(0), 0.95, ev, sumber, via_fb, relative=False, rule="iso", line=text))

        for m in _DMY_DATE_RE.finditer(text):
            if overlaps(*m.span()):
                continue
            a, b, y_raw = int(m.group(1)), int(m.group(2)), m.group(3)
            y = 2000 + int(y_raw) if len(y_raw) == 2 else int(y_raw)
            if not (1990 <= y <= 2100):
                continue
            if a > 12 and b <= 12:
                d = _safe_date(y, b, a)
                conf, warn = 0.95, None
            elif b > 12 and a <= 12:
                d = _safe_date(y, a, b)
                conf, warn = 0.55, "urutan tanggal diasumsikan MM/DD karena angka kedua > 12"
            elif a <= 12 and b <= 12:
                d = _safe_date(y, b, a)
                conf, warn = 0.75, "urutan DD/MM diasumsikan (Indonesia); mohon dikonfirmasi"
            else:
                d, conf, warn = None, 0.0, None
            if d:
                matched_spans.append(m.span())
                cand = _cand(d.isoformat(), m.group(0), conf, ev, sumber, via_fb, relative=False, rule="numerik", line=text)
                if warn:
                    cand["warning"] = warn
                valid.append(cand)

        for m in _NAMED_DATE_RE.finditer(text):
            if overlaps(*m.span()):
                continue
            mon_word = m.group(2).lower()
            if mon_word not in MONTHS:
                continue
            y_raw = m.group(3)
            y = 2000 + int(y_raw) if len(y_raw) == 2 else int(y_raw)
            d = _safe_date(y, MONTHS[mon_word], int(m.group(1)))
            if d:
                matched_spans.append(m.span())
                valid.append(_cand(d.isoformat(), m.group(0), 0.95, ev, sumber, via_fb, relative=False, rule="nama_bulan", line=text))

        for m in _REL_DATE_RE.finditer(text):
            if overlaps(*m.span()):
                continue
            phrase = m.group(1).lower()
            if reference_date is None:
                ambiguous.append({
                    "raw": m.group(0), "reason": "tanggal relatif butuh reference_date",
                    "evidence_id": ev, "sumber": sumber, "line": text,
                })
                continue
            if phrase.startswith("kemarin"):
                delta = 1
            elif "hari lalu" in phrase:
                delta = int(m.group(2)) if m.group(2) else 1
            else:
                delta = 0
            d = reference_date - timedelta(days=delta)
            cand = _cand(d.isoformat(), m.group(0), 0.60, ev, sumber, via_fb, relative=True, rule="relatif", line=text)
            cand["warning"] = f"tanggal relatif '{m.group(0)}' diselesaikan terhadap reference_date {reference_date.isoformat()}"
            valid.append(cand)

    if reference_date is not None:
        for c in valid:
            if date.fromisoformat(c["value"]) > reference_date + timedelta(days=1):
                c["confidence"] = round(min(c["confidence"], 0.30), 2)
                c["warning"] = "tanggal berada di masa depan relatif terhadap reference_date"

    return valid, ambiguous


def parse_times(lines: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    valid: list[dict[str, Any]] = []
    ambiguous: list[dict[str, Any]] = []
    for ln in lines:
        text = _norm(ln["text"])
        if not _TIME_CTX.search(text):
            continue
        for m in _TIME_RE.finditer(text):
            h, mi = int(m.group(1)), int(m.group(2))
            if not (0 <= h < 24 and 0 <= mi < 60):
                continue
            tz = (m.group(3) or "WIB").upper()
            conf = 0.90 if m.group(3) or re.search(r"\bpukul\b", text, re.I) else 0.75
            valid.append(
                _cand(
                    f"{h:02d}:{mi:02d}",
                    m.group(0).strip(),
                    conf,
                    ln["evidence_id"],
                    ln["sumber"],
                    ln.get("via_fallback", False),
                    timezone=tz,
                    line=text,
                )
            )
    return valid, ambiguous


# ---------------------------------------------------------------------------
# Metode, penjual/platform, tautan, nomor referensi
# ---------------------------------------------------------------------------


def parse_metode(lines: list[dict[str, Any]]) -> dict[str, Any] | None:
    best: dict[str, Any] | None = None
    for ln in lines:
        text = _norm(ln["text"])
        low = text.lower()
        ev, sumber, via_fb = ln["evidence_id"], ln["sumber"], ln.get("via_fallback", False)
        bank_name, bank_kind = _find_bank(text)
        value: str | None = None
        conf = 0.0
        if bank_kind == "ewallet" and re.search(r"\b(transfer|kirim|bayar|rek|a\.?n\.?)\b", low):
            value, conf = "ewallet", 0.80
        elif re.search(r"\bqris\b", low):
            value, conf = "qris", 0.85
        elif re.search(r"\b(transfer\s+bank|transfer\s+ke|kirim\s+ke)\b", low) and (
            bank_name or re.search(r"\b(rek(?:ening)?|a\.?n\.?)\b", low)
        ):
            value, conf = "transfer_bank", 0.88
        elif re.search(r"\b(transfer|kirim\s+uang|tf)\b", low):
            value, conf = "transfer_bank", 0.65
        if value:
            cand = _cand(value, text[:120], conf, ev, sumber, via_fb, line=text)
            if value == "transfer_bank" and not bank_name:
                cand["warning"] = "metode transfer bank diasumsikan dari kata 'transfer' tanpa nama bank"
            if best is None or cand["confidence"] > best["confidence"]:
                best = cand
    return best


def parse_seller_and_platform(lines: list[dict[str, Any]]) -> tuple[dict[str, Any] | None, dict[str, Any] | None]:
    seller: dict[str, Any] | None = None
    platform: dict[str, Any] | None = None
    for ln in lines:
        text = _norm(ln["text"])
        m = re.match(r"^Chat\s*:\s*(.+?)(?:\s*\(([^)]+)\))?\s*$", text, re.I)
        if not m:
            continue
        name = m.group(1).strip(" .,-")
        plat = (m.group(2) or "").strip()
        if name:
            seller = _cand(name, text, 0.72, ln["evidence_id"], ln["sumber"], ln.get("via_fallback", False),
                           line=text, warning="nama dari tampilan chat, bukan verifikasi identitas")
        if plat:
            platform = _cand(plat, text, 0.75, ln["evidence_id"], ln["sumber"], ln.get("via_fallback", False), line=text)
        if seller:
            break
    return seller, platform


def parse_links(lines: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    rx = re.compile(r"https?://[^\s<>\"']+", re.I)
    for ln in lines:
        text = _norm(ln["text"])
        for m in rx.finditer(text):
            url = m.group(0).rstrip(".,);]")
            out.append(_cand(url, url, 0.90, ln["evidence_id"], ln["sumber"], ln.get("via_fallback", False), line=text))
    return out


def parse_references(lines: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    rx = re.compile(r"(?:no\.?\s*ref(?:erensi)?|no\.?\s*transaksi|id\.?\s*transaksi)\s*[:.]?\s*([A-Za-z0-9][A-Za-z0-9-]{5,})", re.I)
    for ln in lines:
        text = _norm(ln["text"])
        for m in rx.finditer(text):
            out.append(_cand(m.group(1), m.group(0), 0.85, ln["evidence_id"], ln["sumber"], ln.get("via_fallback", False), line=text))
    return out

def parse_phones(lines: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Nomor telepon Indonesia yang muncul di bukti (bukan rekening bank)."""
    out: list[dict[str, Any]] = []
    rx = re.compile(r"(?<![\d+])(?:\+62|62|0)8[\d\- ]{7,13}\d")
    for ln in lines:
        text = _norm(ln["text"])
        for m in rx.finditer(text):
            raw = m.group(0).strip()
            digits = re.sub(r"\D", "", raw)
            if digits.startswith("62"):
                digits = "0" + digits[2:]
            if not (10 <= len(digits) <= 14):
                continue
            out.append({
                "value": digits,
                "raw": raw,
                "confidence": _cap(0.80, ln.get("via_fallback", False)),
                "evidence_id": ln["evidence_id"],
                "sumber": ln["sumber"],
                "line": text,
            })
    return out

