#!/usr/bin/env python3
"""Tes parser deterministik + tes end-to-end fixture + validasi JSON Schema.

Jalankan dari root repo:
  python3 -m unittest discover -s spikes/chat-to-json -p 'test_*.py' -v
"""

from __future__ import annotations

import json
import sys
import unittest
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import extract  # noqa: E402
import parsers  # noqa: E402


def L(text: str, ev: str = "ev_01", sumber: str = "screenshot_chat", fb: bool = False) -> dict:
    return {"text": text, "evidence_id": ev, "sumber": sumber, "via_fallback": fb}


class NominalTests(unittest.TestCase):
    def parse_one(self, text: str, fb: bool = False):
        valid, amb = parsers.parse_nominals([L(text, fb=fb)])
        return valid, amb

    def test_rupiah_titik_ribuan(self):
        v, a = self.parse_one("Transfer Rp750.000")
        self.assertEqual(a, [])
        self.assertEqual(v[0]["value"], 750000)
        self.assertGreaterEqual(v[0]["confidence"], 0.90)

    def test_rupiah_dengan_minus(self):
        v, _ = self.parse_one("Jumlah transfer Rp 1.500.000,-")
        self.assertEqual(v[0]["value"], 1500000)

    def test_sufiks_juta_desimal_koma(self):
        v, _ = self.parse_one("Sudah transfer 1,5jt")
        self.assertEqual(v[0]["value"], 1500000)

    def test_sufiks_juta_dan_ribu(self):
        v, _ = self.parse_one("harga 2jt, dp 500rb")
        self.assertEqual(sorted(x["value"] for x in v), [500000, 2000000])

    def test_saldo_dan_admin_diabaikan(self):
        lines = [L("Saldo: Rp250.000"), L("Biaya admin: Rp5.000"), L("Nominal Transfer: Rp1.500.000")]
        v, _ = parsers.parse_nominals(lines)
        self.assertEqual([x["value"] for x in v], [1500000])

    def test_koma_tanpa_sufiks_ambigu(self):
        v, a = self.parse_one("Transfer Rp 1,500")
        self.assertEqual(v, [])
        self.assertTrue(a)
        self.assertIn("ambigu", a[0]["reason"])

    def test_titik_tunggal_tidak_lazim_ambigu(self):
        v, a = self.parse_one("Transfer 1.5jt")
        self.assertEqual(v, [])
        self.assertEqual(len(a), 1)

    def test_konteks_penawaran_confidence_rendah(self):
        v, _ = self.parse_one("Ada kak, 2jt aja.")
        self.assertEqual(v[0]["value"], 2000000)
        self.assertEqual(v[0]["context"], "penawaran")
        self.assertLessEqual(v[0]["confidence"], 0.55)

    def test_fallback_cap_070(self):
        v, _ = self.parse_one("Nominal Transfer: Rp1.500.000", fb=True)
        self.assertLessEqual(v[0]["confidence"], 0.70)


class RekeningTests(unittest.TestCase):
    def test_normalisasi_pisah_dan_pemilik(self):
        lines = [L("Silakan transfer ke BCA 5271-0483-92 a.n Budi Santoso.")]
        acc, bank, _ = parsers.parse_accounts(lines)
        self.assertEqual(acc[0]["value"], "5271048392")
        self.assertEqual(acc[0]["role"], "tujuan")
        self.assertEqual(acc[0]["pemilik"], "Budi Santoso")
        self.assertEqual(bank[0]["value"], "BCA")

    def test_pengirim_vs_penerima(self):
        lines = [
            L("Dari Rek: 8801122334 a.n Rina Kartika", sumber="bukti_transfer"),
            L("Ke Rek: 5271048392 a.n Budi Santoso", sumber="bukti_transfer"),
        ]
        acc, _, _ = parsers.parse_accounts(lines)
        roles = {a["value"]: a["role"] for a in acc}
        self.assertEqual(roles, {"8801122334": "sendiri", "5271048392": "tujuan"})

    def test_nominal_dan_no_ref_bukan_rekening(self):
        lines = [
            L("Nominal Transfer: Rp12.500.000"),
            L("No. Referensi: 9081726354"),
            L("Ke Rek: 3170098765 a.n Siti Aminah"),
        ]
        acc, _, _ = parsers.parse_accounts(lines)
        self.assertEqual([a["value"] for a in acc], ["3170098765"])

    def test_placeholder_diabaikan(self):
        lines = [L("Ke Rek: 0000000000 a.n X")]
        acc, _, warns = parsers.parse_accounts(lines)
        self.assertEqual(acc, [])
        self.assertTrue(any("placeholder" in w for w in warns))

    def test_tanpa_an_tidak_salah_tangkap_kata(self):
        lines = [L("Penjual: Silakan transfer ke BCA 5271048392 ya kak.")]
        acc, _, _ = parsers.parse_accounts(lines)
        self.assertEqual(acc[0]["value"], "5271048392")
        self.assertIsNone(acc[0]["pemilik"])

    def test_telepon_bukan_rekening(self):
        lines = [L("Hubungi 0812-0000-0001 ya kak")]
        acc, _, _ = parsers.parse_accounts(lines)
        self.assertEqual(acc, [])
        phones = parsers.parse_phones(lines)
        self.assertEqual(phones[0]["value"], "081200000001")


class TanggalWaktuTests(unittest.TestCase):
    REF = date(2026, 12, 19)

    def test_nama_bulan_indonesia(self):
        v, _ = parsers.parse_dates([L("Sudah transfer tanggal 18 Desember 2026")], self.REF)
        self.assertEqual(v[0]["value"], "2026-12-18")
        self.assertGreaterEqual(v[0]["confidence"], 0.90)

    def test_dmy_numerik(self):
        v, _ = parsers.parse_dates([L("Tanggal: 18/12/2026 14:05 WIB")], self.REF)
        self.assertEqual(v[0]["value"], "2026-12-18")

    def test_iso(self):
        v, _ = parsers.parse_dates([L("2026-12-18 transfer")], self.REF)
        self.assertEqual(v[0]["value"], "2026-12-18")

    def test_tahun_dua_digit(self):
        v, _ = parsers.parse_dates([L("Tanggal 19-12-26")], self.REF)
        self.assertEqual(v[0]["value"], "2026-12-19")

    def test_relatif_kemarin(self):
        v, _ = parsers.parse_dates([L("Sudah transfer 1,5jt kemarin.")], self.REF)
        self.assertEqual(v[0]["value"], "2026-12-18")
        self.assertTrue(v[0]["relative"])
        self.assertLessEqual(v[0]["confidence"], 0.60)

    def test_relatif_tanpa_referensi_ambigu(self):
        v, a = parsers.parse_dates([L("kemarin udah bayar")], None)
        self.assertEqual(v, [])
        self.assertEqual(len(a), 1)

    def test_ddmmyy_ambigu_dikurangi_confidence(self):
        v, _ = parsers.parse_dates([L("Tanggal 05/06/2026")], self.REF)
        self.assertEqual(v[0]["value"], "2026-06-05")
        self.assertLess(v[0]["confidence"], 0.80)

    def test_tanggal_masa_depan_turun_confidence(self):
        v, _ = parsers.parse_dates([L("Tanggal 25/12/2026")], self.REF)
        self.assertLessEqual(v[0]["confidence"], 0.30)

    def test_waktu_wib(self):
        v, _ = parsers.parse_times([L("Pembeli: Sudah transfer pukul 14:05 WIB")])
        self.assertEqual(v[0]["value"], "14:05")
        v2, _ = parsers.parse_times([L("Tanggal: 18/12/2026 14:05 WIB")])
        self.assertEqual(v2[0]["value"], "14:05")

    def test_tanpa_konteks_waktu_tidak_diparse(self):
        v, _ = parsers.parse_times([L("rasio 12:30")])
        self.assertEqual(v, [])


class FixtureTests(unittest.TestCase):
    def setUp(self):
        self.schema = json.loads((HERE / "schema" / "laporan.schema.json").read_text(encoding="utf-8"))
        try:
            from jsonschema import Draft202012Validator
            self.validator = Draft202012Validator(self.schema)
        except Exception:  # pragma: no cover
            self.validator = None

    def get_field(self, report: dict, path: str) -> dict:
        sec, key = path.split(".", 1)
        return report[sec][key]

    def get_value(self, report: dict, path: str):
        if "[0]." in path:
            head, sub = path.split("[0].", 1)
            val = self.get_field(report, head)["value"]
            return val[0].get(sub) if isinstance(val, list) and val else None
        return self.get_field(report, path)["value"]

    def check_fixture(self, fixture_name: str):
        fixture = json.loads((ROOT / "fixtures" / fixture_name).read_text(encoding="utf-8"))
        self.assertIs(fixture["sintetis"], True)
        report = extract.build_report(fixture)

        if self.validator is not None:
            errors = sorted(self.validator.iter_errors(report), key=lambda e: list(e.path))
            self.assertEqual(errors, [], msg="\n".join(f"{list(e.path)}: {e.message}" for e in errors))

        harapan = fixture["harapan"]
        self.assertEqual(report["extraction"]["status"], harapan["extraction_status"])
        self.assertEqual(report["kelengkapan"]["siapGerbang1"], harapan["siap_gerbang_1"])
        if "mode" in harapan:
            self.assertEqual(report["extraction"]["mode"], harapan["mode"])
        if "modes_used" in harapan:
            self.assertEqual(report["extraction"]["modesUsed"], harapan["modes_used"])
        for path, expected in harapan["nilai"].items():
            if "[0]." in path:
                self.assertEqual(self.get_value(report, path), expected, msg=f"{fixture_name}: {path}")
                continue
            f = self.get_field(report, path)
            self.assertEqual(f["value"], expected, msg=f"{fixture_name}: {path}")
            self.assertIn(f["verification"], ("belum_diverifikasi", "terkonfirmasi"), msg=f"{fixture_name}: {path}")
            self.assertIsNotNone(f["source"], msg=f"{fixture_name}: {path}")
            self.assertIsNotNone(f["raw"], msg=f"{fixture_name}: {path}")
            self.assertGreater(f["confidence"], 0, msg=f"{fixture_name}: {path}")
            if path.startswith("victim."):
                self.assertEqual(f["source"], "user_input")
                self.assertEqual(f["evidenceIds"], [])
            else:
                self.assertTrue(f["evidenceId"], msg=f"{fixture_name}: {path}")
                self.assertTrue(f["evidenceIds"], msg=f"{fixture_name}: {path}")
        for path, _ in harapan.get("nilai_harus_kosong", {}).items():
            f = self.get_field(report, path)
            self.assertIsNone(f["value"], msg=f"{fixture_name}: {path}")
            self.assertEqual(f["verification"], "belum_ada", msg=f"{fixture_name}: {path}")
            self.assertEqual(f["confidence"], 0.0, msg=f"{fixture_name}: {path}")
            self.assertIsNone(f["source"], msg=f"{fixture_name}: {path}")
        for path, forbidden in harapan.get("nilai_harus_bukan", {}).items():
            self.assertNotEqual(self.get_value(report, path), forbidden, msg=f"{fixture_name}: {path}")
        if "jumlah_pertanyaan" in harapan:
            self.assertEqual(len(report["openQuestions"]), harapan["jumlah_pertanyaan"], msg=fixture_name)
        if "wajib_kosong" in harapan:
            self.assertEqual(set(report["kelengkapan"]["wajibKosong"]), set(harapan["wajib_kosong"]), msg=fixture_name)
        if "pertanyaan_prioritas_tinggi" in harapan:
            got = {q["field"] for q in report["openQuestions"] if q["priority"] == "tinggi"}
            self.assertEqual(got, set(harapan["pertanyaan_prioritas_tinggi"]), msg=fixture_name)
        # timeline setiap item memiliki bentuk lengkap
        for ev in report["timeline"]:
            self.assertEqual(set(ev.keys()), {"at", "label", "detail", "source", "evidenceId", "confidence"})
            self.assertGreater(ev["confidence"], 0)
        # pertanyaan selalu punya id unik
        ids = [q["id"] for q in report["openQuestions"]]
        self.assertEqual(len(ids), len(set(ids)))
        return report

    def test_case_01_lengkap(self):
        r = self.check_fixture("case-01-lengkap.json")
        self.assertEqual(r["incidentStatus"], "menunggu")
        self.assertEqual(len(r["timeline"]), 2)
        self.assertEqual(r["timeline"][0]["at"], "2026-12-18T14:05:00+07:00")
        self.assertIn("Rp750.000", r["timeline"][0]["detail"])
        self.assertIsNone(r["timeline"][1]["at"])

    def test_case_02_bukti_kurang(self):
        r = self.check_fixture("case-02-bukti-kurang.json")
        self.assertEqual(r["extraction"]["status"], "sebagian")
        self.assertEqual(r["missingFields"], r["kelengkapan"]["wajibKosong"])
        self.assertTrue(all(q["question"].strip() for q in r["openQuestions"]))
        # nominal penawaran berconfidence < 0,70 dan tanggal relatif -> ask-back
        by_field = {q["field"]: q for q in r["openQuestions"]}
        self.assertEqual(by_field["incident.lossAmount"]["priority"], "tinggi")
        self.assertEqual(by_field["incident.occurredAt"]["priority"], "tinggi")

    def test_case_03_fallback_ambigu(self):
        r = self.check_fixture("case-03-fallback-ambigu.json")
        self.assertTrue(any("fallback deterministik" in w for w in r["extraction"]["warnings"]))
        self.assertTrue(r["extraction"]["errors"])
        self.assertLessEqual(self.get_field(r, "incident.occurredAt")["confidence"], 0.70)
        bt = self.get_field(r, "incident.bankTargets")["value"]
        self.assertEqual(bt[0]["accountNumber"], "5271048392")

    def test_vision_gagal_total(self):
        fixture = {
            "sintetis": True,
            "label": "SINTETIS",
            "input": {
                "caseId": "case_sintetis_gagal",
                "createdAt": "2026-12-19T09:00:00+07:00",
                "referenceDate": "2026-12-19",
                "evidence": [{
                    "evidence_id": "ev_01", "sumber": "screenshot_chat", "file": None,
                    "mock_vision": {"status": "error", "error": "timeout"},
                }],
            },
        }
        r = extract.build_report(fixture)
        if self.validator is not None:
            self.assertEqual(list(self.validator.iter_errors(r)), [])
        self.assertEqual(r["extraction"]["mode"], "gagal")
        self.assertEqual(r["extraction"]["status"], "gagal")
        self.assertFalse(r["kelengkapan"]["siapGerbang1"])
        self.assertEqual(len(r["openQuestions"]), len(extract.REQUIRED_PATHS))
        self.assertEqual(r["timeline"], [])

    def test_tolak_data_tidak_berlabel_sintetis(self):
        with self.assertRaises(ValueError):
            extract.build_report({"sintetis": False, "input": {"caseId": "x", "evidence": []}})


if __name__ == "__main__":
    unittest.main()
