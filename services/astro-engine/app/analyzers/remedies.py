"""Safety-gated Vedic Remedy (Upaya) Engine following the Parashari Functional Role Matrix."""

from __future__ import annotations

from .paddhatis import LAL_KITAB_REMEDIES

REMEDY_CATALOG = {
    "Sun": {
        "mantra": "Om Hraam Hreem Hraum Sah Suryaya Namah (108× on Sunday mornings)",
        "stotra": "Aditya Hridaya Stotra",
        "daan": "Donate wheat, jaggery (gud), or copper items on Sundays to the needy.",
        "fasting": "Light salt-free sattvic meal on Sundays if health permits.",
        "lifestyle": "Wake before sunrise, honor father/mentors, maintain ethical integrity and steady routine.",
        "gemstone": "Ruby (Manik)",
        "day": "Sunday",
    },
    "Moon": {
        "mantra": "Om Shraam Shreem Shraum Sah Chandraya Namah (108× on Mondays)",
        "stotra": "Chandra Kavach / Shiva Panchakshara (Om Namah Shivaya)",
        "daan": "Donate rice, milk, white clothes, or drinking water on Mondays.",
        "fasting": "Moderate Monday fasting or light evening meal if suitable.",
        "lifestyle": "Protect sleep hygiene, hydrate well, spend time near calm water, nurture relationship with mother.",
        "gemstone": "Natural Pearl (Moti)",
        "day": "Monday",
    },
    "Mars": {
        "mantra": "Om Kraam Kreem Kraum Sah Bhaumaya Namah (108× on Tuesdays)",
        "stotra": "Hanuman Chalisa / Rinmochak Mangal Stotra",
        "daan": "Donate red lentils (masoor dal), jaggery, or blood donation (if medically eligible) on Tuesdays.",
        "fasting": "Tuesday light sattvic fast with jaggery-based meal.",
        "lifestyle": "Channel excess heat into disciplined exercise; avoid impulsive arguments and rash driving.",
        "gemstone": "Red Coral (Moonga)",
        "day": "Tuesday",
    },
    "Mercury": {
        "mantra": "Om Braam Breem Braum Sah Budhaya Namah (108× on Wednesdays)",
        "stotra": "Vishnu Sahasranama (or excerpt)",
        "daan": "Donate green moong dal, leafy vegetables, or study books to students on Wednesdays.",
        "fasting": "Light Wednesday meal focusing on green vegetarian food.",
        "lifestyle": "Practice clear written communication, journal thoughts, keep workspace organized, honor promises.",
        "gemstone": "Emerald (Panna)",
        "day": "Wednesday",
    },
    "Jupiter": {
        "mantra": "Om Graam Greem Graum Sah Gurave Namah (108× on Thursdays)",
        "stotra": "Guru Stotra / Dakshinamurthy Stotra",
        "daan": "Donate yellow dal (chana), turmeric, bananas, or educational supplies on Thursdays.",
        "fasting": "Light sattvic Thursday fast (avoid non-veg/alcohol).",
        "lifestyle": "Respect teachers and elders, read wisdom texts, practice honest mentorship and gratitude.",
        "gemstone": "Yellow Sapphire (Pukhraj)",
        "day": "Thursday",
    },
    "Venus": {
        "mantra": "Om Draam Dreem Draum Sah Shukraya Namah (108× on Fridays)",
        "stotra": "Sri Suktam / Mahalakshmi Ashtakam",
        "daan": "Donate white rice, curd, sugar, or neat clothing to needy women/families on Fridays.",
        "fasting": "Optional Friday sattvic fast (white foods/fruits).",
        "lifestyle": "Maintain cleanliness, cultivate music/art, honor spouse/partner with patience and fairness.",
        "gemstone": "Diamond / White Sapphire / Opal",
        "day": "Friday",
    },
    "Saturn": {
        "mantra": "Om Praam Preem Praum Sah Shanaischaraya Namah (108× on Saturdays)",
        "stotra": "Hanuman Chalisa / Shani Stotra / Dasharatha Shani Stotra",
        "daan": "Donate black sesame, mustard oil, blankets, or cooked food to manual laborers on Saturdays.",
        "fasting": "Saturday light evening meal / simple diet.",
        "lifestyle": "Embrace patience, punctuality, fair treatment of workers/elders, and finish delayed duties systematically.",
        "gemstone": "Blue Sapphire (Neelam)",
        "day": "Saturday",
    },
    "Rahu": {
        "mantra": "Om Bhraam Bhreem Bhraum Sah Rahave Namah (108× after sunset on Saturdays)",
        "stotra": "Durga Chalisa / Kali or Shiva meditation",
        "daan": "Donate black/grey blankets, mustard, or food to marginalized workers on Saturdays.",
        "fasting": "Digital detox & grounding evening routine on Saturdays.",
        "lifestyle": "Avoid shortcuts, speculation, intoxication, and obsessive doom-scrolling; keep home entrances clutter-free.",
        "gemstone": "Hessonite (Gomed)",
        "day": "Saturday",
    },
    "Ketu": {
        "mantra": "Om Sraam Sreem Sraum Sah Ketave Namah (108× on Tuesdays/Thursdays)",
        "stotra": "Ganesha Atharvashirsha / Sankatnashan Ganesha Stotra",
        "daan": "Donate multi-colored blankets, sesame, or feed stray animals on Tuesdays.",
        "fasting": "Quiet introspection/meditation period on Tuesdays.",
        "lifestyle": "Practice meditation, detach from perfectionism, declutter unused belongings, focus on inner clarity.",
        "gemstone": "Cat's Eye (Lehsunia)",
        "day": "Tuesday",
    },
}


def build_remedies_for_planets(
    root_planets: list[str],
    functional_roles: dict,
    strength_index: dict,
    sade_sati_active: bool = False,
) -> tuple[list[dict], list[dict]]:
    """
    Generate safe, graded Parashari + Lal Kitab remedies and a strict Gemstone Safety Audit.
    NEVER recommends strengthening gemstones for Functional Malefics, Marakas, Badhakas, or Nodes.
    """
    unique_planets = list(dict.fromkeys(root_planets))
    remedies: list[dict] = []
    gemstone_audit: list[dict] = []

    for planet in unique_planets:
        cat = REMEDY_CATALOG.get(planet)
        if not cat:
            continue
        f_info = functional_roles.get(planet, {})
        role = f_info.get("role", "NEUTRAL")
        is_maraka = f_info.get("is_maraka", False)
        is_badhaka = f_info.get("is_badhaka", False)
        s_info = strength_index.get(planet, {"ratio": 1.0, "tier": "MODERATE", "is_combust": False})

        is_benign_strengthen = role in ("YOGAKARAKA", "BENEFIC") and not is_maraka and not is_badhaka

        # Determine primary approach: Pacify malefic/overactive vs Strengthen weak benefic
        if is_benign_strengthen and s_info["ratio"] < 1.05:
            approach = "STRENGTHEN_BENEFIC"
            remedies.append({
                "planet": planet,
                "approach": approach,
                "functional_role": f_info.get("label", role),
                "category": "MANTRA",
                "priority": "PRIMARY",
                "tradition": "PARASHARI",
                "title": f"{planet} Strengthening Mantra ({cat['day']})",
                "instructions": cat["mantra"],
                "support_stotra": cat["stotra"],
                "safety_note": "Low-risk classical remedy; safe for daily practice.",
            })
            remedies.append({
                "planet": planet,
                "approach": approach,
                "functional_role": f_info.get("label", role),
                "category": "LIFESTYLE",
                "priority": "PRIMARY",
                "tradition": "PARASHARI",
                "title": f"{planet} Behavioral Alignment",
                "instructions": cat["lifestyle"],
                "safety_note": "Practical habit alignment complements traditional Upayas.",
            })
        else:
            approach = "PACIFY_AFFLICTION"
            remedies.append({
                "planet": planet,
                "approach": approach,
                "functional_role": f_info.get("label", role),
                "category": "DAAN",
                "priority": "PRIMARY",
                "tradition": "PARASHARI",
                "title": f"{planet} Pacification Charity (Daan on {cat['day']}s)",
                "instructions": cat["daan"],
                "safety_note": "Pacification (not amplification) is strongly preferred for Dusthana/Maraka/Badhaka/nodal pressure.",
            })
            remedies.append({
                "planet": planet,
                "approach": approach,
                "functional_role": f_info.get("label", role),
                "category": "MANTRA",
                "priority": "SECONDARY",
                "tradition": "PARASHARI",
                "title": f"{planet} Calming Stotra / Japa",
                "instructions": f"{cat['stotra']} — or {cat['mantra']}.",
                "safety_note": "Safe for all Lagnas when performed with calm intention.",
            })
            remedies.append({
                "planet": planet,
                "approach": approach,
                "functional_role": f_info.get("label", role),
                "category": "FASTING_LIFESTYLE",
                "priority": "SECONDARY",
                "tradition": "PARASHARI",
                "title": f"{planet} Routine & Vrat Guidance",
                "instructions": f"{cat['lifestyle']} ({cat['fasting']})",
                "safety_note": "Modify fasting strictly according to medical/health needs.",
            })

        # Separate Lal Kitab symbolic remedy
        if planet in LAL_KITAB_REMEDIES:
            remedies.append({
                "planet": planet,
                "approach": "SYMBOLIC",
                "functional_role": f_info.get("label", role),
                "category": "LAL_KITAB",
                "priority": "OPTIONAL",
                "tradition": "LAL_KITAB",
                "title": f"Lal Kitab Upaya for {planet}",
                "instructions": LAL_KITAB_REMEDIES[planet],
                "safety_note": "Follow only simple, safe charity/respect actions; avoid extreme folk rituals.",
            })

        # Strict Gemstone Safety Audit
        if planet in ("Rahu", "Ketu", "Saturn") and (not is_benign_strengthen or sade_sati_active):
            reasons = []
            if planet in ("Rahu", "Ketu"):
                reasons.append("Shadow nodes carry unpredictable amplification risk.")
            if not is_benign_strengthen:
                reasons.append(f"{planet} holds a {f_info.get('label', role)} role.")
            if sade_sati_active and planet == "Saturn":
                reasons.append("Sade Sati is active — pacification is safer than amplifying Saturn.")
            gemstone_audit.append({
                "planet": planet,
                "gemstone": cat["gemstone"],
                "verdict": "NOT_RECOMMENDED",
                "reason": " ".join(reasons),
            })
        elif not is_benign_strengthen:
            reasons = []
            if is_maraka:
                reasons.append("Acts as a Maraka (2nd/7th) lord.")
            if is_badhaka:
                reasons.append("Acts as Badhaka (obstruction) lord for this Lagna.")
            if role in ("MALEFIC", "MIXED", "NEUTRAL"):
                reasons.append(f"Functional role is {f_info.get('label', role)}.")
            gemstone_audit.append({
                "planet": planet,
                "gemstone": cat["gemstone"],
                "verdict": "NOT_RECOMMENDED",
                "reason": " ".join(reasons) or "Not a clear functional benefic for this Lagna.",
            })
        elif s_info["ratio"] >= 1.15:
            gemstone_audit.append({
                "planet": planet,
                "gemstone": cat["gemstone"],
                "verdict": "UNNECESSARY",
                "reason": f"{planet} is already strong (Strength Index {s_info['ratio']}). Maintain via mantra/gratitude instead.",
            })
        else:
            gemstone_audit.append({
                "planet": planet,
                "gemstone": cat["gemstone"],
                "verdict": "ELIGIBLE_WITH_CONSULTATION",
                "reason": f"Weak functional benefic (Index {s_info['ratio']}, {f_info.get('label', role)}). Trial only after checking Navamsa (D9) and consulting a qualified Jyotishi.",
            })

    return remedies, gemstone_audit
