#!/usr/bin/env python3
"""Spike chat-to-json BELA — selaras dengan ReportDraft di docs/SPEC.md §8.

Alur:
  fixture (bukti sintetis)
    -> provider mock vision (atau fallback deterministik ke ocr_text bila vision gagal)
    -> parser deterministik (nominal, rekening, tanggal/waktu, metode, dll.)
    -> JSON laporan sesuai docs/EXTRACTION-CONTRACT.md

Jalankan:
  python3 spikes/chat-to-json/extract.py \
      --fixture fixtures/case-01-lengkap.json \
      --out spikes/chat-to-json/output/case-01-lengkap.json
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import mock_vision  # noqa: E402
import parsers  # noqa: E402

SCHEMA_VERSION = "1.0"
TIMEZONE_DEFAULT = "+07:00"

# Daftar field wajib (path ReportDraft). Field kontak opsional email.
REQUIRED_PATHS: list[str] = [
    "victim.name",
    "victim.phone",
    "counterparty.sellerName",
    "incident.occurredAt",
    "incident.lossAmount",
    "incident.paymentMethod",
    "incident.bankTargets[0].bank",
    "incident.bankTargets[0].accountNumber",
    "incident.bankTargets[0].accountHolder",
]

QUESTIONS: dict[str, str] = {
    "victim.name": "Siapa nama lengkap pelapor/korban?",
    "victim.phone": "Nomor telepon aktif pelapor untuk dihubungi bank/IASC?",
    "victim.email": "Email aktif pelapor (opsional bila sudah ada nomor telepon)?",
    "counterparty.sellerName": "Siapa nama penjual/akun yang dihubungi (sesuai tampilan chat atau toko)?",
    "incident.occurredAt": "Tanggal dan jam berapa transfer dilakukan? (DD/MM/YYYY HH:MM)",
    "incident.lossAmount": "Berapa nominal rupiah yang benar-benar ditransfer?",
    "incident.paymentMethod": "Apa metode pembayaran yang dipakai: transfer bank, e-wallet, atau QRIS?",
    "incident.bankTargets[0].bank": "Ke bank atau e-wallet apa transfer dikirim?",
    "incident.bankTargets[0].accountNumber": "Apa nomor rekening/e-wallet tujuan transfer? Tulis persis seperti di bukti.",
    "incident.bankTargets[0].accountHolder": "Atas nama siapa rekening/e-wallet tujuan terdaftar?",
}

CHANNEL_MAP = {
    "shopee": "marketplace",
    "tokopedia": "marketplace",
    "lazada": "marketplace",
    "bukalapak": "marketplace",
    "tiktok shop": "marketplace",
    "tiktokshop": "marketplace",
    "blibli": "marketplace",
    "whatsapp": "whatsapp",
    "wa": "whatsapp",
    "instagram": "instagram",
    "facebook": "facebook",
    "telegram": "telegram",
}


def map_channel(platform: str) -> str:
    p = platform.strip().lower()
    return CHANNEL_MAP.get(p, "lainnya")


def field_obj(
    value: Any,
    raw: str | None = None,
    confidence: float = 0.0,
    verification: str | None = None,
    source: str | None = None,
    evidence_ids: list[str] | None = None,
    **extra: Any,
) -> dict[str, Any]:
    """Bangun ExtractedField sesuai kontrak (diperluas dari asumsi backend)."""
    if value is None:
        verification = verification or "belum_ada"
        confidence = 0.0
    else:
        verification = verification or "belum_diverifikasi"
    ev_ids = [e for e in (evidence_ids or []) if e]
    out: dict[str, Any] = {
        "value": value,
        "raw": raw,
        "confidence": round(float(confidence), 2),
        "source": source if value is not None else None,
        "evidenceId": ev_ids[0] if ev_ids else None,
        "evidenceIds": ev_ids,
        "verification": verification,
    }
    out.update({k: v for k, v in extra.items() if v is not None})
    return out


def _best_by_value(cands: list[dict[str, Any]]) -> list[dict[str, Any]]:
    best: dict[Any, dict[str, Any]] = {}
    for c in cands:
        v = c["value"]
        if v not in best or c["confidence"] > best[v]["confidence"]:
            best[v] = c
    return sorted(best.values(), key=lambda c: (-c["confidence"], str(c["value"])))


def _fmt(value: Any) -> str:
    if isinstance(value, int):
        return f"Rp{value:,}".replace(",", ".")
    return str(value)


def _idr(value: int) -> str:
    return f"Rp{value:,}".replace(",", ".")


def build_report(fixture: dict[str, Any]) -> dict[str, Any]:
    if fixture.get("sintetis") is not True:
        raise ValueError("Fixture harus berlabel sintetis: true — jangan jalankan data asli lewat mock.")

    inp = fixture["input"]
    reference_date = parsers.parse_reference_date(inp.get("referenceDate") or inp.get("reference_date"))
    case_id = inp.get("caseId") or inp.get("report_id") or "case_tanpa_id"
    created_at = inp.get("createdAt") or inp.get("created_at")

    lines: list[dict[str, Any]] = []
    evidence_out: list[dict[str, Any]] = []
    attempts: list[dict[str, Any]] = []
    errors: list[str] = []
    warnings: list[str] = []
    modes_used: list[str] = []

    for ev in inp.get("evidence", []):
        ev_id = ev["evidence_id"]
        sumber = ev["sumber"]
        file = ev.get("file")
        result = mock_vision.run_mock_vision(ev)
        attempts.append({
            "provider": mock_vision.PROVIDER_NAME,
            "evidenceId": ev_id,
            "ok": result["ok"],
            "error": result["error"],
        })
        ev_mode = None
        if result["ok"]:
            ev_mode = "mock_vision"
            for text in result["lines"]:
                lines.append({"text": text, "evidence_id": ev_id, "sumber": sumber, "via_fallback": False})
            if "mock_vision" not in modes_used:
                modes_used.append("mock_vision")
            evidence_out.append({
                "id": ev_id, "kind": sumber, "fileName": file,
                "uploadedAt": ev.get("uploadedAt") or created_at,
                "extractionMode": ev_mode, "ok": True, "lineCount": len(result["lines"]),
            })
        else:
            errors.append(f"{ev_id}: vision gagal — {result['error']}")
            ocr_text = ev.get("ocr_text")
            fb_lines = [x for x in (ocr_text or []) if str(x).strip()]
            if fb_lines:
                ev_mode = "fallback_deterministic"
                for text in fb_lines:
                    lines.append({"text": str(text), "evidence_id": ev_id, "sumber": sumber, "via_fallback": True})
                if "fallback_deterministic" not in modes_used:
                    modes_used.append("fallback_deterministic")
                warnings.append(
                    f"{ev_id}: memakai fallback deterministik dari ocr_text; confidence dibatasi 0,70"
                )
                evidence_out.append({
                    "id": ev_id, "kind": sumber, "fileName": file,
                    "uploadedAt": ev.get("uploadedAt") or created_at,
                    "extractionMode": ev_mode, "ok": True, "lineCount": len(fb_lines),
                })
            else:
                warnings.append(f"{ev_id}: tidak ada ocr_text untuk fallback; bukti dilewati")
                evidence_out.append({
                    "id": ev_id, "kind": sumber, "fileName": file,
                    "uploadedAt": ev.get("uploadedAt") or created_at,
                    "extractionMode": "gagal", "ok": False, "lineCount": 0,
                })

    if not lines:
        mode = "gagal"
    elif "mock_vision" in modes_used:
        mode = "mock_vision"
    else:
        mode = "fallback_deterministic"

    # --- ekstraksi kandidat -------------------------------------------------
    nominal_valid, nominal_ambiguous = parsers.parse_nominals(lines)
    account_cands, bank_cands, acc_warnings = parsers.parse_accounts(lines)
    date_valid, date_ambiguous = parsers.parse_dates(lines, reference_date)
    time_valid, _ = parsers.parse_times(lines)
    metode_cand = parsers.parse_metode(lines)
    seller_cand, platform_cand = parsers.parse_seller_and_platform(lines)
    link_cands = parsers.parse_links(lines)
    phone_cands = parsers.parse_phones(lines)
    ref_cands = parsers.parse_references(lines)
    for w in acc_warnings:
        warnings.append(w)

    # --- kerangka ReportDraft ----------------------------------------------
    report: dict[str, Any] = {
        "schemaVersion": SCHEMA_VERSION,
        "caseId": case_id,
        "createdAt": created_at,
        "sintetis": True,
        "label": "SINTETIS — data buatan untuk uji, bukan data asli",
        "incidentStatus": "menunggu",
        "extraction": {
            "mode": mode,
            "modesUsed": modes_used,
            "tool": "vision.extract",
            "providerLabel": mock_vision.PROVIDER_LABEL,
            "status": "sebagian",
            "attempts": attempts,
            "errors": errors,
            "warnings": warnings,
        },
        "evidence": evidence_out,
        "victim": {
            "name": field_obj(None),
            "phone": field_obj(None),
            "email": field_obj(None),
        },
        "incident": {
            "occurredAt": field_obj(None),
            "channel": field_obj(None),
            "modus": field_obj(None),
            "lossAmount": field_obj(None),
            "paymentMethod": field_obj(None),
            "referenceNumber": field_obj(None),
            "bankTargets": field_obj(None),
        },
        "counterparty": {
            "sellerName": field_obj(None),
            "platform": field_obj(None),
            "domains": [],
            "urls": [],
            "phones": [],
        },
        "timeline": [],
        "missingFields": [],
        "openQuestions": [],
        "kelengkapan": {},
    }

    question_overrides: list[dict[str, Any]] = []

    # Korban dari formulir intake (user_input, bukan hasil screenshot)
    konteks = inp.get("konteks_pelapor") or inp.get("konteksPelapor") or {}
    if konteks.get("nama"):
        report["victim"]["name"] = field_obj(
            konteks["nama"], raw=konteks["nama"], confidence=0.95,
            source="user_input", evidence_ids=[],
            note="diisi sendiri oleh pelapor di formulir intake; belum diverifikasi",
        )
    if konteks.get("telepon") or konteks.get("phone"):
        v = konteks.get("telepon") or konteks.get("phone")
        report["victim"]["phone"] = field_obj(
            v, raw=v, confidence=0.95, source="user_input", evidence_ids=[],
            note="diisi sendiri oleh pelapor di formulir intake; belum diverifikasi",
        )
    if konteks.get("email"):
        v = konteks["email"]
        report["victim"]["email"] = field_obj(
            v, raw=v, confidence=0.95, source="user_input", evidence_ids=[],
            note="diisi sendiri oleh pelapor di formulir intake; belum diverifikasi",
        )

    # --- lossAmount (nominal) ----------------------------------------------
    if nominal_valid:
        best_groups = _best_by_value(nominal_valid)
        transaksi_groups = [c for c in best_groups if c.get("context") == "transaksi"]
        chosen = None
        if len(best_groups) == 1:
            chosen = best_groups[0]
        elif len(transaksi_groups) == 1:
            chosen = transaksi_groups[0]
            others = [c for c in best_groups if c["value"] != chosen["value"]]
            warnings.append(
                "nominal lain diabaikan karena konteks harga/saldo: "
                + ", ".join(f"{_fmt(c['value'])} ({c['raw']})" for c in others)
            )
        elif len(transaksi_groups) > 1:
            opts = [c["value"] for c in transaksi_groups]
            report["incident"]["lossAmount"] = field_obj(
                None, verification="konflik",
                evidence_ids=[c["evidence_id"] for c in transaksi_groups],
                options=opts,
                warning="beberapa nominal transaksi berbeda ditemukan",
            )
        else:
            chosen = best_groups[0]
        if chosen is not None:
            report["incident"]["lossAmount"] = field_obj(
                chosen["value"], raw=chosen["raw"], confidence=chosen["confidence"],
                source=chosen["sumber"], evidence_ids=[chosen["evidence_id"]],
                warning=chosen.get("warning"),
            )
            if chosen.get("context") == "penawaran":
                warnings.append(f"nominal {chosen['raw']} berasal dari konteks penawaran harga")
                question_overrides.append({
                    "field": "incident.lossAmount",
                    "reason": "nominal hanya disebut dalam konteks harga/penawaran, bukan bukti transfer",
                    "question": f"Bukti menyebut {chosen['raw']} sebagai harga. Berapa nominal yang benar-benar ditransfer?",
                    "priority": "tinggi",
                })
    elif nominal_ambiguous:
        amb = nominal_ambiguous[0]
        warnings.append(f"nominal ambigu diabaikan: {amb['raw']} ({amb['reason']})")
        question_overrides.append({
            "field": "incident.lossAmount",
            "reason": f"nominal ambigu di bukti: {amb['reason']}",
            "question": f"Tulisan nominal '{amb['raw']}' di bukti ambigu. Berapa nominal rupiah yang ditransfer?",
            "priority": "tinggi",
        })

    # --- bankTargets (rekening tujuan) -------------------------------------
    target_accs = [c for c in account_cands if c["role"] == "tujuan"]
    other_accs = [c for c in account_cands if c["role"] != "tujuan"]
    pool = target_accs if target_accs else [c for c in other_accs if c["role"] == "tidak_diketahui"]
    bank_groups = _best_by_value(bank_cands) if bank_cands else []
    explicit_bank = bank_groups[0] if len(bank_groups) == 1 else None

    if pool:
        groups = _best_by_value(pool)
        if len(groups) == 1:
            acc = groups[0]
            holder = acc.get("pemilik")
            if not holder:
                same = [c for c in pool if c["value"] == acc["value"] and c.get("pemilik")]
                if same:
                    holder = same[0]["pemilik"]
            bank_val = acc.get("bank")
            bank_source = acc["sumber"]
            bank_ev = acc["evidence_id"]
            bank_conf = acc["confidence"]
            if not bank_val and explicit_bank:
                bank_val = explicit_bank["value"]
                bank_source = explicit_bank["sumber"]
                bank_ev = explicit_bank["evidence_id"]
                bank_conf = explicit_bank["confidence"]
            elif explicit_bank and bank_val and explicit_bank["value"] != bank_val:
                report["incident"]["bankTargets"] = field_obj(
                    None, verification="konflik",
                    evidence_ids=[acc["evidence_id"], explicit_bank["evidence_id"]],
                    options=[
                        {"bank": bank_val, "accountNumber": acc["value"], "accountHolder": holder},
                        {"bank": explicit_bank["value"], "accountNumber": acc["value"], "accountHolder": holder},
                    ],
                    warning="bank dari rekening dan bank tujuan berbeda",
                )
                acc = None
            if acc is not None:
                target = {
                    "bank": bank_val,
                    "accountNumber": acc["value"],
                    "accountHolder": holder,
                }
                ev_ids = [acc["evidence_id"]]
                if explicit_bank and explicit_bank["evidence_id"] not in ev_ids:
                    ev_ids.append(explicit_bank["evidence_id"])
                report["incident"]["bankTargets"] = field_obj(
                    [target], raw=acc.get("line") or acc["raw"], confidence=acc["confidence"],
                    source=acc["sumber"], evidence_ids=ev_ids,
                    note="setiap rekening tujuan unik menjadi satu Form IASC",
                )
        else:
            opts = [
                {"bank": c.get("bank"), "accountNumber": c["value"], "accountHolder": c.get("pemilik")}
                for c in groups
            ]
            report["incident"]["bankTargets"] = field_obj(
                None, verification="konflik",
                evidence_ids=[c["evidence_id"] for c in groups],
                options=opts,
                warning="lebih dari satu rekening tujuan berbeda ditemukan",
            )
    if other_accs and target_accs:
        own = sorted({c["value"] for c in other_accs if c["role"] == "sendiri"})
        if own:
            warnings.append("rekening pengirim/pribadi diabaikan sebagai tujuan: " + ", ".join(own))

    # --- occurredAt (tanggal + waktu) --------------------------------------
    explicit_dates = [c for c in date_valid if not c.get("relative")]
    rel_dates = [c for c in date_valid if c.get("relative")]
    chosen_date = None
    if explicit_dates:
        groups = _best_by_value(explicit_dates)
        if len(groups) == 1:
            chosen_date = groups[0]
        else:
            report["incident"]["occurredAt"] = field_obj(
                None, verification="konflik",
                evidence_ids=[c["evidence_id"] for c in groups],
                options=[c["value"] for c in groups],
                warning="beberapa tanggal eksplisit berbeda ditemukan",
            )
        if chosen_date and rel_dates:
            diff = [r for r in rel_dates if r["value"] != chosen_date["value"]]
            if diff:
                warnings.append(
                    f"tanggal relatif {diff[0]['raw']} ({diff[0]['value']}) berbeda dari tanggal eksplisit {chosen_date['value']}; tanggal eksplisit dipakai"
                )
    elif rel_dates:
        groups = _best_by_value(rel_dates)
        if len(groups) == 1:
            chosen_date = groups[0]
        else:
            report["incident"]["occurredAt"] = field_obj(
                None, verification="konflik",
                evidence_ids=[c["evidence_id"] for c in groups],
                options=[c["value"] for c in groups],
                warning="beberapa tanggal relatif berbeda ditemukan",
            )
    elif date_ambiguous:
        warnings.append(f"tanggal ambigu tidak bisa diselesaikan: {date_ambiguous[0]['raw']} ({date_ambiguous[0]['reason']})")

    chosen_time = None
    time_conflict = False
    if time_valid:
        tgroups = _best_by_value(time_valid)
        if len(tgroups) == 1:
            chosen_time = tgroups[0]
        else:
            time_conflict = True
            warnings.append("waktu berbeda ditemukan di beberapa bukti; waktu tidak dimasukkan ke occurredAt")

    if chosen_date is not None:
        val = chosen_date["value"]
        conf = chosen_date["confidence"]
        ev_ids = [chosen_date["evidence_id"]]
        raw = chosen_date["raw"]
        warn_parts = [chosen_date["warning"]] if chosen_date.get("warning") else []
        if chosen_time is not None and not time_conflict:
            val = f"{val}T{chosen_time['value']}:00{TIMEZONE_DEFAULT}"
            conf = min(conf, chosen_time["confidence"])
            if chosen_time["evidence_id"] not in ev_ids:
                ev_ids.append(chosen_time["evidence_id"])
            raw = f"{raw} {chosen_time['raw']}".strip()
        if chosen_date.get("warning"):
            warnings.append(f"tanggal: {chosen_date['warning']}")
        report["incident"]["occurredAt"] = field_obj(
            val, raw=raw, confidence=conf,
            source=chosen_date["sumber"], evidence_ids=ev_ids,
            warning="; ".join(warn_parts) if warn_parts else None,
        )

    # --- paymentMethod, referenceNumber ------------------------------------
    if metode_cand:
        report["incident"]["paymentMethod"] = field_obj(
            metode_cand["value"], raw=metode_cand["raw"], confidence=metode_cand["confidence"],
            source=metode_cand["sumber"], evidence_ids=[metode_cand["evidence_id"]],
            warning=metode_cand.get("warning"),
        )
        if metode_cand.get("warning"):
            warnings.append(f"metode: {metode_cand['warning']}")
    if ref_cands:
        r = _best_by_value(ref_cands)[0]
        report["incident"]["referenceNumber"] = field_obj(
            r["value"], raw=r["raw"], confidence=r["confidence"],
            source=r["sumber"], evidence_ids=[r["evidence_id"]],
        )

    # --- counterparty -------------------------------------------------------
    if seller_cand:
        report["counterparty"]["sellerName"] = field_obj(
            seller_cand["value"], raw=seller_cand["raw"], confidence=seller_cand["confidence"],
            source=seller_cand["sumber"], evidence_ids=[seller_cand["evidence_id"]],
            warning=seller_cand.get("warning"),
        )
    if platform_cand:
        report["counterparty"]["platform"] = field_obj(
            platform_cand["value"], raw=platform_cand["raw"], confidence=platform_cand["confidence"],
            source=platform_cand["sumber"], evidence_ids=[platform_cand["evidence_id"]],
        )
        report["incident"]["channel"] = field_obj(
            map_channel(platform_cand["value"]), raw=platform_cand["raw"],
            confidence=platform_cand["confidence"], source=platform_cand["sumber"],
            evidence_ids=[platform_cand["evidence_id"]],
            note=f"dipetakan dari platform '{platform_cand['value']}'",
        )
    urls: list[str] = []
    domains: list[str] = []
    for lc in link_cands:
        if lc["value"] not in urls:
            urls.append(lc["value"])
        host = urlparse(lc["value"]).hostname or ""
        host = host.lower().removeprefix("www.")
        if host and host not in domains:
            domains.append(host)
    report["counterparty"]["urls"] = urls
    report["counterparty"]["domains"] = domains
    phones: list[str] = []
    for pc in phone_cands:
        if pc["value"] not in phones:
            phones.append(pc["value"])
    report["counterparty"]["phones"] = phones

    # --- timeline -----------------------------------------------------------
    timeline: list[dict[str, Any]] = []
    occ = report["incident"]["occurredAt"]
    loss = report["incident"]["lossAmount"]
    bank_t = report["incident"]["bankTargets"]
    if occ["value"] is not None:
        target = None
        if isinstance(bank_t["value"], list) and bank_t["value"]:
            target = bank_t["value"][0]
        parts: list[str] = []
        if (
            loss["value"] is not None
            and loss["confidence"] >= 0.70
            and "penawaran" not in (loss.get("warning") or "")
        ):
            parts.append(f"Transfer {_idr(loss['value'])}")
        elif loss["value"] is not None:
            parts.append(f"Klaim pembayaran {_idr(loss['value'])} (nominal belum terverifikasi)")
        else:
            parts.append("Klaim pembayaran (nominal belum terverifikasi)")
        if target:
            b = target.get("bank") or "bank/e-wallet belum diketahui"
            acct = target.get("accountNumber") or "rekening belum diketahui"
            holder = target.get("accountHolder")
            parts.append(f"ke {b} {acct}" + (f" a.n {holder}" if holder else ""))
        detail = " ".join(parts) + "."
        confs = [occ["confidence"]]
        if loss["value"] is not None:
            confs.append(loss["confidence"])
        if target and bank_t["value"] is not None:
            confs.append(bank_t["confidence"])
        timeline.append({
            "at": occ["value"],
            "label": "Transaksi / pembayaran",
            "detail": detail,
            "source": occ["source"],
            "evidenceId": occ["evidenceId"],
            "confidence": round(min(confs), 2),
        })
    seller = report["counterparty"]["sellerName"]
    platform = report["counterparty"]["platform"]
    if seller["value"] is not None or platform["value"] is not None:
        detail = "Chat dengan penjual"
        if seller["value"] is not None:
            detail += f" {seller['value']}"
        if platform["value"] is not None:
            detail += f" via {platform['value']}"
        detail += "."
        ref_field = seller if seller["value"] is not None else platform
        timeline.append({
            "at": None,
            "label": "Komunikasi dengan penjual",
            "detail": detail + " Waktu komunikasi belum ada di bukti.",
            "source": ref_field["source"],
            "evidenceId": ref_field["evidenceId"],
            "confidence": ref_field["confidence"],
        })
    timeline.sort(key=lambda e: (e["at"] is None, e["at"] or ""))
    report["timeline"] = timeline

    # --- field wajib, missingFields, openQuestions -------------------------
    def req_state(path: str) -> tuple[bool | None, dict[str, Any] | None]:
        """Kembalikan (terisi?, field terkait) untuk path wajib."""
        if path.startswith("incident.bankTargets[0]."):
            sub = path.split(".", 2)[2]
            bt = report["incident"]["bankTargets"]
            if bt["verification"] == "konflik":
                return None, bt
            val = bt["value"]
            if not isinstance(val, list) or not val:
                return False, bt
            item = val[0]
            ok = bool(item.get(sub))
            return ok, bt
        sec, key = path.split(".", 1)
        f = report[sec][key]
        if f["verification"] == "konflik":
            return None, f
        return (f["value"] is not None), f

    wajib_terisi: list[str] = []
    wajib_kosong: list[str] = []
    wajib_konflik: list[str] = []
    bank_konflik = report["incident"]["bankTargets"]["verification"] == "konflik"
    for path in REQUIRED_PATHS:
        if path.startswith("incident.bankTargets[0].") and bank_konflik:
            continue
        ok, _ = req_state(path)
        if ok is None:
            wajib_konflik.append(path)
        elif ok:
            wajib_terisi.append(path)
        else:
            wajib_kosong.append(path)
    if bank_konflik:
        wajib_konflik.append("incident.bankTargets")

    missing_fields: list[str] = []
    for path in REQUIRED_PATHS:
        if path.startswith("incident.bankTargets[0].") and bank_konflik:
            continue
        if path in wajib_kosong or path in wajib_konflik:
            missing_fields.append(path)
    if bank_konflik:
        missing_fields.append("incident.bankTargets")

    open_questions: list[dict[str, Any]] = []
    seen: set[str] = set()

    def add_q(field: str, question: str, reason: str, priority: str, options: list[Any] | None = None) -> None:
        if field in seen:
            return
        seen.add(field)
        q: dict[str, Any] = {
            "id": f"q_{len(open_questions) + 1:02d}",
            "field": field,
            "question": question,
            "reason": reason,
            "priority": priority,
        }
        if options is not None:
            q["options"] = options
        open_questions.append(q)

    for q in question_overrides:
        add_q(q["field"], q["question"], q["reason"], q["priority"])

    # konflik bankTargets -> satu pertanyaan
    if bank_konflik:
        bt = report["incident"]["bankTargets"]
        add_q(
            "incident.bankTargets",
            "Ada lebih dari satu versi rekening tujuan di bukti. Mana yang benar?",
            bt.get("warning") or "konflik nilai di bukti",
            "tinggi",
            bt.get("options"),
        )

    for path in REQUIRED_PATHS:
        if path in seen:
            continue
        if path.startswith("incident.bankTargets[0]."):
            sub = path.split(".", 2)[2]
            bt = report["incident"]["bankTargets"]
            val = bt["value"]
            item = val[0] if isinstance(val, list) and val else None
            if item is not None and item.get(sub):
                if bt["confidence"] < 0.70:
                    add_q(path, QUESTIONS[path] + " Mohon konfirmasi nilai yang diekstrak.",
                          "confidence di bawah 0,70", "tinggi")
                continue
            add_q(path, QUESTIONS[path], "tidak ditemukan di bukti", "tinggi")
            continue
        sec, key = path.split(".", 1)
        f = report[sec][key]
        if f["verification"] == "konflik":
            add_q(path, QUESTIONS[path], "konflik nilai di bukti", "tinggi", f.get("options"))
        elif f["value"] is None:
            add_q(path, QUESTIONS[path], "tidak ditemukan di bukti", "tinggi")
        elif f["confidence"] < 0.70:
            add_q(path, QUESTIONS[path] + " Mohon konfirmasi nilai yang diekstrak.",
                  f"confidence {f['confidence']:.2f} di bawah 0,70", "tinggi")

    # field opsional berconfidence rendah -> pertanyaan prioritas sedang (tidak memblokir)
    optional_fields = [
        ("victim.email", report["victim"]["email"]),
        ("counterparty.platform", report["counterparty"]["platform"]),
        ("incident.referenceNumber", report["incident"]["referenceNumber"]),
    ]
    for fpath, f in optional_fields:
        if f["value"] is not None and f["confidence"] < 0.70 and fpath not in seen:
            add_q(fpath, QUESTIONS.get(fpath, f"Mohon konfirmasi {fpath}."),
                  f"confidence {f['confidence']:.2f} di bawah 0,70", "sedang")

    high = any(q["priority"] == "tinggi" for q in open_questions)
    siap = (not wajib_kosong) and (not wajib_konflik) and (not high)
    if mode == "gagal":
        ext_status = "gagal"
    elif wajib_kosong or wajib_konflik:
        ext_status = "sebagian"
    else:
        ext_status = "lengkap"
    report["extraction"]["status"] = ext_status
    report["missingFields"] = missing_fields
    report["openQuestions"] = open_questions

    total_req = len(REQUIRED_PATHS)
    filled_count = len(wajib_terisi)
    report["kelengkapan"] = {
        "wajibTerisi": wajib_terisi,
        "wajibKosong": wajib_kosong,
        "wajibKonflik": wajib_konflik,
        "persenWajib": round(100.0 * filled_count / total_req, 1),
        "siapGerbang1": siap,
    }
    return report


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="BELA chat-to-json spike")
    ap.add_argument("--fixture", required=True, help="Path fixture JSON sintetis")
    ap.add_argument("--out", help="Path output JSON laporan (default: stdout)")
    args = ap.parse_args(argv)

    fixture_path = Path(args.fixture)
    fixture = json.loads(fixture_path.read_text(encoding="utf-8"))
    report = build_report(fixture)
    text = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    if args.out:
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(text, encoding="utf-8")
        print(f"OK {report['caseId']} -> {out_path}")
    else:
        print(text, end="")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
