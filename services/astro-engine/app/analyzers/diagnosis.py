"""Deterministic Problem Diagnosis Engine: Natal Promise x Active Dasha x Current Gochara."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from ..constants import (
    LIFE_DOMAINS,
    PLANET_ASPECTS,
    SEVEN_PLANETS,
    SIGNS,
    TRANSIT_GOOD_HOUSES,
    TRANSIT_VEDHA,
    ordinal,
)
from ..ephemeris import compute_sidereal_positions
from .remedies import build_remedies_for_planets


def _houses_aspected_by_planet(planet_name: str, planet_house: int) -> set[int]:
    return {(planet_house + off - 2) % 12 + 1 for off in PLANET_ASPECTS.get(planet_name, [7])}


def evaluate_gochara_status(natal: dict, transit: dict, ashtakavarga: dict) -> dict:
    """
    Evaluate current transits relative to Natal Moon (Chandra Lagna) and Natal Lagna,
    including exact Sade Sati phase, Dhaiya (Panoti), BAV transit bindus, Vedha, and Double Transit.
    """
    n_map = {p["name"]: p for p in natal["planets"]}
    t_map = {p["name"]: p for p in transit["planets"]}
    moon_sign = n_map["Moon"]["sign_index"]
    asc_sign = natal["ascendant"]["sign_index"]

    # Map transit house from Moon for Vedha checks
    t_house_from_moon: dict[str, int] = {}
    occ_from_moon: dict[int, list[str]] = {h: [] for h in range(1, 13)}
    for tp in transit["planets"]:
        h_m = (tp["sign_index"] - moon_sign) % 12 + 1
        t_house_from_moon[tp["name"]] = h_m
        occ_from_moon[h_m].append(tp["name"])

    # Sade Sati & Dhaiya (Saturn from natal Moon)
    sat_h_moon = t_house_from_moon["Saturn"]
    if sat_h_moon == 12:
        sade_sati = {"active": True, "phase": "RISING (1st Phase)", "severity": "MODERATE", "description": "Saturn transits 12th from Moon — rising phase: increased expenses, restlessness, or preparation/relocation pressure."}
    elif sat_h_moon == 1:
        sade_sati = {"active": True, "phase": "PEAK (2nd Phase)", "severity": "HIGH", "description": "Saturn transits over natal Moon — peak phase: emotional maturity, heavier workload, discipline tests, and restructuring."}
    elif sat_h_moon == 2:
        sade_sati = {"active": True, "phase": "SETTING (3rd Phase)", "severity": "MODERATE", "description": "Saturn transits 2nd from Moon — setting phase: focus on family/finances and stabilizing lessons before relief."}
    else:
        sade_sati = {"active": False, "phase": "NONE", "severity": "NONE", "description": "Sade Sati is not currently active."}

    dhaiya = None
    if sat_h_moon == 4:
        dhaiya = {"active": True, "name": "Ardha Ashtama Shani (4th Saturn Dhaiya)", "description": "Saturn in 4th from Moon brings focus on home, domestic peace, property, or emotional steadiness."}
    elif sat_h_moon == 8:
        dhaiya = {"active": True, "name": "Ashtama Shani (8th Saturn Dhaiya)", "description": "Saturn in 8th from Moon calls for patience with unexpected delays, health care, and steady planning."}

    # Transit rows for all 9 planets
    transit_rows = []
    for tp in transit["planets"]:
        name = tp["name"]
        h_m = t_house_from_moon[name]
        h_l = (tp["sign_index"] - asc_sign) % 12 + 1
        is_good = h_m in TRANSIT_GOOD_HOUSES.get(name, set())

        # Vedha check (classical exceptions: Sun-Saturn and Moon-Mercury do NOT obstruct each other)
        vedha_by = []
        if is_good and h_m in TRANSIT_VEDHA.get(name, {}):
            v_house = TRANSIT_VEDHA[name][h_m]
            candidates = occ_from_moon[v_house]
            for c in candidates:
                if {name, c} in ({"Sun", "Saturn"}, {"Moon", "Mercury"}):
                    continue
                vedha_by.append(c)

        bav_points = ashtakavarga["bav"][name][tp["sign_index"]] if name in SEVEN_PLANETS else None
        if is_good and not vedha_by:
            effect = "SUPPORTIVE"
        elif is_good and vedha_by:
            effect = "OBSTRUCTED (VEDHA)"
        elif bav_points is not None and bav_points >= 5:
            effect = "MIXED (SAVED BY BAV)"
        else:
            effect = "FRICTION"

        transit_rows.append({
            "planet": name,
            "sign": tp["sign"],
            "dms": tp["dms"],
            "is_retrograde": tp["is_retrograde"],
            "house_from_moon": h_m,
            "house_from_lagna": h_l,
            "bav_bindus": bav_points,
            "vedha_by": vedha_by,
            "effect": effect,
        })

    # Double Transit: Houses influenced (occupied or aspected) by BOTH Saturn and Jupiter from Lagna
    sat_h_l = (t_map["Saturn"]["sign_index"] - asc_sign) % 12 + 1
    jup_h_l = (t_map["Jupiter"]["sign_index"] - asc_sign) % 12 + 1
    sat_influence = {sat_h_l} | _houses_aspected_by_planet("Saturn", sat_h_l)
    jup_influence = {jup_h_l} | _houses_aspected_by_planet("Jupiter", jup_h_l)
    double_transit_houses = sorted(sat_influence & jup_influence)

    return {
        "sade_sati": sade_sati,
        "dhaiya": dhaiya,
        "saturn_house_from_moon": sat_h_moon,
        "jupiter_house_from_moon": t_house_from_moon["Jupiter"],
        "double_transit_houses": double_transit_houses,
        "planets": transit_rows,
    }


def scan_relief_windows(
    natal: dict,
    dashas: dict,
    as_of_utc: datetime,
    lat: float,
    lon: float,
    ayanamsa: str,
    node_type: str,
) -> list[dict]:
    """
    Scan forward 24 months for key astrological transitions that shift friction/relief:
    - Active Vimshottari Antardasha & Pratyantardasha changes
    - Slow-planet sign ingresses (Saturn, Jupiter, Rahu)
    """
    events: list[dict] = []
    as_of_date = as_of_utc.date()
    horizon_date = as_of_date + timedelta(days=730)

    # 1. Upcoming Antardasha / Pratyantardasha transitions
    for md in dashas["mahadashas"]:
        for ad in md["antardashas"]:
            ad_start = datetime.fromisoformat(ad["start"]).date()
            if as_of_date < ad_start <= horizon_date:
                events.append({
                    "date": ad["start"],
                    "type": "DASHA_CHANGE",
                    "title": f"{md['lord']} MD / {ad['lord']} AD begins",
                    "impact": "Major shift in timing tone and active house priorities.",
                })
            for pd in ad["pratyantardashas"]:
                pd_start = datetime.fromisoformat(pd["start"]).date()
                if as_of_date < pd_start <= as_of_date + timedelta(days=270):
                    events.append({
                        "date": pd["start"],
                        "type": "PD_CHANGE",
                        "title": f"{md['lord']}-{ad['lord']}-{pd['lord']} Pratyantardasha begins",
                        "impact": "Sub-period adjustment for day-to-day triggers.",
                    })

    # 2. Slow planet sign ingresses sampled every 14 days for 24 months
    n_moon_sign = next(p["sign_index"] for p in natal["planets"] if p["name"] == "Moon")
    tracked = ["Jupiter", "Saturn", "Rahu"]
    prev_signs: dict[str, int] = {}

    for week in range(0, 105, 2):  # every 14 days up to ~2 years
        dt = as_of_utc + timedelta(days=week * 7)
        pos = compute_sidereal_positions(dt, lat, lon, ayanamsa, node_type, "WHOLE_SIGN")
        for tp in pos["planets"]:
            if tp["name"] not in tracked:
                continue
            cur = tp["sign_index"]
            if tp["name"] in prev_signs and prev_signs[tp["name"]] != cur:
                h_m = (cur - n_moon_sign) % 12 + 1
                good = h_m in TRANSIT_GOOD_HOUSES.get(tp["name"], set())
                tone = "Supportive shift" if good else "Watchful/restructuring shift"
                events.append({
                    "date": dt.date().isoformat(),
                    "type": "TRANSIT_INGRESS",
                    "title": f"{tp['name']} enters {SIGNS[cur]['name']} ({ordinal(h_m)} from Moon)",
                    "impact": f"{tone} for themes ruled by {tp['name']} and House {h_m} from Moon.",
                })
            prev_signs[tp["name"]] = cur

    events.sort(key=lambda e: e["date"])
    return events[:14]


def detect_concern_domains(user_concern: str | None) -> list[str]:
    if not user_concern:
        return []
    text = user_concern.lower()
    matched = []
    for key, meta in LIFE_DOMAINS.items():
        if any(kw in text for kw in meta["keywords"]):
            matched.append(key)
    return matched


def run_problem_diagnosis(
    ephemeris_data: dict,
    parashari: dict,
    kp: dict,
    jaimini: dict,
    user_concern: str | None = None,
    selected_domain: str = "ALL",
) -> dict:
    """
    Correlate Natal Promise (35%) x Active Dasha Timing (40%) x Current Gochara (25%)
    across life domains, producing fully auditable evidence, relief windows, cross-paddhati
    consensus, and safety-gated remedies.
    """
    natal = ephemeris_data["natal"]
    transit = ephemeris_data["transit"]
    dashas = ephemeris_data["dashas"]
    as_of_utc = datetime.fromisoformat(ephemeris_data["input"]["as_of_utc"])
    lat = ephemeris_data["input"]["latitude"]
    lon = ephemeris_data["input"]["longitude"]

    n_map = {p["name"]: p for p in natal["planets"]}
    f_roles = parashari["functional_roles"]
    strength = parashari["strength_index"]
    av = parashari["ashtakavarga"]

    gochara = evaluate_gochara_status(natal, transit, av)
    t_row_map = {r["planet"]: r for r in gochara["planets"]}

    active_md = dashas["active"]["mahadasha"]["lord"]
    active_ad = dashas["active"]["antardasha"]["lord"]
    active_pd = dashas["active"]["pratyantardasha"]["lord"]

    # Map each house -> lord
    house_lords = {h["house"]: h["lord"] for h in natal["houses"]}

    # Jaimini active Chara Dasha sign & house
    cd_sign = jaimini["chara_dasha"]["active"]["sign_index"]
    cd_house = (cd_sign - natal["ascendant"]["sign_index"]) % 12 + 1

    concern_matches = detect_concern_domains(user_concern)
    domain_keys = (
        [selected_domain] if selected_domain != "ALL" and selected_domain in LIFE_DOMAINS
        else list(LIFE_DOMAINS.keys())
    )

    domain_reports = []
    global_pressure_planets: dict[str, int] = {}

    for d_key in domain_keys:
        meta = LIFE_DOMAINS[d_key]
        primary_h = meta["houses"][0]
        primary_lord = house_lords[primary_h]
        karakas = meta["karakas"]
        varga_key = meta["varga"]

        evidence: list[dict] = []
        root_planets: list[str] = []

        # --- LAYER 1: NATAL PROMISE (0..100 friction score, 35% weight) ---
        natal_friction = 32.0
        pl_info = n_map[primary_lord]
        pl_str = strength[primary_lord]
        if pl_info["dignity"] == "Debilitated" or pl_str["ratio"] < 0.80:
            natal_friction += 22.0
            root_planets.append(primary_lord)
            evidence.append({
                "layer": "NATAL",
                "system": "PARASHARI",
                "factor": f"{ordinal(primary_h)} lord {primary_lord} is {pl_info['dignity']} (Strength Index {pl_str['ratio']}) in House {pl_info['house_whole_sign']}.",
                "polarity": "FRICTION",
            })
        elif pl_str["ratio"] >= 1.15:
            natal_friction -= 14.0
            evidence.append({
                "layer": "NATAL",
                "system": "PARASHARI",
                "factor": f"{ordinal(primary_h)} lord {primary_lord} is strong ({pl_info['dignity']}, Index {pl_str['ratio']}) in House {pl_info['house_whole_sign']}.",
                "polarity": "SUPPORT",
            })
        else:
            evidence.append({
                "layer": "NATAL",
                "system": "PARASHARI",
                "factor": f"{ordinal(primary_h)} lord {primary_lord} sits in House {pl_info['house_whole_sign']} ({pl_info['sign']}, {pl_info['dignity']}).",
                "polarity": "NEUTRAL",
            })

        if pl_info["house_whole_sign"] in (6, 8, 12) and primary_h not in (6, 8, 12):
            natal_friction += 18.0
            root_planets.append(primary_lord)
            evidence.append({
                "layer": "NATAL",
                "system": "PARASHARI",
                "factor": f"Primary lord {primary_lord} occupies Dusthana House {pl_info['house_whole_sign']} (requires extra effort/resilience).",
                "polarity": "FRICTION",
            })

        if pl_info["is_combust"]:
            natal_friction += 10.0
            root_planets.append(primary_lord)
            evidence.append({
                "layer": "NATAL",
                "system": "PARASHARI",
                "factor": f"{primary_lord} is combust near Sun — results manifest internally or after delays.",
                "polarity": "FRICTION",
            })

        # SAV support for primary house
        sav_h = av["sav_by_house"][primary_h - 1]
        if sav_h < 25:
            natal_friction += 14.0
            evidence.append({
                "layer": "NATAL",
                "system": "ASHTAKAVARGA",
                "factor": f"House {primary_h} Sarvashtakavarga = {sav_h} bindus (below average 28) — lower baseline cushion.",
                "polarity": "FRICTION",
            })
        elif sav_h >= 31:
            natal_friction -= 12.0
            evidence.append({
                "layer": "NATAL",
                "system": "ASHTAKAVARGA",
                "factor": f"House {primary_h} Sarvashtakavarga = {sav_h} bindus (above 28) — strong structural resilience.",
                "polarity": "SUPPORT",
            })

        # Natural malefics sitting directly in primary house (skip for OBSTACLES where 6th/8th are expected)
        if primary_h not in (6, 8, 12):
            h_occ = natal["houses"][primary_h - 1]["occupants"]
            malefic_occ = [x for x in h_occ if x in ("Saturn", "Rahu", "Ketu", "Mars")]
            if malefic_occ:
                natal_friction += 9.0 * len(malefic_occ)
                root_planets.extend(malefic_occ)
                evidence.append({
                    "layer": "NATAL",
                    "system": "PARASHARI",
                    "factor": f"House {primary_h} hosts {', '.join(malefic_occ)} — adds intensity/tests to this area.",
                    "polarity": "FRICTION",
                })

        # Divisional confirmation (D9 / D10 / D2 / D4 / D24)
        if varga_key in pl_info["vargas"]:
            v_sign = pl_info["vargas"][varga_key]
            evidence.append({
                "layer": "NATAL",
                "system": f"VARGA ({varga_key})",
                "factor": f"{primary_lord} occupies {SIGNS[v_sign]['name']} in {varga_key} divisional chart.",
                "polarity": "NEUTRAL",
            })

        natal_friction = max(5.0, min(95.0, natal_friction))

        # --- LAYER 2: DASHA TIMING (0..100 friction score, 40% weight) ---
        dasha_friction = 38.0
        for label, d_lord, w in [("Mahadasha", active_md, 1.0), ("Antardasha", active_ad, 0.85), ("Pratyantardasha", active_pd, 0.45)]:
            d_role = f_roles[d_lord]["role"]
            kp_houses = kp["planet_significators"][d_lord]["signifies_houses"]
            touches_dusthana = any(h in kp_houses for h in (6, 8, 12))
            touches_domain = any(h in kp_houses for h in meta["houses"][:2])

            if d_lord in (primary_lord, *karakas) and d_role in ("YOGAKARAKA", "BENEFIC"):
                dasha_friction -= 14.0 * w
                evidence.append({
                    "layer": "DASHA",
                    "system": "PARASHARI",
                    "factor": f"{label} {d_lord} activates {meta['label']} favorably ({f_roles[d_lord]['label']}).",
                    "polarity": "SUPPORT",
                })
            elif d_role in ("MALEFIC", "SHADOW") and (touches_dusthana or d_lord in ("Rahu", "Ketu", "Saturn")):
                dasha_friction += 18.0 * w
                root_planets.append(d_lord)
                evidence.append({
                    "layer": "DASHA",
                    "system": "PARASHARI/KP",
                    "factor": f"{label} {d_lord} ({f_roles[d_lord]['label']}) signifies houses {kp_houses[:5]}.",
                    "polarity": "FRICTION",
                })
            elif touches_domain and d_role == "NEUTRAL":
                evidence.append({
                    "layer": "DASHA",
                    "system": "KP",
                    "factor": f"{label} {d_lord} connects to {meta['label']} via KP houses {kp_houses[:5]} (effort-driven).",
                    "polarity": "NEUTRAL",
                })

        # Jaimini Chara Dasha cross-check
        if cd_house in (6, 8, 12) and d_key != "OBSTACLES_LEGAL":
            dasha_friction += 8.0
            evidence.append({
                "layer": "DASHA",
                "system": "JAIMINI",
                "factor": f"Chara Dasha {jaimini['chara_dasha']['active']['sign']} activates House {cd_house} (Dusthana focus).",
                "polarity": "FRICTION",
            })
        elif cd_house in meta["houses"][:2]:
            evidence.append({
                "layer": "DASHA",
                "system": "JAIMINI",
                "factor": f"Chara Dasha {jaimini['chara_dasha']['active']['sign']} directly highlights House {cd_house} ({meta['label']}).",
                "polarity": "NEUTRAL",
            })

        dasha_friction = max(5.0, min(95.0, dasha_friction))

        # --- LAYER 3: CURRENT GOCHARA / TRANSIT TRIGGER (0..100, 25% weight) ---
        transit_friction = 35.0
        if gochara["sade_sati"]["active"]:
            bump = 24.0 if "PEAK" in gochara["sade_sati"]["phase"] else 14.0
            transit_friction += bump
            root_planets.append("Saturn")
            evidence.append({
                "layer": "TRANSIT",
                "system": "GOCHARA",
                "factor": f"Sade Sati {gochara['sade_sati']['phase']} (Saturn {ordinal(gochara['saturn_house_from_moon'])} from Moon).",
                "polarity": "FRICTION",
            })
        elif gochara["dhaiya"]:
            transit_friction += 14.0
            root_planets.append("Saturn")
            evidence.append({
                "layer": "TRANSIT",
                "system": "GOCHARA",
                "factor": f"{gochara['dhaiya']['name']} active.",
                "polarity": "FRICTION",
            })

        # Jupiter transit support
        jup_tr = t_row_map["Jupiter"]
        if jup_tr["effect"] == "SUPPORTIVE":
            transit_friction -= 18.0
            evidence.append({
                "layer": "TRANSIT",
                "system": "GOCHARA",
                "factor": f"Jupiter transits supportive {ordinal(jup_tr['house_from_moon'])} house from Moon ({jup_tr['sign']}, BAV={jup_tr['bav_bindus']}).",
                "polarity": "SUPPORT",
            })
        elif jup_tr["effect"] == "OBSTRUCTED (VEDHA)":
            transit_friction += 4.0
            evidence.append({
                "layer": "TRANSIT",
                "system": "GOCHARA",
                "factor": f"Jupiter transit ({ordinal(jup_tr['house_from_moon'])} from Moon) experiences Vedha from {', '.join(jup_tr['vedha_by'])}.",
                "polarity": "NEUTRAL",
            })

        # Saturn BAV in current transit sign
        sat_tr = t_row_map["Saturn"]
        if sat_tr["bav_bindus"] is not None and sat_tr["bav_bindus"] <= 3:
            transit_friction += 14.0
            root_planets.append("Saturn")
            evidence.append({
                "layer": "TRANSIT",
                "system": "ASHTAKAVARGA",
                "factor": f"Transit Saturn in {sat_tr['sign']} has only {sat_tr['bav_bindus']} BAV bindus — heavier friction.",
                "polarity": "FRICTION",
            })

        # Double transit activation
        if primary_h in gochara["double_transit_houses"]:
            evidence.append({
                "layer": "TRANSIT",
                "system": "GOCHARA",
                "factor": f"Saturn + Jupiter Double Transit activates House {primary_h} ({meta['label']}) — key period for tangible outcomes.",
                "polarity": "NEUTRAL",
            })

        # Nodal transit over karaka or moon
        moon_sign = n_map["Moon"]["sign_index"]
        rahu_tr_h = t_row_map["Rahu"]["house_from_moon"]
        if rahu_tr_h in (1, 7, 8, 12):
            transit_friction += 10.0
            root_planets.append("Rahu")
            evidence.append({
                "layer": "TRANSIT",
                "system": "GOCHARA",
                "factor": f"Rahu transits {ordinal(rahu_tr_h)} from natal Moon — adds mental restlessness or sudden shifts.",
                "polarity": "FRICTION",
            })

        transit_friction = max(5.0, min(95.0, transit_friction))

        # Weighted final Pressure Score (0..100)
        score = int(round(0.35 * natal_friction + 0.40 * dasha_friction + 0.25 * transit_friction))
        if score >= 68:
            status = "HIGH_PRESSURE"
            status_label = "High Pressure"
        elif score >= 52:
            status = "MODERATE_FRICTION"
            status_label = "Moderate Friction"
        elif score >= 36:
            status = "MIXED_WATCHFUL"
            status_label = "Mixed / Watchful"
        else:
            status = "SUPPORTIVE"
            status_label = "Supportive"

        # Guarantee at least primary lord or active AD lord as root planet for remedy targeting
        if not root_planets:
            root_planets = [primary_lord, active_ad]
        unique_roots = list(dict.fromkeys(root_planets))[:3]
        for rp in unique_roots:
            global_pressure_planets[rp] = global_pressure_planets.get(rp, 0) + (1 if score >= 52 else 0)

        # Cross-Paddhati Consensus indicator
        friction_systems = {e["system"].split("/")[0].split(" ")[0] for e in evidence if e["polarity"] == "FRICTION"}
        if len(friction_systems) >= 3:
            consensus = "High Cross-System Agreement (Parashari + Dasha/KP + Gochara)"
        elif len(friction_systems) == 2:
            consensus = f"Moderate Agreement ({', '.join(sorted(friction_systems))})"
        else:
            consensus = "Low Friction Consensus — mainly minor/manageable triggers"

        remedies, gem_audit = build_remedies_for_planets(
            unique_roots, f_roles, strength, gochara["sade_sati"]["active"]
        )

        domain_reports.append({
            "domain": d_key,
            "label": meta["label"],
            "is_concern_match": d_key in concern_matches,
            "primary_house": primary_h,
            "primary_lord": primary_lord,
            "pressure_score": score,
            "status": status,
            "status_label": status_label,
            "layer_scores": {
                "natal": int(round(natal_friction)),
                "dasha": int(round(dasha_friction)),
                "transit": int(round(transit_friction)),
            },
            "consensus": consensus,
            "root_planets": unique_roots,
            "evidence": evidence,
            "remedies": remedies[:6],
            "gemstone_audit": gem_audit,
            "disclaimer": "Traditional astrological tendencies only — never a substitute for medical, legal, or financial advice." if d_key in ("HEALTH", "OBSTACLES_LEGAL", "FINANCE") else None,
        })

    # Sort concerned domains first, then highest pressure
    domain_reports.sort(key=lambda r: (0 if r["is_concern_match"] else 1, -r["pressure_score"]))

    # Determine overall top 3 priority root planets across chart
    if global_pressure_planets:
        top_roots = [p for p, _ in sorted(global_pressure_planets.items(), key=lambda x: -x[1])[:3]]
    else:
        top_roots = [active_md, active_ad]
    # Deduplicate cleanly
    top_roots = list(dict.fromkeys([*top_roots, active_ad]))[:3]

    overall_remedies, overall_gem_audit = build_remedies_for_planets(
        top_roots, f_roles, strength, gochara["sade_sati"]["active"]
    )
    overall_score = int(round(sum(r["pressure_score"] for r in domain_reports) / len(domain_reports)))

    relief_windows = scan_relief_windows(
        natal,
        dashas,
        as_of_utc,
        lat,
        lon,
        natal["ayanamsa_key"],
        natal["node_type"],
    )

    return {
        "as_of_date": ephemeris_data["input"]["as_of_date"],
        "user_concern": user_concern,
        "matched_domains": concern_matches,
        "overall_pressure_score": overall_score,
        "priority_root_planets": top_roots,
        "active_dasha": dashas["active"],
        "gochara": gochara,
        "domains": domain_reports,
        "relief_windows": relief_windows,
        "master_remedies": overall_remedies,
        "gemstone_safety_audit": overall_gem_audit,
    }
