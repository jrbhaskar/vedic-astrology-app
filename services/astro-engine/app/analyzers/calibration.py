"""Birth-Time Rectification (BTR) feedback helper & Ayanamsa sensitivity comparison."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from ..constants import PLANET_ASPECTS, SIGNS, VIMSHOTTARI_ORDER, VIMSHOTTARI_YEARS
from ..ephemeris import (
    AYANAMSA_MAP,
    NAK_SPAN,
    compute_sidereal_positions,
    compute_varga_sign,
    compute_vimshottari_dasha,
    deg_to_dms,
    get_kp_lords,
)
from ..places import resolve_local_to_utc
from .parashari import get_house_lordships

COMPARED_AYANAMSAS = [
    ("LAHIRI", "Lahiri (Chitrapaksha)"),
    ("TRUE_CITRA", "True Chitrapaksha"),
    ("KP_NEW", "KP New (VP291)"),
    ("RAMAN", "B.V. Raman"),
    ("PUSHYA_PAKSHA", "Pushya Paksha"),
    ("SURYA_SIDDHANTA", "Surya Siddhanta"),
]

EVENT_CATEGORIES: dict[str, dict] = {
    "CAREER": {
        "label": "Career / Job / Promotion",
        "primary_houses": [10, 6, 11],
        "secondary_houses": [2, 1],
        "varga": "D10",
        "significators": ["Saturn", "Sun", "Mercury"],
    },
    "MARRIAGE": {
        "label": "Marriage / Committed Partnership",
        "primary_houses": [7, 2, 11],
        "secondary_houses": [1, 5],
        "varga": "D9",
        "significators": ["Venus", "Jupiter"],
    },
    "EDUCATION": {
        "label": "Education / Degree / Exam",
        "primary_houses": [4, 5, 9],
        "secondary_houses": [11, 2],
        "varga": "D9",
        "significators": ["Mercury", "Jupiter"],
    },
    "RELOCATION": {
        "label": "Relocation / Foreign Travel",
        "primary_houses": [4, 9, 12],
        "secondary_houses": [3, 7],
        "varga": "D9",
        "significators": ["Rahu", "Moon", "Saturn"],
    },
    "FINANCE_PROPERTY": {
        "label": "Property / Major Purchase / Windfall",
        "primary_houses": [2, 4, 11],
        "secondary_houses": [9, 10],
        "varga": "D9",
        "significators": ["Jupiter", "Venus", "Mars"],
    },
    "HEALTH_SURGERY": {
        "label": "Health Event / Surgery / Recovery",
        "primary_houses": [1, 6, 8],
        "secondary_houses": [12],
        "varga": "D9",
        "significators": ["Mars", "Saturn", "Sun"],
    },
    "CHILDBIRTH": {
        "label": "Childbirth / Family Milestone",
        "primary_houses": [5, 2, 11],
        "secondary_houses": [9, 1],
        "varga": "D9",
        "significators": ["Jupiter", "Moon"],
    },
    "LOSS_CRISIS": {
        "label": "Major Loss / Setback / Turning Point",
        "primary_houses": [8, 12, 6],
        "secondary_houses": [4, 2],
        "varga": "D9",
        "significators": ["Saturn", "Rahu", "Ketu"],
    },
}


def _nearest_sub_boundary_arcmin(sidereal_lon: float) -> float:
    """Distance in arcminutes to the nearest KP Vimshottari Sub-Lord boundary."""
    lon = sidereal_lon % 360.0
    nak_idx = int(lon // NAK_SPAN)
    nak_pos = lon - nak_idx * NAK_SPAN
    kp = get_kp_lords(lon)
    order_names = [p for p, _ in VIMSHOTTARI_ORDER]
    start_i = order_names.index(kp["star_lord"])
    cursor = 0.0
    for k in range(9):
        lord = order_names[(start_i + k) % 9]
        span = NAK_SPAN * (VIMSHOTTARI_YEARS[lord] / 120.0)
        end = cursor + span
        if nak_pos <= end + 1e-12 or k == 8:
            dist = min(abs(nak_pos - cursor), abs(end - nak_pos))
            return round(dist * 60.0, 1)
        cursor = end
    return 0.0


def _boundary_distances(sidereal_lon: float) -> dict:
    deg_in_sign = sidereal_lon % 30.0
    sign_dist_arcmin = round(min(deg_in_sign, 30.0 - deg_in_sign) * 60.0, 1)
    deg_in_nak = sidereal_lon % NAK_SPAN
    nak_dist_arcmin = round(min(deg_in_nak, NAK_SPAN - deg_in_nak) * 60.0, 1)
    sub_dist_arcmin = _nearest_sub_boundary_arcmin(sidereal_lon)
    return {
        "sign_boundary_arcmin": sign_dist_arcmin,
        "nakshatra_boundary_arcmin": nak_dist_arcmin,
        "sub_lord_boundary_arcmin": sub_dist_arcmin,
    }


def compare_ayanamsas(
    birth_date: str,
    birth_time: str,
    lat: float,
    lon: float,
    iana_tz: str,
    node_type: str = "TRUE_NODE",
    house_system: str = "WHOLE_SIGN",
) -> dict:
    """Compare chart placements and cusp stability across major Vedic ayanamsas."""
    time_info = resolve_local_to_utc(birth_date, birth_time, iana_tz)
    birth_utc = time_info["utc_dt"]

    rows: list[dict] = []
    base_lahiri: dict | None = None

    for key, label in COMPARED_AYANAMSAS:
        if key not in AYANAMSA_MAP:
            continue
        pos = compute_sidereal_positions(birth_utc, lat, lon, key, node_type, house_system)
        asc = pos["ascendant"]
        moon = next(p for p in pos["planets"] if p["name"] == "Moon")
        sun = next(p for p in pos["planets"] if p["name"] == "Sun")

        d9_lagna = SIGNS[asc["vargas"]["D9"]]["name"]
        d10_lagna = SIGNS[asc["vargas"]["D10"]]["name"]

        entry = {
            "key": key,
            "label": label,
            "ayanamsa_deg": pos["ayanamsa_deg"],
            "ayanamsa_dms": pos["ayanamsa_dms"],
            "delta_from_lahiri_arcmin": 0.0,
            "lagna": {
                "sign": asc["sign"],
                "dms": asc["dms"],
                "nakshatra": asc["nakshatra"],
                "pada": asc["pada"],
                "star_lord": asc["star_lord"],
                "sub_lord": asc["sub_lord"],
                "d9": d9_lagna,
                "d10": d10_lagna,
            },
            "moon": {
                "sign": moon["sign"],
                "dms": moon["dms"],
                "nakshatra": moon["nakshatra"],
                "pada": moon["pada"],
                "star_lord": moon["star_lord"],
                "sub_lord": moon["sub_lord"],
            },
            "sun_sign": sun["sign"],
            "planet_signs": {p["name"]: p["sign"] for p in pos["planets"]},
            "planet_naks": {p["name"]: p["nakshatra"] for p in pos["planets"]},
            "_asc_lon": asc["longitude"],
            "_moon_lon": moon["longitude"],
        }
        if key == "LAHIRI":
            base_lahiri = entry
        rows.append(entry)

    assert base_lahiri is not None
    lahiri_deg = base_lahiri["ayanamsa_deg"]

    core_keys = {"LAHIRI", "TRUE_CITRA", "KP_NEW"}
    flips_core: list[str] = []
    flips_all: list[str] = []

    for row in rows:
        row["delta_from_lahiri_arcmin"] = round((row["ayanamsa_deg"] - lahiri_deg) * 60.0, 2)
        if row["key"] == "LAHIRI":
            continue

        diffs: list[str] = []
        if row["lagna"]["sign"] != base_lahiri["lagna"]["sign"]:
            diffs.append(f"Lagna sign ({base_lahiri['lagna']['sign']} → {row['lagna']['sign']})")
        if row["lagna"]["d9"] != base_lahiri["lagna"]["d9"]:
            diffs.append(f"D9 Lagna ({base_lahiri['lagna']['d9']} → {row['lagna']['d9']})")
        if row["lagna"]["d10"] != base_lahiri["lagna"]["d10"]:
            diffs.append(f"D10 Lagna ({base_lahiri['lagna']['d10']} → {row['lagna']['d10']})")
        if row["lagna"]["sub_lord"] != base_lahiri["lagna"]["sub_lord"]:
            diffs.append(f"Lagna KP Sub-Lord ({base_lahiri['lagna']['sub_lord']} → {row['lagna']['sub_lord']})")
        if row["moon"]["sign"] != base_lahiri["moon"]["sign"]:
            diffs.append(f"Moon sign ({base_lahiri['moon']['sign']} → {row['moon']['sign']})")
        if row["moon"]["nakshatra"] != base_lahiri["moon"]["nakshatra"]:
            diffs.append(f"Moon Nakshatra ({base_lahiri['moon']['nakshatra']} → {row['moon']['nakshatra']})")
        if row["moon"]["sub_lord"] != base_lahiri["moon"]["sub_lord"]:
            diffs.append(f"Moon KP Sub-Lord ({base_lahiri['moon']['sub_lord']} → {row['moon']['sub_lord']})")

        for pname, sign in row["planet_signs"].items():
            if pname == "Moon":
                continue
            if sign != base_lahiri["planet_signs"][pname]:
                diffs.append(f"{pname} sign ({base_lahiri['planet_signs'][pname]} → {sign})")

        for d in diffs:
            msg = f"{row['label']}: {d}"
            flips_all.append(msg)
            if row["key"] in core_keys:
                flips_core.append(msg)

    asc_bounds = _boundary_distances(base_lahiri["_asc_lon"])
    moon_bounds = _boundary_distances(base_lahiri["_moon_lon"])

    for row in rows:
        row.pop("_asc_lon", None)
        row.pop("_moon_lon", None)
        row.pop("planet_signs", None)
        row.pop("planet_naks", None)

    if flips_core:
        verdict = "BORDERLINE_SENSITIVE"
        summary = (
            "Key cusps shift across the core modern ayanamsas (Lahiri / True Chitrapaksha / KP New). "
            "Verify predictions using past life events (BTR) before trusting exact Sub-Lord or D9/D10 timing."
        )
    elif flips_all:
        verdict = "MODERATELY_SENSITIVE"
        summary = (
            "Core modern ayanamsas agree on all major placements, though traditional alternatives "
            "(Raman, Pushya Paksha, or Surya Siddhanta) shift at least one boundary."
        )
    else:
        verdict = "CONSISTENT"
        summary = (
            "All compared ayanamsas agree on Lagna, Moon sign/nakshatra, D9/D10 Lagna, and planetary signs — "
            "sign-level predictions are insulated from ayanamsa choice."
        )

    return {
        "birth_date": birth_date,
        "birth_time": birth_time,
        "node_type": node_type.upper(),
        "stability_verdict": verdict,
        "summary": summary,
        "boundary_distances": {
            "lagna": asc_bounds,
            "moon": moon_bounds,
        },
        "core_flips": flips_core,
        "all_flips": flips_all,
        "comparisons": rows,
        "disclaimer": (
            "Ayanamsa spreads are typically 0.5′–4′ among modern Chitrapaksha/KP systems and up to ~1.5° "
            "for Raman/Surya Siddhanta. Always cross-check boundary charts with dated past milestones."
        ),
    }


def _whole_sign_house(sign_idx: int, ref_sign: int) -> int:
    return ((sign_idx - ref_sign) % 12) + 1


def _planet_aspects_houses(planet: str, planet_house: int) -> set[int]:
    return {((planet_house + off - 2) % 12) + 1 for off in PLANET_ASPECTS.get(planet, [7])}


def _active_dasha_lords(birth_utc: datetime, moon_lon: float, event_utc: datetime) -> dict[str, str]:
    dashas = compute_vimshottari_dasha(birth_utc, moon_lon, event_utc)
    active = dashas["active"]
    return {
        "md": active["mahadasha"]["lord"],
        "ad": active["antardasha"]["lord"],
        "pd": active["pratyantardasha"]["lord"],
    }


def _score_event_for_candidate(
    natal: dict,
    birth_utc: datetime,
    event: dict,
    event_transits: dict[str, dict],
) -> dict:
    """Transparent rule-based alignment score (0..100) for one past life event."""
    cat_key = event["category"]
    cat = EVENT_CATEGORIES.get(cat_key, EVENT_CATEGORIES["CAREER"])
    event_date = event["event_date"]
    ev_utc = datetime.fromisoformat(f"{event_date}T12:00:00+00:00")

    asc = natal["ascendant"]
    asc_sign = asc["sign_index"]
    p_map = {p["name"]: p for p in natal["planets"]}
    moon = p_map["Moon"]
    moon_sign = moon["sign_index"]

    lords_by_planet = get_house_lordships(asc_sign)
    primary = set(cat["primary_houses"])
    secondary = set(cat["secondary_houses"])
    target_houses = primary | secondary

    # Build house -> lord map
    house_to_lord = {h: SIGNS[(asc_sign + h - 1) % 12]["lord"] for h in range(1, 13)}
    primary_lords = {house_to_lord[h] for h in primary}

    # 1. Active Vimshottari MD / AD / PD relevance (max 40)
    dasha = _active_dasha_lords(birth_utc, moon["longitude"], ev_utc)
    dasha_score = 0
    reasons: list[str] = []

    for tier, weight in (("md", 12), ("ad", 16), ("pd", 12)):
        lord = dasha[tier]
        l_info = p_map[lord]
        ruled = set(lords_by_planet.get(lord, []))
        h_lagna = _whole_sign_house(l_info["sign_index"], asc_sign)
        h_moon = _whole_sign_house(l_info["sign_index"], moon_sign)

        if ruled & primary or h_lagna in primary:
            dasha_score += weight
            reasons.append(f"{tier.upper()} {lord} links to H{sorted((ruled | {h_lagna}) & primary)[0]}")
        elif ruled & secondary or h_moon in primary or lord in cat["significators"]:
            dasha_score += int(round(weight * 0.55))
            reasons.append(f"{tier.upper()} {lord} supportive")

    # 2. Varga (D9 / D10) alignment (max 20)
    varga_key = cat["varga"]
    v_div = 10 if varga_key == "D10" else 9
    v_lagna = compute_varga_sign(asc["longitude"], v_div)
    v_target_house = 10 if v_div == 10 else 7
    v_ad_sign = compute_varga_sign(p_map[dasha["ad"]]["longitude"], v_div)
    v_pd_sign = compute_varga_sign(p_map[dasha["pd"]]["longitude"], v_div)
    v_ad_h = _whole_sign_house(v_ad_sign, v_lagna)
    v_pd_h = _whole_sign_house(v_pd_sign, v_lagna)
    varga_score = 0
    if v_ad_h in {1, v_target_house, 4, 7, 10, 5, 9} and v_ad_h == v_target_house:
        varga_score = 20
        reasons.append(f"{varga_key} AD {dasha['ad']} in H{v_ad_h}")
    elif v_ad_h in {1, 4, 5, 7, 9, 10, 11}:
        varga_score += 12
    if v_pd_h in {1, v_target_house, 5, 9, 10, 11}:
        varga_score = min(20, varga_score + 8)

    # 3. Saturn–Jupiter Double Transit Gate on event_date (max 25)
    t_jup = event_transits["Jupiter"]
    t_sat = event_transits["Saturn"]
    jup_h = _whole_sign_house(t_jup["sign_index"], asc_sign)
    sat_h = _whole_sign_house(t_sat["sign_index"], asc_sign)
    jup_hits = ({jup_h} | _planet_aspects_houses("Jupiter", jup_h)) & target_houses
    sat_hits = ({sat_h} | _planet_aspects_houses("Saturn", sat_h)) & target_houses

    # Also check if transiting planet hits natal primary lord sign
    lord_houses = {_whole_sign_house(p_map[l]["sign_index"], asc_sign) for l in primary_lords}
    jup_lord_hit = bool(({jup_h} | _planet_aspects_houses("Jupiter", jup_h)) & lord_houses)
    sat_lord_hit = bool(({sat_h} | _planet_aspects_houses("Saturn", sat_h)) & lord_houses)

    jup_ok = bool(jup_hits or jup_lord_hit)
    sat_ok = bool(sat_hits or sat_lord_hit)
    transit_score = 0
    if jup_ok and sat_ok:
        transit_score = 25
        reasons.append("Double Transit active (Ju+Sa)")
    elif jup_ok or sat_ok:
        transit_score = 12
        reasons.append(f"{'Jupiter' if jup_ok else 'Saturn'} transit hits target")

    # 4. KP Sub-Lord alignment (max 15)
    asc_sub = asc["sub_lord"]
    asc_sub_ruled = set(lords_by_planet.get(asc_sub, []))
    asc_sub_h = _whole_sign_house(p_map[asc_sub]["sign_index"], asc_sign)
    moon_sub = moon["sub_lord"]
    moon_sub_ruled = set(lords_by_planet.get(moon_sub, []))

    kp_score = 0
    if (asc_sub_ruled | {asc_sub_h}) & primary:
        kp_score += 10
        reasons.append(f"Lagna Sub {asc_sub} activates event")
    elif (asc_sub_ruled | {asc_sub_h}) & secondary:
        kp_score += 5
    if moon_sub_ruled & target_houses:
        kp_score += 5

    total = min(100, dasha_score + varga_score + transit_score + kp_score)
    return {
        "category": cat_key,
        "label": cat["label"],
        "event_date": event_date,
        "dasha_active": f"{dasha['md']}/{dasha['ad']}/{dasha['pd']}",
        "score": total,
        "reasons": reasons[:3],
    }


def run_btr_rectification(
    birth_date: str,
    birth_time: str,
    lat: float,
    lon: float,
    iana_tz: str,
    events: list[dict],
    ayanamsa: str = "LAHIRI",
    node_type: str = "TRUE_NODE",
    house_system: str = "WHOLE_SIGN",
    window_minutes: int = 15,
    step_minutes: int = 1,
) -> dict:
    """Scan ±window_minutes around recorded birth time against dated past life events."""
    if not events:
        raise ValueError("Provide at least one dated past life event for BTR evaluation.")

    window_minutes = max(5, min(60, int(window_minutes)))
    step_minutes = max(1, min(5, int(step_minutes)))

    base_info = resolve_local_to_utc(birth_date, birth_time, iana_tz)
    base_utc: datetime = base_info["utc_dt"]
    # Parse local time cleanly for display labels
    parts = birth_time.split(":")
    base_local_dt = datetime.fromisoformat(f"{birth_date}T{int(parts[0]):02d}:{int(parts[1]):02d}:{int(parts[2]) if len(parts) > 2 else 0:02d}")

    # Pre-compute Jupiter & Saturn transits once per event date for speed
    transit_cache: dict[str, dict[str, dict]] = {}
    for ev in events:
        ev_date = ev["event_date"]
        if ev_date not in transit_cache:
            ev_utc = datetime.fromisoformat(f"{ev_date}T12:00:00+00:00")
            t_pos = compute_sidereal_positions(ev_utc, lat, lon, ayanamsa, node_type, "WHOLE_SIGN")
            transit_cache[ev_date] = {
                p["name"]: p for p in t_pos["planets"] if p["name"] in {"Jupiter", "Saturn"}
            }

    # Include offset 0 even if step doesn't divide evenly
    offsets = sorted(set(range(-window_minutes, window_minutes + 1, step_minutes)) | {0})
    results: list[dict] = []
    recorded_entry: dict | None = None

    for off in offsets:
        cand_utc = base_utc + timedelta(minutes=off)
        cand_local = base_local_dt + timedelta(minutes=off)
        natal = compute_sidereal_positions(cand_utc, lat, lon, ayanamsa, node_type, house_system)
        asc = natal["ascendant"]
        moon = next(p for p in natal["planets"] if p["name"] == "Moon")

        breakdown = [
            _score_event_for_candidate(natal, cand_utc, ev, transit_cache[ev["event_date"]])
            for ev in events
        ]
        avg_score = round(sum(b["score"] for b in breakdown) / len(breakdown), 1)
        matched_count = sum(1 for b in breakdown if b["score"] >= 55)

        entry = {
            "offset_minutes": off,
            "candidate_time": cand_local.strftime("%H:%M:%S"),
            "candidate_date": cand_local.strftime("%Y-%m-%d"),
            "score_pct": avg_score,
            "matched_events": matched_count,
            "total_events": len(events),
            "lagna_sign": asc["sign"],
            "lagna_dms": asc["dms"],
            "lagna_sub_lord": asc["sub_lord"],
            "d9_lagna": SIGNS[asc["vargas"]["D9"]]["name"],
            "d10_lagna": SIGNS[asc["vargas"]["D10"]]["name"],
            "moon_sub_lord": moon["sub_lord"],
            "event_breakdown": breakdown,
        }
        if off == 0:
            recorded_entry = entry
        results.append(entry)

    # Sort by highest score, then closest to recorded birth time (tiny proximity tie-breaker)
    results.sort(key=lambda r: (-r["score_pct"], abs(r["offset_minutes"])))
    max_score = results[0]["score_pct"]
    min_score = min(r["score_pct"] for r in results)
    score_spread = round(max_score - min_score, 1)

    # Compute contiguous top plateau window (within 1.0 pt of max_score)
    top_offsets = sorted(r["offset_minutes"] for r in results if r["score_pct"] >= max_score - 1.0)
    win_start = (base_local_dt + timedelta(minutes=top_offsets[0])).strftime("%H:%M")
    win_end = (base_local_dt + timedelta(minutes=top_offsets[-1])).strftime("%H:%M")
    recommended_window = win_start if win_start == win_end else f"{win_start}–{win_end}"

    if score_spread < 3.0:
        confidence_status = "FLAT_PLATEAU"
        confidence_note = (
            f"Scores vary by only {score_spread} pts across ±{window_minutes} min because no major "
            "Lagna, D9, D10, or KP Sub-Lord cusp strongly separates the supplied milestones. "
            "Add events from more varied categories (e.g., marriage, relocation, health, career) or widen the window."
        )
    elif results[0]["offset_minutes"] == 0 or (recorded_entry and max_score - recorded_entry["score_pct"] < 2.0):
        confidence_status = "RECORDED_SUPPORTED"
        confidence_note = (
            f"Your recorded birth time ({birth_time}) already sits in the top-scoring window ({recommended_window}) "
            f"with a {score_spread}-pt spread across the search range."
        )
    else:
        confidence_status = "SHIFT_SUGGESTED"
        delta = max_score - (recorded_entry["score_pct"] if recorded_entry else 0.0)
        confidence_note = (
            f"Candidate window {recommended_window} improves alignment by +{round(delta, 1)} pts over the recorded time "
            f"({birth_time}). Verify against additional milestones before replacing your birth certificate time."
        )

    # Pick up to 5 distinct representative candidates (prioritize distinct Lagna/D9/D10/Sub-Lord signatures)
    top_candidates: list[dict] = []
    seen_sigs: set[tuple] = set()
    for r in results:
        sig = (r["lagna_sign"], r["d9_lagna"], r["d10_lagna"], r["lagna_sub_lord"])
        if sig in seen_sigs:
            continue
        seen_sigs.add(sig)
        top_candidates.append(r)
        if len(top_candidates) >= 5:
            break

    return {
        "recorded_birth_time": birth_time,
        "ayanamsa": ayanamsa.upper(),
        "window_minutes": window_minutes,
        "step_minutes": step_minutes,
        "candidates_scanned": len(results),
        "score_spread_pts": score_spread,
        "recorded_time_result": recorded_entry,
        "recommended_window": recommended_window,
        "confidence_status": confidence_status,
        "confidence_note": confidence_note,
        "top_candidates": top_candidates,
        "disclaimer": (
            "Birth-Time Rectification (BTR) tests astrological hypothesis alignment against past milestones. "
            "Flat plateaus indicate tie-breaking toward the recorded time; BTR never replaces verified hospital records."
        ),
    }
