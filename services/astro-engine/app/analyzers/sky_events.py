"""Live Sky ('Grahas Right Now'), Eclipses (Surya/Chandra Grahan), and Gochara-based
Daily 12-Rashi Rashifal computed directly from Swiss Ephemeris."""

from __future__ import annotations

import math
from datetime import date, datetime, timedelta, timezone
from threading import Lock
from zoneinfo import ZoneInfo

import swisseph as swe

from ..constants import NAKSHATRAS, SIGNS
from ..ephemeris import NAK_SPAN, deg_to_dms, norm360

_LOCK = Lock()

# Classical benefic Gochara houses from natal Moon sign (1-indexed)
BENEFIC_FROM_MOON = {
    "Sun": {3, 6, 10, 11},
    "Moon": {1, 3, 6, 7, 10, 11},
    "Mars": {3, 6, 11},
    "Mercury": {2, 4, 6, 8, 10, 11},
    "Jupiter": {2, 5, 7, 9, 11},
    "Venus": {1, 2, 3, 4, 5, 8, 9, 11, 12},
    "Saturn": {3, 6, 11},
    "Rahu": {3, 6, 11},
    "Ketu": {3, 6, 11},
}

RASHI_COLORS = {
    0: "Coral / Warm Red", 1: "White / Pastel Cream", 2: "Emerald Green",
    3: "Pearl White / Silver", 4: "Gold / Saffron", 5: "Olive / Mint Green",
    6: "Ivory / Sky Blue", 7: "Deep Maroon / Rust", 8: "Saffron / Warm Yellow",
    9: "Slate Blue / Charcoal", 10: "Indigo / Teal", 11: "Warm Yellow / Seafoam",
}

RASHI_LUCKY_NUM = {0: 9, 1: 6, 2: 5, 3: 2, 4: 1, 5: 5, 6: 6, 7: 9, 8: 3, 9: 8, 10: 8, 11: 3}

MOON_HOUSE_THEME = {
    1: ("High presence & vitality", "Move forward on personal priorities.", "Avoid rushing decisions out of impatience."),
    2: ("Finances & speech focus", "Review budgets and speak calmly.", "Watch blunt wording or impulse spending."),
    3: ("Initiative & short travel", "Great for outreach, errands, and bold steps.", "Double-check messages before sending."),
    4: ("Home & emotional grounding", "Tend to family, rest, and workspace calm.", "Don't take workplace tone personally."),
    5: ("Creativity & discernment", "Strong day for planning, learning, and strategy.", "Avoid speculative risks without data."),
    6: ("Problem-solving & routine", "Clear backlogs and handle practical tasks.", "Watch fatigue, posture, and minor friction."),
    7: ("Partnerships & dialogue", "Collaborate, listen, and align expectations.", "Steer clear of stubborn standoffs."),
    8: ("Caution & reflection", "Keep schedules light; verify details carefully.", "Postpone big commitments if avoidable (Chandrashtama)."),
    9: ("Perspective & learning", "Good for mentorship, study, and long-range plans.", "Avoid over-promising timelines."),
    10: ("Work & visibility", "Focus on key deliverables and leadership.", "Don't ignore rest while chasing results."),
    11: ("Gains & network support", "Connect with allies and close pending deals.", "Stay selective about new obligations."),
    12: ("Rest & completion", "Wrap up loose ends and protect sleep.", "Limit unplanned expenses and overthinking."),
}


def compute_live_sky(lat: float = 28.6139, lon: float = 77.2090, iana_tz: str = "Asia/Kolkata") -> dict:
    """Return exact sidereal & tropical positions of all 9 Grahas right now, Moon Phase,
    Mercury Retrograde status, and upcoming planetary sign ingresses (next 365 days)."""
    tz = ZoneInfo(iana_tz)
    now_utc = datetime.now(timezone.utc)
    jd = swe.julday(now_utc.year, now_utc.month, now_utc.day, now_utc.hour + now_utc.minute / 60.0 + now_utc.second / 3600.0)

    bodies = [
        ("Sun", swe.SUN), ("Moon", swe.MOON), ("Mars", swe.MARS),
        ("Mercury", swe.MERCURY), ("Jupiter", swe.JUPITER),
        ("Venus", swe.VENUS), ("Saturn", swe.SATURN), ("Rahu", swe.TRUE_NODE),
    ]

    with _LOCK:
        swe.set_sid_mode(swe.SIDM_LAHIRI, 0.0, 0.0)
        ay = swe.get_ayanamsa_ut(jd)
        planets = []
        raw_trop = {}
        for name, body in bodies:
            res = swe.calc_ut(jd, body, swe.FLG_MOSEPH | swe.FLG_SPEED)[0]
            tl = norm360(res[0])
            sl = norm360(tl - ay)
            spd = res[3]
            raw_trop[name] = tl
            nak_idx = int(sl // NAK_SPAN)
            pada = int((sl % NAK_SPAN) // (NAK_SPAN / 4.0)) + 1
            planets.append({
                "planet": name,
                "vedic_sign": SIGNS[int(sl // 30.0)]["name"],
                "vedic_dms": deg_to_dms(sl % 30.0),
                "western_sign": SIGNS[int(tl // 30.0)]["name"],
                "nakshatra": NAKSHATRAS[nak_idx]["name"],
                "pada": pada,
                "speed_deg_day": round(spd, 4),
                "is_retrograde": spd < 0.0 if name != "Rahu" else True,
            })

        # Add Ketu
        rahu_t = raw_trop["Rahu"]
        ketu_t = norm360(rahu_t + 180.0)
        ketu_s = norm360(ketu_t - ay)
        planets.append({
            "planet": "Ketu",
            "vedic_sign": SIGNS[int(ketu_s // 30.0)]["name"],
            "vedic_dms": deg_to_dms(ketu_s % 30.0),
            "western_sign": SIGNS[int(ketu_t // 30.0)]["name"],
            "nakshatra": NAKSHATRAS[int(ketu_s // NAK_SPAN)]["name"],
            "pada": int((ketu_s % NAK_SPAN) // (NAK_SPAN / 4.0)) + 1,
            "speed_deg_day": planets[-1]["speed_deg_day"],
            "is_retrograde": True,
        })

        # Upcoming major sidereal ingresses (Sun, Mars, Mercury, Jupiter, Venus, Saturn, Rahu) over next 365 days
        ingresses = []
        scan_bodies = [("Jupiter", swe.JUPITER), ("Saturn", swe.SATURN), ("Rahu", swe.TRUE_NODE), ("Mars", swe.MARS), ("Venus", swe.VENUS), ("Mercury", swe.MERCURY), ("Sun", swe.SUN)]
        for name, body in scan_bodies:
            step = 1.0 if name in ("Mercury", "Venus", "Sun", "Mars") else 4.0
            cur = jd
            prev_s = int(norm360(swe.calc_ut(cur, body, swe.FLG_MOSEPH)[0][0] - swe.get_ayanamsa_ut(cur)) // 30.0)
            limit = jd + 365.0
            found_count = 0
            max_found = 2 if name in ("Jupiter", "Saturn", "Rahu") else 1
            while cur < limit and found_count < max_found:
                nxt = cur + step
                nxt_s = int(norm360(swe.calc_ut(nxt, body, swe.FLG_MOSEPH)[0][0] - swe.get_ayanamsa_ut(nxt)) // 30.0)
                if nxt_s != prev_s:
                    a, b = cur, nxt
                    for _ in range(16):
                        mid = 0.5 * (a + b)
                        ms = int(norm360(swe.calc_ut(mid, body, swe.FLG_MOSEPH)[0][0] - swe.get_ayanamsa_ut(mid)) // 30.0)
                        if ms == prev_s:
                            a = mid
                        else:
                            b = mid
                    ing_jd = 0.5 * (a + b)
                    y, m, d, h = swe.revjul(ing_jd)
                    ing_dt = (datetime(y, m, d, 0, 0, 0, tzinfo=timezone.utc) + timedelta(hours=h)).astimezone(tz)
                    ingresses.append({
                        "date": ing_dt.date().isoformat(),
                        "time": ing_dt.strftime("%I:%M %p"),
                        "planet": name,
                        "from_sign": SIGNS[prev_s]["name"],
                        "to_sign": SIGNS[nxt_s]["name"],
                    })
                    prev_s = nxt_s
                    found_count += 1
                cur = nxt

    ingresses.sort(key=lambda x: x["date"])
    elong = norm360(raw_trop["Moon"] - raw_trop["Sun"])
    illum_pct = round((1.0 - math.cos(math.radians(elong))) * 50.0, 1)
    phase_name = (
        "Waxing Crescent" if elong < 70 else "First Quarter" if elong < 110 else
        "Waxing Gibbous" if elong < 165 else "Full Moon (Purnima)" if elong < 195 else
        "Waning Gibbous" if elong < 250 else "Last Quarter" if elong < 290 else
        "Waning Crescent" if elong < 345 else "New Moon (Amavasya)"
    )
    mercury_retro = next(p["is_retrograde"] for p in planets if p["planet"] == "Mercury")

    return {
        "as_of_utc": now_utc.isoformat(),
        "as_of_local": now_utc.astimezone(tz).strftime("%Y-%m-%d %I:%M %p"),
        "timezone": iana_tz,
        "ayanamsa_deg": round(ay, 4),
        "mercury_retrograde": mercury_retro,
        "moon_phase": {"name": phase_name, "illumination_pct": illum_pct, "elongation_deg": round(elong, 1)},
        "planets": planets,
        "upcoming_ingresses": ingresses,
    }


def _sol_eclipse_label(flags: int) -> str:
    if flags & swe.ECL_TOTAL:
        return "Total Solar Eclipse"
    if flags & swe.ECL_ANNULAR_TOTAL:
        return "Hybrid Solar Eclipse"
    if flags & swe.ECL_ANNULAR:
        return "Annular Solar Eclipse"
    return "Partial Solar Eclipse"


def _lun_eclipse_label(flags: int) -> str:
    if flags & swe.ECL_TOTAL:
        return "Total Lunar Eclipse"
    if flags & swe.ECL_PARTIAL:
        return "Partial Lunar Eclipse"
    return "Penumbral Lunar Eclipse"


def compute_eclipses(year: int, iana_tz: str = "Asia/Kolkata") -> dict:
    """Compute exact Solar (Surya Grahan) and Lunar (Chandra Grahan) eclipses for a year."""
    tz = ZoneInfo(iana_tz)
    jd_start = swe.julday(year, 1, 1, 0.0)
    jd_end = swe.julday(year + 1, 1, 1, 0.0)
    events = []

    with _LOCK:
        swe.set_sid_mode(swe.SIDM_LAHIRI, 0.0, 0.0)
        # Solar eclipses
        cur = jd_start - 1.0
        for _ in range(6):
            rflag, tret = swe.sol_eclipse_when_glob(cur, swe.FLG_MOSEPH, 0, 0)
            peak_jd = tret[0]
            if peak_jd >= jd_end:
                break
            if peak_jd >= jd_start:
                y, m, d, h = swe.revjul(peak_jd)
                dt_loc = (datetime(y, m, d, 0, 0, 0, tzinfo=timezone.utc) + timedelta(hours=h)).astimezone(tz)
                ay = swe.get_ayanamsa_ut(peak_jd)
                sun_s = norm360(swe.calc_ut(peak_jd, swe.SUN, swe.FLG_MOSEPH)[0][0] - ay)
                events.append({
                    "kind": "SOLAR",
                    "sanskrit": "Surya Grahan",
                    "type": _sol_eclipse_label(rflag),
                    "date": dt_loc.date().isoformat(),
                    "local_peak": dt_loc.strftime("%I:%M %p"),
                    "sign": SIGNS[int(sun_s // 30.0)]["name"],
                    "nakshatra": NAKSHATRAS[int(sun_s // NAK_SPAN)]["name"],
                })
            cur = peak_jd + 20.0

        # Lunar eclipses
        cur = jd_start - 1.0
        for _ in range(6):
            rflag, tret = swe.lun_eclipse_when(cur, swe.FLG_MOSEPH, 0, 0)
            peak_jd = tret[0]
            if peak_jd >= jd_end:
                break
            if peak_jd >= jd_start:
                y, m, d, h = swe.revjul(peak_jd)
                dt_loc = (datetime(y, m, d, 0, 0, 0, tzinfo=timezone.utc) + timedelta(hours=h)).astimezone(tz)
                ay = swe.get_ayanamsa_ut(peak_jd)
                moon_s = norm360(swe.calc_ut(peak_jd, swe.MOON, swe.FLG_MOSEPH)[0][0] - ay)
                events.append({
                    "kind": "LUNAR",
                    "sanskrit": "Chandra Grahan",
                    "type": _lun_eclipse_label(rflag),
                    "date": dt_loc.date().isoformat(),
                    "local_peak": dt_loc.strftime("%I:%M %p"),
                    "sign": SIGNS[int(moon_s // 30.0)]["name"],
                    "nakshatra": NAKSHATRAS[int(moon_s // NAK_SPAN)]["name"],
                })
            cur = peak_jd + 20.0

    events.sort(key=lambda e: e["date"])
    return {
        "year": year,
        "timezone": iana_tz,
        "count": len(events),
        "eclipses": events,
        "note": "Peak times are global astronomical maximum converted to your selected timezone; local visual visibility depends on horizon and weather.",
    }


def compute_daily_rashifal(target_date_str: str | None = None, iana_tz: str = "Asia/Kolkata") -> dict:
    """Compute honest Gochara-based Daily Rashifal for all 12 Moon Signs from today's exact transits."""
    tz = ZoneInfo(iana_tz)
    d = date.fromisoformat(target_date_str) if target_date_str else datetime.now(tz).date()
    local_noon = datetime(d.year, d.month, d.day, 12, 0, 0, tzinfo=tz).astimezone(timezone.utc)
    jd = swe.julday(local_noon.year, local_noon.month, local_noon.day, local_noon.hour + local_noon.minute / 60.0)

    bodies = [
        ("Sun", swe.SUN), ("Moon", swe.MOON), ("Mars", swe.MARS),
        ("Mercury", swe.MERCURY), ("Jupiter", swe.JUPITER),
        ("Venus", swe.VENUS), ("Saturn", swe.SATURN), ("Rahu", swe.TRUE_NODE),
    ]
    with _LOCK:
        swe.set_sid_mode(swe.SIDM_LAHIRI, 0.0, 0.0)
        ay = swe.get_ayanamsa_ut(jd)
        sign_map = {}
        for name, body in bodies:
            sl = norm360(swe.calc_ut(jd, body, swe.FLG_MOSEPH)[0][0] - ay)
            sign_map[name] = int(sl // 30.0)
        sign_map["Ketu"] = (sign_map["Rahu"] + 6) % 12

    rashis = []
    for r_idx in range(12):
        score = 54
        favorable = []
        watchful = []
        moon_h = (sign_map["Moon"] - r_idx) % 12 + 1
        for pl, ps in sign_map.items():
            h = (ps - r_idx) % 12 + 1
            wt = 11 if pl == "Moon" else 7 if pl in ("Jupiter", "Saturn") else 4
            if h in BENEFIC_FROM_MOON[pl]:
                score += wt
                if pl in ("Moon", "Jupiter", "Venus", "Mercury"):
                    favorable.append(f"{pl} in {h}th")
            else:
                score -= int(wt * 0.65)
                if pl in ("Moon", "Saturn", "Mars") and h in (1, 4, 8, 12):
                    watchful.append(f"{pl} in {h}th")

        score = max(28, min(92, score))
        verdict = "FAVORABLE" if score >= 68 else "BALANCED" if score >= 52 else "WATCHFUL" if score >= 40 else "CAUTIOUS"
        theme, focus, caution = MOON_HOUSE_THEME[moon_h]
        rashis.append({
            "sign_index": r_idx,
            "sign": SIGNS[r_idx]["name"],
            "sanskrit": SIGNS[r_idx]["sanskrit"],
            "score": score,
            "verdict": verdict,
            "moon_house": moon_h,
            "is_chandrashtama": moon_h == 8,
            "theme": theme,
            "focus": focus,
            "caution": caution,
            "favorable_transits": favorable[:3],
            "watchful_transits": watchful[:2],
            "lucky_color": RASHI_COLORS[r_idx],
            "lucky_number": RASHI_LUCKY_NUM[r_idx],
        })

    return {
        "date": d.isoformat(),
        "moon_sign_today": SIGNS[sign_map["Moon"]]["name"],
        "jupiter_sign_today": SIGNS[sign_map["Jupiter"]]["name"],
        "saturn_sign_today": SIGNS[sign_map["Saturn"]]["name"],
        "rashis": rashis,
        "note": "Computed live from Gochara (classical Vedic transit house rules from each Moon sign). Personalize via your full birth chart for Dasha + Lagna accuracy.",
    }
