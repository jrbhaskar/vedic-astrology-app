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


def test_kp_249_table_invariant_and_prashna():
    from app.analyzers.prashna import KP_249_TABLE

    assert len(KP_249_TABLE) == 249
    assert KP_249_TABLE[0]["number"] == 1
    assert KP_249_TABLE[0]["sign"] == "Aries"
    assert KP_249_TABLE[-1]["number"] == 249
    assert KP_249_TABLE[-1]["sign"] == "Pisces"

    resp = client.post("/api/v1/prashna", json={
        "seed_number": 108,
        "topic": "CAREER",
        "question": "Will I get a promotion this quarter?",
        "latitude": 19.0760,
        "longitude": 72.8777,
        "iana_timezone": "Asia/Kolkata",
    })
    assert resp.status_code == 200
    data = resp.json()
    assert data["seed_number"] == 108
    assert data["primary_cusp"] == 10
    assert data["verdict"] in ("YES_FAVORABLE", "CONDITIONAL_DELAYED", "CHALLENGING_NO")


def test_shadbala_extra_dashas_bnn_sbc_narrative_and_surya():
    resp = client.post("/api/v1/diagnose", json={
        "full_name": "Verify Native",
        "birth_date": "1992-08-14",
        "birth_time": "07:35",
        "place_name": "Mumbai, India",
        "latitude": 19.0760,
        "longitude": 72.8777,
        "iana_timezone": "Asia/Kolkata",
        "ayanamsa": "SURYA_SIDDHANTA",
        "as_of_date": "2026-12-26",
    })
    assert resp.status_code == 200
    d = resp.json()

    # Full 6-fold Shadbala
    assert len(d["shadbala"]["planets"]) == 7
    assert d["shadbala"]["strongest_planet"] in {"Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"}
    for row in d["shadbala"]["planets"]:
        assert row["total_rupas"] > 0.5
        assert row["ratio"] > 0

    # Extra dashas & chakras
    assert d["extra_dashas"]["yogini"]["cycle_years"] == 36
    assert d["extra_dashas"]["ashtottari"]["cycle_years"] == 108
    assert len(d["sudarshana"]["rings"]) == 12

    # BNN, SBC, Vakya Comparison & Grounded Narrative
    assert len(d["bnn"]["chains"]) == 7
    assert len(d["sbc"]["sensitive_stars"]) == 7
    assert d["vakya_comparison"]["kaliyuga_ahargana_days"] > 1_800_000
    assert len(d["vakya_comparison"]["planets"]) == 6
    assert d["narrative"]["mode"] == "DETERMINISTIC_GROUNDED"
    assert len(d["narrative"]["paragraphs"]) >= 4


def test_varshaphal_solar_return_accuracy_and_muhurta():
    base = {
        "full_name": "Solar Return Test",
        "birth_date": "1990-05-15",
        "birth_time": "09:45",
        "latitude": 28.6139,
        "longitude": 77.2090,
        "iana_timezone": "Asia/Kolkata",
        "ayanamsa": "LAHIRI",
    }
    natal_resp = client.post("/api/v1/chart", json=base)
    natal_sun = next(p["longitude"] for p in natal_resp.json()["natal"]["planets"] if p["name"] == "Sun")

    v_resp = client.post("/api/v1/varshaphal", json={**base, "target_year": 2026})
    assert v_resp.status_code == 200
    vd = v_resp.json()
    varsha_sun = next(p["longitude"] for p in vd["varsha_chart"]["planets"] if p["name"] == "Sun")
    diff = abs((varsha_sun - natal_sun + 180.0) % 360.0 - 180.0)
    assert diff < 0.01  # Accurate to < 0.6 arcminute!
    assert len(vd["mudda_dasha"]) >= 1

    m_resp = client.post("/api/v1/muhurta", json={
        **base, "event_type": "BUSINESS", "start_date": "2026-12-26", "days": 10
    })
    assert m_resp.status_code == 200
    md = m_resp.json()
    assert md["days_scanned"] == 10
    assert len(md["all_dates"]) == 10
    assert len(md["top_dates"]) == 5


def test_detailed_event_forecast_and_kakshya():
    from app.analyzers.events import compute_kakshya_status

    payload = {
        "full_name": "Event Forecast Test",
        "birth_date": "1992-08-14",
        "birth_time": "07:35",
        "place_name": "Mumbai, India",
        "latitude": 19.0760,
        "longitude": 72.8777,
        "iana_timezone": "Asia/Kolkata",
        "ayanamsa": "LAHIRI",
        "as_of_date": "2026-12-26",
    }
    resp = client.post("/api/v1/events", json=payload)
    assert resp.status_code == 200
    ef = resp.json()

    assert ef["horizon_months"] == 18
    assert ef["birth_time_sensitivity"]["stability"] in ("STABLE", "MODERATE", "SENSITIVE_CUSPAL")
    assert len(ef["current_kakshyas"]) == 9
    assert len(ef["accuracy_techniques"]) >= 5
    assert len(ef["events"]) >= 1

    for ev in ef["events"]:
        assert ev["polarity"] in ("CONSTRUCTIVE", "MIXED", "CHALLENGING")
        assert ev["impact_level"] in ("LOW", "MODERATE", "HIGH", "TRANSFORMATIVE")
        assert 18 <= ev["confidence_score"] <= 94
        assert ev["timing"]["start_date"] <= ev["timing"]["peak_date"] <= ev["timing"]["end_date"]
        assert len(ev["meaning"]) > 10
        assert len(ev["assessment"]) > 20

    # Also verify Kakshya ranges 1..8 and node handling
    chart = client.post("/api/v1/chart", json=payload).json()
    assert "event_forecast" in chart
    sat_k = compute_kakshya_status(chart["natal"], "Saturn", 1.0)
    assert sat_k["kakshya_index"] == 1
    assert sat_k["kakshya_lord"] == "Saturn"
    assert isinstance(sat_k["has_bindu"], bool)
    rahu_k = compute_kakshya_status(chart["natal"], "Rahu", 10.0)
    assert rahu_k["has_bindu"] is None


def test_ayanamsa_diff_and_btr():
    base = {
        "full_name": "Calibration Test",
        "birth_date": "1992-08-14",
        "birth_time": "07:35",
        "place_name": "Mumbai, India",
        "latitude": 19.0760,
        "longitude": 72.8777,
        "iana_timezone": "Asia/Kolkata",
        "ayanamsa": "LAHIRI",
    }

    ad = client.post("/api/v1/ayanamsa-diff", json=base)
    assert ad.status_code == 200
    adata = ad.json()
    assert adata["stability_verdict"] in ("CONSISTENT", "MODERATELY_SENSITIVE", "BORDERLINE_SENSITIVE")
    assert len(adata["comparisons"]) == 6
    assert adata["comparisons"][0]["key"] == "LAHIRI"
    assert adata["comparisons"][0]["delta_from_lahiri_arcmin"] == 0.0
    assert "sign_boundary_arcmin" in adata["boundary_distances"]["lagna"]

    btr = client.post("/api/v1/btr", json={
        **base,
        "window_minutes": 15,
        "step_minutes": 1,
        "events": [
            {"category": "CAREER", "event_date": "2015-07-01", "description": "First job"},
            {"category": "RELOCATION", "event_date": "2019-09-15", "description": "Moved city"},
            {"category": "MARRIAGE", "event_date": "2022-11-20", "description": "Wedding"},
        ],
    })
    assert btr.status_code == 200
    bdata = btr.json()
    assert bdata["candidates_scanned"] == 31
    assert bdata["recorded_time_result"]["offset_minutes"] == 0
    assert bdata["confidence_status"] in ("FLAT_PLATEAU", "RECORDED_SUPPORTED", "SHIFT_SUGGESTED")
    assert 1 <= len(bdata["top_candidates"]) <= 5
    for cand in bdata["top_candidates"]:
        assert 0.0 <= cand["score_pct"] <= 100.0
        assert len(cand["event_breakdown"]) == 3


def test_concern_answer_routing_and_safety():
    base = {
        "full_name": "Concern Test",
        "birth_date": "1992-08-14",
        "birth_time": "07:35",
        "place_name": "Mumbai, India",
        "latitude": 19.0760,
        "longitude": 72.8777,
        "iana_timezone": "Asia/Kolkata",
        "ayanamsa": "LAHIRI",
        "as_of_date": "2026-12-26",
    }

    # 1. Weighted domain routing: "career delay" must rank CAREER first (not MARRIAGE)
    r1 = client.post("/api/v1/diagnose", json={
        **base,
        "user_concern": "Why is there career delay and when will I get a promotion?",
    })
    assert r1.status_code == 200
    d1 = r1.json()
    assert d1["meta"]["engine_version"] == "2.9.0"
    ca = d1["concern_answer"]
    assert ca is not None
    assert ca["matched_explicitly"] is True
    assert ca["matched_domains"][0]["domain"] == "CAREER"
    assert "TIMING" in ca["detected_intents"]
    assert "CAUSE" in ca["detected_intents"]
    assert len(ca["direct_answer"]) > 30
    assert len(ca["timing_shifts"]) >= 1
    assert all(rem["category"] != "GEMSTONE" for rem in ca["remedies"])
    assert len(ca["practical_steps"]) >= 1

    # 2. Empty concern yields None
    r2 = client.post("/api/v1/diagnose", json={**base, "user_concern": ""})
    assert r2.status_code == 200
    assert r2.json()["concern_answer"] is None

    # 3. Unmatched concern falls back gracefully to highest-pressure active domains
    r3 = client.post("/api/v1/diagnose", json={**base, "user_concern": "Feeling uncertain overall"})
    assert r3.status_code == 200
    ca3 = r3.json()["concern_answer"]
    assert ca3 is not None
    assert ca3["matched_explicitly"] is False
    assert len(ca3["matched_domains"]) >= 1


def test_daily_weekly_yearly_forecasts():
    payload = {
        "full_name": "Forecast Test",
        "birth_date": "1992-08-14",
        "birth_time": "07:35",
        "place_name": "Mumbai, India",
        "latitude": 19.0760,
        "longitude": 72.8777,
        "iana_timezone": "Asia/Kolkata",
        "ayanamsa": "LAHIRI",
        "target_date": "2026-12-26",
        "target_year": 2027,
    }
    resp = client.post("/api/v1/forecasts", json=payload)
    assert resp.status_code == 200
    fc = resp.json()

    assert fc["as_of_date"] == "2026-12-26"
    assert fc["year"] == 2027

    # Daily checks
    daily = fc["daily"]
    assert 20 <= daily["score"] <= 92
    assert len(daily["areas"]) == 4
    assert len(daily["active_sky"]) == 7
    assert "tithi" in daily["panchang"]
    assert "abhijit_muhurta" in daily["panchang"]
    assert "rahu_kaal" in daily["panchang"]

    # Weekly checks
    weekly = fc["weekly"]
    assert len(weekly["days"]) == 7
    assert weekly["best_day"]["score"] >= weekly["cautious_day"]["score"]
    assert weekly["trend"] in ("RISING", "STEADY", "EASING")

    # Yearly checks
    yearly = fc["yearly"]
    assert yearly["year"] == 2027
    assert len(yearly["months"]) == 12
    assert len(yearly["best_months"]) == 3
    assert len(yearly["watchful_months"]) == 2
    assert yearly["varshaphal"] is not None
    assert "muntha" in yearly["varshaphal"]

    # Embedded inside /api/v1/diagnose too
    diag = client.post("/api/v1/diagnose", json={**payload, "as_of_date": "2026-12-26"})
    assert diag.status_code == 200
    assert "forecasts" in diag.json()


def test_full_panchang_surya_and_drik():
    # 1. Verify Kanchi Peetha PDF Ugadi 2017-03-28 (Sri Hemalamba, Shaka 1939, Chaitra Shukla Pratipada)
    ugadi = client.post("/api/v1/panchang/full", json={
        "date": "2017-03-28",
        "latitude": 17.3850,
        "longitude": 78.4867,
        "iana_timezone": "Asia/Kolkata",
        "method": "SURYA_SIDDHANTA",
    })
    assert ugadi.status_code == 200
    ud = ugadi.json()
    assert ud["method"] == "SURYA_SIDDHANTA"
    assert ud["epoch"]["shaka_samvat"] == 1939
    assert ud["epoch"]["amanta_month"] == "Chaitra"
    assert ud["pancha_anga"]["tithi"]["name"].startswith("Shukla Pratipada")

    # 2. Verify today 2026-12-26 New Delhi (Drik Parabhava Shaka 1948 + Surya Siddhanta side-by-side)
    today = client.post("/api/v1/panchang/full", json={
        "date": "2026-12-26",
        "latitude": 28.6139,
        "longitude": 77.2090,
        "iana_timezone": "Asia/Kolkata",
        "method": "SURYA_SIDDHANTA",
    })
    assert today.status_code == 200
    td = today.json()
    assert td["epoch"]["shaka_samvat"] == 1948
    assert td["epoch"]["samvatsara"] == "Parabhava"
    assert td["comparison"]["surya_tithi"] == td["pancha_anga"]["tithi"]["name"]
    assert "Krishna Tritiya" in td["comparison"]["drik_tithi"]
    assert td["comparison"]["drik_nakshatra"] == "Pushya"
    assert len(td["choghadiya"]["day"]) == 8
    assert len(td["gowri_panchangam"]["day"]) == 8
    assert len(td["horas"]["day"]) == 12
    assert len(td["horas"]["night"]) == 12
    assert len(td["udaya_lagna"]) >= 12
    assert any(x["name"] == "Rahu Kalam" for x in td["inauspicious_timings"])
    assert any(x["name"] == "Abhijit Muhurta" for x in td["auspicious_timings"])

    # 3. Verify Drik toggle mode works identically
    drik = client.post("/api/v1/panchang/full", json={
        "date": "2026-12-26",
        "latitude": 28.6139,
        "longitude": 77.2090,
        "iana_timezone": "Asia/Kolkata",
        "method": "DRIK_GANITA",
    })
    assert drik.status_code == 200
    assert drik.json()["method"] == "DRIK_GANITA"
    assert drik.json()["pancha_anga"]["nakshatra"]["name"] == "Pushya"


def test_rajouri_monthly_panchang_and_festivals():
    # 1. Verify Rajouri, Katra & Poonch are searchable
    places_resp = client.get("/api/v1/places/search?q=rajouri")
    assert places_resp.status_code == 200
    places = places_resp.json()["places"]
    assert any(p["name"] == "Rajouri" and p["admin1"] == "Jammu & Kashmir" for p in places)
    raj = next(p for p in places if p["name"] == "Rajouri")
    assert abs(raj["lat"] - 33.3778) < 0.01
    assert abs(raj["lon"] - 74.3152) < 0.01

    assert any(p["name"] == "Katra" for p in client.get("/api/v1/places/search?q=katra").json()["places"])
    assert any(p["name"] == "Poonch" for p in client.get("/api/v1/places/search?q=poonch").json()["places"])

    # 2. Verify Rajouri daily Panchang (2027-01-22 Pausha Purnima)
    day_resp = client.post("/api/v1/panchang/full", json={
        "date": "2027-01-22",
        "latitude": raj["lat"],
        "longitude": raj["lon"],
        "iana_timezone": raj["tz"],
        "method": "DRIK_GANITA",
    })
    assert day_resp.status_code == 200
    dd = day_resp.json()
    assert dd["pancha_anga"]["tithi"]["name"] == "Shukla Purnima"
    assert "07:3" in dd["astronomy"]["sunrise"]

    # 3. Verify monthly calendar for Rajouri (Jan 2027 — 31 days)
    mon_resp = client.post("/api/v1/panchang/month", json={
        "year": 2027,
        "month": 1,
        "latitude": raj["lat"],
        "longitude": raj["lon"],
        "iana_timezone": raj["tz"],
        "method": "DRIK_GANITA",
    })
    assert mon_resp.status_code == 200
    md = mon_resp.json()
    assert md["num_days"] == 31
    assert len(md["days"]) == 31
    day_22 = next(d for d in md["days"] if d["day"] == 22)
    assert day_22["tithi_name"] == "Shukla Purnima"
    assert day_22["purnimanta_month"] == "Pausha"
    assert any("Purnima" in t["title"] for t in day_22["tags"])

    # 4. Verify Adhika Jyeshtha detection in May 2026
    may26 = client.post("/api/v1/panchang/month", json={
        "year": 2026,
        "month": 5,
        "latitude": raj["lat"],
        "longitude": raj["lon"],
        "iana_timezone": raj["tz"],
        "method": "DRIK_GANITA",
    }).json()
    assert any("Adhika" in m for m in may26["amanta_months"])

    # 5. Verify annual festivals for Rajouri (2027, both Drik & Surya Siddhanta)
    fest_drik = client.post("/api/v1/panchang/festivals", json={
        "year": 2027,
        "latitude": raj["lat"],
        "longitude": raj["lon"],
        "iana_timezone": raj["tz"],
        "method": "DRIK_GANITA",
    })
    assert fest_drik.status_code == 200
    fd = fest_drik.json()
    assert fd["counts"]["ekadashi"] == 24
    assert fd["counts"]["sankranti"] == 12
    assert fd["counts"]["major_festivals"] >= 28
    diwali = next(f for f in fd["major_festivals"] if "Diwali / Kali Puja" in f["title"])
    assert diwali["date"] == "2027-10-29"
    assert diwali["purnimanta_month"] == "Kartika"
    assert any("Lohri" in f["title"] for f in fd["major_festivals"])
    assert any("Makara Sankranti" in f["title"] for f in fd["major_festivals"])
    assert any("Sharad Navratri Begins" in f["title"] for f in fd["major_festivals"])
    # All 10 traditions present and Thrissur Pooram fires once
    assert len(fd["traditions"]) == 10
    assert fd["selected_tradition"] == "ALL"
    titles = [f["title"] for f in fd["major_festivals"]]
    assert any("Herath" in t for t in titles)
    assert any("Zyeath Atham" in t for t in titles)
    assert any("Telugu Hanuman Jayanti" in t for t in titles)
    assert any("Varalakshmi Vratam" in t for t in titles)
    assert any("Thaipusam" in t for t in titles)
    assert any("Onam" in t for t in titles)
    assert any("Mahavir Janma Kalyanak" in t for t in titles)
    assert any("Durga Puja" in t for t in titles)
    assert any("Guru Gobind Singh" in t for t in titles)
    assert sum(1 for t in titles if t == "Thrissur Pooram") == 1
    assert any(e.get("is_vaishnava_shifted") for e in fd["ekadashi"])

    # Filtering to a single tradition returns only matching festivals
    tamil = client.post("/api/v1/panchang/festivals", json={
        "year": 2027,
        "latitude": raj["lat"],
        "longitude": raj["lon"],
        "iana_timezone": raj["tz"],
        "method": "DRIK_GANITA",
        "tradition": "TAMIL",
    }).json()
    assert tamil["selected_tradition"] == "TAMIL"
    assert all("TAMIL" in f["traditions"] for f in tamil["major_festivals"])
    assert any("Thaipusam" in f["title"] for f in tamil["major_festivals"])
    assert not any("Herath" in f["title"] for f in tamil["major_festivals"])

    fest_ss = client.post("/api/v1/panchang/festivals", json={
        "year": 2027,
        "latitude": raj["lat"],
        "longitude": raj["lon"],
        "iana_timezone": raj["tz"],
        "method": "SURYA_SIDDHANTA",
    })
    assert fest_ss.status_code == 200
    assert fest_ss.json()["counts"]["ekadashi"] == 24
    assert fest_ss.json()["counts"]["sankranti"] == 12
    assert client.get("/health").json()["version"] == "2.9.0"


def test_hybrid_worldwide_place_search():
    from unittest.mock import patch

    # 1. Comma-separated pre-filled query still finds Rajouri cleanly
    res_comma = client.get("/api/v1/places/search?q=Rajouri%2C%20Jammu%20%26%20Kashmir%2C%20India")
    assert res_comma.status_code == 200
    assert res_comma.json()["places"][0]["name"] == "Rajouri"

    # 2. Local J&K tehsils resolve immediately with India ranked first
    for town in ("Nowshera", "Sunderbani", "Kalakote", "Thanamandi", "Udhampur"):
        r = client.get(f"/api/v1/places/search?q={town}")
        assert r.status_code == 200
        places = r.json()["places"]
        assert len(places) >= 1
        assert places[0]["name"] == town
        assert places[0]["country_code"] == "IN"

    # 3. Remote Open-Meteo results merge cleanly and deduplicate local matches
    fake_remote = (
        {"id": 99901, "name": "Tirunelveli", "admin2": "Tirunelveli", "admin1": "Tamil Nadu", "country": "India", "country_code": "IN", "lat": 8.7274, "lon": 77.6838, "tz": "Asia/Kolkata", "_pop": 473000},
        {"id": 99902, "name": "Mumbai", "admin2": "", "admin1": "Maharashtra", "country": "India", "country_code": "IN", "lat": 19.076, "lon": 72.8777, "tz": "Asia/Kolkata", "_pop": 12000000},
    )
    with patch("app.places._fetch_open_meteo_places", return_value=fake_remote):
        merged = search_places("Tirunelveli", limit=10, use_remote=True)
        assert any(p["name"] == "Tirunelveli" and p["tz"] == "Asia/Kolkata" for p in merged)
        assert "_pop" not in merged[0]

    # 4. Graceful offline fallback when remote lookup returns empty
    with patch("app.places._fetch_open_meteo_places", return_value=()):
        offline = search_places("Rajouri", limit=5, use_remote=True)
        assert offline[0]["name"] == "Rajouri"


def test_nadi_report_calculators_sky_and_rashifal():
    birth = {
        "full_name": "Arjun Sharma",
        "birth_date": "1992-08-14",
        "birth_time": "07:35",
        "place_name": "Rajouri, Jammu & Kashmir, India",
        "latitude": 33.3778,
        "longitude": 74.3152,
        "iana_timezone": "Asia/Kolkata",
        "ayanamsa": "LAHIRI",
        "as_of_date": "2026-12-26",
    }

    # 1. Full 11-Area BNN Nadi Report
    nr = client.post("/api/v1/nadi-report", json=birth)
    assert nr.status_code == 200
    nd = nr.json()
    assert len(nd["life_areas"]) == 11
    assert nd["destiny_vs_free_will"]["prarabdha_pct"] + nd["destiny_vs_free_will"]["kriyamana_pct"] == 100
    assert len(nd["foundation"]["planets"]) == 9
    assert all(r["category"] == "NON_GEMSTONE_UPAYA" for r in nd["remedies"])
    assert "rahu" in nd["nodal_axis"] and "ketu" in nd["nodal_axis"]
    assert "sade_sati" in nd["dosha_snapshot"]

    # 2. Numerology + Lo Shu Grid + Lucky Number + Compatibility
    num = client.post("/api/v1/calculators/numerology", json={
        "full_name": "Arjun Sharma",
        "birth_date": "1992-08-14",
        "lucky_input": "JK11AB1234",
        "partner_name": "Priya Verma",
        "partner_dob": "1994-05-20",
        "as_of_date": "2026-12-26",
    })
    assert num.status_code == 200
    nm = num.json()
    assert nm["mulank"]["number"] == 5  # 1+4 = 5
    assert 1 <= nm["bhagyank"]["number"] <= 9
    assert len(nm["lo_shu_grid"]["layout"]) == 3
    assert len(nm["lo_shu_grid"]["planes"]) == 8
    assert nm["lucky_number_check"] is not None
    assert nm["compatibility"] is not None and 0 <= nm["compatibility"]["overall_score"] <= 100

    # 3. Baby Name Nakshatra Aksharas (27 x 4 = 108)
    bn = client.get("/api/v1/calculators/baby-names")
    assert bn.status_code == 200
    assert bn.json()["total_nakshatras"] == 27
    assert sum(len(x["padas"]) for x in bn.json()["items"]) == 108

    # 4. Dual-Zodiac Vedic vs Western + Returns
    dz = client.post("/api/v1/calculators/dual-zodiac", json=birth)
    assert dz.status_code == 200
    dzd = dz.json()
    assert len(dzd["comparison"]) == 10  # Lagna + 9 Grahas
    assert len(dzd["returns"]["saturn"]) >= 1
    assert len(dzd["returns"]["jupiter"]) >= 1
    assert 1 <= dzd["annual_profection"]["profected_house"] <= 12

    # 5. Live Sky Right Now
    sky = client.get("/api/v1/sky/now?lat=33.3778&lon=74.3152&tz=Asia/Kolkata")
    assert sky.status_code == 200
    sk = sky.json()
    assert len(sk["planets"]) == 9
    assert isinstance(sk["mercury_retrograde"], bool)
    assert 0.0 <= sk["moon_phase"]["illumination_pct"] <= 100.0
    assert len(sk["upcoming_ingresses"]) >= 4

    # 6. Eclipses 2027
    ec = client.get("/api/v1/sky/eclipses?year=2027&tz=Asia/Kolkata")
    assert ec.status_code == 200
    ecd = ec.json()
    assert ecd["count"] >= 4
    assert any(e["kind"] == "SOLAR" for e in ecd["eclipses"])
    assert any(e["kind"] == "LUNAR" for e in ecd["eclipses"])

    # 7. Daily 12-Rashi Rashifal
    rf = client.get("/api/v1/rashifal/daily?date=2026-12-26&tz=Asia/Kolkata")
    assert rf.status_code == 200
    rfd = rf.json()
    assert len(rfd["rashis"]) == 12
    assert all(28 <= x["score"] <= 92 for x in rfd["rashis"])




