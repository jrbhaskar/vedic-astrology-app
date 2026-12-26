"""Detailed Event Analysis, Meaning Assessment, Impact Grading, Exact Timing & Accuracy Calibration Engine.

Implements 6 classical high-precision verification techniques:
1. Prastarashtakavarga Kakshya Check (3°45' sub-sign bindu activation)
2. Exact Degree-to-Degree Transit-to-Natal Orb Scanning (18-month forward peak dates)
3. Birth-Time Sensitivity Audit (±4 min and ±15 min flips on D1, D9, D10, Moon/KP Sub-Lord)
4. Multi-Dasha Convergence (Vimshottari MD/AD/PD x Yogini x Jaimini Chara Dasha)
5. Saturn–Jupiter Double Transit + Shadbala-weighted impact scaling
6. Transparent Multi-Factor Confidence Scoring (never claiming 100% certainty)
"""

from __future__ import annotations

from datetime import datetime, timedelta

from ..constants import (
    ASHTAKAVARGA_RULES,
    PLANET_ASPECTS,
    SEVEN_PLANETS,
    SIGNS,
    TRANSIT_GOOD_HOUSES,
    ordinal,
)
from ..ephemeris import angular_diff, compute_sidereal_positions, get_kp_lords

# Classical Prastarashtakavarga Kakshya order (each 3°45' = 3.75° of a 30° sign)
KAKSHYA_LORDS = ["Saturn", "Jupiter", "Mars", "Sun", "Venus", "Mercury", "Moon", "Ascendant"]
KAKSHYA_SPAN = 3.75

# Detailed event archetypes keyed by (House theme / Planet nature)
HOUSE_EVENT_CATALOG = {
    1: {
        "domain": "SELF_HEALTH",
        "title": "Personal Identity, Vitality & Life Direction",
        "meaning": "Shifts affecting physical energy, self-confidence, personal appearance, autonomy, and how you initiate new chapters.",
        "constructive": "Fresh vitality, clearer self-direction, visible personal renewal, or taking ownership of a bold new role.",
        "challenging": "Energy dips, feeling pulled in multiple directions, impatience, or needing stricter sleep/health discipline.",
    },
    2: {
        "domain": "FINANCE",
        "title": "Income, Savings & Family Communication",
        "meaning": "Events involving earned income, liquid assets, family values, domestic speech, and short-term financial reserves.",
        "constructive": "Salary growth, steady savings build-up, supportive family news, or rewarding financial closure.",
        "challenging": "Unexpected household expenses, tighter cash flow, blunt speech misunderstandings, or delayed payouts.",
    },
    3: {
        "domain": "EFFORT_SKILL",
        "title": "Skill Building, Initiative & Short Travel",
        "meaning": "Periods centering on hands-on effort, communication, media/writing, siblings, courage, and frequent short trips.",
        "constructive": "Productive upskilling, successful pitches/publishing, decisive initiative, or helpful sibling/peer support.",
        "challenging": "Restlessness, scattered effort, communication friction with peers/siblings, or tiring travel logistics.",
    },
    4: {
        "domain": "HOME_MIND",
        "title": "Home, Property, Comfort & Emotional Peace",
        "meaning": "Developments around residence, real estate, vehicles, mother/family elders, inner calm, and foundational security.",
        "constructive": "Property progress, peaceful relocation/renovation, vehicle upgrade, or deeper emotional stability.",
        "challenging": "Domestic disruptions, repair costs, relocation strain, restlessness, or carrying extra emotional weight at home.",
    },
    5: {
        "domain": "CREATIVITY_GROWTH",
        "title": "Creativity, Learning, Children & Speculation",
        "meaning": "Themes covering intellectual breakthroughs, strategic planning, mentorship, romance, children, and calculated investments.",
        "constructive": "Creative recognition, exam/study success, joyful family milestones, or sharp strategic judgment.",
        "challenging": "Overthinking, speculative risk/loss, creative blocks, or worrying over children/junior commitments.",
    },
    6: {
        "domain": "OBSTACLES_WORK",
        "title": "Daily Work Load, Service, Health & Disputes",
        "meaning": "Events tied to workplace grind, debt management, competition, legal/compliance matters, and acute health routines.",
        "constructive": "Winning competitive tests, clearing debt, resolving bottlenecks, or establishing a resilient fitness habit.",
        "challenging": "Heavy workload, workplace friction, audit/dispute tension, borrowing pressure, or minor stress-related flare-ups.",
    },
    7: {
        "domain": "PARTNERSHIP",
        "title": "Marriage, Contracts & Key Partnerships",
        "meaning": "Milestones in committed relationships, marriage negotiations, client agreements, business partnerships, and public dealings.",
        "constructive": "Commitment/marriage progress, fruitful collaborations, fair contracts, or strengthened mutual understanding.",
        "challenging": "Expectation mismatches, delayed commitments, contract friction, or tests of patience with a partner/client.",
    },
    8: {
        "domain": "TRANSFORMATION",
        "title": "Deep Restructuring, Research & Sudden Shifts",
        "meaning": "Intensity around joint finances, taxes/insurance, hidden facts, sudden changes, research, and psychological transformation.",
        "constructive": "Major research breakthroughs, inheritance/settlement clarity, debt restructuring, or powerful inner resilience.",
        "challenging": "Abrupt delays, hidden expenses, tax/paperwork surprises, chronic fatigue, or emotional intensity.",
    },
    9: {
        "domain": "FORTUNE_TRAVEL",
        "title": "Higher Purpose, Mentors, Long Travel & Luck",
        "meaning": "Chapters governed by higher education, international/long-distance travel, mentors, legal fairness, dharma, and fortune.",
        "constructive": "Timely guidance, auspicious travel/visa progress, advanced credentials, or renewed optimism and support.",
        "challenging": "Delayed approvals/visas, philosophical doubts, friction with authority/mentors, or plans taking longer than expected.",
    },
    10: {
        "domain": "CAREER",
        "title": "Career Visibility, Authority & Role Changes",
        "meaning": "Defining movements in profession, leadership, reputation, promotions, accountability, and long-term public standing.",
        "constructive": "Promotion, role elevation, respected leadership, successful launch, or visible recognition for steady work.",
        "challenging": "Role restructuring, tougher accountability, boss/management friction, stalled recognition, or career crossroads.",
    },
    11: {
        "domain": "GAINS_NETWORK",
        "title": "Income Realization, Gains & Networks",
        "meaning": "Outcomes involving bonuses, realized profits, influential networks, social circles, and fulfillment of sustained goals.",
        "constructive": "Financial windfalls, target attainment, strong referrals, supportive communities, or payoff from earlier work.",
        "challenging": "Slower goal conversion, unreliable acquaintances, expectations exceeding immediate returns, or network pruning.",
    },
    12: {
        "domain": "EXPENSE_FOREIGN",
        "title": "Expenses, Foreign Links, Rest & Release",
        "meaning": "Themes around relocation abroad, remote/behind-the-scenes work, sleep/recovery, charitable giving, and letting go.",
        "constructive": "Rewarding foreign/remote opportunity, restful retreat, clearing old baggage, or meaningful spiritual growth.",
        "challenging": "Higher outflows/leaks, disrupted sleep, isolation, administrative setbacks, or paying off lingering obligations.",
    },
}

PLANET_EVENT_NATURE = {
    "Jupiter": ("Expansion & Opportunity", "Enlarges, guides, and opens legitimate doors where well-placed; can overextend if unchecked."),
    "Saturn": ("Restructuring & Endurance", "Slows timelines to test durability, demands accountability, and rewards disciplined persistence."),
    "Rahu": ("Sudden Pivot & Amplification", "Sparks unconventional leaps, foreign/tech links, intense ambition, and rapid volatility."),
    "Ketu": ("Closure, Insight & Detachment", "Brings sudden turning points, technical/spiritual clarity, and release from outdated attachments."),
    "Mars": ("Action, Urgency & Friction", "Accelerates execution, courage, and decisive breaks; increases heat, impatience, or conflict risk."),
    "Venus": ("Harmony, Value & Comfort", "Highlights relationships, finances, aesthetics, agreements, and relational ease."),
    "Mercury": ("Communication & Adaptation", "Activates contracts, learning, trade, analytics, travel, and problem-solving speed."),
    "Sun": ("Authority, Visibility & Ego", "Puts spotlight on leadership, integrity, vitality, government, and recognition."),
    "Moon": ("Emotional & Domestic Shift", "Stirs immediate mood, home/family needs, public responsiveness, and short-term fluctuations."),
}


def compute_kakshya_status(natal: dict, transit_planet_name: str, transit_lon: float) -> dict:
    """
    Classical Prastarashtakavarga Kakshya Check:
    Divides each 30° sign into 8 equal 3°45' zones ruled by Saturn..Ascendant.
    Checks whether that specific Kakshya lord contributed a bindu (1 = active/fruitful, 0 = barren).
    """
    sign_idx = int((transit_lon % 360.0) // 30.0)
    deg_in_sign = transit_lon % 30.0
    k_idx = min(7, int(deg_in_sign // KAKSHYA_SPAN))
    k_lord = KAKSHYA_LORDS[k_idx]

    # Nodes don't have independent BPHS Ashtakavarga tables; report transparently
    if transit_planet_name not in SEVEN_PLANETS:
        return {
            "kakshya_index": k_idx + 1,
            "kakshya_lord": k_lord,
            "deg_range": f"{k_idx * 3.75:.2f}°–{(k_idx + 1) * 3.75:.2f}°",
            "has_bindu": None,
            "label": f"Kakshya {k_idx + 1}/8 ({k_lord}) — N/A for Nodes",
        }

    if k_lord == "Ascendant":
        c_sign = natal["ascendant"]["sign_index"]
    else:
        c_sign = next(p["sign_index"] for p in natal["planets"] if p["name"] == k_lord)

    rel_house = (sign_idx - c_sign) % 12 + 1
    good_houses = ASHTAKAVARGA_RULES[transit_planet_name][k_lord]
    has_bindu = rel_house in good_houses

    return {
        "kakshya_index": k_idx + 1,
        "kakshya_lord": k_lord,
        "deg_range": f"{k_idx * 3.75:.2f}°–{(k_idx + 1) * 3.75:.2f}°",
        "has_bindu": has_bindu,
        "label": (
            f"Kakshya {k_idx + 1}/8 ({k_lord}) · Bindu = 1 (Delivers results)"
            if has_bindu
            else f"Kakshya {k_idx + 1}/8 ({k_lord}) · Bindu = 0 (Muted / delayed)"
        ),
    }


def evaluate_birth_time_sensitivity(
    birth_utc: datetime,
    lat: float,
    lon: float,
    ayanamsa: str,
    node_type: str,
) -> dict:
    """
    Checks whether shifting birth time by ±4 min or ±15 min flips D1 Lagna, D9 Navamsa Lagna,
    D10 Dasamsa Lagna, or Moon Nakshatra / KP Sub-Lord. Crucial accuracy warning for real charts.
    """
    base = compute_sidereal_positions(birth_utc, lat, lon, ayanamsa, node_type, "WHOLE_SIGN")
    base_moon = next(p for p in base["planets"] if p["name"] == "Moon")
    base_d1 = base["ascendant"]["sign_index"]
    base_d9 = base["ascendant"]["vargas"]["D9"]
    base_d10 = base["ascendant"]["vargas"]["D10"]
    base_nak = base_moon["nakshatra"]
    base_sub = base_moon["sub_lord"]

    flips_4m = []
    flips_15m = []
    for mins, bucket in [(4, flips_4m), (15, flips_15m)]:
        for sign_dir, lbl in [(-1, f"-{mins}m"), (1, f"+{mins}m")]:
            shifted = compute_sidereal_positions(
                birth_utc + timedelta(minutes=sign_dir * mins), lat, lon, ayanamsa, node_type, "WHOLE_SIGN"
            )
            sm = next(p for p in shifted["planets"] if p["name"] == "Moon")
            if shifted["ascendant"]["sign_index"] != base_d1:
                bucket.append(f"D1 Lagna shifts ({lbl})")
            if shifted["ascendant"]["vargas"]["D9"] != base_d9:
                bucket.append(f"D9 Navamsa Lagna shifts ({lbl})")
            if shifted["ascendant"]["vargas"]["D10"] != base_d10:
                bucket.append(f"D10 Dasamsa Lagna shifts ({lbl})")
            if sm["nakshatra"] != base_nak:
                bucket.append(f"Moon Nakshatra shifts ({lbl})")
            elif sm["sub_lord"] != base_sub:
                bucket.append(f"Moon KP Sub-Lord shifts ({lbl})")

    flips_4m = list(dict.fromkeys(flips_4m))
    flips_15m = list(dict.fromkeys(flips_15m))

    if flips_4m:
        stability = "SENSITIVE_CUSPAL"
        note = "Chart lies near a divisional/ascendant boundary — verify birth time to the exact minute before relying on D9/D10/KP sub-lord timing."
    elif flips_15m:
        stability = "MODERATE"
        note = "D1 Lagna holds within ±4 min, though D9/D10/KP sub-lord can shift if birth time is rounded by ±15 min."
    else:
        stability = "STABLE"
        note = "D1, D9, D10, and Moon Nakshatra remain stable within ±15 minutes of the recorded birth time."

    return {
        "stability": stability,
        "flips_4min": flips_4m,
        "flips_15min": flips_15m,
        "note": note,
    }


def _scan_exact_degree_hits(
    natal: dict,
    as_of_utc: datetime,
    lat: float,
    lon: float,
    ayanamsa: str,
    node_type: str,
    horizon_days: int = 540,
) -> list[dict]:
    """
    Scan forward ~18 months (weekly samples) for tight degree-to-degree hits (<= 3.5°)
    from slow/trigger transiting planets (Saturn, Jupiter, Rahu, Ketu, Mars) onto natal
    Ascendant, Moon, Sun, and key house lords. Groups consecutive hits into start -> peak -> end windows!
    """
    n_map = {p["name"]: p for p in natal["planets"]}
    asc_sign = natal["ascendant"]["sign_index"]
    house_lords = {h["house"]: h["lord"] for h in natal["houses"]}

    # Natal sensitive points: (label, longitude, house, importance_weight)
    natal_targets = [
        ("Lagna (Ascendant)", natal["ascendant"]["longitude"], 1, 1.0),
        ("Moon (Mind/Public)", n_map["Moon"]["longitude"], n_map["Moon"]["house_whole_sign"], 1.0),
        ("Sun (Vitality/Authority)", n_map["Sun"]["longitude"], n_map["Sun"]["house_whole_sign"], 0.9),
    ]
    seen_targets = {"Moon", "Sun"}
    for h_num, role_label in [(10, "10th Lord (Career)"), (7, "7th Lord (Marriage/Partners)"), (2, "2nd Lord (Income)"), (4, "4th Lord (Home/Peace)")]:
        lord = house_lords[h_num]
        if lord not in seen_targets:
            natal_targets.append((f"{lord} — {role_label}", n_map[lord]["longitude"], n_map[lord]["house_whole_sign"], 0.85))
            seen_targets.add(lord)

    trigger_planets = ["Saturn", "Jupiter", "Rahu", "Ketu", "Mars"]
    aspect_defs = [
        (0.0, "Conjunction"),
        (180.0, "Opposition"),
        (120.0, "Trine (120°)"),
        (90.0, "Square (90°)"),
    ]

    # Sample every 7 days
    steps = max(2, horizon_days // 7)
    active_runs: dict[tuple[str, str, str], dict] = {}
    finished_runs: list[dict] = []

    for s in range(steps + 1):
        dt = as_of_utc + timedelta(days=s * 7)
        date_str = dt.date().isoformat()
        pos = compute_sidereal_positions(dt, lat, lon, ayanamsa, node_type, "WHOLE_SIGN")
        t_map = {p["name"]: p for p in pos["planets"]}

        current_keys = set()
        for tp_name in trigger_planets:
            tp = t_map[tp_name]
            max_orb = 2.8 if tp_name in ("Saturn", "Jupiter", "Rahu", "Ketu") else 3.5
            for t_label, t_lon, t_house, t_weight in natal_targets:
                for ang, ang_name in aspect_defs:
                    # Only track meaningful classical/major aspects (skip square for Jupiter unless exact)
                    if ang == 90.0 and tp_name == "Jupiter":
                        continue
                    arc = (tp["longitude"] - t_lon) % 360.0
                    orb = angular_diff(arc, ang)
                    if orb <= max_orb:
                        key = (tp_name, t_label, ang_name)
                        current_keys.add(key)
                        if key not in active_runs:
                            kakshya = compute_kakshya_status(natal, tp_name, tp["longitude"])
                            active_runs[key] = {
                                "transit_planet": tp_name,
                                "natal_target": t_label,
                                "natal_house": t_house,
                                "aspect": ang_name,
                                "start_date": date_str,
                                "end_date": date_str,
                                "peak_date": date_str,
                                "min_orb": orb,
                                "is_active_now": s == 0,
                                "is_retrograde": tp["is_retrograde"],
                                "transit_sign": tp["sign"],
                                "transit_house_from_lagna": (tp["sign_index"] - asc_sign) % 12 + 1,
                                "transit_house_from_moon": (tp["sign_index"] - n_map["Moon"]["sign_index"]) % 12 + 1,
                                "kakshya": kakshya,
                                "importance": t_weight,
                            }
                        else:
                            run = active_runs[key]
                            run["end_date"] = date_str
                            if orb < run["min_orb"]:
                                run["min_orb"] = orb
                                run["peak_date"] = date_str
                                run["is_retrograde"] = tp["is_retrograde"]
                                run["kakshya"] = compute_kakshya_status(natal, tp_name, tp["longitude"])

        # Close ended runs
        for k in list(active_runs.keys()):
            if k not in current_keys:
                finished_runs.append(active_runs.pop(k))

    finished_runs.extend(active_runs.values())

    # Round min_orb and prioritize active / tight / slow-planet events
    for r in finished_runs:
        r["min_orb"] = round(r["min_orb"], 2)

    finished_runs.sort(
        key=lambda r: (
            0 if r["is_active_now"] else 1,
            0 if r["transit_planet"] in ("Saturn", "Jupiter", "Rahu", "Ketu") else 1,
            r["peak_date"],
            r["min_orb"],
        )
    )
    return finished_runs[:18]


def _classify_event_from_hit(
    hit: dict,
    parashari: dict,
    dashas: dict,
    extra_dashas: dict,
    jaimini: dict,
    kp: dict,
    shadbala: dict,
    gochara: dict,
    birth_sensitivity: dict,
) -> dict:
    """
    Transform a raw degree-to-degree transit hit into a deeply explained Event Assessment:
    - Nature of Event
    - Meaning & Practical Manifestation
    - Impact Level & Polarity
    - Exact Timing Window (Start → Peak → End)
    - Multi-Layer Convergence & Confidence Score (0–100%)
    """
    tp = hit["transit_planet"]
    house_num = hit["natal_house"]
    h_cat = HOUSE_EVENT_CATALOG.get(house_num, HOUSE_EVENT_CATALOG[1])
    p_nature_title, p_nature_desc = PLANET_EVENT_NATURE.get(tp, ("Shift", "Notable transit influence."))

    role_info = parashari["functional_roles"].get(tp, {})
    role = role_info.get("role", "NEUTRAL")
    sb_info = shadbala.get("by_planet", {}).get(tp)
    sb_ratio = sb_info["ratio"] if sb_info else 1.0

    # Polarity assessment
    is_hard = hit["aspect"] in ("Opposition", "Square (90°)")
    is_benefic_planet = tp == "Jupiter" or (role in ("YOGAKARAKA", "BENEFIC") and tp not in ("Saturn", "Rahu", "Ketu"))
    kak_bindu = hit["kakshya"]["has_bindu"]
    transit_good_moon = hit["transit_house_from_moon"] in TRANSIT_GOOD_HOUSES.get(tp, set())

    if is_benefic_planet and not is_hard and (transit_good_moon or kak_bindu is True):
        polarity = "CONSTRUCTIVE"
        nature_tag = "Growth & Opportunity"
        manifestation = h_cat["constructive"]
    elif tp in ("Rahu", "Ketu") or (is_hard and tp in ("Saturn", "Mars")):
        polarity = "CHALLENGING" if tp in ("Saturn", "Mars") and not is_benefic_planet else "MIXED"
        nature_tag = "Sudden Pivot / Breakthrough" if tp in ("Rahu", "Ketu") else "Restructuring & Pressure"
        manifestation = h_cat["challenging"] if polarity == "CHALLENGING" else f"{h_cat['challenging']} Yet opens room for: {h_cat['constructive']}"
    elif tp == "Saturn":
        polarity = "MIXED"
        nature_tag = "Consolidation & Effort Test"
        manifestation = f"Slow, durable results through discipline. Watch for: {h_cat['challenging']}"
    else:
        polarity = "MIXED"
        nature_tag = "Active Adjustment"
        manifestation = f"{h_cat['meaning']} Balances both: {h_cat['constructive']}"

    # --- Multi-Layer Convergence Scoring (Exact Accuracy Drivers) ---
    confirmations: list[str] = []
    cautions: list[str] = []
    conf_score = 32  # Base score for verified Swiss Ephemeris degree hit <= 3.5°

    # 1. Tightness of orb
    if hit["min_orb"] <= 1.0:
        conf_score += 14
        confirmations.append(f"Very tight orb ({hit['min_orb']}° at peak {hit['peak_date']}).")
    elif hit["min_orb"] <= 2.0:
        conf_score += 8
        confirmations.append(f"Tight orb ({hit['min_orb']}° at peak).")

    # 2. Prastarashtakavarga Kakshya check (3°45' bindu)
    if kak_bindu is True:
        conf_score += 15
        confirmations.append(f"Kakshya active: {hit['kakshya']['label']}.")
    elif kak_bindu is False:
        conf_score -= 10
        cautions.append(f"Kakshya muted: {hit['kakshya']['label']} — event tends to pass softly or delay.")

    # 3. Vimshottari Dasha convergence
    active = dashas["active"]
    vim_lords = {active["mahadasha"]["lord"], active["antardasha"]["lord"], active["pratyantardasha"]["lord"]}
    if tp in vim_lords or any(tp in kp["planet_significators"].get(vl, {}).get("star_lord", "") for vl in vim_lords):
        conf_score += 16
        confirmations.append(f"Vimshottari Dasha confirms ({active['mahadasha']['lord']}-{active['antardasha']['lord']}-{active['pratyantardasha']['lord']} links to {tp}).")
    elif any(house_num in kp["planet_significators"].get(vl, {}).get("signifies_houses", []) for vl in vim_lords):
        conf_score += 11
        confirmations.append(f"Active Vimshottari period signifies House {house_num} via KP significators.")
    else:
        cautions.append(f"Active Vimshottari ({active['mahadasha']['lord']}-{active['antardasha']['lord']}) is only indirectly linked — limits intensity.")

    # 4. Yogini Dasha cross-clock check
    yog_lord = extra_dashas.get("yogini", {}).get("active", {}).get("lord")
    if yog_lord and (yog_lord == tp or house_num in kp["planet_significators"].get(yog_lord, {}).get("signifies_houses", [])):
        conf_score += 7
        confirmations.append(f"Yogini Dasha ({yog_lord}) echoes this same house/planet theme.")

    # 5. Double Transit (Saturn + Jupiter) confirmation
    if house_num in gochara["double_transit_houses"] or hit["transit_house_from_lagna"] in gochara["double_transit_houses"]:
        conf_score += 10
        confirmations.append(f"Saturn + Jupiter Double Transit activates House {house_num} — classic manifestation gate.")

    # 6. Jaimini Chara Dasha check
    cd_sign = jaimini["chara_dasha"]["active"]["sign"]
    if tp == jaimini["atmakaraka"] or tp == jaimini["darakaraka"] or tp == jaimini["amatyakaraka"]:
        conf_score += 6
        confirmations.append(f"{tp} is a primary Jaimini Chara Karaka (active Chara Dasha: {cd_sign}).")

    # 7. Birth-time sensitivity penalty
    if birth_sensitivity["stability"] == "SENSITIVE_CUSPAL" and house_num in (1, 10, 7, 4):
        conf_score -= 10
        cautions.append("Birth time sits near a cusp (±4 min flip) — exact house/timing may shift.")

    conf_score = max(18, min(94, conf_score))
    if conf_score >= 70:
        conf_label = "High Confidence"
    elif conf_score >= 50:
        conf_label = "Moderate Confidence"
    else:
        conf_label = "Low / Watchful"

    # Impact Level (combination of planet weight, Shadbala, retro, and convergence)
    impact_raw = (
        (38 if tp in ("Saturn", "Jupiter", "Rahu", "Ketu") else 24)
        + (16 if hit["is_retrograde"] and tp not in ("Rahu", "Ketu") else 0)
        + (18 if sb_ratio >= 1.15 else 10 if sb_ratio >= 0.9 else 4)
        + (18 if conf_score >= 70 else 10 if conf_score >= 50 else 2)
    )
    if impact_raw >= 78:
        impact_level = "TRANSFORMATIVE"
        impact_label = "Transformative"
    elif impact_raw >= 60:
        impact_level = "HIGH"
        impact_label = "High"
    elif impact_raw >= 42:
        impact_level = "MODERATE"
        impact_label = "Moderate"
    else:
        impact_level = "LOW"
        impact_label = "Low"

    headline = f"{h_cat['title']} — {tp} {hit['aspect']} {hit['natal_target'].split(' — ')[0]}"
    meaning_detail = (
        f"Transit {tp} ({p_nature_title.lower()}) activates your natal {hit['natal_target']} "
        f"(House {house_num}) by exact {hit['aspect']} from {hit['transit_sign']} "
        f"({ordinal(hit['transit_house_from_moon'])} from Moon). {p_nature_desc} {manifestation}"
    )

    return {
        "id": f"{tp}-{house_num}-{hit['peak_date']}",
        "domain": h_cat["domain"],
        "headline": headline,
        "nature_tag": nature_tag,
        "polarity": polarity,
        "impact_level": impact_level,
        "impact_label": impact_label,
        "confidence_score": conf_score,
        "confidence_label": conf_label,
        "timing": {
            "is_active_now": hit["is_active_now"],
            "start_date": hit["start_date"],
            "peak_date": hit["peak_date"],
            "end_date": hit["end_date"],
            "min_orb_deg": hit["min_orb"],
            "window_label": (
                f"ACTIVE NOW · Peak {hit['peak_date']} (ends ~{hit['end_date']})"
                if hit["is_active_now"]
                else f"{hit['start_date']} → Peak {hit['peak_date']} → {hit['end_date']}"
            ),
        },
        "trigger": {
            "transit_planet": tp,
            "transit_sign": hit["transit_sign"],
            "house_from_moon": hit["transit_house_from_moon"],
            "house_from_lagna": hit["transit_house_from_lagna"],
            "is_retrograde": hit["is_retrograde"],
            "natal_target": hit["natal_target"],
            "aspect": hit["aspect"],
            "kakshya": hit["kakshya"],
        },
        "meaning": h_cat["meaning"],
        "assessment": meaning_detail,
        "confirmations": confirmations,
        "cautions": cautions,
    }


def analyze_detailed_events(
    ephemeris_data: dict,
    parashari: dict,
    shadbala: dict,
    extra_dashas: dict,
    jaimini: dict,
    kp: dict,
    diagnosis: dict,
) -> dict:
    """Build complete detailed event forecast, kakshya matrix, birth-time sensitivity, and accuracy guide."""
    natal = ephemeris_data["natal"]
    transit = ephemeris_data["transit"]
    dashas = ephemeris_data["dashas"]
    inp = ephemeris_data["input"]

    birth_utc = datetime.fromisoformat(inp["birth_utc"])
    as_of_utc = datetime.fromisoformat(inp["as_of_utc"])

    birth_sensitivity = evaluate_birth_time_sensitivity(
        birth_utc, inp["latitude"], inp["longitude"], natal["ayanamsa_key"], natal["node_type"]
    )

    # Current Kakshya snapshot for every transiting planet right now
    current_kakshyas = [
        {
            "planet": tp["name"],
            "sign": tp["sign"],
            "degree_in_sign": tp["degree_in_sign"],
            "dms": tp["dms"],
            **compute_kakshya_status(natal, tp["name"], tp["longitude"]),
        }
        for tp in transit["planets"]
    ]

    # Exact degree-to-degree hits across next 18 months
    raw_hits = _scan_exact_degree_hits(
        natal, as_of_utc, inp["latitude"], inp["longitude"], natal["ayanamsa_key"], natal["node_type"], horizon_days=540
    )

    events = [
        _classify_event_from_hit(
            hit, parashari, dashas, extra_dashas, jaimini, kp, shadbala, diagnosis["gochara"], birth_sensitivity
        )
        for hit in raw_hits
    ]

    # Rank active first, then confidence × impact weight
    impact_rank = {"TRANSFORMATIVE": 0, "HIGH": 1, "MODERATE": 2, "LOW": 3}
    events.sort(
        key=lambda e: (
            0 if e["timing"]["is_active_now"] else 1,
            -e["confidence_score"],
            impact_rank.get(e["impact_level"], 3),
            e["timing"]["peak_date"],
        )
    )

    active_count = sum(1 for e in events if e["timing"]["is_active_now"])
    upcoming_events = [e for e in events if not e["timing"]["is_active_now"]]

    accuracy_techniques = [
        {
            "name": "Prastarashtakavarga Kakshya (3°45' micro-transit)",
            "status": "ACTIVE",
            "why_it_improves_accuracy": "Instead of treating a 2.5-year Saturn sign transit uniformly, checks whether the planet's exact degree sits inside a Kakshya whose lord donated a bindu (1 = delivers, 0 = muted).",
        },
        {
            "name": "Exact Degree-to-Degree Orb Scanning (≤ 3.5°)",
            "status": "ACTIVE",
            "why_it_improves_accuracy": "Identifies exact peak weeks when transiting planets form tight aspects over natal Lagna, Moon, Sun, and house lords (capturing retrograde repeat passes).",
        },
        {
            "name": "Multi-Dasha Convergence (Vimshottari × Yogini × Jaimini)",
            "status": "ACTIVE",
            "why_it_improves_accuracy": "Events rarely manifest from one clock alone. Requiring agreement across independent dasha systems cuts false-positive predictions dramatically.",
        },
        {
            "name": "Birth-Time Sensitivity Check (±4 min & ±15 min)",
            "status": "ACTIVE",
            "why_it_improves_accuracy": "Explicitly flags charts near sign/Varga cusps where a 4-minute clock error flips D9/D10/KP Sub-Lord readings — preventing false precision.",
        },
        {
            "name": "Saturn–Jupiter Double Transit + Shadbala Weighting",
            "status": "ACTIVE",
            "why_it_improves_accuracy": "Applies the classical BPHS/K.N. Rao Double Transit gate together with 6-fold Shadbala ratios to grade event magnitude honestly.",
        },
        {
            "name": "Feedback Loop / Life-Event Rectification (Recommended Next Step)",
            "status": "ADVISORY",
            "why_it_improves_accuracy": "Comparing 3–5 past dated life milestones (job start, marriage, relocation, surgery) lets astrologers fine-tune birth time to ±1 minute (BTR) and dramatically raise future hit rates.",
        },
    ]

    return {
        "as_of_date": inp["as_of_date"],
        "horizon_months": 18,
        "active_events_count": active_count,
        "upcoming_events_count": len(upcoming_events),
        "birth_time_sensitivity": birth_sensitivity,
        "current_kakshyas": current_kakshyas,
        "events": events,
        "accuracy_techniques": accuracy_techniques,
        "disclaimer": (
            "Astrological event windows indicate periods of heightened thematic probability based on classical multi-factor convergence — "
            "free will, environment, health care, and practical decisions always shape real-world outcomes."
        ),
    }
