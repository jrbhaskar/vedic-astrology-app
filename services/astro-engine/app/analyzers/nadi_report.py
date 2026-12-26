"""Full 11-Area Bhrigu Nandi Nadi (BNN) Report generator.

Builds a structured, deterministic, fully chart-grounded report inspired by premium Nadi
life reports:
  01 Birth Chart Foundation (signs, degrees, nakshatras, element groups)
  02 Strong & Weak Planets (integrated Shadbala + dignity)
  03 Current Phase (live Jupiter/Saturn/Rahu/Ketu BNN trine triggers)
  04 Destiny vs Free Will (Prarabdha structural patterns vs Kriyamana levers)
  05 11 Life Area Deep Readings
  06 Rahu–Ketu Karmic Axis Report
  07 Safe Practical Remedies (no malefic/nodal gemstones)
"""

from __future__ import annotations

from ..constants import SIGNS
from .nadi import BNN_PAIR_INSIGHTS

AREA_DEFS: list[tuple[str, str, str, list[str], str]] = [
    ("CAREER", "Career & Profession", "Saturn", ["Sun", "Mercury", "Jupiter"], "Saturn (Karma karaka) shows your work style, authority path, and career milestones."),
    ("WEALTH", "Money & Wealth", "Venus", ["Jupiter", "Mercury", "Moon"], "Venus (wealth & resources) paired with Jupiter governs income flow and stability."),
    ("MARRIAGE", "Marriage & Relationships", "Venus", ["Mars", "Jupiter", "Moon"], "Venus and Mars directional links reveal partnership themes, timing, and expectations."),
    ("HEALTH", "Health & Vitality", "Sun", ["Moon", "Mars", "Saturn"], "Sun (vitality) and Moon (emotional/nervous balance) highlight resilience and rest needs."),
    ("FAMILY", "Family & Home Life", "Moon", ["Jupiter", "Venus", "Mars"], "Moon and Jupiter connections reflect domestic warmth, roots, and support from elders."),
    ("BUSINESS", "Business & Enterprise", "Mercury", ["Saturn", "Venus", "Rahu"], "Mercury (commerce & strategy) with Saturn/Venus assesses independent vs structured work."),
    ("EDUCATION", "Education & Skills", "Mercury", ["Jupiter", "Ketu", "Moon"], "Mercury and Jupiter trines describe analytical strength, learning style, and expertise."),
    ("CHILDREN", "Children & Creativity", "Jupiter", ["Venus", "Mercury", "Sun"], "Jupiter (Putra/Jiva karaka) shows creative expression, mentoring, and progeny themes."),
    ("PROPERTY", "Property & Vehicles", "Mars", ["Venus", "Saturn", "Moon"], "Mars (land/structure) and Venus (vehicles/comfort) govern real-asset timing."),
    ("TRAVEL", "Travel & Foreign Settlement", "Rahu", ["Moon", "Saturn", "Venus"], "Rahu with Moon/Saturn shows relocation, cross-border work, and unconventional exposure."),
    ("SPIRITUALITY", "Spirituality & Purpose", "Ketu", ["Jupiter", "Saturn", "Moon"], "Ketu and Jupiter links describe intuition, contemplation, ethics, and inner growth."),
]

ELEMENT_NOTES = {
    "Fire": "initiative, visibility, leadership, and decisive momentum",
    "Earth": "stability, tangible execution, finance, and patient building",
    "Air": "communication, networks, strategy, analysis, and adaptability",
    "Water": "empathy, intuition, emotional depth, healing, and adaptability",
}

REMEDY_BY_PLANET: dict[str, tuple[str, str]] = {
    "Sun": ("Morning sunlight & gratitude routine", "Offer water at sunrise (Arghya), keep a consistent wake schedule, and respect mentors/elders."),
    "Moon": ("Emotional grounding & hydration", "Spend quiet time near water or in evening stillness on Mondays; practice steady sleep and journaling."),
    "Mars": ("Channel energy into constructive discipline", "Regular physical exercise, patience before reacting, and donating food/items to laborers or athletes on Tuesdays."),
    "Mercury": ("Clear speech, writing & skill focus", "Declutter workspace, write down commitments before speaking, and support student education/books on Wednesdays."),
    "Jupiter": ("Mentorship, study & ethical generosity", "Honor teachers, read classical wisdom texts, and practice quiet charity or teaching on Thursdays."),
    "Venus": ("Harmony, cleanliness & balanced indulgence", "Maintain an orderly living space, practice gratitude in relationships, and support arts or community meals on Fridays."),
    "Saturn": ("Consistent duty & service (Seva)", "Follow realistic timelines, serve elderly or underprivileged workers without expectation, and honor routines on Saturdays."),
    "Rahu": ("Grounding against distraction & obsession", "Avoid shortcuts, limit late-night screen overstimulation, stay transparent in agreements, and feed birds/strays."),
    "Ketu": ("Mindfulness, detachment & inner clarity", "Set aside 15 minutes daily for breathwork or silence, finish lingering tasks, and donate blankets or essentials."),
}


def _house_rel(from_sign: int, to_sign: int) -> int:
    return (to_sign - from_sign) % 12 + 1


def _pair_meaning(a: str, b: str) -> str | None:
    if (a, b) in BNN_PAIR_INSIGHTS:
        return BNN_PAIR_INSIGHTS[(a, b)]
    if (b, a) in BNN_PAIR_INSIGHTS:
        return BNN_PAIR_INSIGHTS[(b, a)]
    return None


def _bnn_links_for(karaka: str, n_map: dict[str, dict]) -> dict:
    ks = n_map[karaka]["sign_index"]
    k_deg = n_map[karaka]["degree_in_sign"]
    trines: list[dict] = []
    ahead: list[dict] = []
    behind: list[dict] = []
    opposite: list[dict] = []

    for name, info in n_map.items():
        if name == karaka:
            continue
        rel = _house_rel(ks, info["sign_index"])
        entry = {
            "planet": name,
            "sign": info["sign"],
            "degree": info.get("dms", f"{info['degree_in_sign']:.1f}°"),
            "rel": rel,
            "direction": "Ahead" if (rel == 1 and info["degree_in_sign"] > k_deg) or rel in (2, 5, 9) else "Behind",
            "dignity": info.get("dignity", ""),
        }
        if rel in (1, 5, 9):
            trines.append(entry)
        elif rel == 2:
            ahead.append(entry)
        elif rel == 12:
            behind.append(entry)
        elif rel == 7:
            opposite.append(entry)

    return {"trines": trines, "ahead_2nd": ahead, "behind_12th": behind, "opposite_7th": opposite}


def build_nadi_report(eph: dict, shadbala: dict, parashari: dict) -> dict:
    """Generate a comprehensive 7-section Bhrigu Nandi Nadi report from verified ephemeris data."""
    natal = eph["natal"]
    transit = eph["transit"]
    n_map = {p["name"]: p for p in natal["planets"]}
    t_map = {p["name"]: p for p in transit["planets"]}
    sb_map = {row["planet"]: row for row in shadbala.get("planets", [])}

    # --- 01 Foundation ---
    foundation_planets = [
        {
            "planet": p["name"],
            "sign": p["sign"],
            "element": SIGNS[p["sign_index"]]["element"],
            "dms": p["dms"],
            "house": p["house"],
            "nakshatra": p["nakshatra"],
            "pada": p["pada"],
            "dignity": p.get("dignity", "Neutral"),
            "is_retrograde": p.get("is_retrograde", False),
            "is_combust": p.get("is_combust", False),
        }
        for p in natal["planets"]
    ]
    elem_counts: dict[str, list[str]] = {"Fire": [], "Earth": [], "Air": [], "Water": []}
    for p in natal["planets"]:
        elem_counts[SIGNS[p["sign_index"]]["element"]].append(p["name"])
    dominant_elem = max(elem_counts.items(), key=lambda kv: len(kv[1]))[0]

    # --- 02 Strong & Weak Planets ---
    ranked_sb = sorted(shadbala.get("planets", []), key=lambda r: r["ratio"], reverse=True)
    strong_planets = [
        {
            "planet": r["planet"],
            "rupas": r["total_rupas"],
            "ratio": r["ratio"],
            "sign": n_map[r["planet"]]["sign"],
            "note": f"Strong structural capacity ({r['ratio']:.2f}× minimum Shadbala) in {n_map[r['planet']]['sign']}.",
        }
        for r in ranked_sb[:3]
    ]
    weak_planets = [
        {
            "planet": r["planet"],
            "rupas": r["total_rupas"],
            "ratio": r["ratio"],
            "sign": n_map[r["planet"]]["sign"],
            "note": f"Needs patience & steady effort ({r['ratio']:.2f}× minimum Shadbala) in {n_map[r['planet']]['sign']}.",
        }
        for r in sorted(shadbala.get("planets", []), key=lambda r: r["ratio"])[:3]
    ]

    # --- 03 Live Transit Triggers (Jupiter, Saturn, Rahu, Ketu hitting natal trines) ---
    current_triggers = []
    for slow in ("Jupiter", "Saturn", "Rahu", "Ketu"):
        ts = t_map[slow]["sign_index"]
        hit_planets = []
        for np_name, np_info in n_map.items():
            if np_name == slow:
                continue
            rel = _house_rel(np_info["sign_index"], ts)
            if rel in (1, 5, 9, 7):
                hit_planets.append(f"{np_name} (rel {rel})")
        if hit_planets:
            tone = (
                "Expansion, guidance & opening windows" if slow == "Jupiter"
                else "Testing, restructuring & durable building" if slow == "Saturn"
                else "Ambition, sudden shifts & foreign/unconventional pull" if slow == "Rahu"
                else "Detachment, simplification & inward insight"
            )
            current_triggers.append({
                "transit_planet": slow,
                "transit_sign": SIGNS[ts]["name"],
                "activates": hit_planets,
                "theme": tone,
            })

    # --- 04 Destiny vs Free Will (Prarabdha vs Kriyamana) ---
    fixed_markers: list[str] = []
    choice_levers: list[str] = []

    if n_map["Saturn"].get("is_retrograde"):
        fixed_markers.append("Retrograde natal Saturn — recurring career/duty lessons reward second attempts and patience.")
    if n_map["Jupiter"].get("is_retrograde"):
        fixed_markers.append("Retrograde natal Jupiter — internalized beliefs; wisdom matures through lived experience.")
    rahu_house = n_map["Rahu"]["house"]
    ketu_house = n_map["Ketu"]["house"]
    fixed_markers.append(f"Rahu–Ketu axis in Houses {rahu_house}/{ketu_house} ({n_map['Rahu']['sign']}–{n_map['Ketu']['sign']}) sets the core karmic contrast between ambition and release.")
    jup_links = _bnn_links_for("Jupiter", n_map)
    if any(t["planet"] in ("Saturn", "Ketu", "Rahu") for t in jup_links["trines"]):
        fixed_markers.append("Nodal or Saturn trine to Jeeva (Jupiter) marks major life-path pivots that unfold on timed cycles rather than haste.")

    if strong_planets:
        choice_levers.append(
            f"Lead with your strongest planets: {', '.join(p['planet'] for p in strong_planets[:2])} — deliberate action in their domains yields faster traction."
        )
    merc_ratio = sb_map.get("Mercury", {}).get("ratio", 1.0)
    choice_levers.append(
        f"Mercury strength ({merc_ratio:.2f}×) supports skill-building, clear documentation, and informed choices under pressure."
    )
    choice_levers.append("Habitual discipline, financial buffers, health routines, and calm timing choices remain firmly in your hands.")
    choice_levers.append("Active Jupiter transits show when pushing forward produces leverage; Saturn transits show when consolidation beats forcing outcomes.")

    fixed_score = min(75, max(35, 42 + len(fixed_markers) * 6 + (6 if n_map["Saturn"]["sign_index"] == n_map["Moon"]["sign_index"] else 0)))
    free_will_score = 100 - fixed_score

    # --- 05 Deep 11 Life Areas ---
    life_areas = []
    for key, label, karaka, allies, intro in AREA_DEFS:
        links = _bnn_links_for(karaka, n_map)
        k_info = n_map[karaka]
        k_ratio = sb_map.get(karaka, {}).get("ratio", 1.0)

        supporting: list[str] = []
        watchouts: list[str] = []
        for tp in links["trines"]:
            p_name = tp["planet"]
            insight = _pair_meaning(karaka, p_name)
            txt = insight or f"{p_name} trines {karaka} from {tp['sign']} (rel {tp['rel']})."
            if p_name in ("Jupiter", "Venus", "Mercury") or p_name in allies:
                supporting.append(f"{p_name} (trine {tp['rel']}): {txt}")
            if p_name in ("Rahu", "Ketu", "Saturn", "Mars"):
                watchouts.append(f"{p_name} (trine {tp['rel']}): {txt}")
        for ap in links["ahead_2nd"]:
            supporting.append(f"Next-step trigger: {ap['planet']} ahead in 2nd ({ap['sign']}) shapes outcomes over time.")
        for bp in links["behind_12th"]:
            watchouts.append(f"Background root: {bp['planet']} behind in 12th ({bp['sign']}) colors past conditioning.")

        # Live transit touch on this life area's karaka
        area_transits = []
        for slow in ("Jupiter", "Saturn", "Rahu"):
            rel = _house_rel(k_info["sign_index"], t_map[slow]["sign_index"])
            if rel in (1, 5, 9, 7):
                area_transits.append(f"Transit {slow} ({t_map[slow]['sign']}) activates {karaka} (rel {rel})")

        # Honest status score (25..88)
        raw_score = 52
        if karaka in sb_map:
            raw_score += int((k_ratio - 1.0) * 18)
        if k_info.get("dignity") in ("Exalted", "Own", "Moolatrikona"):
            raw_score += 10
        elif k_info.get("dignity") in ("Debilitated", "Enemy"):
            raw_score -= 10
        raw_score += sum(5 for tp in links["trines"] if tp["planet"] in ("Jupiter", "Venus", "Mercury"))
        raw_score -= sum(4 for tp in links["trines"] if tp["planet"] in ("Rahu", "Ketu"))
        if any("Jupiter" in s for s in area_transits):
            raw_score += 7
        if any("Saturn" in s for s in area_transits):
            raw_score -= 5
        score = max(25, min(88, raw_score))
        status = "SUPPORTIVE" if score >= 65 else "MIXED" if score >= 48 else "WATCHFUL"

        summary = (
            f"{intro} Placed in {k_info['sign']} ({k_info['dms']}, {k_info['nakshatra']} P{k_info['pada']}, "
            f"{k_info.get('dignity', 'Neutral')})."
        )
        if key == "HEALTH":
            summary += " Note: informational wellness reading only — always consult qualified medical professionals."

        life_areas.append({
            "key": key,
            "label": label,
            "karaka": karaka,
            "karaka_sign": k_info["sign"],
            "karaka_dignity": k_info.get("dignity", "Neutral"),
            "score": score,
            "status": status,
            "summary": summary,
            "supporting_links": supporting[:4],
            "watchout_links": watchouts[:3],
            "active_transits": area_transits,
            "trine_planets": [tp["planet"] for tp in links["trines"]],
        })

    # --- 06 Rahu–Ketu Karmic Axis ---
    rahu = n_map["Rahu"]
    ketu = n_map["Ketu"]
    rahu_disp = SIGNS[rahu["sign_index"]]["lord"]
    ketu_disp = SIGNS[ketu["sign_index"]]["lord"]
    rahu_trines = [t["planet"] for t in _bnn_links_for("Rahu", n_map)["trines"]]
    ketu_trines = [t["planet"] for t in _bnn_links_for("Ketu", n_map)["trines"]]
    nodal_axis = {
        "rahu": {"sign": rahu["sign"], "house": rahu["house"], "dms": rahu["dms"], "nakshatra": rahu["nakshatra"], "dispositor": rahu_disp, "trines": rahu_trines},
        "ketu": {"sign": ketu["sign"], "house": ketu["house"], "dms": ketu["dms"], "nakshatra": ketu["nakshatra"], "dispositor": ketu_disp, "trines": ketu_trines},
        "growth_direction": f"House {rahu['house']} ({rahu['sign']}) pulls you toward new experience and worldly growth; balance it with grounded ethics ruled by {rahu_disp}.",
        "release_lesson": f"House {ketu['house']} ({ketu['sign']}) represents instinctual mastery where over-clinging stalls progress; let {ketu_disp} guide constructive detachment.",
        "note": "No gemstones are recommended for Rahu or Ketu; grounding routines and charitable actions are safer and classically preferred.",
    }

    # --- 07 Safe Remedies ---
    remedy_planets = list(dict.fromkeys([w["planet"] for w in weak_planets[:2]] + ["Saturn", "Rahu"]))
    remedies = [
        {"planet": pl, "title": REMEDY_BY_PLANET[pl][0], "guidance": REMEDY_BY_PLANET[pl][1], "category": "NON_GEMSTONE_UPAYA"}
        for pl in remedy_planets
        if pl in REMEDY_BY_PLANET
    ]

    # Attach accurate Dosha & Sade Sati snapshot from Parashari list + live Saturn vs Moon
    dosha_list = parashari.get("doshas", [])
    mangal = next((d for d in dosha_list if "Mangal" in d.get("name", "")), {})
    kaal = next((d for d in dosha_list if "Kaal Sarp" in d.get("name", "")), {})
    sat_from_moon = _house_rel(n_map["Moon"]["sign_index"], t_map["Saturn"]["sign_index"])
    sade_active = sat_from_moon in (12, 1, 2)
    sade_phase = (
        "Rising (12th from Moon)" if sat_from_moon == 12
        else "Peak (over natal Moon)" if sat_from_moon == 1
        else "Setting (2nd from Moon)" if sat_from_moon == 2
        else "Not active"
    )
    dosha_snapshot = {
        "manglik": bool(mangal.get("present", False)),
        "manglik_note": mangal.get("severity", "NONE"),
        "kaal_sarp": bool(kaal.get("present", False)),
        "kaal_sarp_note": kaal.get("severity", "NONE"),
        "sade_sati": sade_active,
        "sade_sati_note": sade_phase,
    }

    return {
        "title": "Bhrigu Nandi Nadi (BNN) Complete Life Report",
        "method": "Deterministic Sign-Element Trines (1–5–9), Karaka Chains & Live Transits",
        "foundation": {
            "lagna": natal["ascendant"]["sign"],
            "moon_sign": n_map["Moon"]["sign"],
            "sun_sign": n_map["Sun"]["sign"],
            "dominant_element": dominant_elem,
            "dominant_element_note": ELEMENT_NOTES[dominant_elem],
            "element_groups": elem_counts,
            "planets": foundation_planets,
        },
        "strengths": {"strong": strong_planets, "needs_support": weak_planets},
        "current_phase": current_triggers,
        "destiny_vs_free_will": {
            "prarabdha_pct": fixed_score,
            "kriyamana_pct": free_will_score,
            "fixed_patterns": fixed_markers,
            "free_will_levers": choice_levers,
        },
        "life_areas": life_areas,
        "nodal_axis": nodal_axis,
        "dosha_snapshot": dosha_snapshot,
        "remedies": remedies,
        "disclaimer": (
            "This report is computed algorithmically from your astronomical birth chart using classical Bhrigu Nandi Nadi "
            "sign-trine and Karaka rules. It does not claim palm-leaf archive readings, supernatural certainty, or guaranteed outcomes. "
            "Consult licensed professionals for medical, legal, or financial decisions."
        ),
    }
