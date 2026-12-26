"""Tajika / Varshaphal (Annual Solar Return) analyzer: exact return time, Muntha, Varshesh, Tajika Yogas, and Mudda Dasha."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from ..constants import SEVEN_PLANETS, SIGNS, VIMSHOTTARI_ORDER, VIMSHOTTARI_YEARS
from ..ephemeris import (
    SOLAR_YEAR_DAYS,
    angular_diff,
    compute_panchang,
    compute_sidereal_positions,
    get_kp_lords,
)

# Classical Tajika Deeptamsa (orb of influence in degrees)
TAJIKA_ORBS = {
    "Sun": 15.0,
    "Moon": 12.0,
    "Mars": 8.0,
    "Mercury": 7.0,
    "Jupiter": 9.0,
    "Venus": 7.0,
    "Saturn": 9.0,
}

# Classical Tajika aspects (degrees)
TAJIKA_FRIENDLY_ASPECTS = {60.0, 120.0}
TAJIKA_HARD_ASPECTS = {0.0, 90.0, 180.0}


def _signed_lon_diff(target: float, current: float) -> float:
    """Signed shortest angle (target - current) in (-180, 180]."""
    d = (target - current + 180.0) % 360.0 - 180.0
    return d


def find_solar_return_utc(
    natal_sun_lon: float,
    target_year: int,
    birth_month: int,
    birth_day: int,
    lat: float,
    lon: float,
    ayanamsa: str = "LAHIRI",
    node_type: str = "TRUE_NODE",
) -> datetime:
    """Find the exact UTC instant in `target_year` when sidereal Sun == natal sidereal Sun (within < 0.0005°)."""
    # Start near the birthday in target_year (noon UTC)
    safe_day = min(birth_day, 28) if birth_month == 2 else birth_day
    guess = datetime(target_year, birth_month, safe_day, 12, 0, 0, tzinfo=timezone.utc)

    for _ in range(14):
        pos = compute_sidereal_positions(guess, lat, lon, ayanamsa, node_type, "WHOLE_SIGN")
        cur_sun = next(p["longitude"] for p in pos["planets"] if p["name"] == "Sun")
        diff = _signed_lon_diff(natal_sun_lon, cur_sun)
        if abs(diff) < 0.0003:
            break
        # Sun moves ~0.9856°/day
        guess = guess + timedelta(days=diff / 0.985647)
    return guess


def _detect_tajika_yogas(varsha_chart: dict) -> list[dict]:
    """Detect applying Ithasala (favorable/manifesting) and separating Ishrafa yogas between planet pairs."""
    p_list = [p for p in varsha_chart["planets"] if p["name"] in SEVEN_PLANETS]
    yogas: list[dict] = []

    for i in range(len(p_list)):
        for j in range(i + 1, len(p_list)):
            p1, p2 = p_list[i], p_list[j]
            # Faster vs slower planet by absolute daily speed
            fast, slow = (p1, p2) if abs(p1["speed"]) >= abs(p2["speed"]) else (p2, p1)
            orb = (TAJIKA_ORBS[fast["name"]] + TAJIKA_ORBS[slow["name"]]) / 2.0
            diff = angular_diff(fast["longitude"], slow["longitude"])

            matched_aspect = None
            for ang in (0.0, 60.0, 90.0, 120.0, 180.0):
                if abs(diff - ang) <= orb:
                    matched_aspect = ang
                    break
            if matched_aspect is None:
                continue

            # Check if fast planet is applying toward exact aspect (simple 1-hour step estimate)
            f_next = (fast["longitude"] + fast["speed"] / 24.0) % 360.0
            s_next = (slow["longitude"] + slow["speed"] / 24.0) % 360.0
            next_diff = angular_diff(f_next, s_next)
            applying = abs(next_diff - matched_aspect) < abs(diff - matched_aspect)

            aspect_name = {0.0: "Conjunction", 60.0: "Sextile", 90.0: "Square", 120.0: "Trine", 180.0: "Opposition"}[matched_aspect]
            nature = "Supportive" if matched_aspect in TAJIKA_FRIENDLY_ASPECTS else "Intense/Action"

            yogas.append({
                "name": "Ithasala" if applying else "Ishrafa",
                "pair": f"{fast['name']} – {slow['name']}",
                "aspect": aspect_name,
                "orb_deg": round(abs(diff - matched_aspect), 2),
                "effect": (
                    f"Applying {nature.lower()} connection — signals active unfolding of {fast['name']}/{slow['name']} house themes this year."
                    if applying
                    else f"Separating connection — momentum on this {fast['name']}/{slow['name']} theme is receding or already initiated."
                ),
            })

    yogas.sort(key=lambda y: (0 if y["name"] == "Ithasala" else 1, y["orb_deg"]))
    return yogas[:10]


def _compute_mudda_dasha(return_utc: datetime, varsha_moon_lon: float) -> list[dict]:
    """Mudda Dasha compresses the 120-year Vimshottari sequence proportionally into 1 solar year (365.2425 days)."""
    nak = get_kp_lords(varsha_moon_lon)
    order_names = [p for p, _ in VIMSHOTTARI_ORDER]
    start_idx = order_names.index(nak["star_lord"])
    progress = nak["nakshatra_progress"]

    # First lord balance fraction scaled to 1 year
    first_lord = order_names[start_idx]
    scale = SOLAR_YEAR_DAYS / 120.0
    cursor = return_utc - timedelta(days=VIMSHOTTARI_YEARS[first_lord] * progress * scale)
    now_utc = datetime.now(timezone.utc)

    periods = []
    for k in range(9):
        lord = order_names[(start_idx + k) % 9]
        days = VIMSHOTTARI_YEARS[lord] * scale
        end_dt = cursor + timedelta(days=days)
        eff_start = return_utc if k == 0 else cursor
        if end_dt > return_utc:
            periods.append({
                "lord": lord,
                "days": round(days, 1),
                "start": eff_start.date().isoformat(),
                "end": end_dt.date().isoformat(),
                "is_active": eff_start <= now_utc < end_dt,
            })
        cursor = end_dt
    return periods


def compute_varshaphal(
    natal: dict,
    birth_date: str,
    target_year: int,
    lat: float,
    lon: float,
    iana_tz: str,
    ayanamsa: str = "LAHIRI",
    node_type: str = "TRUE_NODE",
) -> dict:
    """Compute annual Tajika Varshaphal chart, Muntha, Varshesh, Mudda Dasha, and Tajika Yogas."""
    by, bm, bd = [int(x) for x in birth_date.split("-")]
    completed_years = max(0, target_year - by)
    natal_sun_lon = next(p["longitude"] for p in natal["planets"] if p["name"] == "Sun")

    return_utc = find_solar_return_utc(natal_sun_lon, target_year, bm, bd, lat, lon, ayanamsa, node_type)
    tz = ZoneInfo(iana_tz)
    return_local = return_utc.astimezone(tz)

    varsha_chart = compute_sidereal_positions(return_utc, lat, lon, ayanamsa, node_type, "WHOLE_SIGN")
    vp_map = {p["name"]: p for p in varsha_chart["planets"]}
    panchang = compute_panchang(return_utc, vp_map["Sun"]["longitude"], vp_map["Moon"]["longitude"], lat, lon, iana_tz)

    # Muntha progresses 1 sign per completed year from natal Lagna
    natal_lagna_sign = natal["ascendant"]["sign_index"]
    muntha_sign = (natal_lagna_sign + completed_years) % 12
    muntha_house = (muntha_sign - varsha_chart["ascendant"]["sign_index"]) % 12 + 1
    muntha_lord = SIGNS[muntha_sign]["lord"]

    # Classical Pancha-Adhikari (5 office-bearers vying for Varshesh / Lord of the Year)
    varsha_lagna_lord = varsha_chart["ascendant"]["sign_lord"]
    natal_lagna_lord = natal["ascendant"]["sign_lord"]
    vara_lord = panchang["vara_lord"]
    is_day = vp_map["Sun"]["house_whole_sign"] in (7, 8, 9, 10, 11, 12)
    tri_rashi_map = {
        "Fire": ("Sun", "Jupiter"),
        "Earth": ("Venus", "Moon"),
        "Air": ("Saturn", "Mercury"),
        "Water": ("Venus", "Mars"),
    }
    varsha_element = SIGNS[varsha_chart["ascendant"]["sign_index"]]["element"]
    tri_rashi_lord = tri_rashi_map[varsha_element][0 if is_day else 1]

    candidates = list(dict.fromkeys([muntha_lord, varsha_lagna_lord, natal_lagna_lord, vara_lord, tri_rashi_lord]))
    # Pick Varshesh as highest-dignity candidate among those aspecting/supporting Varsha Lagna
    scored_candidates = []
    for c in candidates:
        cp = vp_map[c]
        score = cp["dignity_score"] * 100.0 + (20.0 if cp["house_whole_sign"] in (1, 4, 5, 7, 9, 10, 11) else 0.0)
        if cp["is_combust"]:
            score -= 18.0
        scored_candidates.append((score, c))
    scored_candidates.sort(key=lambda x: -x[0])
    varshesh = scored_candidates[0][1]

    if muntha_house in (1, 2, 3, 5, 9, 10, 11):
        muntha_verdict = "Supportive year placement — favors progress, recognition, and initiative."
    elif muntha_house in (4, 6, 7, 8, 12):
        muntha_verdict = "Challenging/restructuring placement — pace commitments and focus on health, home, and stability."
    else:
        muntha_verdict = "Balanced placement."

    return {
        "target_year": target_year,
        "completed_years": completed_years,
        "solar_return_utc": return_utc.isoformat(),
        "solar_return_local": return_local.strftime("%Y-%m-%d %H:%M:%S %Z"),
        "varsha_lagna": varsha_chart["ascendant"]["sign"],
        "varsha_lagna_lord": varsha_lagna_lord,
        "muntha": {
            "sign": SIGNS[muntha_sign]["name"],
            "house_in_varsha": muntha_house,
            "lord": muntha_lord,
            "verdict": muntha_verdict,
        },
        "varshesh": varshesh,
        "pancha_adhikari": {
            "muntha_lord": muntha_lord,
            "varsha_lagna_lord": varsha_lagna_lord,
            "natal_lagna_lord": natal_lagna_lord,
            "din_ratri_lord": vara_lord,
            "tri_rashi_lord": tri_rashi_lord,
        },
        "varsha_chart": varsha_chart,
        "tajika_yogas": _detect_tajika_yogas(varsha_chart),
        "mudda_dasha": _compute_mudda_dasha(return_utc, vp_map["Moon"]["longitude"]),
    }
