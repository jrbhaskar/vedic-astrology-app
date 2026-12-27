"""Muhurta (Electional Astrology) date-range scanner with Tarabala, Chandrabala, Abhijit Muhurta, Rahu Kaal, and Bhadra/Panchak checks."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from ..constants import ordinal
from ..ephemeris import compute_panchang, compute_sidereal_positions, compute_sunrise_sunset

# Classical 9-fold Tarabala (distance from Birth Nakshatra to Day Nakshatra % 9)
TARA_NAMES = {
    1: ("Janma", 45, "Caution — avoid major new risks"),
    2: ("Sampat", 95, "Prosperity & growth — auspicious"),
    3: ("Vipat", 25, "Obstacles/friction — avoid"),
    4: ("Kshema", 90, "Well-being & safety — auspicious"),
    5: ("Pratyari", 25, "Opposition/resistance — avoid"),
    6: ("Sadhaka", 95, "Achievement & success — highly auspicious"),
    7: ("Naidhana (Vadha)", 15, "Adverse — avoid"),
    8: ("Mitra", 85, "Supportive & friendly — auspicious"),
    9: ("Parama Mitra", 95, "Supreme friendliness — highly auspicious"),
}

# Classical Rahu Kaal eighth-segment index (0=Sun .. 6=Sat, weekday() Mon=0..Sun=6)
RAHU_KAAL_SEGMENT = {
    0: 2,  # Monday -> 2nd eighth
    1: 7,  # Tuesday -> 7th
    2: 5,  # Wednesday -> 5th
    3: 6,  # Thursday -> 6th
    4: 4,  # Friday -> 4th
    5: 3,  # Saturday -> 3rd
    6: 8,  # Sunday -> 8th
}

# Event-preferred Nakshatras
EVENT_GOOD_NAKSHATRAS = {
    "GENERAL": {"Ashwini", "Rohini", "Mrigashira", "Punarvasu", "Pushya", "Uttara Phalguni", "Hasta", "Swati", "Anuradha", "Shravana", "Dhanishta", "Uttara Bhadrapada", "Revati"},
    "MARRIAGE": {"Rohini", "Mrigashira", "Magha", "Uttara Phalguni", "Hasta", "Swati", "Anuradha", "Mula", "Uttara Ashadha", "Uttara Bhadrapada", "Revati"},
    "BUSINESS": {"Ashwini", "Rohini", "Punarvasu", "Pushya", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Anuradha", "Shravana", "Dhanishta", "Revati"},
    "PROPERTY": {"Rohini", "Mrigashira", "Uttara Phalguni", "Hasta", "Anuradha", "Uttara Ashadha", "Shravana", "Dhanishta", "Uttara Bhadrapada", "Revati"},
    "GRIHA_PRAVESH": {"Rohini", "Mrigashira", "Uttara Phalguni", "Chitra", "Anuradha", "Uttara Ashadha", "Dhanishta", "Uttara Bhadrapada", "Revati"},
    "UPANAYAN": {"Ashwini", "Mrigashira", "Punarvasu", "Pushya", "Uttara Phalguni", "Hasta", "Chitra", "Swati", "Anuradha", "Shravana", "Dhanishta", "Shatabhisha", "Uttara Bhadrapada", "Revati"},
    "TRAVEL": {"Ashwini", "Mrigashira", "Punarvasu", "Pushya", "Hasta", "Anuradha", "Shravana", "Dhanishta", "Revati"},
}

AVOID_TITHI_NUMBERS = {4, 8, 9, 14}  # Rikta (4,9,14) + Ashtami (8)


def _compute_muhurta_windows(dt_utc: datetime, lat: float, lon: float, iana_tz: str) -> dict:
    """Compute local Abhijit Muhurta (midpoint of solar day ±24m) and Rahu Kaal."""
    tz = ZoneInfo(iana_tz)
    sun_times = compute_sunrise_sunset(dt_utc, lat, lon, iana_tz)
    rise = sun_times["sunrise_utc"]
    sset = sun_times["sunset_utc"]
    if not rise or not sset or sset <= rise:
        return {"sunrise": None, "sunset": None, "abhijit": "Unavailable", "rahu_kaal": "Unavailable"}

    day_sec = (sset - rise).total_seconds()
    seg_sec = day_sec / 8.0
    local_wd = dt_utc.astimezone(tz).weekday()
    rk_idx = RAHU_KAAL_SEGMENT[local_wd] - 1  # 0-based
    rk_start = (rise + timedelta(seconds=rk_idx * seg_sec)).astimezone(tz)
    rk_end = (rise + timedelta(seconds=(rk_idx + 1) * seg_sec)).astimezone(tz)

    mid = rise + timedelta(seconds=day_sec / 2.0)
    muhurta_half = timedelta(seconds=day_sec / 30.0)  # 1/30 of daytime ≈ 24 min
    ab_start = (mid - muhurta_half).astimezone(tz)
    ab_end = (mid + muhurta_half).astimezone(tz)

    return {
        "sunrise": rise.astimezone(tz).strftime("%H:%M"),
        "sunset": sset.astimezone(tz).strftime("%H:%M"),
        "abhijit": f"{ab_start.strftime('%H:%M')} – {ab_end.strftime('%H:%M')}",
        "rahu_kaal": f"{rk_start.strftime('%H:%M')} – {rk_end.strftime('%H:%M')}",
    }


def scan_muhurta_dates(
    natal_moon_sign: int,
    natal_moon_nak_idx: int,
    event_type: str,
    start_date: str,
    days: int,
    lat: float,
    lon: float,
    iana_tz: str,
    ayanamsa: str = "LAHIRI",
) -> dict:
    """Scan up to 60 days from `start_date` and score each day for auspiciousness."""
    ev = event_type.upper()
    if ev not in EVENT_GOOD_NAKSHATRAS:
        ev = "GENERAL"
    good_naks = EVENT_GOOD_NAKSHATRAS[ev]

    days_clamped = max(1, min(60, days))
    tz = ZoneInfo(iana_tz)
    y, m, d = [int(x) for x in start_date.split("-")]
    base_local = datetime(y, m, d, 9, 30, 0, tzinfo=tz)

    rows = []
    for offset in range(days_clamped):
        local_dt = base_local + timedelta(days=offset)
        utc_dt = local_dt.astimezone(timezone.utc)
        pos = compute_sidereal_positions(utc_dt, lat, lon, ayanamsa, "TRUE_NODE", "WHOLE_SIGN")
        p_map = {p["name"]: p for p in pos["planets"]}
        moon = p_map["Moon"]
        sun = p_map["Sun"]

        panchang = compute_panchang(utc_dt, sun["longitude"], moon["longitude"], lat, lon, iana_tz)
        windows = _compute_muhurta_windows(utc_dt, lat, lon, iana_tz)

        # Tarabala (1..9 cycle)
        tara_idx = ((moon["nakshatra_index"] - natal_moon_nak_idx) % 27) % 9 + 1
        tara_name, tara_score, tara_note = TARA_NAMES[tara_idx]

        # Chandrabala (Moon sign distance from natal Moon; 6, 8, 12 considered weak)
        chandra_h = (moon["sign_index"] - natal_moon_sign) % 12 + 1
        chandra_good = chandra_h not in (6, 8, 12)

        # Special caution flags
        flags = []
        if "Bhadra" in panchang["karana"]:
            flags.append("Vishti (Bhadra)")
        if moon["nakshatra_index"] >= 22:  # Dhanishta half..Revati (Panchak)
            flags.append("Panchak")
        if panchang["tithi_number"] in AVOID_TITHI_NUMBERS:
            flags.append(f"Avoid Tithi ({panchang['tithi']})")
        if "Amavasya" in panchang["tithi"]:
            flags.append("Amavasya")
        if not chandra_good:
            flags.append(f"Weak Chandrabala ({ordinal(chandra_h)})")

        # Event Nakshatra bonus
        nak_good = panchang["nakshatra"] in good_naks

        score = int(round(
            0.45 * tara_score
            + (25 if chandra_good else 5)
            + (25 if nak_good else 8)
            - (12 * len([f for f in flags if "Bhadra" in f or "Amavasya" in f or "Avoid Tithi" in f]))
            - (5 if "Panchak" in flags and ev in ("PROPERTY", "TRAVEL") else 0)
        ))
        score = max(5, min(98, score))

        if score >= 78 and not any("Amavasya" in f or "Bhadra" in f for f in flags):
            verdict = "HIGHLY_AUSPICIOUS"
        elif score >= 62:
            verdict = "SUITABLE"
        elif score >= 45:
            verdict = "MODERATE"
        else:
            verdict = "AVOID"

        rows.append({
            "date": local_dt.date().isoformat(),
            "weekday": panchang["vara"],
            "score": score,
            "verdict": verdict,
            "tithi": panchang["tithi"],
            "nakshatra": f"{panchang['nakshatra']} (P{panchang['nakshatra_pada']})",
            "yoga": panchang["yoga"],
            "karana": panchang["karana"],
            "tarabala": f"{tara_name} ({tara_note})",
            "chandrabala_house": chandra_h,
            "chandrabala_ok": chandra_good,
            "nakshatra_ok": nak_good,
            "abhijit_muhurta": windows["abhijit"],
            "rahu_kaal": windows["rahu_kaal"],
            "flags": flags,
        })

    rows.sort(key=lambda r: (-r["score"], r["date"]))
    return {
        "event_type": ev,
        "start_date": start_date,
        "days_scanned": days_clamped,
        "top_dates": rows[:5],
        "all_dates": sorted(rows, key=lambda r: r["date"]),
        "note": "Always avoid Rahu Kaal within a selected date. For weddings/ceremonies, verify exact Lagna Shuddhi with local Panchang.",
    }
