"""Mock provider vision untuk spike.

PENTING: Ini BUKAN OCR / vision asli. Provider ini membaca `mock_vision.lines`
dari file fixture sintetis. Tujuannya membuktikan kontrak & pipeline
screenshot -> baris terlihat -> parser deterministik -> JSON laporan.
Provider asli (LLM vision) belum diuji di spike ini.
"""

from __future__ import annotations

from typing import Any

PROVIDER_NAME = "mock_vision"
PROVIDER_LABEL = "mock_vision (bukan OCR/vision asli; membaca transkrip fixture)"


def run_mock_vision(evidence: dict[str, Any]) -> dict[str, Any]:
    mv = evidence.get("mock_vision")
    if not isinstance(mv, dict):
        return {"ok": False, "lines": [], "error": "mock_vision tidak disediakan di fixture"}
    status = mv.get("status", "ok")
    if status == "ok":
        lines = mv.get("lines", [])
        if not isinstance(lines, list):
            return {"ok": False, "lines": [], "error": "mock_vision.lines harus berupa daftar"}
        return {"ok": True, "lines": [str(x) for x in lines], "error": None}
    return {"ok": False, "lines": [], "error": str(mv.get("error") or f"mock_vision status={status}")}
