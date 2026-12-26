"""Calculators suite: Numerology (Mulank, Bhagyank, Chaldean & Pythagorean, Lo Shu Grid,
Mobile/Vehicle/House harmony, DOB compatibility), 108 Baby Name Nakshatra Aksharas,
Ghati/Pal converter, and Dual-Zodiac (Sidereal Vedic vs Tropical Western) + Return milestones."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import swisseph as swe

from ..constants import NAKSHATRAS, SIGNS
from ..ephemeris import norm360
from ..places import resolve_local_to_utc

# Chaldean letter values (1..8; 9 traditionally omitted for assignments)
CHALDEAN = {
    "A": 1, "I": 1, "J": 1, "Q": 1, "Y": 1,
    "B": 2, "K": 2, "R": 2,
    "C": 3, "G": 3, "L": 3, "S": 3,
    "D": 4, "M": 4, "T": 4,
    "E": 5, "H": 5, "N": 5, "X": 5,
    "U": 6, "V": 6, "W": 6,
    "O": 7, "Z": 7,
    "F": 8, "P": 8,
}

# Pythagorean letter values (1..9)
PYTHAGOREAN = {
    "A": 1, "J": 1, "S": 1,
    "B": 2, "K": 2, "T": 2,
    "C": 3, "L": 3, "U": 3,
    "D": 4, "M": 4, "V": 4,
    "E": 5, "N": 5, "W": 5,
    "F": 6, "O": 6, "X": 6,
    "G": 7, "P": 7, "Y": 7,
    "H": 8, "Q": 8, "Z": 8,
    "I": 9, "R": 9,
}

VOWELS = {"A", "E", "I", "O", "U"}

NUMBER_PLANET = {
    1: ("Sun", "Leadership, originality, independence, initiative"),
    2: ("Moon", "Sensitivity, cooperation, intuition, balance"),
    3: ("Jupiter", "Wisdom, creativity, teaching, optimism"),
    4: ("Rahu", "Structure, pragmatism, unconventional thinking, persistence"),
    5: ("Mercury", "Communication, adaptability, commerce, curiosity"),
    6: ("Venus", "Harmony, aesthetics, care, material comfort"),
    7: ("Ketu", "Analysis, introspection, research, spirituality"),
    8: ("Saturn", "Discipline, endurance, organization, karma"),
    9: ("Mars", "Courage, humanitarian drive, vitality, completion"),
}

# Classical numeric harmony table (friendly numbers for root 1..9)
FRIENDLY_NUMBERS: dict[int, set[int]] = {
    1: {1, 2, 3, 5, 9},
    2: {1, 2, 3, 5},
    3: {1, 2, 3, 5, 7, 9},
    4: {1, 5, 6, 7, 8},
    5: {1, 2, 3, 5, 6},
    6: {4, 5, 6, 7, 8},
    7: {1, 3, 4, 5, 6},
    8: {4, 5, 6, 7, 8},
    9: {1, 2, 3, 5, 9},
}

LO_SHU_PLANES = [
    ("Mental Plane", [4, 9, 2], "Clarity, memory & analytical thinking"),
    ("Emotional Plane", [3, 5, 7], "Intuition, empathy & spiritual balance"),
    ("Practical Plane", [8, 1, 6], "Execution, stability & material building"),
    ("Thought Plane", [4, 3, 8], "Planning, vision & strategic foresight"),
    ("Will Plane", [9, 5, 1], "Determination, focus & resilience"),
    ("Action Plane", [2, 7, 6], "Energy, responsiveness & follow-through"),
    ("Golden Yog (4–5–6)", [4, 5, 6], "Balanced fortune, wealth & practicality"),
    ("Silver Yog (2–5–8)", [2, 5, 8], "Property, emotional steadiness & grounded growth"),
]

# Classical 108 Avakahada / Naamkaran starting syllables (27 Nakshatras x 4 Padas)
NAKSHATRA_SYLLABLES: list[list[str]] = [
    ["Chu", "Che", "Cho", "La"],          # Ashwini
    ["Lee", "Lu", "Le", "Lo"],            # Bharani
    ["A", "I", "U", "E"],                 # Krittika
    ["O", "Va", "Vi", "Vu"],              # Rohini
    ["Ve", "Vo", "Ka", "Ke"],             # Mrigashira
    ["Ku", "Gha", "Ng", "Chha"],          # Ardra
    ["Ke", "Ko", "Ha", "Hi"],             # Punarvasu
    ["Hu", "He", "Ho", "Da"],             # Pushya
    ["Di", "Du", "De", "Do"],             # Ashlesha
    ["Ma", "Mi", "Mu", "Me"],             # Magha
    ["Mo", "Ta", "Ti", "Tu"],             # Purva Phalguni
    ["Te", "To", "Pa", "Pi"],             # Uttara Phalguni
    ["Pu", "Sha", "Na", "Tha"],           # Hasta
    ["Pe", "Po", "Ra", "Ri"],             # Chitra
    ["Ru", "Re", "Ro", "Ta"],             # Swati
    ["Ti", "Tu", "Te", "To"],             # Vishakha
    ["Na", "Ni", "Nu", "Ne"],             # Anuradha
    ["No", "Ya", "Yi", "Yu"],             # Jyeshtha
    ["Ye", "Yo", "Bha", "Bhi"],           # Mula
    ["Bhu", "Dha", "Pha", "Dha"],         # Purva Ashadha
    ["Bhe", "Bho", "Ja", "Ji"],           # Uttara Ashadha
    ["Ju", "Je", "Jo", "Gha"],            # Shravana
    ["Ga", "Gi", "Gu", "Ge"],             # Dhanishta
    ["Go", "Sa", "Si", "Su"],             # Shatabhisha
    ["Se", "So", "Da", "Di"],             # Purva Bhadrapada
    ["Du", "Tha", "Jha", "Da"],           # Uttara Bhadrapada
    ["De", "Do", "Cha", "Chi"],           # Revati
]

KARMIC_DEBT_NOTES = {
    13: "Karmic Debt 13 — rewards sustained discipline, organization, and steady craft over shortcuts.",
    14: "Karmic Debt 14 — rewards moderation, focus, and balanced freedom.",
    16: "Karmic Debt 16 — invites humility, introspection, and rebuilding stronger foundations.",
    19: "Karmic Debt 19 — rewards self-reliance combined with generous collaboration.",
}


def _reduce_root(n: int, preserve_master: bool = False) -> int:
    val = abs(int(n))
    while val > 9:
        if preserve_master and val in (11, 22, 33):
            return val
        val = sum(int(d) for d in str(val))
    return val


def _name_totals(name: str, table: dict[str, int], subset: set[str] | None = None) -> int:
    total = 0
    for ch in (name or "").upper():
        if ch not in table:
            continue
        if subset is not None and ch not in subset:
            continue
        total += table[ch]
    return total


def _number_compatibility(a: int, b: int) -> dict:
    ra = _reduce_root(a)
    rb = _reduce_root(b)
    if ra == 0 or rb == 0:
        return {"score": 0, "verdict": "ENTER_BOTH", "note": "Provide valid values to compare."}
    f_a = rb in FRIENDLY_NUMBERS.get(ra, set())
    f_b = ra in FRIENDLY_NUMBERS.get(rb, set())
    if ra == rb:
        return {"score": 88, "verdict": "EXCELLENT", "note": f"Same vibration ({ra}–{rb}): strong instinctive alignment."}
    if f_a and f_b:
        return {"score": 84, "verdict": "HARMONIOUS", "note": f"Mutually friendly numbers ({ra} & {rb})."}
    if f_a or f_b:
        return {"score": 66, "verdict": "BALANCED", "note": f"Partial synergy between {ra} and {rb}; communication keeps balance."}
    return {"score": 45, "verdict": "CONTRASTING", "note": f"Contrasting numbers ({ra} & {rb}); mutual patience helps bridge different styles."}


def _lo_shu_grid(birth_d: date) -> dict:
    digits_str = f"{birth_d.day:02d}{birth_d.month:02d}{birth_d.year:04d}"
    counts = {i: 0 for i in range(1, 10)}
    for ch in digits_str:
        d = int(ch)
        if 1 <= d <= 9:
            counts[d] += 1
    present = [n for n in range(1, 10) if counts[n] > 0]
    missing = [n for n in range(1, 10) if counts[n] == 0]
    repeating = [{"number": n, "count": counts[n], "planet": NUMBER_PLANET[n][0]} for n in range(1, 10) if counts[n] > 1]
    planes = [
        {"name": name, "numbers": nums, "completed": all(counts[n] > 0 for n in nums), "meaning": meaning}
        for name, nums, meaning in LO_SHU_PLANES
    ]
    # Standard 3x3 Lo Shu visual order
    layout = [[4, 9, 2], [3, 5, 7], [8, 1, 6]]
    return {
        "counts": {str(k): v for k, v in counts.items()},
        "layout": [[{"number": n, "count": counts[n], "planet": NUMBER_PLANET[n][0]} for n in row] for row in layout],
        "present": present,
        "missing": missing,
        "repeating": repeating,
        "planes": planes,
    }


def compute_numerology_profile(
    full_name: str,
    birth_date: str,
    lucky_input: str = "",
    partner_name: str = "",
    partner_dob: str = "",
    as_of_date: str | None = None,
) -> dict:
    """Compute Mulank, Bhagyank, Personal Year/Month/Day, Chaldean & Pythagorean name
    numerology, Lo Shu Grid, mobile/vehicle/house number harmony, and compatibility."""
    bd = date.fromisoformat(birth_date)
    ref = date.fromisoformat(as_of_date) if as_of_date else date.today()

    mulank = _reduce_root(bd.day)
    full_sum = sum(int(ch) for ch in f"{bd.day:02d}{bd.month:02d}{bd.year:04d}")
    bhagyank = _reduce_root(full_sum)
    life_path_master = _reduce_root(full_sum, preserve_master=True)

    personal_year = _reduce_root(bd.day + bd.month + ref.year)
    personal_month = _reduce_root(personal_year + ref.month)
    personal_day = _reduce_root(personal_month + ref.day)

    ch_total = _name_totals(full_name, CHALDEAN)
    ch_root = _reduce_root(ch_total)
    py_total = _name_totals(full_name, PYTHAGOREAN)
    py_expr = _reduce_root(py_total, preserve_master=True)
    soul_urge_total = _name_totals(full_name, PYTHAGOREAN, VOWELS)
    soul_urge = _reduce_root(soul_urge_total, preserve_master=True)
    consonants = set(PYTHAGOREAN.keys()) - VOWELS
    pers_total = _name_totals(full_name, PYTHAGOREAN, consonants)
    personality = _reduce_root(pers_total, preserve_master=True)

    karmic_debts = [
        KARMIC_DEBT_NOTES[val]
        for val in dict.fromkeys([bd.day, full_sum, ch_total, py_total, soul_urge_total])
        if val in KARMIC_DEBT_NOTES
    ]

    # Lucky/Mobile/Vehicle/House number check (accepts alphanumeric like JK11AB1234 or phone digits)
    lucky_check = None
    cleaned_lucky = (lucky_input or "").strip()
    if cleaned_lucky:
        l_sum = sum(int(ch) for ch in cleaned_lucky if ch.isdigit()) + _name_totals(cleaned_lucky, CHALDEAN)
        l_root = _reduce_root(l_sum)
        if l_root > 0:
            compat_m = _number_compatibility(l_root, mulank)
            compat_b = _number_compatibility(l_root, bhagyank)
            lucky_check = {
                "input": cleaned_lucky,
                "compound": l_sum,
                "root": l_root,
                "planet": NUMBER_PLANET[l_root][0],
                "vs_mulank": compat_m,
                "vs_bhagyank": compat_b,
                "verdict": "FAVORABLE" if (compat_m["score"] + compat_b["score"]) / 2 >= 72 else "NEUTRAL" if (compat_m["score"] + compat_b["score"]) / 2 >= 58 else "MIXED",
            }

    compatibility = None
    if partner_dob and len(partner_dob) == 10:
        pbd = date.fromisoformat(partner_dob)
        p_mulank = _reduce_root(pbd.day)
        p_bhagyank = _reduce_root(sum(int(ch) for ch in f"{pbd.day:02d}{pbd.month:02d}{pbd.year:04d}"))
        dob_match = _number_compatibility(bhagyank, p_bhagyank)
        mulank_match = _number_compatibility(mulank, p_mulank)
        name_match = _number_compatibility(ch_root, _reduce_root(_name_totals(partner_name, CHALDEAN))) if partner_name else None
        scores = [dob_match["score"], mulank_match["score"]] + ([name_match["score"]] if name_match else [])
        compatibility = {
            "partner_name": partner_name or "Partner",
            "partner_dob": partner_dob,
            "partner_mulank": p_mulank,
            "partner_bhagyank": p_bhagyank,
            "overall_score": round(sum(scores) / len(scores)),
            "mulank_match": mulank_match,
            "bhagyank_match": dob_match,
            "name_match": name_match,
        }

    return {
        "full_name": full_name,
        "birth_date": birth_date,
        "as_of_date": ref.isoformat(),
        "mulank": {"number": mulank, "planet": NUMBER_PLANET[mulank][0], "meaning": NUMBER_PLANET[mulank][1]},
        "bhagyank": {"number": bhagyank, "display": str(life_path_master), "compound": full_sum, "planet": NUMBER_PLANET[bhagyank][0], "meaning": NUMBER_PLANET[bhagyank][1]},
        "personal_cycle": {
            "personal_year": {"number": personal_year, "planet": NUMBER_PLANET[personal_year][0], "meaning": NUMBER_PLANET[personal_year][1]},
            "personal_month": {"number": personal_month, "planet": NUMBER_PLANET[personal_month][0]},
            "personal_day": {"number": personal_day, "planet": NUMBER_PLANET[personal_day][0]},
        },
        "name_numerology": {
            "chaldean_compound": ch_total,
            "chaldean_root": ch_root,
            "chaldean_planet": NUMBER_PLANET.get(ch_root, ("—", ""))[0],
            "pythagorean_expression": py_expr,
            "soul_urge": soul_urge,
            "personality": personality,
            "harmony_with_mulank": _number_compatibility(ch_root, mulank) if ch_root else None,
            "harmony_with_bhagyank": _number_compatibility(ch_root, bhagyank) if ch_root else None,
        },
        "lo_shu_grid": _lo_shu_grid(bd),
        "karmic_debts": karmic_debts,
        "lucky_number_check": lucky_check,
        "compatibility": compatibility,
        "friendly_numbers": sorted(FRIENDLY_NUMBERS[mulank] & FRIENDLY_NUMBERS[bhagyank]) or sorted(FRIENDLY_NUMBERS[mulank]),
        "note": "Numerology (Chaldean, Pythagorean & Lo Shu Grid) is a symbolic self-reflection tool and not deterministic science.",
    }


def get_baby_name_syllables(query: str = "") -> dict:
    """Return all 27 Nakshatra x 4 Pada = 108 classical Naamkaran starting syllables."""
    q = (query or "").strip().lower()
    rows = []
    for idx, nak in enumerate(NAKSHATRAS):
        syls = NAKSHATRA_SYLLABLES[idx]
        if q and q not in nak["name"].lower() and not any(q in s.lower() for s in syls):
            continue
        rows.append({
            "index": idx + 1,
            "nakshatra": nak["name"],
            "lord": nak["lord"],
            "deity": nak["deity"],
            "padas": [{"pada": i + 1, "syllable": syls[i]} for i in range(4)],
        })
    return {"total_nakshatras": len(rows), "items": rows}


def _find_return_dates(birth_jd: float, natal_trop_lon: float, body: int, period_days: float, birth_year: int) -> list[dict]:
    """Find past and upcoming tropical/sidereal planetary return dates cleanly."""
    now_year = datetime.now(timezone.utc).year
    results = []
    for cycle in range(1, 9):
        est_jd = birth_jd + cycle * period_days
        est_year = swe.revjul(est_jd)[0]
        if est_year > now_year + 25:
            break
        if est_year < birth_year + 5:
            continue
        # Scan +/- 60 days around expected return for sign-crossing
        lo = est_jd - 70.0
        hi = est_jd + 70.0
        def diff(jd: float) -> float:
            cur = swe.calc_ut(jd, body, swe.FLG_MOSEPH)[0][0]
            d = (cur - natal_trop_lon) % 360.0
            return d - 360.0 if d > 180.0 else d

        found_jd = None
        step = 3.0
        cur_jd = lo
        prev_v = diff(cur_jd)
        while cur_jd < hi:
            nxt_jd = cur_jd + step
            nxt_v = diff(nxt_jd)
            if prev_v <= 0.0 and nxt_v >= 0.0 and abs(nxt_v - prev_v) < 60.0:
                a, b = cur_jd, nxt_jd
                for _ in range(24):
                    mid = 0.5 * (a + b)
                    if diff(mid) < 0.0:
                        a = mid
                    else:
                        b = mid
                found_jd = 0.5 * (a + b)
                break
            cur_jd = nxt_jd
            prev_v = nxt_v
        if found_jd is not None:
            y, m, d, _ = swe.revjul(found_jd)
            results.append({"cycle": cycle, "approx_age": round((found_jd - birth_jd) / 365.2425, 1), "date": f"{y:04d}-{m:02d}-{d:02d}", "is_future": y >= now_year})
    return results


def compute_dual_zodiac_and_returns(
    birth_date: str,
    birth_time: str,
    lat: float,
    lon: float,
    iana_tz: str,
) -> dict:
    """Compare Vedic Sidereal (Lahiri) vs Western Tropical positions and compute
    Birth Moon Phase, Annual Profection, Part of Fortune, and Saturn/Jupiter/Nodal Returns."""
    resolved = resolve_local_to_utc(birth_date, birth_time, iana_tz)
    dt_utc: datetime = resolved["utc_dt"]
    jd = swe.julday(dt_utc.year, dt_utc.month, dt_utc.day, dt_utc.hour + dt_utc.minute / 60.0 + dt_utc.second / 3600.0)

    swe.set_sid_mode(swe.SIDM_LAHIRI, 0.0, 0.0)
    ay = swe.get_ayanamsa_ut(jd)
    _, ascmc = swe.houses(jd, lat, lon, b"W")
    asc_trop = norm360(ascmc[0])
    asc_sid = norm360(asc_trop - ay)

    bodies = [
        ("Sun", swe.SUN), ("Moon", swe.MOON), ("Mars", swe.MARS),
        ("Mercury", swe.MERCURY), ("Jupiter", swe.JUPITER),
        ("Venus", swe.VENUS), ("Saturn", swe.SATURN), ("Rahu", swe.TRUE_NODE),
    ]
    comparison = []
    sun_trop = 0.0
    moon_trop = 0.0
    trop_map: dict[str, float] = {}
    for name, body in bodies:
        res = swe.calc_ut(jd, body, swe.FLG_MOSEPH)[0]
        tl = norm360(res[0])
        sl = norm360(tl - ay)
        trop_map[name] = tl
        if name == "Sun":
            sun_trop = tl
        elif name == "Moon":
            moon_trop = tl
        t_idx = int(tl // 30.0)
        s_idx = int(sl // 30.0)
        comparison.append({
            "planet": name,
            "vedic_sign": SIGNS[s_idx]["name"],
            "vedic_deg": round(sl % 30.0, 2),
            "western_sign": SIGNS[t_idx]["name"],
            "western_deg": round(tl % 30.0, 2),
            "shifted": s_idx != t_idx,
        })

    # Add Ketu & Ascendant
    rahu_t = trop_map["Rahu"]
    ketu_t = norm360(rahu_t + 180.0)
    ketu_s = norm360(ketu_t - ay)
    comparison.append({
        "planet": "Ketu",
        "vedic_sign": SIGNS[int(ketu_s // 30.0)]["name"],
        "vedic_deg": round(ketu_s % 30.0, 2),
        "western_sign": SIGNS[int(ketu_t // 30.0)]["name"],
        "western_deg": round(ketu_t % 30.0, 2),
        "shifted": int(ketu_s // 30.0) != int(ketu_t // 30.0),
    })
    comparison.insert(0, {
        "planet": "Ascendant (Lagna)",
        "vedic_sign": SIGNS[int(asc_sid // 30.0)]["name"],
        "vedic_deg": round(asc_sid % 30.0, 2),
        "western_sign": SIGNS[int(asc_trop // 30.0)]["name"],
        "western_deg": round(asc_trop % 30.0, 2),
        "shifted": int(asc_sid // 30.0) != int(asc_trop // 30.0),
    })

    # Birth Moon Phase
    import math
    elong = norm360(moon_trop - sun_trop)
    illum_pct = round((1.0 - math.cos(math.radians(elong))) * 50.0, 1)
    if elong < 45:
        phase = "New Moon / Waxing Crescent"
    elif elong < 90:
        phase = "Waxing Crescent"
    elif elong < 135:
        phase = "First Quarter"
    elif elong < 180:
        phase = "Waxing Gibbous"
    elif elong < 225:
        phase = "Full Moon / Waning Gibbous"
    elif elong < 270:
        phase = "Waning Gibbous"
    elif elong < 315:
        phase = "Last Quarter"
    else:
        phase = "Balsamic / Waning Crescent"

    # Part of Fortune (Sidereal whole-sign)
    is_day = ((norm360(sun_trop - asc_trop)) >= 180.0)
    pof_sid = norm360(asc_sid + (moon_trop - sun_trop) if is_day else asc_sid + (sun_trop - moon_trop))
    pof_sign = SIGNS[int(pof_sid // 30.0)]

    # Annual Profection (Hellenistic age mod 12)
    today = date.today()
    bd = date.fromisoformat(birth_date)
    age = today.year - bd.year - ((today.month, today.day) < (bd.month, bd.day))
    prof_house = (age % 12) + 1
    prof_sign = SIGNS[(int(asc_sid // 30.0) + prof_house - 1) % 12]

    # Exact Returns (Saturn ~29.457y, Jupiter ~11.862y, Nodal ~18.613y)
    sat_returns = _find_return_dates(jd, trop_map["Saturn"], swe.SATURN, 10759.22, bd.year)
    jup_returns = _find_return_dates(jd, trop_map["Jupiter"], swe.JUPITER, 4332.59, bd.year)
    node_returns = _find_return_dates(jd, rahu_t, swe.TRUE_NODE, 6798.38, bd.year)

    return {
        "ayanamsa_deg": round(ay, 4),
        "shifted_count": sum(1 for row in comparison if row["shifted"]),
        "comparison": comparison,
        "birth_moon_phase": {"name": phase, "illumination_pct": illum_pct, "elongation_deg": round(elong, 1)},
        "part_of_fortune": {"sign": pof_sign["name"], "deg": round(pof_sid % 30.0, 2), "is_day_chart": is_day},
        "annual_profection": {"age": age, "profected_house": prof_house, "sign": prof_sign["name"], "time_lord": prof_sign["lord"]},
        "returns": {
            "saturn": sat_returns[:3],
            "jupiter": jup_returns[:5],
            "nodal": node_returns[:4],
        },
        "note": f"Sidereal (Vedic Lahiri) differs from Tropical (Western) by {ay:.2f}° for this birth date, shifting {sum(1 for r in comparison if r['shifted'])} of {len(comparison)} points.",
    }
