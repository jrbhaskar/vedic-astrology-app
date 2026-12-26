"""Parashari (BPHS) analyzer: Functional roles, Ashtakavarga (SAV/BAV), Strength Index, Yogas & Doshas."""

from __future__ import annotations

from ..constants import (
    ASHTAKAVARGA_RULES,
    DEBILITATION,
    DIGBALA_HOUSE,
    EXALTATION,
    OWN_SIGNS,
    PLANET_ASPECTS,
    SEVEN_PLANETS,
    SIGNS,
    ordinal,
)


def get_house_lordships(asc_sign: int) -> dict[str, list[int]]:
    """Map each planet to the list of houses (1..12) it rules from Whole Sign Lagna."""
    lordships: dict[str, list[int]] = {p: [] for p in SEVEN_PLANETS}
    for h in range(1, 13):
        sign_idx = (asc_sign + h - 1) % 12
        lord = SIGNS[sign_idx]["lord"]
        lordships[lord].append(h)
    return lordships


def get_badhaka_house(asc_sign: int) -> int:
    """Classical Badhaka Sthana: Movable -> 11th, Fixed -> 9th, Dual -> 7th."""
    modality = asc_sign % 3
    return {0: 11, 1: 9, 2: 7}[modality]


def evaluate_functional_roles(asc_sign: int) -> dict[str, dict]:
    """
    Determine Lagna-specific functional nature (Yogakaraka, Functional Benefic, Neutral,
    Functional Malefic, Maraka, Badhaka) for all 9 planets.
    """
    lordships = get_house_lordships(asc_sign)
    badhaka_h = get_badhaka_house(asc_sign)
    badhaka_lord = SIGNS[(asc_sign + badhaka_h - 1) % 12]["lord"]

    roles: dict[str, dict] = {}
    for planet in SEVEN_PLANETS:
        hs = lordships[planet]
        has_kendra = any(h in (4, 7, 10) for h in hs)
        has_trikona = any(h in (1, 5, 9) for h in hs)
        has_dusthana = any(h in (6, 8, 12) for h in hs)
        is_lagna = 1 in hs
        is_maraka = any(h in (2, 7) for h in hs) and not is_lagna
        is_badhaka = planet == badhaka_lord

        if has_kendra and has_trikona and not is_lagna:
            role = "YOGAKARAKA"
            label = "Yogakaraka (Supreme Benefic)"
        elif is_lagna:
            role = "BENEFIC"
            label = "Lagna Lord (Functional Benefic)"
        elif has_trikona and not has_dusthana:
            role = "BENEFIC"
            label = "Trikona Lord (Functional Benefic)"
        elif has_trikona and has_dusthana:
            role = "MIXED"
            label = "Mixed (Trikona + Dusthana)"
        elif has_dusthana and not has_trikona:
            role = "MALEFIC"
            label = "Dusthana Lord (Functional Malefic)"
        elif any(h in (3, 11) for h in hs) and not has_kendra:
            role = "MALEFIC"
            label = "Trishadaya Lord (Functional Malefic)"
        elif has_kendra:
            role = "NEUTRAL"
            label = "Kendra Lord (Neutral / Task-oriented)"
        else:
            role = "NEUTRAL"
            label = "Functional Neutral"

        roles[planet] = {
            "role": role,
            "label": label,
            "houses_ruled": hs,
            "is_maraka": is_maraka,
            "is_badhaka": is_badhaka,
            "gemstone_safe": role in ("YOGAKARAKA", "BENEFIC") and not is_maraka and not is_badhaka,
        }

    # Nodes act as agents of their sign lord / house occupied; default conservative
    for node in ("Rahu", "Ketu"):
        roles[node] = {
            "role": "SHADOW",
            "label": "Shadow Node (Acts via Sign Lord & Conjunction)",
            "houses_ruled": [],
            "is_maraka": False,
            "is_badhaka": False,
            "gemstone_safe": False,
        }
    return roles


def compute_ashtakavarga(natal: dict) -> dict:
    """
    Compute full BPHS Bhinnashtakavarga (BAV) for 7 planets and Sarvashtakavarga (SAV).
    Grand total of SAV across all 12 signs is always classically 337 bindus.
    """
    asc_sign = natal["ascendant"]["sign_index"]
    positions = {p["name"]: p["sign_index"] for p in natal["planets"] if p["name"] in SEVEN_PLANETS}
    positions["Ascendant"] = asc_sign

    bav: dict[str, list[int]] = {}
    for target in SEVEN_PLANETS:
        points = [0] * 12
        rules = ASHTAKAVARGA_RULES[target]
        for contributor, good_houses in rules.items():
            c_sign = positions[contributor]
            for h in good_houses:
                target_sign = (c_sign + h - 1) % 12
                points[target_sign] += 1
        bav[target] = points

    sav = [sum(bav[p][s] for p in SEVEN_PLANETS) for s in range(12)]
    sav_by_house = [sav[(asc_sign + h) % 12] for h in range(12)]

    return {
        "bav": bav,
        "sav_by_sign": sav,
        "sav_by_house": sav_by_house,
        "sav_total": sum(sav),
        "bav_totals": {p: sum(bav[p]) for p in SEVEN_PLANETS},
    }


def compute_strength_index(natal: dict, ashtakavarga: dict) -> dict[str, dict]:
    """
    Compute a transparent Shadbala-aligned strength index (ratio 0.4–1.8, 1.0 = average baseline)
    incorporating Positional Dignity, Digbala, Combustion, Retrograde/Chesta, and BAV support.
    """
    p_map = {p["name"]: p for p in natal["planets"]}
    strength: dict[str, dict] = {}

    for name in SEVEN_PLANETS:
        p = p_map[name]
        # 1. Dignity / Sthana component (0.15..1.0)
        dignity_s = p["dignity_score"]

        # 2. Digbala (directional strength based on distance from strongest house)
        best_h = DIGBALA_HOUSE[name]
        dist_h = abs(((p["house_whole_sign"] - best_h + 6) % 12) - 6)  # 0..6
        dig_s = 1.0 - (dist_h / 6.0)

        # 3. Chesta / Combustion modifier
        combust_pen = 0.28 if p["is_combust"] else 0.0
        retro_bonus = 0.14 if p["is_retrograde"] else 0.0

        # 4. Ashtakavarga support (average BAV per sign is ~4.0)
        bav_val = ashtakavarga["bav"][name][p["sign_index"]]
        bav_s = min(1.0, max(0.0, bav_val / 7.0))

        # Combine into ratio around 1.0 (0.5 = weak, 1.0 = solid, 1.35+ = strong)
        raw = 0.45 * dignity_s + 0.22 * dig_s + 0.20 * bav_s + 0.13 + retro_bonus - combust_pen
        ratio = round(max(0.35, min(1.80, raw * 1.45)), 2)

        tier = "STRONG" if ratio >= 1.15 else "MODERATE" if ratio >= 0.85 else "WEAK"
        strength[name] = {
            "ratio": ratio,
            "tier": tier,
            "dignity_component": round(dignity_s, 2),
            "digbala_component": round(dig_s, 2),
            "bav_in_sign": bav_val,
            "is_combust": p["is_combust"],
            "is_retrograde": p["is_retrograde"],
        }
    return strength


def _planets_aspecting_house(natal: dict, target_house: int) -> list[str]:
    """Return planets casting Parashari Graha Drishti on target_house (1..12 Whole Sign)."""
    aspectors = []
    for p in natal["planets"]:
        ph = p["house_whole_sign"]
        for offset in PLANET_ASPECTS.get(p["name"], [7]):
            if (ph + offset - 2) % 12 + 1 == target_house:
                aspectors.append(p["name"])
    return aspectors


def detect_yogas_and_doshas(natal: dict, functional_roles: dict) -> dict:
    """Detect classical Parashari Yogas and Doshas with cancellation (Bhanga) checks."""
    p_map = {p["name"]: p for p in natal["planets"]}
    asc_sign = natal["ascendant"]["sign_index"]
    yogas: list[dict] = []
    doshas: list[dict] = []

    moon_sign = p_map["Moon"]["sign_index"]
    sun_sign = p_map["Sun"]["sign_index"]
    jup_sign = p_map["Jupiter"]["sign_index"]
    merc_sign = p_map["Mercury"]["sign_index"]
    mars_h = p_map["Mars"]["house_whole_sign"]
    rahu_sign = p_map["Rahu"]["sign_index"]
    ketu_sign = p_map["Ketu"]["sign_index"]

    # 1. Gajakesari Yoga: Jupiter in Kendra (1,4,7,10) from Moon
    jup_from_moon = (jup_sign - moon_sign) % 12 + 1
    if jup_from_moon in (1, 4, 7, 10):
        strength = "Strong" if p_map["Jupiter"]["dignity_score"] >= 0.65 and not p_map["Jupiter"]["is_combust"] else "Moderate"
        yogas.append({
            "name": "Gajakesari Yoga",
            "category": "BENEFIC",
            "strength": strength,
            "rule": f"Jupiter is in {ordinal(jup_from_moon)} house from Moon.",
            "effect": "Supports wisdom, reputation, resilience, and recovery after setbacks.",
        })

    # 2. Budhaditya Yoga: Sun & Mercury in same sign
    if sun_sign == merc_sign:
        combust_note = " (Mercury is combust — mental sharpness needs grounding)." if p_map["Mercury"]["is_combust"] else ""
        yogas.append({
            "name": "Budhaditya Yoga",
            "category": "BENEFIC",
            "strength": "Moderate" if p_map["Mercury"]["is_combust"] else "Strong",
            "rule": f"Sun and Mercury conjunct in {SIGNS[sun_sign]['name']}.{combust_note}",
            "effect": "Aids analytical intelligence, communication, and administrative skill.",
        })

    # 3. Pancha Mahapurusha Yogas
    pmp_defs = [
        ("Mars", "Ruchaka Yoga", "Courage, leadership, technical/executive drive."),
        ("Mercury", "Bhadra Yoga", "Intellect, commerce, articulation, analytical clarity."),
        ("Jupiter", "Hamsa Yoga", "Wisdom, ethics, mentorship, spiritual grace."),
        ("Venus", "Malavya Yoga", "Artistic refinement, comfort, diplomacy, relationship harmony."),
        ("Saturn", "Sasa Yoga", "Discipline, endurance, authority through persistent effort."),
    ]
    for pl, yname, eff in pmp_defs:
        p = p_map[pl]
        if p["house_whole_sign"] in (1, 4, 7, 10) and p["dignity"] in ("Exalted", "Moolatrikona", "Own Sign"):
            yogas.append({
                "name": yname,
                "category": "MAHAPURUSHA",
                "strength": "Strong" if not p["is_combust"] else "Moderate",
                "rule": f"{pl} in Kendra (House {p['house_whole_sign']}) in {p['dignity']} ({p['sign']}).",
                "effect": eff,
            })

    # 4. Dharma-Karmadhipati Raja Yoga (9th & 10th lords conjunct or mutual aspect)
    lord_9 = SIGNS[(asc_sign + 8) % 12]["lord"]
    lord_10 = SIGNS[(asc_sign + 9) % 12]["lord"]
    if lord_9 != lord_10:
        s9, s10 = p_map[lord_9]["sign_index"], p_map[lord_10]["sign_index"]
        if s9 == s10 or (s9 - s10) % 12 == 6:
            rel = "conjunct" if s9 == s10 else "in mutual 1-7 opposition"
            yogas.append({
                "name": "Dharma-Karmadhipati Raja Yoga",
                "category": "RAJA",
                "strength": "Strong",
                "rule": f"9th lord {lord_9} and 10th lord {lord_10} are {rel}.",
                "effect": "Classic alignment between fortune (dharma) and career action (karma).",
            })

    # 5. Vipareeta Raja Yoga (6th, 8th, 12th lords placed in 6th, 8th, 12th)
    for h_from, v_name in [(6, "Harsha Yoga"), (8, "Sarala Yoga"), (12, "Vimala Yoga")]:
        lord = SIGNS[(asc_sign + h_from - 1) % 12]["lord"]
        if p_map[lord]["house_whole_sign"] in (6, 8, 12):
            yogas.append({
                "name": v_name,
                "category": "VIPAREETA_RAJA",
                "strength": "Moderate",
                "rule": f"{ordinal(h_from)} lord {lord} occupies Dusthana House {p_map[lord]['house_whole_sign']}.",
                "effect": "Ability to rise unexpectedly out of adversity or resolve difficult obstacles.",
            })

    # 6. Neecha Bhanga check for any debilitated planet
    for pl in SEVEN_PLANETS:
        p = p_map[pl]
        if p["dignity"] == "Debilitated":
            debil_sign = DEBILITATION[pl][0]
            sign_lord = SIGNS[debil_sign]["lord"]
            exalt_lord = SIGNS[EXALTATION[pl][0]]["lord"]
            sl_h_lagna = p_map[sign_lord]["house_whole_sign"]
            sl_h_moon = (p_map[sign_lord]["sign_index"] - moon_sign) % 12 + 1
            el_h_lagna = p_map[exalt_lord]["house_whole_sign"]
            if sl_h_lagna in (1, 4, 7, 10) or sl_h_moon in (1, 4, 7, 10) or el_h_lagna in (1, 4, 7, 10):
                yogas.append({
                    "name": f"Neecha Bhanga ({pl})",
                    "category": "CANCELLATION",
                    "strength": "Moderate",
                    "rule": f"Debilitated {pl} in {p['sign']} receives cancellation via dispositor/exaltation lord in Kendra.",
                    "effect": "Initial struggle around this planet's themes tends to transform into durable strength.",
                })

    # --- DOSHAS WITH CANCELLATIONS (BHANGA) ---

    # A. Mangal / Kuja Dosha (Mars in 1, 2, 4, 7, 8, 12 from Lagna, Moon, or Venus)
    mars_from_moon = (p_map["Mars"]["sign_index"] - moon_sign) % 12 + 1
    mars_from_venus = (p_map["Mars"]["sign_index"] - p_map["Venus"]["sign_index"]) % 12 + 1
    mangal_lagna = mars_h in (1, 2, 4, 7, 8, 12)
    mangal_moon = mars_from_moon in (1, 2, 4, 7, 8, 12)
    mangal_venus = mars_from_venus in (1, 2, 4, 7, 8, 12)

    cancellations = []
    if p_map["Mars"]["sign_index"] in OWN_SIGNS["Mars"] or p_map["Mars"]["dignity"] == "Exalted":
        cancellations.append(f"Mars is in {p_map['Mars']['dignity']} ({p_map['Mars']['sign']}).")
    if p_map["Mars"]["sign_index"] == jup_sign or 7 in _planets_aspecting_house(natal, mars_h):
        if "Jupiter" in _planets_aspecting_house(natal, mars_h) or p_map["Mars"]["sign_index"] == jup_sign:
            cancellations.append("Jupiter conjuncts or aspects Mars, softening aggression.")
    if mars_h == 2 and p_map["Mars"]["sign_index"] in (2, 5):  # Gemini/Virgo
        cancellations.append("Mars in 2nd house in Gemini/Virgo is exempted in classical rules.")
    if mars_h == 12 and p_map["Mars"]["sign_index"] in (1, 6):  # Taurus/Libra
        cancellations.append("Mars in 12th house in Taurus/Libra is exempted.")
    if mars_h == 8 and p_map["Mars"]["sign_index"] in (8, 11):  # Sagittarius/Pisces
        cancellations.append("Mars in 8th house in Sagittarius/Pisces is exempted.")

    doshas.append({
        "name": "Mangal (Kuja) Dosha",
        "present": mangal_lagna or mangal_moon,
        "severity": "NONE" if not (mangal_lagna or mangal_moon) else ("CANCELLED / LOW" if cancellations else ("HIGH" if mars_h in (7, 8) and mangal_lagna else "MODERATE")),
        "details": f"Mars House from Lagna: {mars_h}, from Moon: {mars_from_moon}, from Venus: {mars_from_venus}.",
        "cancellations": cancellations,
        "note": "Relevant primarily to relationship temper/harmony; always match against partner's chart before concluding risk.",
    })

    # B. Kaal Sarp Yoga (all 7 classical planets strictly on one side of Rahu-Ketu axis)
    arc1 = [(p_map[pl]["longitude"] - p_map["Rahu"]["longitude"]) % 360.0 for pl in SEVEN_PLANETS]
    all_one_side = all(a <= 180.0 for a in arc1) or all(a >= 180.0 for a in arc1)
    if all_one_side:
        partial_breaks = [pl for pl in SEVEN_PLANETS if p_map[pl]["sign_index"] in (rahu_sign, ketu_sign)]
        ks_cancellations = []
        if partial_breaks:
            ks_cancellations.append(f"Conjunction with nodes by {', '.join(partial_breaks)} breaks strict enclosure.")
        doshas.append({
            "name": "Kaal Sarp Yoga / Dosha",
            "present": True,
            "severity": "LOW (PARTIAL)" if ks_cancellations else "MODERATE",
            "details": f"All 7 planets lie within the Rahu ({p_map['Rahu']['sign']}) – Ketu ({p_map['Ketu']['sign']}) arc.",
            "cancellations": ks_cancellations,
            "note": "Not found in classical BPHS verbatim; indicates intense karmic focus and swings, not inevitable ruin.",
        })
    else:
        doshas.append({
            "name": "Kaal Sarp Yoga / Dosha",
            "present": False,
            "severity": "NONE",
            "details": "Planets are distributed on both sides of the Rahu–Ketu axis.",
            "cancellations": [],
            "note": "",
        })

    # C. Kemadruma Yoga (no planet except Sun/Nodes in 2nd or 12th from Moon)
    sec_from_moon = (moon_sign + 1) % 12
    twelfth_from_moon = (moon_sign - 1) % 12
    flanking = [
        pl for pl in ("Mars", "Mercury", "Jupiter", "Venus", "Saturn")
        if p_map[pl]["sign_index"] in (sec_from_moon, twelfth_from_moon)
    ]
    if not flanking:
        kem_cancellations = []
        if p_map["Moon"]["house_whole_sign"] in (1, 4, 7, 10):
            kem_cancellations.append("Moon sits in a Kendra from Lagna (Kemadruma Bhanga).")
        if any(p_map[pl]["sign_index"] == moon_sign for pl in ("Mars", "Mercury", "Jupiter", "Venus", "Saturn")):
            kem_cancellations.append("Moon is conjunct a planet (Kemadruma Bhanga).")
        if "Jupiter" in _planets_aspecting_house(natal, p_map["Moon"]["house_whole_sign"]):
            kem_cancellations.append("Jupiter aspects Moon.")
        doshas.append({
            "name": "Kemadruma Yoga",
            "present": True,
            "severity": "CANCELLED / LOW" if kem_cancellations else "MODERATE",
            "details": "No planet occupies 2nd or 12th sign from natal Moon.",
            "cancellations": kem_cancellations,
            "note": "Can create occasional emotional solitude or fluctuating momentum; strong Bhanga removes harshness.",
        })
    else:
        doshas.append({
            "name": "Kemadruma Yoga",
            "present": False,
            "severity": "NONE",
            "details": f"Moon is supported by {', '.join(flanking)} in adjacent signs.",
            "cancellations": [],
            "note": "",
        })

    # D. Pitru Dosha indicator (Sun or 9th house heavily afflicted by Rahu/Ketu/Saturn)
    sun_afflicted = p_map["Sun"]["sign_index"] in (rahu_sign, ketu_sign)
    house9_occ = natal["houses"][8]["occupants"]
    ninth_afflicted = any(x in house9_occ for x in ("Rahu", "Ketu"))
    if sun_afflicted or ninth_afflicted:
        doshas.append({
            "name": "Pitru Dosha Indicator",
            "present": True,
            "severity": "MODERATE",
            "details": f"{'Sun conjunct nodal axis' if sun_afflicted else ''}{' & ' if sun_afflicted and ninth_afflicted else ''}{'Node occupies 9th house' if ninth_afflicted else ''}.",
            "cancellations": ["Jupiter aspecting Sun/9th or strong 9th lord mitigates severity."] if jup_sign in (sun_sign, (asc_sign + 8) % 12) else [],
            "note": "Traditionally addressed through respect/service to elders, charity, and gratitude practices.",
        })
    else:
        doshas.append({
            "name": "Pitru Dosha Indicator",
            "present": False,
            "severity": "NONE",
            "details": "No nodal affliction on Sun or 9th house.",
            "cancellations": [],
            "note": "",
        })

    return {"yogas": yogas, "doshas": doshas}


def analyze_parashari(natal: dict) -> dict:
    """Run complete Parashari analysis pack on canonical natal chart."""
    asc_sign = natal["ascendant"]["sign_index"]
    functional_roles = evaluate_functional_roles(asc_sign)
    ashtakavarga = compute_ashtakavarga(natal)
    strength = compute_strength_index(natal, ashtakavarga)
    yd = detect_yogas_and_doshas(natal, functional_roles)

    return {
        "functional_roles": functional_roles,
        "badhaka_house": get_badhaka_house(asc_sign),
        "ashtakavarga": ashtakavarga,
        "strength_index": strength,
        "yogas": yd["yogas"],
        "doshas": yd["doshas"],
    }
