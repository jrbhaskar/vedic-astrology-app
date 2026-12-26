"""Sarvatobhadra Chakra (SBC) 28-Nakshatra Vedha sensitivity analyzer (including Abhijit)."""

from __future__ import annotations

from ..constants import NAKSHATRAS

# 28 Nakshatras including Abhijit (inserted between Uttara Ashadha and Shravana)
NAKSHATRAS_28 = [n["name"] for n in NAKSHATRAS[:21]] + ["Abhijit"] + [n["name"] for n in NAKSHATRAS[21:]]

# Key sensitive Navatara / SBC reference offsets from Janma (Birth) Nakshatra (0-indexed)
SENSITIVE_POINTS = [
    (0, "Janma", "Self, body, overall vitality"),
    (9, "Karma", "Career, action, work"),
    (15, "Sanghatika", "Partnerships, group harmony, setbacks"),
    (17, "Samudayika", "Collectives, community, shared goals"),
    (18, "Adhana", "Health sensitivity, stress, inception"),
    (22, "Vinasha", "Obstacles, sudden changes, caution"),
    (24, "Manasa", "Mental peace & emotional state"),
]

# Classical SBC Front/Left/Right Vedha offsets on the 9x9 perimeter grid (28 Nakshatras ring)
# Each ring position maps cleanly to its opposite (Front) and perpendicular diagonal (Left/Right) pierce points.
def _vedha_targets(nak28_idx: int) -> list[int]:
    """Approximate classical perimeter grid Vedha relationships among 28 Nakshatras."""
    side = nak28_idx // 7         # 0=East, 1=South, 2=West, 3=North
    pos = nak28_idx % 7           # 0..6 along the side
    opposite = ((side + 2) % 4) * 7 + (6 - pos)
    left = ((side + 1) % 4) * 7 + pos
    right = ((side + 3) % 4) * 7 + pos
    return sorted({opposite, left, right})


def _to_nak28_index(lon: float) -> int:
    """Convert sidereal longitude (0..360) into 28-Nakshatra index (Abhijit = 276°40' to 280°53'20\")."""
    if 276.6667 <= lon <= 280.8889:
        return 21  # Abhijit
    nak27 = int(lon // (360.0 / 27.0))
    return nak27 if nak27 <= 20 else nak27 + 1


BENEFICS = {"Jupiter", "Venus", "Mercury", "Moon"}


def analyze_sbc(natal: dict, transit: dict) -> dict:
    """Evaluate current planetary SBC Vedha piercings on the native's sensitive 28-Nakshatra positions."""
    n_moon = next(p for p in natal["planets"] if p["name"] == "Moon")
    janma_idx = _to_nak28_index(n_moon["longitude"])

    # Compute native's sensitive stars
    sensitive_map: dict[int, tuple[str, str]] = {}
    sensitive_rows = []
    for offset, label, meaning in SENSITIVE_POINTS:
        idx = (janma_idx + offset) % 28
        sensitive_map[idx] = (label, meaning)
        sensitive_rows.append({"label": label, "nakshatra": NAKSHATRAS_28[idx], "meaning": meaning, "hits": []})

    row_by_nak = {r["nakshatra"]: r for r in sensitive_rows}
    all_hits = []

    for tp in transit["planets"]:
        t_idx = _to_nak28_index(tp["longitude"])
        pierced = _vedha_targets(t_idx)
        polarity = "BENEFIC" if tp["name"] in BENEFICS else "MALEFIC"
        for p_idx in pierced:
            if p_idx in sensitive_map:
                s_label, _ = sensitive_map[p_idx]
                s_nak = NAKSHATRAS_28[p_idx]
                hit = {
                    "transit_planet": tp["name"],
                    "from_nakshatra": NAKSHATRAS_28[t_idx],
                    "target_label": s_label,
                    "target_nakshatra": s_nak,
                    "polarity": polarity,
                }
                all_hits.append(hit)
                row_by_nak[s_nak]["hits"].append(hit)

    malefic_hits = sum(1 for h in all_hits if h["polarity"] == "MALEFIC")
    benefic_hits = sum(1 for h in all_hits if h["polarity"] == "BENEFIC")

    if malefic_hits > benefic_hits + 1:
        summary = "Elevated SBC sensitivity — prioritize calm pacing and avoid hasty commitments."
    elif benefic_hits >= malefic_hits:
        summary = "Protective SBC balance — supportive influences cushion active transit pressures."
    else:
        summary = "Mixed SBC Vedha — steady routines yield best outcomes."

    return {
        "janma_nakshatra": NAKSHATRAS_28[janma_idx],
        "malefic_vedha_count": malefic_hits,
        "benefic_vedha_count": benefic_hits,
        "summary": summary,
        "sensitive_stars": sensitive_rows,
        "vedha_hits": all_hits,
        "note": "Sarvatobhadra Chakra uses the classical 28-Nakshatra ring (including Abhijit) to inspect micro-transit Vedha.",
    }
