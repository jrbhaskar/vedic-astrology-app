"""Additional classical Dashas & Chakras: Yogini Dasha (36y), Ashtottari Dasha (108y), and Sudarshana Chakra."""

from __future__ import annotations

from datetime import datetime, timedelta

from ..constants import SIGNS
from ..ephemeris import SOLAR_YEAR_DAYS, get_kp_lords

# Yogini Dasha (36-year cycle)
YOGINI_ORDER = [
    ("Mangala", "Moon", 1),
    ("Pingala", "Sun", 2),
    ("Dhanya", "Jupiter", 3),
    ("Bhramari", "Mars", 4),
    ("Bhadrika", "Mercury", 5),
    ("Ulka", "Saturn", 6),
    ("Siddha", "Venus", 7),
    ("Sankata", "Rahu", 8),
]

# Ashtottari Dasha (108-year cycle — 8 planets, no Ketu)
ASHTOTTARI_ORDER = [
    ("Sun", 6),
    ("Moon", 15),
    ("Mars", 8),
    ("Mercury", 17),
    ("Saturn", 10),
    ("Jupiter", 19),
    ("Rahu", 12),
    ("Venus", 21),
]

# Mapping of 28-Nakshatra-basis (0..26 standard) into Ashtottari lord index
ASHTOTTARI_START_GROUPS = [
    (5, 8, 0),    # Ardra..Ashlesha -> Sun
    (9, 11, 1),   # Magha..Uttara Phalguni -> Moon
    (12, 14, 2),  # Hasta..Swati -> Mars
    (15, 18, 3),  # Vishakha..Mula -> Mercury
    (19, 21, 4),  # P.Ashadha..Shravana -> Saturn (incl. Abhijit conceptually)
    (22, 24, 5),  # Dhanishta..P.Bhadra -> Jupiter
    (25, 26, 6),  # U.Bhadra..Revati -> Rahu (with Ashwini)
    (0, 1, 6),    # Ashwini..Bharani -> Rahu/Venus group
    (2, 4, 7),    # Krittika..Mrigashira -> Venus
]


def compute_yogini_dasha(birth_utc: datetime, moon_lon: float, as_of_utc: datetime) -> dict:
    """Compute 36-year Yogini Dasha cycles starting from (Moon Nakshatra number + 3) % 8."""
    nak_info = get_kp_lords(moon_lon)
    nak_num = nak_info["nakshatra_index"] + 1  # 1..27
    start_idx = (nak_num + 3) % 8
    # Note: 0 maps to Sankata (index 7)
    start_idx = 7 if start_idx == 0 else start_idx - 1

    progress = nak_info["nakshatra_progress"]
    first_name, first_lord, first_yrs = YOGINI_ORDER[start_idx]
    cursor = birth_utc - timedelta(days=first_yrs * progress * SOLAR_YEAR_DAYS)

    periods = []
    # Cover ~108 years (3 full 36-year cycles)
    for step in range(24):
        y_name, y_lord, y_yrs = YOGINI_ORDER[(start_idx + step) % 8]
        end_dt = cursor + timedelta(days=y_yrs * SOLAR_YEAR_DAYS)
        eff_start = birth_utc if step == 0 else cursor
        if (eff_start - birth_utc).days > 105 * SOLAR_YEAR_DAYS:
            break
        periods.append({
            "yogini": y_name,
            "lord": y_lord,
            "years": y_yrs,
            "start": eff_start.date().isoformat(),
            "end": end_dt.date().isoformat(),
            "is_active": eff_start <= as_of_utc < end_dt,
        })
        cursor = end_dt

    active = next((p for p in periods if p["is_active"]), periods[0])
    return {
        "cycle_years": 36,
        "birth_yogini": first_name,
        "active": active,
        "periods": periods,
    }


def compute_ashtottari_dasha(
    birth_utc: datetime,
    moon_lon: float,
    as_of_utc: datetime,
    natal: dict,
    natal_panchang: dict,
) -> dict:
    """Compute 108-year Ashtottari Dasha + classical applicability condition (Rahu in Kendra/Trikona from Lagna lord or Krishna Paksha day / Shukla Paksha night)."""
    nak_info = get_kp_lords(moon_lon)
    nak_idx = nak_info["nakshatra_index"]
    progress = nak_info["nakshatra_progress"]

    start_i = 0
    for lo, hi, idx in ASHTOTTARI_START_GROUPS:
        if lo <= nak_idx <= hi:
            start_i = idx
            break

    first_lord, first_yrs = ASHTOTTARI_ORDER[start_i]
    cursor = birth_utc - timedelta(days=first_yrs * progress * SOLAR_YEAR_DAYS)

    periods = []
    for step in range(10):
        lord, yrs = ASHTOTTARI_ORDER[(start_i + step) % 8]
        end_dt = cursor + timedelta(days=yrs * SOLAR_YEAR_DAYS)
        eff_start = birth_utc if step == 0 else cursor
        periods.append({
            "lord": lord,
            "years": yrs,
            "start": eff_start.date().isoformat(),
            "end": end_dt.date().isoformat(),
            "is_active": eff_start <= as_of_utc < end_dt,
        })
        cursor = end_dt

    p_map = {p["name"]: p for p in natal["planets"]}
    lagna_lord = natal["ascendant"]["sign_lord"]
    rahu_from_ll = (p_map["Rahu"]["sign_index"] - p_map[lagna_lord]["sign_index"]) % 12 + 1
    is_day = p_map["Sun"]["house_whole_sign"] in (7, 8, 9, 10, 11, 12)
    paksha = natal_panchang.get("paksha", "Shukla")
    applicable = rahu_from_ll in (1, 4, 5, 7, 9, 10) or (paksha == "Krishna" and is_day) or (paksha == "Shukla" and not is_day)

    active = next((p for p in periods if p["is_active"]), periods[0])
    return {
        "cycle_years": 108,
        "classically_applicable": applicable,
        "applicability_note": (
            "Ashtottari conditions met (Rahu angle from Lagna lord or Paksha/Day-Night rule)."
            if applicable
            else "Shown for cross-reference; Vimshottari remains primary for this chart."
        ),
        "active": active,
        "periods": periods,
    }


def compute_sudarshana_chakra(natal: dict) -> dict:
    """
    Build the classical 3-ring Sudarshana Chakra comparing House 1..12 simultaneously
    from Lagna (Self/Body), Moon (Mind), and Sun (Soul/Vitality).
    """
    asc_sign = natal["ascendant"]["sign_index"]
    moon_sign = next(p["sign_index"] for p in natal["planets"] if p["name"] == "Moon")
    sun_sign = next(p["sign_index"] for p in natal["planets"] if p["name"] == "Sun")

    by_sign: dict[int, list[str]] = {s: [] for s in range(12)}
    for p in natal["planets"]:
        by_sign[p["sign_index"]].append(p["abbr"])

    rings = []
    for h in range(1, 13):
        ls = (asc_sign + h - 1) % 12
        ms = (moon_sign + h - 1) % 12
        ss = (sun_sign + h - 1) % 12
        rings.append({
            "house": h,
            "lagna_sign": SIGNS[ls]["name"],
            "lagna_planets": by_sign[ls],
            "moon_sign": SIGNS[ms]["name"],
            "moon_planets": by_sign[ms],
            "sun_sign": SIGNS[ss]["name"],
            "sun_planets": by_sign[ss],
        })

    return {"rings": rings}
