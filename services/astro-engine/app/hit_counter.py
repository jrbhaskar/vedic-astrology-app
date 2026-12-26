"""Persistent website hit counter backed by Firestore REST API on Cloud Run.

Uses the Cloud Run metadata server token (no service-account keys or extra
packages needed) to atomically increment `site_stats/hits` in the project's
Firestore database (`jyotish-studio-db`). Keeps `firestore.rules` strictly
locked down because writes happen server-side only.
"""

from __future__ import annotations

import json
import logging
import os
import tempfile
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

logger = logging.getLogger(__name__)

_PROJECT_ID = os.environ.get("FIRESTORE_PROJECT_ID", "loyal-aspect-94flp")
_DATABASE_ID = os.environ.get("FIRESTORE_DATABASE_ID", "jyotish-studio-db")
_DOC_NAME = f"projects/{_PROJECT_ID}/databases/{_DATABASE_ID}/documents/site_stats/hits"
_FIRESTORE_BASE = f"https://firestore.googleapis.com/v1/projects/{_PROJECT_ID}/databases/{_DATABASE_ID}/documents"
_METADATA_TOKEN_URL = (
    "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token"
)
_IST = ZoneInfo("Asia/Kolkata")

_token_lock = threading.Lock()
_cached_token: str | None = None
_cached_token_exp: float = 0.0

_local_lock = threading.Lock()
_LOCAL_FILE = Path(tempfile.gettempdir()) / "spanchang_hits.json"


def _today_ist() -> tuple[str, str]:
    d = datetime.now(_IST).strftime("%Y-%m-%d")
    return d, f"daily_{d.replace('-', '_')}"


def _is_cloud_run() -> bool:
    return bool(os.environ.get("K_SERVICE"))


def _get_access_token() -> str:
    global _cached_token, _cached_token_exp
    now = time.time()
    with _token_lock:
        if _cached_token and now < _cached_token_exp - 60:
            return _cached_token
        req = urllib.request.Request(
            _METADATA_TOKEN_URL,
            headers={"Metadata-Flavor": "Google"},
        )
        with urllib.request.urlopen(req, timeout=3) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        _cached_token = payload["access_token"]
        _cached_token_exp = now + int(payload.get("expires_in", 3600))
        return _cached_token


def _parse_int_field(val: dict | None) -> int:
    if not val:
        return 0
    if "integerValue" in val:
        return int(val["integerValue"])
    if "doubleValue" in val:
        return int(val["doubleValue"])
    return 0


def _firestore_get_hits(today_str: str, daily_field: str) -> dict:
    token = _get_access_token()
    url = f"{_FIRESTORE_BASE}/site_stats/hits"
    req = urllib.request.Request(
        url,
        headers={"Authorization": f"Bearer {token}"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            doc = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            return {
                "total": 0,
                "today": 0,
                "today_date": today_str,
                "source": "firestore",
                "available": True,
            }
        raise

    fields = doc.get("fields", {})
    return {
        "total": _parse_int_field(fields.get("total")),
        "today": _parse_int_field(fields.get(daily_field)),
        "today_date": today_str,
        "source": "firestore",
        "available": True,
    }


def _firestore_increment_hit(today_str: str, daily_field: str) -> dict:
    token = _get_access_token()
    url = f"{_FIRESTORE_BASE}:commit"
    body = {
        "writes": [
            {
                "transform": {
                    "document": _DOC_NAME,
                    "fieldTransforms": [
                        {"fieldPath": "total", "increment": {"integerValue": "1"}},
                        {"fieldPath": daily_field, "increment": {"integerValue": "1"}},
                    ],
                }
            }
        ]
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        res = json.loads(resp.read().decode("utf-8"))

    results = (res.get("writeResults") or [{}])[0].get("transformResults") or []
    total = _parse_int_field(results[0]) if len(results) > 0 else 0
    today = _parse_int_field(results[1]) if len(results) > 1 else 0
    return {
        "total": total,
        "today": today,
        "today_date": today_str,
        "source": "firestore",
        "available": True,
    }


def _local_read() -> dict:
    if not _LOCAL_FILE.is_file():
        return {"total": 0, "daily": {}}
    try:
        return json.loads(_LOCAL_FILE.read_text(encoding="utf-8"))
    except Exception:
        return {"total": 0, "daily": {}}


def _local_hits(increment: bool, today_str: str, daily_field: str) -> dict:
    with _local_lock:
        data = _local_read()
        daily = data.setdefault("daily", {})
        if increment:
            data["total"] = int(data.get("total", 0)) + 1
            daily[daily_field] = int(daily.get(daily_field, 0)) + 1
            try:
                _LOCAL_FILE.write_text(json.dumps(data), encoding="utf-8")
            except OSError as exc:
                logger.warning("Could not persist local hit counter: %s", exc)
        return {
            "total": int(data.get("total", 0)),
            "today": int(daily.get(daily_field, 0)),
            "today_date": today_str,
            "source": "local",
            "available": True,
        }


def get_hits() -> dict:
    today_str, daily_field = _today_ist()
    if _is_cloud_run():
        try:
            return _firestore_get_hits(today_str, daily_field)
        except Exception as exc:
            logger.exception("Failed reading site hits from Firestore: %s", exc)
            return {
                "total": None,
                "today": None,
                "today_date": today_str,
                "source": "firestore",
                "available": False,
            }
    return _local_hits(False, today_str, daily_field)


def record_hit() -> dict:
    today_str, daily_field = _today_ist()
    if _is_cloud_run():
        try:
            return _firestore_increment_hit(today_str, daily_field)
        except Exception as exc:
            logger.exception("Failed incrementing site hit in Firestore: %s", exc)
            return {
                "total": None,
                "today": None,
                "today_date": today_str,
                "source": "firestore",
                "available": False,
            }
    return _local_hits(True, today_str, daily_field)
