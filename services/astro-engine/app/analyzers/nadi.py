"""Bhrigu Nandi Nadi (BNN) analyzer: directional trine links (1-5-9, 2-12, 3-7-11), karaka chains, and transit triggers."""

from __future__ import annotations

from ..constants import SIGNS

# BNN Karaka meanings
BNN_KARAKAS = [
    ("Jupiter", "Jiva (Self, wisdom, children, overall life path)"),
    ("Saturn", "Karma (Career, profession, duty, delays & durability)"),
    ("Venus", "Wealth, Spouse (male chart), luxury, arts & vehicles"),
    ("Mars", "Energy, brother, property, Spouse (female chart)"),
    ("Mercury", "Intellect, education, business, communication"),
    ("Moon", "Mind, mother, travel, changeability, emotions"),
    ("Sun", "Father, authority, soul, government, status"),
]

# Classical quick interpretations for BNN key pairings with Saturn/Jupiter
BNN_PAIR_INSIGHTS = {
    ("Saturn", "Jupiter"): "Respected career with mentorship/teaching/advisory themes; growth after steady maturity.",
    ("Saturn", "Mercury"): "Career tied to analytics, software, writing, commerce, or communication.",
    ("Saturn", "Venus"): "Stable finances or career linked to design, finance, media, hospitality, or luxury.",
    ("Saturn", "Mars"): "Technical/engineering/real-estate execution; watch for workplace friction or sudden bursts.",
    ("Saturn", "Rahu"): "Unconventional or foreign-linked career; big ambitions requiring disciplined grounding.",
    ("Saturn", "Ketu"): "Research, spiritual/technical niche work, or periodic detachment/role pivots.",
    ("Saturn", "Sun"): "Government, leadership, or corporate hierarchy; occasional tension with authority figures.",
    ("Saturn", "Moon"): "Frequent travel, shifting roles, or emotional sensitivity around work responsibilities.",
    ("Jupiter", "Venus"): "Strong inclination toward prosperity, knowledge, harmony, and teaching/finance.",
    ("Jupiter", "Mercury"): "Scholarly, strategic mind; strong for consulting, education, writing, or coding.",
    ("Jupiter", "Mars"): "Action-oriented wisdom; courage backed by principles.",
    ("Jupiter", "Rahu"): "Amplified ambition, foreign exposure, or questioning orthodox beliefs (Guru-Chandal pattern).",
    ("Jupiter", "Ketu"): "Deep spiritual/research intuition, occult or philosophical depth.",
    ("Jupiter", "Sun"): "High ethics, leadership, recognition from elders or institutions.",
    ("Jupiter", "Moon"): "Compassionate, emotionally wise mind; Gajakesari-style resilience.",
}


def analyze_bnn(natal: dict, transit: dict) -> dict:
    """Evaluate Bhrigu Nandi Nadi directional links & live Jupiter/Saturn transit triggers."""
    n_map = {p["name"]: p for p in natal["planets"]}
    t_map = {p["name"]: p for p in transit["planets"]}

    karaka_chains = []
    for karaka, role in BNN_KARAKAS:
        ks = n_map[karaka]["sign_index"]
        k_deg = n_map[karaka]["degree_in_sign"]

        trine_planets = []      # 1, 5, 9 (same element — strongest link)
        adjacent_next = []      # 2nd sign (future/outcome direction)
        adjacent_prev = []      # 12th sign (past/support direction)
        opposite_planets = []   # 7th sign

        for p in natal["planets"]:
            if p["name"] == karaka:
                continue
            dist = (p["sign_index"] - ks) % 12 + 1
            entry = {
                "planet": p["name"],
                "sign": p["sign"],
                "house_rel": dist,
                "position": "Ahead (future)" if (dist == 1 and p["degree_in_sign"] > k_deg) or dist in (2, 5, 9) else "Behind (past)",
            }
            if dist in (1, 5, 9):
                trine_planets.append(entry)
            elif dist == 2:
                adjacent_next.append(entry)
            elif dist == 12:
                adjacent_prev.append(entry)
            elif dist == 7:
                opposite_planets.append(entry)

        # Pair insights for top trine link
        insights = []
        for tp in trine_planets:
            pair = (karaka, tp["planet"])
            rev = (tp["planet"], karaka)
            if pair in BNN_PAIR_INSIGHTS:
                insights.append(f"{karaka} + {tp['planet']}: {BNN_PAIR_INSIGHTS[pair]}")
            elif rev in BNN_PAIR_INSIGHTS:
                insights.append(f"{karaka} + {tp['planet']}: {BNN_PAIR_INSIGHTS[rev]}")

        # Live transit activations from Jupiter & Saturn over this karaka's trine axis
        transit_hits = []
        for slow_p in ("Jupiter", "Saturn"):
            ts = t_map[slow_p]["sign_index"]
            td = (ts - ks) % 12 + 1
            if td in (1, 5, 9, 7):
                tone = "Opportunity / Expansion" if slow_p == "Jupiter" else "Discipline / Restructuring"
                transit_hits.append(f"Transit {slow_p} in {SIGNS[ts]['name']} activates {karaka} (rel {td}) — {tone}.")

        karaka_chains.append({
            "karaka": karaka,
            "role": role,
            "natal_sign": SIGNS[ks]["name"],
            "element": SIGNS[ks]["element"],
            "trine_1_5_9": trine_planets,
            "ahead_2nd": adjacent_next,
            "behind_12th": adjacent_prev,
            "opposite_7th": opposite_planets,
            "insights": insights,
            "transit_triggers": transit_hits,
        })

    return {
        "method": "Bhrigu Nandi Nadi (Directional Trine & Karaka Transits)",
        "note": "BNN reads sign elements (1-5-9 trines) and Karaka combinations directly — reliable even when birth time is approximate.",
        "chains": karaka_chains,
    }
