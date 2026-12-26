"""Automated accuracy & integration tests for the Vedic Astrology Engine."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.analyzers.parashari import compute_ashtakavarga
from app.ephemeris import compute_full_ephemeris, compute_varga_sign, get_kp_lords
from app.main import app
from app.places import resolve_local_to_utc, search_places

client = TestClient(app)


def test_historical_timezone_and_dst_conversion():
    # New York in July should be EDT (UTC-04:00)
    july = resolve_local_to_utc("1995-07-15", "10:00", "America/New_York")
    assert july["utc_offset_minutes"] == -240
    assert july["is_dst"] is True

    # New York in January should be EST (UTC-05:00)
    jan = resolve_local_to_utc("1995-01-15", "10:00", "America/New_York")
    assert jan["utc_offset_minutes"] == -300
    assert jan["is_dst"] is False

    # India IST should be UTC+05:30
    india = resolve_local_to_utc("1992-08-14", "07:30", "Asia/Kolkata")
    assert india["utc_offset_minutes"] == 330
    assert india["utc_offset_label"] == "UTC+05:30"


def test_lahiri_ayanamsa_and_ashtakavarga_invariant():
    """
    Verify Lahiri Ayanamsa around year 2000 is ~23.85° (standard reference ~23°51')
    and Sarvashtakavarga grand total is ALWAYS classically 337 bindus.
    """
    eph = compute_full_ephemeris(
        birth_date="2000-01-01",
        birth_time="12:00",
        lat=28.6139,
        lon=77.2090,
        iana_tz="Asia/Kolkata",
        ayanamsa="LAHIRI",
    )
    assert 23.80 <= eph["natal"]["ayanamsa_deg"] <= 23.92

    # Reference check: Sun on Jan 1 2000 sidereal (Lahiri) is in Sagittarius (~16° sidereal)
    sun = next(p for p in eph["natal"]["planets"] if p["name"] == "Sun")
    assert sun["sign"] == "Sagittarius"
    assert 15.5 <= sun["degree_in_sign"] <= 17.5

    # Rahu and Ketu must be exactly 180° apart
    rahu = next(p for p in eph["natal"]["planets"] if p["name"] == "Rahu")
    ketu = next(p for p in eph["natal"]["planets"] if p["name"] == "Ketu")
    diff = abs((ketu["longitude"] - rahu["longitude"]) % 360.0)
    assert abs(diff - 180.0) < 0.001

    # Classical BPHS Ashtakavarga grand total MUST equal 337
    av = compute_ashtakavarga(eph["natal"])
    assert av["sav_total"] == 337
    assert av["bav_totals"]["Sun"] == 48
    assert av["bav_totals"]["Moon"] == 49
    assert av["bav_totals"]["Mars"] == 39
    assert av["bav_totals"]["Mercury"] == 54
    assert av["bav_totals"]["Jupiter"] == 56
    assert av["bav_totals"]["Venus"] == 52
    assert av["bav_totals"]["Saturn"] == 39


def test_navamsa_and_kp_sub_lord_math():
    # 0° Aries -> Navamsa Aries (0); 29° Aries -> Navamsa Sagittarius (8)
    assert compute_varga_sign(0.5, 9) == 0
    assert compute_varga_sign(29.5, 9) == 8
    # 1° Taurus (Earth sign starts Capricorn=9) -> Capricorn (9)
    assert compute_varga_sign(31.0, 9) == 9

    # 0° Aries is Ashwini, Star Lord Ketu, first Sub-Lord Ketu
    kp0 = get_kp_lords(0.1)
    assert kp0["nakshatra"] == "Ashwini"
    assert kp0["star_lord"] == "Ketu"
    assert kp0["sub_lord"] == "Ketu"
    assert kp0["pada"] == 1


def test_api_diagnose_and_gemstone_safety():
    payload = {
        "full_name": "Test Native",
        "birth_date": "1990-05-15",
        "birth_time": "09:45",
        "place_name": "Mumbai, India",
        "latitude": 19.0760,
        "longitude": 72.8777,
        "iana_timezone": "Asia/Kolkata",
        "ayanamsa": "LAHIRI",
        "node_type": "TRUE_NODE",
        "as_of_date": "2026-12-26",
        "user_concern": "Facing career delays and stress at work",
    }
    resp = client.post("/api/v1/diagnose", json=payload)
    assert resp.status_code == 200
    data = resp.json()

    assert data["parashari"]["ashtakavarga"]["sav_total"] == 337
    assert len(data["diagnosis"]["domains"]) == 6
    assert "CAREER" in data["diagnosis"]["matched_domains"]
    assert "MIND_EDUCATION" in data["diagnosis"]["matched_domains"]
    assert len(data["diagnosis"]["relief_windows"]) >= 1
    assert len(data["diagnosis"]["master_remedies"]) >= 1

    # Nodes (Rahu/Ketu) must NEVER be recommended as gemstones
    for item in data["diagnosis"]["gemstone_safety_audit"]:
        if item["planet"] in ("Rahu", "Ketu"):
            assert item["verdict"] == "NOT_RECOMMENDED"


def test_api_places_and_matchmaking():
    p_resp = client.get("/api/v1/places/search?q=ben")
    assert p_resp.status_code == 200
    assert any(p["name"] == "Bengaluru" for p in p_resp.json()["places"])

    match_resp = client.post("/api/v1/matchmaking", json={
        "partner_a": {
            "full_name": "A", "birth_date": "1992-03-10", "birth_time": "08:00",
            "latitude": 28.6139, "longitude": 77.2090, "iana_timezone": "Asia/Kolkata",
        },
        "partner_b": {
            "full_name": "B", "birth_date": "1994-11-22", "birth_time": "14:30",
            "latitude": 19.0760, "longitude": 72.8777, "iana_timezone": "Asia/Kolkata",
        },
    })
    assert match_resp.status_code == 200
    m = match_resp.json()
    assert 0 <= m["total_score"] <= 36
    assert len(m["kootas"]) == 8
