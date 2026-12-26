"""Grounded Narrative Summary builder strictly synthesizing verified JSON findings (zero hallucinated math)."""

from __future__ import annotations

from ..constants import ordinal


def build_grounded_narrative(analysis: dict) -> dict:
    """
    Generate a concise, empathetic, plain-language executive summary assembled purely
    from deterministic outputs (no external LLM calls or unverified assertions).
    """
    name = analysis["meta"]["full_name"]
    asc = analysis["natal"]["ascendant"]["sign"]
    moon = next(p for p in analysis["natal"]["planets"] if p["name"] == "Moon")
    dasha = analysis["dashas"]["active"]
    diag = analysis["diagnosis"]
    gochara = diag["gochara"]
    shadbala = analysis.get("shadbala", {})
    top_domains = diag["domains"][:2]
    next_shift = diag["relief_windows"][0] if diag["relief_windows"] else None

    paragraphs = []

    paragraphs.append(
        f"{name}'s sidereal chart has a {asc} Ascendant (Lagna) with the Moon in {moon['sign']} "
        f"({moon['nakshatra']} Pada {moon['pada']}), calculated using {analysis['natal']['ayanamsa_key']} Ayanamsa "
        f"and {analysis['natal']['node_type'].replace('_', ' ').title()}."
    )

    ss_clause = (
        f"Currently, Sade Sati ({gochara['sade_sati']['phase']}) is active with Saturn transiting the "
        f"{ordinal(gochara['saturn_house_from_moon'])} house from Moon."
        if gochara["sade_sati"]["active"]
        else (
            f"Currently, {gochara['dhaiya']['name']} is active."
            if gochara.get("dhaiya")
            else f"No Sade Sati or Dhaiya is active right now; Saturn transits the {ordinal(gochara['saturn_house_from_moon'])} and Jupiter transits the {ordinal(gochara['jupiter_house_from_moon'])} from Moon."
        )
    )
    paragraphs.append(
        f"As of {diag['as_of_date']}, you are running {dasha['mahadasha']['lord']} Mahadasha, "
        f"{dasha['antardasha']['lord']} Antardasha (through {dasha['antardasha']['end']}), and "
        f"{dasha['pratyantardasha']['lord']} Pratyantardasha. {ss_clause}"
    )

    if top_domains:
        dom_text = "; ".join(
            f"{d['label']} ({d['status_label']}, score {d['pressure_score']}/100)"
            for d in top_domains
        )
        paragraphs.append(
            f"The highest-attention areas right now are {dom_text}. "
            f"Overall planetary pressure index stands at {diag['overall_pressure_score']}/100, "
            f"driven primarily by {', '.join(diag['priority_root_planets'])}."
        )

    if shadbala.get("strongest_planet") and shadbala.get("weakest_planet"):
        paragraphs.append(
            f"Across classical 6-fold Shadbala, {shadbala['strongest_planet']} provides your strongest structural support "
            f"while {shadbala['weakest_planet']} carries the lowest baseline strength and benefits most from steady routine alignment."
        )

    remedy_clause = (
        "Prioritize low-risk pacification practices (charity/Daan, grounding routines, and calming mantras) "
        "rather than wearing gemstones blindly — see the Gemstone Safety Audit before purchasing any stone."
    )
    if next_shift:
        paragraphs.append(
            f"Looking ahead, the next notable astrological shift arrives on {next_shift['date']} "
            f"({next_shift['title']}). {remedy_clause}"
        )
    else:
        paragraphs.append(remedy_clause)

    return {
        "mode": "DETERMINISTIC_GROUNDED",
        "headline": f"{asc} Lagna · {dasha['mahadasha']['lord']}-{dasha['antardasha']['lord']} Period · Pressure {diag['overall_pressure_score']}/100",
        "paragraphs": paragraphs,
        "disclaimer": "Generated deterministically from verified Swiss Ephemeris calculations. Traditional astrological guidance only.",
    }
