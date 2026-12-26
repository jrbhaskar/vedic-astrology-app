"""KP Horary / Prashna (1–249 seed number) analyzer casting Placidus cusps and evaluating Cuspal Sub-Lord verdicts."""

from __future__ import annotations

from datetime import datetime, timezone

from ..constants import NAKSHATRAS, SIGNS, VIMSHOTTARI_ORDER, VIMSHOTTARI_YEARS
from ..ephemeris import NAK_SPAN, compute_panchang, compute_sidereal_positions, deg_to_dms, get_kp_lords
from .paddhatis import analyze_kp

# KP Question House Groups: (primary_cusp, supporting_houses, opposing_houses, label)
PRASHNA_TOPICS = {
    "CAREER": (10, {2, 6, 10, 11}, {1, 5, 9, 12}, "Job, Promotion or Career Change"),
    "MARRIAGE": (7, {2, 7, 11}, {1, 6, 10}, "Marriage or Relationship Outcome"),
    "FINANCE": (2, {2, 6, 11}, {5, 8, 12}, "Financial Gain / Loan / Recovery"),
    "PROPERTY": (4, {4, 11, 12}, {3, 5, 10}, "Property / Home Purchase"),
    "HEALTH": (1, {1, 5, 11}, {6, 8, 12}, "Recovery & Health Outlook"),
    "LEGAL": (6, {6, 11, 1}, {7, 12}, "Dispute / Legal Case Favorable Outcome"),
    "TRAVEL": (9, {3, 9, 12}, {2, 4, 11}, "Foreign Travel / Relocation"),
    "EDUCATION": (4, {4, 9, 11}, {3, 8}, "Exam / Higher Education Success"),
}


def build_kp_249_table() -> list[dict]:
    """
    Generate the exact classical KP 1–249 Horary Sub-Lord table by subdividing all 27 Nakshatras
    into 9 Vimshottari sub-parts and splitting any sub that crosses a 30° sign boundary.
    Always yields exactly 249 entries spanning 0° Aries to 30° Pisces.
    """
    order_names = [p for p, _ in VIMSHOTTARI_ORDER]
    entries: list[dict] = []
    num = 1

    for nak_idx in range(27):
        nak_start = nak_idx * NAK_SPAN
        star_lord = NAKSHATRAS[nak_idx]["lord"]
        start_i = order_names.index(star_lord)
        cursor = nak_start

        for k in range(9):
            sub_lord = order_names[(start_i + k) % 9]
            span = NAK_SPAN * (VIMSHOTTARI_YEARS[sub_lord] / 120.0)
            seg_end = cursor + span

            sign_a = int(cursor // 30.0)
            sign_b = int((seg_end - 1e-9) // 30.0)
            if sign_a != sign_b:
                boundary = sign_b * 30.0
                entries.append({
                    "number": num, "start_lon": cursor, "end_lon": boundary,
                    "sign": SIGNS[sign_a]["name"], "star_lord": star_lord, "sub_lord": sub_lord,
                })
                num += 1
                entries.append({
                    "number": num, "start_lon": boundary, "end_lon": seg_end,
                    "sign": SIGNS[sign_b]["name"], "star_lord": star_lord, "sub_lord": sub_lord,
                })
                num += 1
            else:
                entries.append({
                    "number": num, "start_lon": cursor, "end_lon": seg_end,
                    "sign": SIGNS[sign_a]["name"], "star_lord": star_lord, "sub_lord": sub_lord,
                })
                num += 1
            cursor = seg_end

    return entries


KP_249_TABLE = build_kp_249_table()


def evaluate_kp_prashna(
    seed_number: int,
    topic: str,
    question: str,
    lat: float,
    lon: float,
    iana_tz: str,
) -> dict:
    """
    Cast a KP Horary (Prashna) judgment using seed number 1..249 at the current moment
    with KP Ayanamsa and Placidus houses, returning Cuspal Sub-Lord verdict.
    """
    seed = max(1, min(249, seed_number))
    entry = KP_249_TABLE[seed - 1]
    t_key = topic.upper() if topic.upper() in PRASHNA_TOPICS else "CAREER"
    primary_cusp, support_houses, oppose_houses, topic_label = PRASHNA_TOPICS[t_key]

    now_utc = datetime.now(timezone.utc)
    chart = compute_sidereal_positions(now_utc, lat, lon, ayanamsa_key="KP", node_type="TRUE_NODE", house_system="PLACIDUS")
    p_map = {p["name"]: p for p in chart["planets"]}
    panchang = compute_panchang(now_utc, p_map["Sun"]["longitude"], p_map["Moon"]["longitude"], lat, lon, iana_tz)

    # Substitute Horary Ascendant longitude from seed table into Cusp 1 offset reference
    horary_lon = entry["start_lon"]
    horary_kp = get_kp_lords(horary_lon)
    kp_data = analyze_kp(chart, chart, panchang)

    # Use KP seed shift: treat horary_lon as shifted Ascendant degree against planet positions
    offset = (horary_lon - chart["placidus_cusps"][0]) % 360.0
    shifted_cusps = [(c + offset) % 360.0 for c in chart["placidus_cusps"]]
    primary_cusp_lon = shifted_cusps[primary_cusp - 1]
    c_kp = get_kp_lords(primary_cusp_lon)
    c_sub_lord = c_kp["sub_lord"]

    # Check which houses the Primary Cusp's Sub-Lord signifies
    sig_info = kp_data["planet_significators"][c_sub_lord]
    sig_houses = set(sig_info["signifies_houses"])

    support_hits = sorted(sig_houses & support_houses)
    oppose_hits = sorted(sig_houses & oppose_houses)

    # Moon checks (classic KP confirmation)
    moon_sub_houses = set(kp_data["planet_significators"][p_map["Moon"]["sub_lord"]]["signifies_houses"])
    moon_supports = len(moon_sub_houses & support_houses) >= len(moon_sub_houses & oppose_houses)

    if len(support_hits) > len(oppose_hits) and support_hits:
        verdict = "YES_FAVORABLE"
        verdict_label = "Favorable / Likely Yes"
        summary = f"{primary_cusp}th Cusp Sub-Lord ({c_sub_lord}) predominantly signifies supporting houses {support_hits}."
    elif support_hits and oppose_hits:
        verdict = "CONDITIONAL_DELAYED"
        verdict_label = "Conditional / Delayed"
        summary = f"{c_sub_lord} links both supporting houses {support_hits} and resisting houses {oppose_hits} — progress requires patience or adjustment."
    else:
        verdict = "CHALLENGING_NO"
        verdict_label = "Challenging / Unfavorable Now"
        summary = f"{c_sub_lord} predominantly connects resisting houses {oppose_hits} — reconsider timing or approach."

    return {
        "seed_number": seed,
        "horary_ascendant": {
            "longitude": round(horary_lon, 4),
            "sign": entry["sign"],
            "dms": deg_to_dms(horary_lon % 30.0),
            "star_lord": horary_kp["star_lord"],
            "sub_lord": horary_kp["sub_lord"],
        },
        "topic": t_key,
        "topic_label": topic_label,
        "question": question,
        "primary_cusp": primary_cusp,
        "cuspal_sub_lord": c_sub_lord,
        "supporting_houses_expected": sorted(support_houses),
        "opposing_houses_expected": sorted(oppose_houses),
        "sub_lord_signified": sorted(sig_houses),
        "support_hits": support_hits,
        "oppose_hits": oppose_hits,
        "moon_confirms": moon_supports,
        "ruling_planets": kp_data["ruling_planets"]["unique_list"],
        "verdict": verdict,
        "verdict_label": verdict_label,
        "summary": summary,
        "evaluated_at_utc": now_utc.isoformat(),
        "disclaimer": "KP Horary is intended for sincere, single-focused questions and traditional reflection — not legal, financial, or medical certainty.",
    }
