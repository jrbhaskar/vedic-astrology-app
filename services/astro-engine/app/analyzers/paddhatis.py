"""Multi-Paddhati analyzers: KP (Krishnamurti Paddhati), Jaimini Upadesha Sutras, and Lal Kitab."""

from __future__ import annotations

from datetime import datetime, timedelta

from ..constants import LAL_KITAB_PACCA_GHAR, SEVEN_PLANETS, SIGNS
from ..ephemeris import deg_to_dms, get_kp_lords, norm360

# ---------------------------------------------------------------------------
# 1. KP (Krishnamurti Paddhati) Analyzer
# ---------------------------------------------------------------------------


def _find_placidus_house(lon: float, cusps: list[float]) -> int:
    ln = norm360(lon)
    for i in range(12):
        c1 = norm360(cusps[i])
        c2 = norm360(cusps[(i + 1) % 12])
        if c1 <= c2:
            if c1 <= ln < c2:
                return i + 1
        else:
            if ln >= c1 or ln < c2:
                return i + 1
    return 1


def analyze_kp(natal: dict, transit: dict, current_panchang: dict) -> dict:
    """
    Compute KP Placidus cusps with Sign/Star/Sub/Sub-Sub lords, 4-level house significators,
    and Ruling Planets (RP) for `as_of_date`.
    """
    cusps = natal["placidus_cusps"]
    p_map = {p["name"]: p for p in natal["planets"]}

    # Planet placement in Placidus bhavas
    p_bhava = {p["name"]: _find_placidus_house(p["longitude"], cusps) for p in natal["planets"]}

    # Houses owned by each planet based on Placidus cusp sign lords
    cusp_rows = []
    houses_owned_by: dict[str, list[int]] = {p["name"]: [] for p in natal["planets"]}
    for i in range(12):
        clon = cusps[i]
        s_idx = int(clon // 30.0)
        deg = clon - s_idx * 30.0
        sign_lord = SIGNS[s_idx]["lord"]
        kp = get_kp_lords(clon)
        houses_owned_by[sign_lord].append(i + 1)
        cusp_rows.append({
            "cusp": i + 1,
            "longitude": round(clon, 4),
            "sign": SIGNS[s_idx]["name"],
            "dms": deg_to_dms(deg),
            "sign_lord": sign_lord,
            "star_lord": kp["star_lord"],
            "sub_lord": kp["sub_lord"],
            "sub_sub_lord": kp["sub_sub_lord"],
        })

    # 4-Level Significators for each planet (KP hierarchy):
    # A: Houses occupied by Star Lord, B: House occupied by Planet,
    # C: Houses owned by Star Lord, D: Houses owned by Planet
    planet_sigs = {}
    house_sigs: dict[int, list[str]] = {h: [] for h in range(1, 13)}
    for p in natal["planets"]:
        name = p["name"]
        star_lord = p["star_lord"]
        lvl_a = [p_bhava[star_lord]]
        lvl_b = [p_bhava[name]]
        lvl_c = sorted(houses_owned_by.get(star_lord, []))
        lvl_d = sorted(houses_owned_by.get(name, []))
        combined = sorted(set(lvl_a + lvl_b + lvl_c + lvl_d))
        planet_sigs[name] = {
            "bhava": p_bhava[name],
            "star_lord": star_lord,
            "sub_lord": p["sub_lord"],
            "level_a_star_occ": lvl_a,
            "level_b_self_occ": lvl_b,
            "level_c_star_own": lvl_c,
            "level_d_self_own": lvl_d,
            "signifies_houses": combined,
        }
        for h in combined:
            if name not in house_sigs[h]:
                house_sigs[h].append(name)

    # Ruling Planets (RP) at current moment
    t_moon = next(p for p in transit["planets"] if p["name"] == "Moon")
    t_asc = transit["ascendant"]
    ruling_planets = {
        "day_lord": current_panchang["vara_lord"],
        "moon_sign_lord": t_moon["sign_lord"],
        "moon_star_lord": t_moon["star_lord"],
        "lagna_sign_lord": t_asc["sign_lord"],
        "lagna_star_lord": t_asc["star_lord"],
        "unique_list": list(dict.fromkeys([
            current_panchang["vara_lord"],
            t_moon["sign_lord"],
            t_moon["star_lord"],
            t_asc["sign_lord"],
            t_asc["star_lord"],
        ])),
    }

    return {
        "cusps": cusp_rows,
        "planet_significators": planet_sigs,
        "house_significators": house_sigs,
        "ruling_planets": ruling_planets,
    }


# ---------------------------------------------------------------------------
# 2. Jaimini Upadesha Sutras Analyzer
# ---------------------------------------------------------------------------

CHARA_KARAKA_LABELS = [
    ("AK", "Atmakaraka (Soul / Self)"),
    ("AmK", "Amatyakaraka (Career / Minister)"),
    ("BK", "Bhratrukaraka (Siblings / Mentors)"),
    ("MK", "Matrukaraka (Mother / Happiness)"),
    ("PK", "Putrakaraka (Children / Creativity)"),
    ("GK", "Gnatikaraka (Obstacles / Relatives)"),
    ("DK", "Darakaraka (Spouse / Partnerships)"),
]


def _dual_lord(sign_idx: int, p_map: dict) -> str:
    """For Scorpio (Mars/Ketu) and Aquarius (Saturn/Rahu), pick stronger co-lord per Jaimini."""
    if sign_idx == 7:  # Scorpio
        return "Ketu" if p_map["Ketu"]["sign_index"] != 7 else "Mars"
    if sign_idx == 10:  # Aquarius
        return "Rahu" if p_map["Rahu"]["sign_index"] != 10 else "Saturn"
    return SIGNS[sign_idx]["lord"]


def _arudha_of_house(asc_sign: int, house_num: int, p_map: dict) -> int:
    """Calculate Arudha Pada (with Jaimini 1st/7th house exception rule)."""
    h_sign = (asc_sign + house_num - 1) % 12
    lord = SIGNS[h_sign]["lord"]
    lord_sign = p_map[lord]["sign_index"]
    dist = (lord_sign - h_sign) % 12
    pada = (lord_sign + dist) % 12
    # Classical exception: if pada falls in same house or 7th from it, move 10th from pada
    if pada == h_sign or pada == (h_sign + 6) % 12:
        pada = (pada + 9) % 12
    return pada


def compute_chara_dasha(asc_sign: int, birth_date_str: str, as_of_date_str: str, p_map: dict) -> dict:
    """Simplified K.N. Rao Chara Dasha sequence and durations (12 signs)."""
    # Direct sequence for Ar,Ta,Ge,Li,Sc,Sg; reverse for Cn,Le,Vi,Cp,Aq,Pi
    direct_signs = {0, 1, 2, 6, 7, 8}
    is_direct = asc_sign in direct_signs
    birth_dt = datetime.fromisoformat(birth_date_str)
    as_of_dt = datetime.fromisoformat(as_of_date_str)

    # Traditional odd-footed/even-footed count direction per sign
    odd_footed = {0, 1, 2, 6, 7, 8}
    periods = []
    cursor = birth_dt
    for i in range(12):
        s_idx = (asc_sign + i) % 12 if is_direct else (asc_sign - i) % 12
        lord = _dual_lord(s_idx, p_map)
        lord_sign = p_map[lord]["sign_index"]
        if lord_sign == s_idx:
            years = 12
        else:
            count_fwd = s_idx in odd_footed
            dist = (lord_sign - s_idx) % 12 if count_fwd else (s_idx - lord_sign) % 12
            years = dist if dist > 0 else 12
        end_dt = cursor + timedelta(days=int(round(years * 365.2425)))
        periods.append({
            "sign_index": s_idx,
            "sign": SIGNS[s_idx]["name"],
            "sign_sanskrit": SIGNS[s_idx]["sanskrit"],
            "lord": lord,
            "years": years,
            "start": cursor.date().isoformat(),
            "end": end_dt.date().isoformat(),
            "is_active": cursor.date() <= as_of_dt.date() < end_dt.date(),
        })
        cursor = end_dt

    active = next((p for p in periods if p["is_active"]), periods[0])
    return {"active": active, "periods": periods}


def analyze_jaimini(natal: dict, birth_date: str, as_of_date: str) -> dict:
    """Compute 7 Chara Karakas, Arudha Lagna (AL), Upapada (UL), Karakamsha, and Chara Dasha."""
    p_map = {p["name"]: p for p in natal["planets"]}
    asc_sign = natal["ascendant"]["sign_index"]

    # Sort 7 classical planets descending by degree within sign
    ranked = sorted(SEVEN_PLANETS, key=lambda name: p_map[name]["degree_in_sign"], reverse=True)
    karakas = []
    for idx, name in enumerate(ranked):
        code, title = CHARA_KARAKA_LABELS[idx]
        p = p_map[name]
        karakas.append({
            "code": code,
            "title": title,
            "planet": name,
            "degree_in_sign": p["degree_in_sign"],
            "dms": p["dms"],
            "sign": p["sign"],
            "d9_sign": SIGNS[p["vargas"]["D9"]]["name"],
        })

    ak_planet = p_map[ranked[0]]
    karakamsha_sign = ak_planet["vargas"]["D9"]
    al_sign = _arudha_of_house(asc_sign, 1, p_map)
    ul_sign = _arudha_of_house(asc_sign, 12, p_map)

    chara_dasha = compute_chara_dasha(asc_sign, birth_date, as_of_date, p_map)

    return {
        "chara_karakas": karakas,
        "atmakaraka": ranked[0],
        "amatyakaraka": ranked[1],
        "darakaraka": ranked[6],
        "karakamsha_sign": SIGNS[karakamsha_sign]["name"],
        "arudha_lagna": SIGNS[al_sign]["name"],
        "arudha_lagna_house": (al_sign - asc_sign) % 12 + 1,
        "upapada_lagna": SIGNS[ul_sign]["name"],
        "upapada_lagna_house": (ul_sign - asc_sign) % 12 + 1,
        "chara_dasha": chara_dasha,
    }


# ---------------------------------------------------------------------------
# 3. Lal Kitab Analyzer (Fixed Kaal Purush Houses, Rins, Sleeping Planets)
# ---------------------------------------------------------------------------

LAL_KITAB_REMEDIES = {
    "Sun": "Offer water (Arghya) to the rising Sun in a copper vessel and keep commitments with integrity.",
    "Moon": "Seek blessings of mother/elderly women; keep clean drinking water in a silver/glass vessel near bedside.",
    "Mars": "Distribute sweet bread/jaggery (gud) on Tuesdays and avoid anger during disputes.",
    "Mercury": "Feed soaked green gram (moong) to birds on Wednesdays and keep speech clear and polite.",
    "Jupiter": "Respect teachers/mentors, apply a light turmeric/saffron tilak, and donate yellow dal on Thursdays.",
    "Venus": "Maintain personal cleanliness, honor spouse/women, and donate white sweets or curd on Fridays.",
    "Saturn": "Serve manual laborers or elderly on Saturdays; avoid hoarding broken iron/junk at home.",
    "Rahu": "Keep rooftop/staircase clutter-free; feed stray dogs or offer barley/coconut responsibly.",
    "Ketu": "Feed black-and-white dogs when practical and donate warm blankets/sesame to those in need.",
}


def analyze_lal_kitab(natal: dict) -> dict:
    """
    Lal Kitab evaluates planets against fixed Kaal Purush houses (House 1=Aries .. 12=Pisces),
    identifies Pacca Ghar alignment, Sleeping houses, and basic Karmic Debt (Rin) indicators.
    """
    p_map = {p["name"]: p for p in natal["planets"]}
    occupied_houses = {h: [] for h in range(1, 13)}
    for p in natal["planets"]:
        occupied_houses[p["house_whole_sign"]].append(p["name"])

    house_placements = []
    for p in natal["planets"]:
        h = p["house_whole_sign"]
        pacca = h in LAL_KITAB_PACCA_GHAR.get(p["name"], [])
        house_placements.append({
            "planet": p["name"],
            "lk_house": h,
            "is_pacca_ghar": pacca,
            "note": "In Pacca Ghar (permanent natural home)" if pacca else f"Operating from House {h} (Kaal Purush {SIGNS[h - 1]['name']})",
            "upaya": LAL_KITAB_REMEDIES[p["name"]],
        })

    # Classical Lal Kitab Rin (Ancestral/Karmic Debt) simplified indicators
    rins = []
    if any(p_map[x]["house_whole_sign"] in (2, 5, 9, 12) for x in ("Venus", "Mercury", "Rahu")):
        rins.append({
            "name": "Pitru Rin (Ancestral Debt Indicator)",
            "trigger": "Venus, Mercury, or Rahu occupies Jupiter's natural houses (2, 5, 9, 12).",
            "remedy": "Respect elders and perform periodic family charity for community welfare.",
        })
    if p_map["Moon"]["house_whole_sign"] == 8 or (p_map["Ketu"]["house_whole_sign"] == 4):
        rins.append({
            "name": "Matri Rin (Mother/Emotional Debt Indicator)",
            "trigger": "Moon in 8th or Ketu in 4th house.",
            "remedy": "Serve mother/maternal figures and donate milk or rice with humility.",
        })
    if any(p_map[x]["house_whole_sign"] in (2, 7) for x in ("Sun", "Moon", "Rahu")):
        if p_map["Venus"]["dignity_score"] < 0.5:
            rins.append({
                "name": "Stri Rin (Relationship Debt Indicator)",
                "trigger": "Sun/Moon/Rahu affecting 2nd/7th alongside weakened Venus.",
                "remedy": "Maintain respectful fairness toward partner and offer white sweets to women in family.",
            })
    if p_map["Saturn"]["house_whole_sign"] in (1, 8):
        rins.append({
            "name": "Self / Karma Check (Saturn in 1st or 8th)",
            "trigger": f"Saturn placed in House {p_map['Saturn']['house_whole_sign']}.",
            "remedy": "Commit to strict punctuality, honesty with subordinates, and Saturday charity.",
        })

    return {
        "house_placements": house_placements,
        "karmic_rins": rins,
        "tradition_note": "Lal Kitab uses fixed Kaal Purush house mappings and symbolic household Upayas; treat separately from Parashari gemstone rules.",
    }
