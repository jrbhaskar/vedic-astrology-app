"""Ashta Koota (36 Guna) Matchmaking with Nadi/Bhakoot cancellation rules and Mangal Dosha comparison."""

from __future__ import annotations

from ..constants import NAKSHATRAS, NATURAL_FRIENDS, SIGNS

# Varna order (0=Brahmin, 1=Kshatriya, 2=Vaishya, 3=Shudra) mapped by Moon sign index
SIGN_VARNA = {
    3: 3, 7: 3, 11: 3,    # Water -> Brahmin (highest in classical scale 3)
    0: 2, 4: 2, 8: 2,     # Fire -> Kshatriya (2)
    1: 1, 5: 1, 9: 1,     # Earth -> Vaishya (1)
    2: 0, 6: 0, 10: 0,    # Air -> Shudra (0)
}

# Vashya category by sign index
SIGN_VASHYA = {
    0: "Chatushpada", 1: "Chatushpada", 2: "Manava", 3: "Jalachara",
    4: "Vanachara", 5: "Manava", 6: "Manava", 7: "Keeta",
    8: "Manava", 9: "Jalachara", 10: "Manava", 11: "Jalachara",
}

YONI_ENEMIES = {
    frozenset({"Horse", "Buffalo"}),
    frozenset({"Elephant", "Lion"}),
    frozenset({"Sheep", "Monkey"}),
    frozenset({"Serpent", "Mongoose"}),
    frozenset({"Dog", "Deer"}),
    frozenset({"Cat", "Rat"}),
    frozenset({"Cow", "Tiger"}),
}


def compute_ashta_koota(natal_a: dict, natal_b: dict, label_a: str = "Partner A", label_b: str = "Partner B") -> dict:
    """Compute classical 36-point Ashta Koota (Gun Milan) + Mangal Dosha comparison."""
    moon_a = next(p for p in natal_a["planets"] if p["name"] == "Moon")
    moon_b = next(p for p in natal_b["planets"] if p["name"] == "Moon")
    mars_a = next(p for p in natal_a["planets"] if p["name"] == "Mars")
    mars_b = next(p for p in natal_b["planets"] if p["name"] == "Mars")

    sa, sb = moon_a["sign_index"], moon_b["sign_index"]
    na, nb = NAKSHATRAS[moon_a["nakshatra_index"]], NAKSHATRAS[moon_b["nakshatra_index"]]
    nia, nib = moon_a["nakshatra_index"], moon_b["nakshatra_index"]

    kootas = []

    # 1. Varna (1 pt)
    varna_pts = 1.0 if SIGN_VARNA[sa] >= SIGN_VARNA[sb] else 0.5
    kootas.append({"name": "Varna", "max": 1, "score": varna_pts, "note": "Spiritual & ego harmony"})

    # 2. Vashya (2 pts)
    va, vb = SIGN_VASHYA[sa], SIGN_VASHYA[sb]
    if va == vb:
        vashya_pts = 2.0
    elif {va, vb} <= {"Manava", "Chatushpada"} or {va, vb} <= {"Manava", "Jalachara"}:
        vashya_pts = 1.0
    else:
        vashya_pts = 0.5
    kootas.append({"name": "Vashya", "max": 2, "score": vashya_pts, "note": f"{va} / {vb}"})

    # 3. Tara (3 pts)
    t_ab = ((nib - nia) % 27) % 9 + 1
    t_ba = ((nia - nib) % 27) % 9 + 1
    bad_taras = {3, 5, 7}
    tara_pts = (1.5 if t_ab not in bad_taras else 0.0) + (1.5 if t_ba not in bad_taras else 0.0)
    kootas.append({"name": "Tara", "max": 3, "score": tara_pts, "note": "Destiny & mutual well-being"})

    # 4. Yoni (4 pts)
    ya, yb = na["yoni"], nb["yoni"]
    if ya == yb:
        yoni_pts = 4.0
    elif frozenset({ya, yb}) in YONI_ENEMIES:
        yoni_pts = 0.0
    else:
        yoni_pts = 2.0
    kootas.append({"name": "Yoni", "max": 4, "score": yoni_pts, "note": f"{ya} / {yb}"})

    # 5. Graha Maitri (5 pts)
    la, lb = SIGNS[sa]["lord"], SIGNS[sb]["lord"]
    if la == lb:
        gm_pts = 5.0
    else:
        rel_ab = 1 if lb in NATURAL_FRIENDS[la]["friends"] else (-1 if lb in NATURAL_FRIENDS[la]["enemies"] else 0)
        rel_ba = 1 if la in NATURAL_FRIENDS[lb]["friends"] else (-1 if la in NATURAL_FRIENDS[lb]["enemies"] else 0)
        s_rel = rel_ab + rel_ba
        gm_pts = {2: 5.0, 1: 4.0, 0: 3.0 if rel_ab == 0 and rel_ba == 0 else 1.0, -1: 0.5, -2: 0.0}[s_rel]
    kootas.append({"name": "Graha Maitri", "max": 5, "score": gm_pts, "note": f"Moon lords: {la} & {lb}"})

    # 6. Gana (6 pts)
    ga, gb = na["gana"], nb["gana"]
    if ga == gb:
        gana_pts = 6.0
    elif {ga, gb} == {"Deva", "Manushya"}:
        gana_pts = 5.0
    elif {ga, gb} == {"Manushya", "Rakshasa"}:
        gana_pts = 1.0
    else:
        gana_pts = 0.0
    kootas.append({"name": "Gana", "max": 6, "score": gana_pts, "note": f"{ga} / {gb}"})

    # 7. Bhakoot (7 pts) + cancellation
    dist_ab = (sb - sa) % 12 + 1
    bhakoot_bad = dist_ab in (2, 12, 6, 8, 5, 9)
    bhakoot_cancel = False
    if bhakoot_bad and (la == lb or gm_pts >= 4.0):
        bhakoot_cancel = True
    bhakoot_pts = 7.0 if (not bhakoot_bad or bhakoot_cancel) else 0.0
    kootas.append({
        "name": "Bhakoot",
        "max": 7,
        "score": bhakoot_pts,
        "note": f"Axis {dist_ab}-{14 - dist_ab if dist_ab != 1 else 1}{' (Cancelled by Graha Maitri)' if bhakoot_cancel else ''}",
    })

    # 8. Nadi (8 pts) + cancellation
    nadi_same = na["nadi"] == nb["nadi"]
    nadi_cancel = False
    if nadi_same and (sa == sb and moon_a["pada"] != moon_b["pada"] or nia != nib and sa == sb):
        nadi_cancel = True
    nadi_pts = 8.0 if (not nadi_same or nadi_cancel) else 0.0
    kootas.append({
        "name": "Nadi",
        "max": 8,
        "score": nadi_pts,
        "note": f"{na['nadi']} / {nb['nadi']}{' (Cancelled)' if nadi_cancel else ''}",
    })

    total = round(sum(k["score"] for k in kootas), 1)
    if total >= 28:
        verdict = "Excellent Compatibility"
    elif total >= 22:
        verdict = "Good Compatibility"
    elif total >= 18:
        verdict = "Acceptable / Workable (review D9 & Mangal)"
    else:
        verdict = "Low Score — Requires detailed chart & D9 review"

    # Mangal Dosha comparison
    ma_dosha = mars_a["house_whole_sign"] in (1, 2, 4, 7, 8, 12)
    mb_dosha = mars_b["house_whole_sign"] in (1, 2, 4, 7, 8, 12)
    if ma_dosha and mb_dosha:
        mangal_note = "Both charts have Mangal placement — traditionally considered balanced/neutralized."
    elif not ma_dosha and not mb_dosha:
        mangal_note = "Neither chart shows Mangal Dosha from Lagna."
    else:
        who = label_a if ma_dosha else label_b
        mangal_note = f"{who} has Mangal Dosha from Lagna; verify Jupiter aspects/cancellations and D9 chart."

    return {
        "partner_a": {"label": label_a, "moon_sign": moon_a["sign"], "nakshatra": na["name"], "mangal_dosha": ma_dosha},
        "partner_b": {"label": label_b, "moon_sign": moon_b["sign"], "nakshatra": nb["name"], "mangal_dosha": mb_dosha},
        "total_score": total,
        "max_score": 36,
        "verdict": verdict,
        "mangal_comparison": mangal_note,
        "kootas": kootas,
        "disclaimer": "Ashta Koota is an initial filter. Traditional matchmaking also examines Lagna, Navamsa (D9), 7th lord strength, and running Dashas.",
    }
