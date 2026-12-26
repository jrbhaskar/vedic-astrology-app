"""Daily, Weekly, and Yearly Vedic Forecast Engine (real Swiss Ephemeris positions)."""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from ..constants import (
    PLANET_ASPECTS,
    SEVEN_PLANETS,
    SIGNS,
    TRANSIT_GOOD_HOUSES,
    ordinal,
)
from ..ephemeris import (
    compute_panchang,
    compute_sidereal_positions,
    compute_vimshottari_dasha,
)
from ..places import resolve_local_to_utc
from .events import compute_kakshya_status
from .muhurta import TARA_NAMES, _compute_muhurta_windows
from .tajika import compute_varshaphal

MONTH_NAMES = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
]

HOUSE_BRIEF_THEME = {
    1: "personal vitality, initiative, and self-direction",
    2: "income, savings, speech, and family matters",
    3: "communication, effort, skills, and short trips",
    4: "home, comfort, property, and emotional peace",
    5: "creativity, planning, children, and learning",
    6: "routine work, problem-solving, debt, and health habits",
    7: "partnerships, marriage, agreements, and client dealings",
    8: "restructuring, shared finances, research, and pacing",
    9: "mentors, higher learning, travel, and fortune",
    10: "career visibility, leadership, and responsibilities",
    11: "gains, networks, goals, and rewarding follow-through",
    12: "expenses, rest, foreign links, and letting go",
}

CHANDRABALA_SCORE = {
    1: (68, "Supportive", "Fresh presence & personal alignment — good for visible tasks."),
    2: (54, "Mixed", "Focus on steady speech, finances, and family balance."),
    3: (80, "Auspicious", "Strong courage, initiative, communication, and short travel."),
    4: (40, "Restful / Cautious", "Prioritize home comfort and emotional calm; avoid forcing tough talks."),
    5: (60, "Mixed", "Creative thinking and learning favored; verify financial risks carefully."),
    6: (78, "Auspicious", "Great for clearing backlogs, routine discipline, and resolving disputes."),
    7: (76, "Auspicious", "Productive for collaboration, meetings, partnerships, and agreements."),
    8: (24, "Chandrashtama (Caution)", "Traditional sensitivity day — stick to routine, rest, and double-check details."),
    9: (64, "Mixed-Positive", "Open to mentors, strategic planning, and broader perspective."),
    10: (82, "Auspicious", "Strong momentum for work, leadership, and visible decisions."),
    11: (88, "Highly Auspicious", "Peak flow for networking, closing targets, and rewarding conversations."),
    12: (36, "Restful / Cautious", "Higher spend/fatigue tendency — wrap up loose ends and protect rest."),
}


def _house_from(sign_idx: int, ref_sign: int) -> int:
    return ((sign_idx - ref_sign) % 12) + 1


def _aspect_houses(planet: str, p_house: int) -> set[int]:
    return {((p_house + off - 2) % 12) + 1 for off in PLANET_ASPECTS.get(planet, [7])}


def _verdict_for_score(score: int) -> tuple[str, str]:
    if score >= 72:
        return "FAVORABLE", "Favorable / Productive"
    if score >= 54:
        return "BALANCED", "Balanced / Mixed"
    if score >= 40:
        return "WATCHFUL", "Watchful / Steady Pace"
    return "CAUTIOUS", "Caution / Rest & Review"


def _compute_single_day_eval(
    natal: dict,
    birth_utc: datetime,
    target_d: date,
    lat: float,
    lon: float,
    iana_tz: str,
    ayanamsa: str,
    node_type: str,
    bav_tables: dict | None,
    include_full_details: bool = True,
) -> dict:
    """Compute grounded Vedic daily forecast from exact noon local sidereal sky."""
    dt_info = resolve_local_to_utc(target_d.isoformat(), "12:00:00", iana_tz)
    day_utc = dt_info["utc_dt"]
    pos = compute_sidereal_positions(day_utc, lat, lon, ayanamsa, node_type, "WHOLE_SIGN")
    p_map = {p["name"]: p for p in pos["planets"]}

    natal_moon = next(p for p in natal["planets"] if p["name"] == "Moon")
    natal_moon_sign = natal_moon["sign_index"]
    natal_moon_nak = natal_moon["nakshatra_index"]
    natal_asc_sign = natal["ascendant"]["sign_index"]

    t_moon = p_map["Moon"]
    t_sun = p_map["Sun"]
    t_mars = p_map["Mars"]
    t_merc = p_map["Mercury"]
    t_jup = p_map["Jupiter"]
    t_ven = p_map["Venus"]
    t_sat = p_map["Saturn"]
    t_rahu = p_map["Rahu"]

    panchang = compute_panchang(day_utc, t_sun["longitude"], t_moon["longitude"], lat, lon, iana_tz)
    windows = _compute_muhurta_windows(day_utc, lat, lon, iana_tz)

    # 1. Chandrabala (Moon house from natal Moon)
    h_moon = _house_from(t_moon["sign_index"], natal_moon_sign)
    c_score, c_label, c_note = CHANDRABALA_SCORE[h_moon]
    is_chandrashtama = h_moon == 8

    # 2. Tarabala (9-fold Nakshatra compatibility)
    tara_idx = ((t_moon["nakshatra_index"] - natal_moon_nak) % 27) % 9 + 1
    tara_name, tara_score, tara_note = TARA_NAMES[tara_idx]

    # 3. Daily Moon Kakshya (3°45' bindu activation)
    moon_kakshya = compute_kakshya_status(natal, "Moon", t_moon["longitude"])
    kak_score = 78 if moon_kakshya["has_bindu"] is True else 38 if moon_kakshya["has_bindu"] is False else 55

    # 4. Active Vimshottari Dasha harmony check
    dashas = compute_vimshottari_dasha(birth_utc, natal_moon["longitude"], day_utc)
    active = dashas["active"]
    ad_lord = active["antardasha"]["lord"]
    pd_lord = active["pratyantardasha"]["lord"]
    dasha_score = 60
    if pd_lord in ("Jupiter", "Venus", "Mercury"):
        dasha_score += 12
    elif pd_lord in ("Saturn", "Rahu", "Ketu", "Mars"):
        dasha_score -= 6
    if ad_lord in ("Jupiter", "Venus"):
        dasha_score += 6
    dasha_score = max(25, min(90, dasha_score))

    # 5. Moon conjunct tense planets check (Saturn / Mars / Rahu / Ketu in same sign)
    moon_affliction = 0
    afflicting: list[str] = []
    for bad in ("Saturn", "Mars", "Rahu", "Ketu"):
        if p_map[bad]["sign_index"] == t_moon["sign_index"]:
            moon_affliction += 9
            afflicting.append(bad)
    if t_jup["sign_index"] == t_moon["sign_index"] or t_moon["sign_index"] in {(t_jup["sign_index"] + off) % 12 for off in (4, 6, 8)}:
        moon_affliction -= 7  # Jupiter support softens emotional friction

    # Combined honest Day Score
    raw_score = (
        0.36 * c_score
        + 0.24 * tara_score
        + 0.14 * kak_score
        + 0.14 * dasha_score
        + 0.12 * (70 - max(-10, moon_affliction * 2.5))
    )
    if is_chandrashtama:
        raw_score = min(raw_score, 44)
    day_score = int(round(max(20, min(92, raw_score))))
    verdict, verdict_label = _verdict_for_score(day_score)

    # Helper to check classical transit favorability from Moon + optional BAV bindus
    def _planet_support(pname: str) -> tuple[bool, int | None, int]:
        tp = p_map[pname]
        hm = _house_from(tp["sign_index"], natal_moon_sign)
        good = hm in TRANSIT_GOOD_HOUSES.get(pname, set())
        bindu = None
        if bav_tables and pname in bav_tables:
            bindu = bav_tables[pname][tp["sign_index"]]
        return good, bindu, hm

    sun_ok, _, sun_hm = _planet_support("Sun")
    merc_ok, _, merc_hm = _planet_support("Mercury")
    ven_ok, _, ven_hm = _planet_support("Venus")
    mars_ok, _, mars_hm = _planet_support("Mars")
    jup_ok, _, jup_hm = _planet_support("Jupiter")
    sat_ok, _, sat_hm = _planet_support("Saturn")

    if not include_full_details:
        highlight = (
            f"Chandrashtama (Moon 8th) — slow down and stick to routine."
            if is_chandrashtama
            else f"Moon {ordinal(h_moon)} from Moon ({tara_name} Tara) · {c_note}"
        )
        return {
            "date": target_d.isoformat(),
            "weekday": panchang["vara"],
            "score": day_score,
            "verdict": verdict,
            "verdict_label": verdict_label,
            "moon_sign": t_moon["sign"],
            "moon_nakshatra": t_moon["nakshatra"],
            "moon_house_from_moon": h_moon,
            "tarabala": tara_name,
            "is_chandrashtama": is_chandrashtama,
            "kakshya_active": moon_kakshya["has_bindu"],
            "highlight": highlight,
            "_p_map": p_map,
            "_active_pd": pd_lord,
            "_active_ad": ad_lord,
        }

    # Detailed life-area scores for Daily view
    career_score = int(round(max(22, min(92, 50 + (16 if sun_ok else -6) + (12 if merc_ok else -3) + (10 if sat_ok else -6) + (0.25 * (c_score - 55))))))
    money_score = int(round(max(22, min(92, 50 + (16 if jup_ok else -6) + (12 if ven_ok else -4) + (0.28 * (c_score - 55))))))
    rel_score = int(round(max(22, min(92, 50 + (16 if ven_ok else -6) + (10 if jup_ok else -4) + (0.28 * (tara_score - 55)) - (8 if afflicting else 0)))))
    health_score = int(round(max(22, min(92, 55 + (12 if mars_ok else -6) + (10 if sun_ok else -4) - (18 if is_chandrashtama else 0) + (0.18 * (kak_score - 55))))))

    areas = [
        {
            "area": "Career & Focus",
            "score": career_score,
            "summary": (
                f"Sun {ordinal(sun_hm)} and Mercury {ordinal(merc_hm)} from Moon favor clear execution and communication."
                if sun_ok or merc_ok
                else f"Sun {ordinal(sun_hm)} and Saturn {ordinal(sat_hm)} from Moon call for steady follow-through over bold gambles."
            ),
        },
        {
            "area": "Money & Decisions",
            "score": money_score,
            "summary": (
                f"Jupiter {ordinal(jup_hm)} / Venus {ordinal(ven_hm)} support measured commitments — verify terms during non-Rahu-Kaal hours."
                if jup_ok or ven_ok
                else f"Mixed financial cues today; hold speculative decisions and review existing commitments carefully."
            ),
        },
        {
            "area": "Relationships & Mind",
            "score": rel_score,
            "summary": (
                f"{tara_name} Tara with Moon in {t_moon['sign']} ({ordinal(h_moon)}) favors calm dialogue and warmth."
                if not afflicting and not is_chandrashtama
                else f"Moon shares {t_moon['sign']} with {', '.join(afflicting) if afflicting else 'sensitive 8th house'} — keep conversations patient and unhurried."
            ),
        },
        {
            "area": "Health & Energy",
            "score": health_score,
            "summary": (
                "Energy supports steady work and light exercise; stay hydrated and protect sleep."
                if health_score >= 55
                else "Keep pacing gentle today — prioritize rest, light food, and avoiding unnecessary stress."
            ),
        },
    ]

    focus_items: list[str] = []
    if h_moon in (3, 6, 7, 10, 11):
        focus_items.append(f"Leverage {ordinal(h_moon)}-house Moon flow for {HOUSE_BRIEF_THEME[h_moon]}.")
    if tara_idx in (2, 4, 6, 8, 9):
        focus_items.append(f"{tara_name} Tara supports important outreach, study, or constructive starts.")
    if windows["abhijit"] != "Unavailable":
        focus_items.append(f"Best daytime slot (Abhijit Muhurta): {windows['abhijit']}.")
    if not focus_items:
        focus_items.append("Complete ongoing tasks, organize documentation, and keep schedules light.")

    avoid_items: list[str] = []
    if is_chandrashtama:
        avoid_items.append("Avoid signing binding contracts, confrontations, or high-stakes launches (Chandrashtama).")
    if tara_idx in (3, 5, 7):
        avoid_items.append(f"Wait on optional risky commitments ({tara_name} Tara cautions against haste).")
    if afflicting:
        avoid_items.append(f"Moon conjunct {', '.join(afflicting)} can heighten impatience — pause before reacting.")
    if windows["rahu_kaal"] != "Unavailable":
        avoid_items.append(f"Avoid initiating major new tasks during Rahu Kaal ({windows['rahu_kaal']}).")

    active_sky = []
    for pname in SEVEN_PLANETS:
        tp = p_map[pname]
        hm = _house_from(tp["sign_index"], natal_moon_sign)
        hl = _house_from(tp["sign_index"], natal_asc_sign)
        active_sky.append({
            "planet": pname,
            "sign": tp["sign"],
            "dms": tp["dms"],
            "is_retrograde": tp["is_retrograde"],
            "house_from_moon": hm,
            "house_from_lagna": hl,
            "favorable_from_moon": hm in TRANSIT_GOOD_HOUSES.get(pname, set()),
        })

    return {
        "date": target_d.isoformat(),
        "weekday": panchang["vara"],
        "score": day_score,
        "verdict": verdict,
        "verdict_label": verdict_label,
        "headline": f"{panchang['vara']}, {target_d.isoformat()} — {verdict_label} ({day_score}/100)",
        "summary": (
            f"Transit Moon moves through {t_moon['sign']} ({t_moon['nakshatra']}, {ordinal(h_moon)} from natal Moon) "
            f"with {tara_name} Tara and {moon_kakshya['label']}. {c_note} "
            f"Running chapter: {active['mahadasha']['lord']} › {ad_lord} › {pd_lord}."
        ),
        "panchang": {
            "tithi": panchang["tithi"],
            "nakshatra": f"{panchang['nakshatra']} (P{panchang['nakshatra_pada']})",
            "yoga": panchang["yoga"],
            "karana": panchang["karana"],
            "sunrise": windows["sunrise"] or panchang["sunrise_local"],
            "sunset": windows["sunset"] or panchang["sunset_local"],
            "abhijit_muhurta": windows["abhijit"],
            "rahu_kaal": windows["rahu_kaal"],
        },
        "chandrabala": {"house": h_moon, "label": c_label, "note": c_note, "is_chandrashtama": is_chandrashtama},
        "tarabala": {"name": tara_name, "score": tara_score, "note": tara_note},
        "moon_kakshya": moon_kakshya,
        "active_dasha": active,
        "areas": areas,
        "focus_on": focus_items,
        "avoid": avoid_items,
        "active_sky": active_sky,
    }


def compute_weekly_forecast(
    natal: dict,
    birth_utc: datetime,
    start_d: date,
    lat: float,
    lon: float,
    iana_tz: str,
    ayanamsa: str,
    node_type: str,
    bav_tables: dict | None = None,
) -> dict:
    """7-day rolling forecast with daily scores, best/cautious day picks, and planetary shifts."""
    days_raw = [
        _compute_single_day_eval(
            natal, birth_utc, start_d + timedelta(days=i),
            lat, lon, iana_tz, ayanamsa, node_type, bav_tables, include_full_details=False
        )
        for i in range(7)
    ]

    shifts: list[dict] = []
    for i in range(1, 7):
        prev_day = days_raw[i - 1]
        cur_day = days_raw[i]
        for pname in SEVEN_PLANETS:
            ps = prev_day["_p_map"][pname]
            cs = cur_day["_p_map"][pname]
            if cs["sign_index"] != ps["sign_index"]:
                hm = _house_from(cs["sign_index"], next(p for p in natal["planets"] if p["name"] == "Moon")["sign_index"])
                shifts.append({
                    "date": cur_day["date"],
                    "planet": pname,
                    "event": f"{pname} enters {cs['sign']} ({ordinal(hm)} from Moon)",
                    "effect": f"Shifts focus toward {HOUSE_BRIEF_THEME[hm]}.",
                })
            if pname != "Moon" and cs["is_retrograde"] != ps["is_retrograde"]:
                state = "turns Retrograde" if cs["is_retrograde"] else "turns Direct"
                shifts.append({
                    "date": cur_day["date"],
                    "planet": pname,
                    "event": f"{pname} {state} in {cs['sign']}",
                    "effect": "Review ongoing decisions connected with this planet over the coming weeks.",
                })
        if cur_day["_active_pd"] != prev_day["_active_pd"]:
            shifts.append({
                "date": cur_day["date"],
                "planet": cur_day["_active_pd"],
                "event": f"Pratyantardasha shifts to {cur_day['_active_pd']}",
                "effect": f"Sub-period tone resets around {cur_day['_active_ad']} › {cur_day['_active_pd']} themes.",
            })

    avg_score = int(round(sum(d["score"] for d in days_raw) / 7))
    verdict, verdict_label = _verdict_for_score(avg_score)
    best_day = max(days_raw, key=lambda d: d["score"])
    cautious_day = min(days_raw, key=lambda d: d["score"])

    # Compute trend comparing first half vs second half
    first_half = sum(d["score"] for d in days_raw[:3]) / 3.0
    second_half = sum(d["score"] for d in days_raw[4:]) / 3.0
    if second_half - first_half >= 7:
        trend = "RISING"
        trend_note = "Momentum strengthens toward the latter half of the week."
    elif first_half - second_half >= 7:
        trend = "EASING"
        trend_note = "Front-load priority meetings early; later days favor wrap-up and rest."
    else:
        trend = "STEADY"
        trend_note = "Fairly balanced pace across the week — follow best-day picks for key milestones."

    # Strip private keys before serializing
    clean_days = [
        {k: v for k, v in d.items() if not k.startswith("_")}
        for d in days_raw
    ]

    return {
        "start_date": start_d.isoformat(),
        "end_date": (start_d + timedelta(days=6)).isoformat(),
        "average_score": avg_score,
        "verdict": verdict,
        "verdict_label": verdict_label,
        "trend": trend,
        "trend_note": trend_note,
        "best_day": {"date": best_day["date"], "weekday": best_day["weekday"], "score": best_day["score"]},
        "cautious_day": {"date": cautious_day["date"], "weekday": cautious_day["weekday"], "score": cautious_day["score"]},
        "summary": (
            f"Week of {start_d.isoformat()} to {(start_d + timedelta(days=6)).isoformat()} averages {avg_score}/100 ({verdict_label}). "
            f"Strongest window: {best_day['weekday']} ({best_day['date']}, {best_day['score']}/100). "
            f"Lowest-energy day: {cautious_day['weekday']} ({cautious_day['date']}, {cautious_day['score']}/100). {trend_note}"
        ),
        "shifts": shifts[:8],
        "days": clean_days,
    }


def compute_yearly_forecast(
    natal: dict,
    birth_date: str,
    birth_utc: datetime,
    target_year: int,
    lat: float,
    lon: float,
    iana_tz: str,
    ayanamsa: str,
    node_type: str,
) -> dict:
    """12-month yearly roadmap combining Tajika Varshaphal + monthly transits/dashas/Double Transit."""
    natal_moon = next(p for p in natal["planets"] if p["name"] == "Moon")
    natal_moon_sign = natal_moon["sign_index"]
    natal_asc_sign = natal["ascendant"]["sign_index"]

    # Try exact Solar Return Varshaphal for the target year
    varshaphal_summary = None
    try:
        vp = compute_varshaphal(natal, birth_date, target_year, lat, lon, iana_tz, ayanamsa, node_type)
        varshaphal_summary = {
            "solar_return_local": vp["solar_return_local"],
            "varsha_lagna": vp["varsha_lagna"],
            "varshesh": vp["varshesh"],
            "muntha": vp["muntha"],
            "top_yogas": vp["tajika_yogas"][:4],
            "mudda_dasha": vp["mudda_dasha"],
        }
    except Exception:
        varshaphal_summary = None

    months: list[dict] = []
    prev_positions: dict[str, dict] | None = None
    major_shifts: list[dict] = []

    for m in range(1, 13):
        mid_d = date(target_year, m, 15)
        mid_utc = datetime(target_year, m, 15, 6, 30, 0, tzinfo=timezone.utc)
        pos = compute_sidereal_positions(mid_utc, lat, lon, ayanamsa, node_type, "WHOLE_SIGN")
        p_map = {p["name"]: p for p in pos["planets"]}
        dashas = compute_vimshottari_dasha(birth_utc, natal_moon["longitude"], mid_utc)
        active = dashas["active"]

        jup = p_map["Jupiter"]
        sat = p_map["Saturn"]
        rahu = p_map["Rahu"]
        sun = p_map["Sun"]

        jup_hm = _house_from(jup["sign_index"], natal_moon_sign)
        sat_hm = _house_from(sat["sign_index"], natal_moon_sign)
        rahu_hm = _house_from(rahu["sign_index"], natal_moon_sign)
        sun_hm = _house_from(sun["sign_index"], natal_moon_sign)

        jup_hl = _house_from(jup["sign_index"], natal_asc_sign)
        sat_hl = _house_from(sat["sign_index"], natal_asc_sign)
        double_transit_houses = sorted(
            ({jup_hl} | _aspect_houses("Jupiter", jup_hl))
            & ({sat_hl} | _aspect_houses("Saturn", sat_hl))
        )

        # Monthly outlook score from slow transits + Sun + Dasha balance
        score = 54
        if jup_hm in TRANSIT_GOOD_HOUSES["Jupiter"]:
            score += 14
        elif jup_hm in (6, 8, 12):
            score -= 6
        if sat_hm in TRANSIT_GOOD_HOUSES["Saturn"]:
            score += 10
        elif sat_hm in (12, 1, 2):  # Sade Sati
            score -= 10
        elif sat_hm in (4, 8):  # Dhaiya
            score -= 7
        if sun_hm in TRANSIT_GOOD_HOUSES["Sun"]:
            score += 6
        if active["antardasha"]["lord"] in ("Jupiter", "Venus", "Mercury"):
            score += 5
        if active["pratyantardasha"]["lord"] in ("Jupiter", "Venus", "Mercury"):
            score += 4
        elif active["pratyantardasha"]["lord"] in ("Saturn", "Rahu", "Ketu"):
            score -= 4
        if 10 in double_transit_houses or 11 in double_transit_houses or 9 in double_transit_houses:
            score += 4
        score = int(round(max(26, min(90, score))))
        verdict, verdict_label = _verdict_for_score(score)

        # Detect slow-planet sign ingresses & stations vs previous month
        m_events: list[str] = []
        if prev_positions is not None:
            for pname in ("Jupiter", "Saturn", "Rahu"):
                if p_map[pname]["sign_index"] != prev_positions[pname]["sign_index"]:
                    hm = _house_from(p_map[pname]["sign_index"], natal_moon_sign)
                    ev_txt = f"{pname} enters {p_map[pname]['sign']} ({ordinal(hm)} from Moon)"
                    m_events.append(ev_txt)
                    major_shifts.append({"month": MONTH_NAMES[m - 1], "planet": pname, "event": ev_txt})
                if pname != "Rahu" and p_map[pname]["is_retrograde"] != prev_positions[pname]["is_retrograde"]:
                    state = "Retrograde" if p_map[pname]["is_retrograde"] else "Direct"
                    ev_txt = f"{pname} turns {state} in {p_map[pname]['sign']}"
                    m_events.append(ev_txt)
                    major_shifts.append({"month": MONTH_NAMES[m - 1], "planet": pname, "event": ev_txt})
        prev_positions = p_map

        dt_themes = ", ".join(f"H{h}" for h in double_transit_houses[:3]) if double_transit_houses else "—"
        focus_house = double_transit_houses[0] if double_transit_houses else sun_hm
        theme_summary = (
            f"Under {active['mahadasha']['lord']} › {active['antardasha']['lord']} › {active['pratyantardasha']['lord']}, "
            f"Jupiter ({jup['sign']}, {ordinal(jup_hm)}) and Saturn ({sat['sign']}, {ordinal(sat_hm)}) spotlight "
            f"{HOUSE_BRIEF_THEME.get(focus_house, 'steady progress')}."
        )

        months.append({
            "month": m,
            "month_name": MONTH_NAMES[m - 1],
            "mid_date": mid_d.isoformat(),
            "score": score,
            "verdict": verdict,
            "verdict_label": verdict_label,
            "dasha": f"{active['mahadasha']['lord']} › {active['antardasha']['lord']} › {active['pratyantardasha']['lord']}",
            "jupiter": f"{jup['sign']} ({ordinal(jup_hm)})",
            "saturn": f"{sat['sign']} ({ordinal(sat_hm)})",
            "rahu": f"{rahu['sign']} ({ordinal(rahu_hm)})",
            "double_transit_houses": dt_themes,
            "events": m_events,
            "theme": theme_summary,
        })

    avg_score = int(round(sum(m["score"] for m in months) / 12))
    verdict, verdict_label = _verdict_for_score(avg_score)
    top_months = sorted(months, key=lambda x: -x["score"])[:3]
    watch_months = sorted(months, key=lambda x: x["score"])[:2]

    muntha_note = (
        f" Muntha falls in {varshaphal_summary['muntha']['sign']} (Varsha H{varshaphal_summary['muntha']['house_in_varsha']}), "
        f"led by Varshesh {varshaphal_summary['varshesh']}."
        if varshaphal_summary
        else ""
    )

    return {
        "year": target_year,
        "average_score": avg_score,
        "verdict": verdict,
        "verdict_label": verdict_label,
        "headline": f"{target_year} Yearly Outlook — {verdict_label} ({avg_score}/100)",
        "summary": (
            f"Across {target_year}, monthly momentum averages {avg_score}/100. "
            f"Strongest months: {', '.join(m['month_name'] for m in top_months)}. "
            f"More watchful months: {', '.join(m['month_name'] for m in watch_months)}.{muntha_note}"
        ),
        "best_months": [{"month": m["month_name"], "score": m["score"]} for m in top_months],
        "watchful_months": [{"month": m["month_name"], "score": m["score"]} for m in watch_months],
        "major_shifts": major_shifts,
        "varshaphal": varshaphal_summary,
        "months": months,
    }


def build_all_forecasts(
    ephemeris_data: dict,
    parashari: dict,
    target_date_str: str | None = None,
    target_year: int | None = None,
) -> dict:
    """Bundle Daily, Weekly (7-day), and Yearly (12-month) forecasts in one fast call."""
    natal = ephemeris_data["natal"]
    inp = ephemeris_data["input"]
    birth_utc = datetime.fromisoformat(inp["birth_utc"])
    lat = inp["latitude"]
    lon = inp["longitude"]
    iana_tz = inp["iana_timezone"]
    ayanamsa = natal["ayanamsa_key"]
    node_type = natal["node_type"]

    as_of_d = date.fromisoformat(target_date_str or inp["as_of_date"])
    yr = int(target_year or as_of_d.year)

    bav_tables = parashari.get("ashtakavarga", {}).get("bav")

    daily = _compute_single_day_eval(
        natal, birth_utc, as_of_d, lat, lon, iana_tz, ayanamsa, node_type, bav_tables, include_full_details=True
    )
    weekly = compute_weekly_forecast(
        natal, birth_utc, as_of_d, lat, lon, iana_tz, ayanamsa, node_type, bav_tables
    )
    yearly = compute_yearly_forecast(
        natal, inp["birth_date"], birth_utc, yr, lat, lon, iana_tz, ayanamsa, node_type
    )

    return {
        "as_of_date": as_of_d.isoformat(),
        "year": yr,
        "daily": daily,
        "weekly": weekly,
        "yearly": yearly,
        "disclaimer": (
            "Daily, weekly, and yearly forecasts reflect classical Gochara (transit), Panchang, Tarabala, Chandrabala, "
            "Kakshya, Dasha, and Tajika Varshaphal tendencies — practical judgment, health care, and free will always guide outcomes."
        ),
    }
