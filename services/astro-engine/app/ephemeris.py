"""Verified Swiss Ephemeris (pyswisseph) calculation core for Sidereal Vedic Astrology."""

from __future__ import annotations

import math
from datetime import datetime, timedelta, timezone
from threading import Lock
from zoneinfo import ZoneInfo

import swisseph as swe

from .constants import (
    COMBUSTION_ORBS,
    DEBILITATION,
    EXALTATION,
    KARANA_MOVABLE,
    MOOLATRIKONA,
    NAKSHATRAS,
    NATURAL_FRIENDS,
    OWN_SIGNS,
    PANCHANG_YOGAS,
    PLANET_META,
    SIGNS,
    TITHI_NAMES,
    VARA_NAMES,
    VIMSHOTTARI_ORDER,
    VIMSHOTTARI_YEARS,
)
from .places import resolve_local_to_utc

_SWE_LOCK = Lock()

AYANAMSA_MAP = {
    "LAHIRI": swe.SIDM_LAHIRI,
    "TRUE_CITRA": swe.SIDM_TRUE_CITRA,
    "KP": swe.SIDM_KRISHNAMURTI,
    "KP_NEW": swe.SIDM_KRISHNAMURTI_VP291,
    "RAMAN": swe.SIDM_RAMAN,
    "YUKTESWAR": swe.SIDM_YUKTESHWAR,
    "FAGAN_BRADLEY": swe.SIDM_FAGAN_BRADLEY,
    "SURYA_SIDDHANTA": swe.SIDM_SURYASIDDHANTA,
    "PUSHYA_PAKSHA": swe.SIDM_TRUE_PUSHYA,
}

BODY_MAP = {
    "Sun": swe.SUN,
    "Moon": swe.MOON,
    "Mars": swe.MARS,
    "Mercury": swe.MERCURY,
    "Jupiter": swe.JUPITER,
    "Venus": swe.VENUS,
    "Saturn": swe.SATURN,
}

HOUSE_CODE_MAP = {
    "PLACIDUS": b"P",
    "PORPHYRY": b"O",
    "EQUAL": b"E",
    "WHOLE_SIGN": b"W",
}

SOLAR_YEAR_DAYS = 365.2425
NAK_SPAN = 360.0 / 27.0  # 13°20' = 13.333333...°


def norm360(angle: float) -> float:
    val = angle % 360.0
    return val if val >= 0 else val + 360.0


def angular_diff(a: float, b: float) -> float:
    """Shortest unsigned arc distance between two longitudes (0..180)."""
    d = abs(norm360(a) - norm360(b))
    return d if d <= 180.0 else 360.0 - d


def deg_to_dms(deg: float) -> str:
    d = int(deg)
    rem = (deg - d) * 60.0
    m = int(rem)
    s = int(round((rem - m) * 60.0))
    if s == 60:
        s = 0
        m += 1
    if m == 60:
        m = 0
        d += 1
    return f"{d:02d}°{m:02d}'{s:02d}\""


def dt_to_jd(dt_utc: datetime) -> float:
    hour = dt_utc.hour + dt_utc.minute / 60.0 + dt_utc.second / 3600.0 + dt_utc.microsecond / 3_600_000_000.0
    return swe.julday(dt_utc.year, dt_utc.month, dt_utc.day, hour, swe.GREG_CAL)


def get_kp_lords(sidereal_lon: float) -> dict:
    """Compute Star Lord (Nakshatra), Sub Lord, and Sub-Sub Lord via Vimshottari proportion."""
    lon = norm360(sidereal_lon)
    nak_idx = int(lon // NAK_SPAN)
    nak_pos = lon - nak_idx * NAK_SPAN  # 0..13.3333
    nak = NAKSHATRAS[nak_idx]
    star_lord = nak["lord"]

    # Sub-lord sequence starts from star_lord
    order_names = [p for p, _ in VIMSHOTTARI_ORDER]
    start_i = order_names.index(star_lord)

    sub_lord = star_lord
    sub_start = 0.0
    sub_span = NAK_SPAN
    cursor = 0.0
    for k in range(9):
        lord_name = order_names[(start_i + k) % 9]
        span = NAK_SPAN * (VIMSHOTTARI_YEARS[lord_name] / 120.0)
        if nak_pos < cursor + span + 1e-12 or k == 8:
            sub_lord = lord_name
            sub_start = cursor
            sub_span = span
            break
        cursor += span

    # Sub-sub lord starts from sub_lord
    sub_pos = max(0.0, nak_pos - sub_start)
    sub_i = order_names.index(sub_lord)
    sub_sub_lord = sub_lord
    ss_cursor = 0.0
    for k in range(9):
        lord_name = order_names[(sub_i + k) % 9]
        span = sub_span * (VIMSHOTTARI_YEARS[lord_name] / 120.0)
        if sub_pos < ss_cursor + span + 1e-12 or k == 8:
            sub_sub_lord = lord_name
            break
        ss_cursor += span

    pada = int(nak_pos // (NAK_SPAN / 4.0)) + 1
    pada = min(max(pada, 1), 4)

    return {
        "nakshatra_index": nak_idx,
        "nakshatra": nak["name"],
        "pada": pada,
        "star_lord": star_lord,
        "sub_lord": sub_lord,
        "sub_sub_lord": sub_sub_lord,
        "nakshatra_progress": nak_pos / NAK_SPAN,
    }


def compute_varga_sign(sidereal_lon: float, division: int) -> int:
    """Classical Parashari divisional chart sign index (0=Aries .. 11=Pisces)."""
    lon = norm360(sidereal_lon)
    sign = int(lon // 30.0)
    deg = lon - sign * 30.0
    is_odd = (sign % 2 == 0)  # Aries(0), Gemini(2)... are odd signs in Jyotish

    if division == 1:
        return sign
    if division == 2:  # Hora
        if is_odd:
            return 4 if deg < 15.0 else 3  # Leo / Cancer
        return 3 if deg < 15.0 else 4
    if division == 3:  # Drekkana
        part = int(deg // 10.0)
        return (sign + part * 4) % 12
    if division == 4:  # Chaturthamsa
        part = int(deg // 7.5)
        return (sign + part * 3) % 12
    if division == 7:  # Saptamsa
        part = int(deg // (30.0 / 7.0))
        start = sign if is_odd else (sign + 6) % 12
        return (start + part) % 12
    if division == 9:  # Navamsa
        part = int(deg // (30.0 / 9.0))
        mod = sign % 4
        start = {0: 0, 1: 9, 2: 6, 3: 3}[mod]  # Fire->Ar, Earth->Cp, Air->Li, Water->Cn
        return (start + part) % 12
    if division == 10:  # Dasamsa
        part = int(deg // 3.0)
        start = sign if is_odd else (sign + 8) % 12
        return (start + part) % 12
    if division == 12:  # Dwadasamsa
        part = int(deg // 2.5)
        return (sign + part) % 12
    if division == 16:  # Shodasamsa
        part = int(deg // (30.0 / 16.0))
        modality = sign % 3  # 0=Movable, 1=Fixed, 2=Dual
        start = {0: 0, 1: 4, 2: 8}[modality]
        return (start + part) % 12
    if division == 20:  # Vimsamsa
        part = int(deg // 1.5)
        modality = sign % 3
        start = {0: 0, 1: 8, 2: 4}[modality]
        return (start + part) % 12
    if division == 24:  # Chaturvimsamsa
        part = int(deg // 1.25)
        start = 4 if is_odd else 3
        return (start + part) % 12
    if division == 30:  # Trimsamsa (classical unequal segments)
        if is_odd:
            if deg < 5:
                return 0  # Ar
            if deg < 10:
                return 10  # Aq
            if deg < 18:
                return 8  # Sg
            if deg < 25:
                return 2  # Ge
            return 6  # Li
        else:
            if deg < 5:
                return 1  # Ta
            if deg < 12:
                return 5  # Vi
            if deg < 20:
                return 11  # Pi
            if deg < 25:
                return 9  # Cp
            return 7  # Sc
    if division == 60:  # Shashtiamsa
        part = int(deg // 0.5)
        return (sign + part) % 12
    return sign


def compute_vargas_for_lon(lon: float) -> dict[str, int]:
    return {f"D{d}": compute_varga_sign(lon, d) for d in (1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 30, 60)}


def _compound_relationship(planet: str, sign_lord: str, p_sign: int, lord_sign: int) -> str:
    """Compute Panchadha Maitri (5-fold compound friendship)."""
    if planet == sign_lord:
        return "Own"
    nat_info = NATURAL_FRIENDS[planet]
    if sign_lord in nat_info["friends"]:
        nat = 1
    elif sign_lord in nat_info["enemies"]:
        nat = -1
    else:
        nat = 0

    dist = (lord_sign - p_sign) % 12 + 1  # 1..12
    temp = 1 if dist in (2, 3, 4, 10, 11, 12) else -1

    total = nat + temp
    if total == 2:
        return "Great Friend"
    if total == 1:
        return "Friend"
    if total == 0:
        return "Neutral"
    if total == -1:
        return "Enemy"
    return "Great Enemy"


def evaluate_dignity(planet: str, sign: int, deg_in_sign: float, all_signs: dict[str, int]) -> dict:
    """Evaluate classical planetary dignity including exaltation, debilitation, Moolatrikona, own, and Panchadha Maitri."""
    exalt_sign, _ = EXALTATION[planet]
    debil_sign, _ = DEBILITATION[planet]
    if sign == exalt_sign:
        return {"label": "Exalted", "score": 1.0, "tier": "HIGH"}
    if sign == debil_sign:
        return {"label": "Debilitated", "score": 0.15, "tier": "LOW"}

    if planet in MOOLATRIKONA:
        mt_sign, mt_lo, mt_hi = MOOLATRIKONA[planet]
        if sign == mt_sign and mt_lo <= deg_in_sign <= mt_hi:
            return {"label": "Moolatrikona", "score": 0.9, "tier": "HIGH"}

    if sign in OWN_SIGNS.get(planet, []):
        return {"label": "Own Sign", "score": 0.85, "tier": "HIGH"}

    sign_lord = SIGNS[sign]["lord"]
    lord_sign = all_signs.get(sign_lord, sign)
    rel = _compound_relationship(planet, sign_lord, sign, lord_sign)
    score_map = {
        "Great Friend": (0.75, "HIGH"),
        "Friend": (0.65, "GOOD"),
        "Neutral": (0.50, "NEUTRAL"),
        "Enemy": (0.35, "LOW"),
        "Great Enemy": (0.25, "LOW"),
    }
    score, tier = score_map.get(rel, (0.50, "NEUTRAL"))
    return {"label": rel, "score": score, "tier": tier}


def _find_house_for_lon(lon: float, cusps: list[float], house_system: str, asc_sign: int) -> int:
    """Return 1-indexed house number for a sidereal longitude."""
    if house_system == "WHOLE_SIGN":
        p_sign = int(norm360(lon) // 30.0)
        return (p_sign - asc_sign) % 12 + 1

    ln = norm360(lon)
    for i in range(12):
        c_start = norm360(cusps[i])
        c_end = norm360(cusps[(i + 1) % 12])
        if c_start <= c_end:
            if c_start <= ln < c_end:
                return i + 1
        else:  # Wrap around 360 -> 0
            if ln >= c_start or ln < c_end:
                return i + 1
    return 1


def compute_sunrise_sunset(dt_utc: datetime, lat: float, lon: float, iana_tz: str) -> dict:
    """Compute local sunrise and sunset for the civil date using Swiss Ephemeris."""
    tz = ZoneInfo(iana_tz)
    local_dt = dt_utc.astimezone(tz)
    local_midnight = datetime(local_dt.year, local_dt.month, local_dt.day, 0, 0, 0, tzinfo=tz)
    jd_start = dt_to_jd(local_midnight.astimezone(timezone.utc))

    geopos = (lon, lat, 0.0)
    sunrise_utc = None
    sunset_utc = None

    with _SWE_LOCK:
        try:
            res_rise, tret_rise = swe.rise_trans(
                jd_start, swe.SUN, swe.CALC_RISE | swe.BIT_DISC_CENTER, geopos, 0.0, 0.0, swe.FLG_MOSEPH
            )
            if res_rise == 0:
                sunrise_utc = _jd_to_utc(tret_rise[0])
        except Exception:
            sunrise_utc = None

        try:
            res_set, tret_set = swe.rise_trans(
                jd_start, swe.SUN, swe.CALC_SET | swe.BIT_DISC_CENTER, geopos, 0.0, 0.0, swe.FLG_MOSEPH
            )
            if res_set == 0:
                sunset_utc = _jd_to_utc(tret_set[0])
        except Exception:
            sunset_utc = None

    return {
        "sunrise_local": sunrise_utc.astimezone(tz).strftime("%H:%M") if sunrise_utc else None,
        "sunset_local": sunset_utc.astimezone(tz).strftime("%H:%M") if sunset_utc else None,
        "sunrise_utc": sunrise_utc,
        "sunset_utc": sunset_utc,
    }


def _jd_to_utc(jd: float) -> datetime:
    y, m, d, hour = swe.revjul(jd, swe.GREG_CAL)
    h = int(hour)
    rem_m = (hour - h) * 60.0
    minute = int(rem_m)
    sec = int(round((rem_m - minute) * 60.0))
    if sec == 60:
        sec = 0
        minute += 1
    if minute == 60:
        minute = 0
        h += 1
    base = datetime(y, m, d, 0, 0, 0, tzinfo=timezone.utc)
    return base + timedelta(hours=h, minutes=minute, seconds=sec)


def compute_panchang(dt_utc: datetime, sun_lon: float, moon_lon: float, lat: float, lon: float, iana_tz: str) -> dict:
    """Compute classical sunrise-aware Panchang (Tithi, Vara, Nakshatra, Yoga, Karana)."""
    tz = ZoneInfo(iana_tz)
    local_dt = dt_utc.astimezone(tz)
    sun_times = compute_sunrise_sunset(dt_utc, lat, lon, iana_tz)

    # Vedic Vara changes at local sunrise, NOT midnight!
    vedic_date = local_dt.date()
    if sun_times["sunrise_utc"] and dt_utc < sun_times["sunrise_utc"]:
        vedic_date = (local_dt - timedelta(days=1)).date()
    vara_info = VARA_NAMES[vedic_date.weekday()]

    diff = norm360(moon_lon - sun_lon)
    tithi_idx = int(diff // 12.0)
    paksha = "Shukla" if tithi_idx < 15 else "Krishna"
    tithi_name = TITHI_NAMES[tithi_idx]

    nak_info = get_kp_lords(moon_lon)

    yoga_sum = norm360(sun_lon + moon_lon)
    yoga_idx = int(yoga_sum // NAK_SPAN)
    yoga_name = PANCHANG_YOGAS[yoga_idx]

    half_tithi = int(diff // 6.0)
    if half_tithi == 0:
        karana = "Kimstughna"
    elif half_tithi == 57:
        karana = "Shakuni"
    elif half_tithi == 58:
        karana = "Chatushpada"
    elif half_tithi == 59:
        karana = "Naga"
    else:
        karana = KARANA_MOVABLE[(half_tithi - 1) % 7]

    return {
        "vedic_date": vedic_date.isoformat(),
        "tithi": f"{paksha} {tithi_name}",
        "tithi_number": (tithi_idx % 15) + 1,
        "paksha": paksha,
        "vara": vara_info["name"],
        "vara_sanskrit": vara_info["sanskrit"],
        "vara_lord": vara_info["lord"],
        "nakshatra": nak_info["nakshatra"],
        "nakshatra_pada": nak_info["pada"],
        "nakshatra_lord": nak_info["star_lord"],
        "yoga": yoga_name,
        "karana": karana,
        "sunrise_local": sun_times["sunrise_local"],
        "sunset_local": sun_times["sunset_local"],
    }


def compute_vimshottari_dasha(birth_utc: datetime, moon_lon: float, as_of_utc: datetime) -> dict:
    """
    Compute full 120-year Vimshottari Mahadasha tree + nested Antardasha & Pratyantardasha
    around `as_of_utc`.
    """
    nak_info = get_kp_lords(moon_lon)
    start_lord = nak_info["star_lord"]
    progress = nak_info["nakshatra_progress"]  # fraction elapsed
    remaining_fraction = 1.0 - progress

    order_names = [p for p, _ in VIMSHOTTARI_ORDER]
    start_idx = order_names.index(start_lord)

    mahadashas = []
    # Balance of first dasha
    first_years = VIMSHOTTARI_YEARS[start_lord]
    virtual_start = birth_utc - timedelta(days=first_years * progress * SOLAR_YEAR_DAYS)

    cursor = virtual_start
    for cycle in range(10):  # covers 120+ years cleanly
        lord = order_names[(start_idx + cycle) % 9]
        dur_years = VIMSHOTTARI_YEARS[lord]
        end_dt = cursor + timedelta(days=dur_years * SOLAR_YEAR_DAYS)
        eff_start = birth_utc if cycle == 0 else cursor

        antardashas = []
        ad_cursor = cursor
        lord_idx = order_names.index(lord)
        for j in range(9):
            ad_lord = order_names[(lord_idx + j) % 9]
            ad_days = (dur_years * VIMSHOTTARI_YEARS[ad_lord] / 120.0) * SOLAR_YEAR_DAYS
            ad_end = ad_cursor + timedelta(days=ad_days)
            if ad_end > birth_utc:
                ad_eff_start = birth_utc if ad_cursor < birth_utc else ad_cursor
                pratyantars = []
                pd_cursor = ad_cursor
                ad_idx = order_names.index(ad_lord)
                for k in range(9):
                    pd_lord = order_names[(ad_idx + k) % 9]
                    pd_days = (ad_days * VIMSHOTTARI_YEARS[pd_lord]) / 120.0
                    pd_end = pd_cursor + timedelta(days=pd_days)
                    if pd_end > birth_utc:
                        pd_eff_start = birth_utc if pd_cursor < birth_utc else pd_cursor
                        pratyantars.append({
                            "lord": pd_lord,
                            "start": pd_eff_start.date().isoformat(),
                            "end": pd_end.date().isoformat(),
                            "start_iso": pd_eff_start.isoformat(),
                            "end_iso": pd_end.isoformat(),
                            "is_active": pd_eff_start <= as_of_utc < pd_end,
                        })
                    pd_cursor = pd_end

                antardashas.append({
                    "lord": ad_lord,
                    "start": ad_eff_start.date().isoformat(),
                    "end": ad_end.date().isoformat(),
                    "start_iso": ad_eff_start.isoformat(),
                    "end_iso": ad_end.isoformat(),
                    "is_active": ad_eff_start <= as_of_utc < ad_end,
                    "pratyantardashas": pratyantars,
                })
            ad_cursor = ad_end

        mahadashas.append({
            "lord": lord,
            "years": dur_years,
            "start": eff_start.date().isoformat(),
            "end": end_dt.date().isoformat(),
            "start_iso": eff_start.isoformat(),
            "end_iso": end_dt.isoformat(),
            "is_active": eff_start <= as_of_utc < end_dt,
            "antardashas": antardashas,
        })
        cursor = end_dt
        if (end_dt - birth_utc).days > 110 * SOLAR_YEAR_DAYS:
            break

    active_md = next((m for m in mahadashas if m["is_active"]), mahadashas[0])
    active_ad = next((a for a in active_md["antardashas"] if a["is_active"]), active_md["antardashas"][0])
    active_pd = next((p for p in active_ad["pratyantardashas"] if p["is_active"]), active_ad["pratyantardashas"][0])

    # Compact balance text
    rem_years_float = first_years * remaining_fraction
    rem_y = int(rem_years_float)
    rem_m_float = (rem_years_float - rem_y) * 12.0
    rem_m = int(rem_m_float)
    rem_d = int(round((rem_m_float - rem_m) * 30.0))

    return {
        "birth_balance": {
            "lord": start_lord,
            "nakshatra": nak_info["nakshatra"],
            "remaining_years": round(rem_years_float, 4),
            "label": f"{start_lord}: {rem_y}y {rem_m}m {rem_d}d remaining",
        },
        "active": {
            "mahadasha": {"lord": active_md["lord"], "start": active_md["start"], "end": active_md["end"]},
            "antardasha": {"lord": active_ad["lord"], "start": active_ad["start"], "end": active_ad["end"]},
            "pratyantardasha": {"lord": active_pd["lord"], "start": active_pd["start"], "end": active_pd["end"]},
        },
        "mahadashas": mahadashas,
    }


def compute_sidereal_positions(
    dt_utc: datetime,
    lat: float,
    lon: float,
    ayanamsa_key: str = "LAHIRI",
    node_type: str = "TRUE_NODE",
    house_system: str = "WHOLE_SIGN",
) -> dict:
    """Thread-safe Swiss Ephemeris computation returning sidereal longitudes, houses, and vargas."""
    jd_ut = dt_to_jd(dt_utc)
    sidm = AYANAMSA_MAP.get(ayanamsa_key.upper(), swe.SIDM_LAHIRI)
    node_body = swe.TRUE_NODE if node_type.upper() == "TRUE_NODE" else swe.MEAN_NODE

    effective_house_system = house_system.upper()
    if effective_house_system not in HOUSE_CODE_MAP:
        effective_house_system = "WHOLE_SIGN"
    if abs(lat) > 65.5 and effective_house_system == "PLACIDUS":
        effective_house_system = "WHOLE_SIGN"

    flags = swe.FLG_MOSEPH | swe.FLG_SPEED

    with _SWE_LOCK:
        swe.set_sid_mode(sidm, 0.0, 0.0)
        ayanamsa_deg = swe.get_ayanamsa_ut(jd_ut)

        raw_planets: dict[str, tuple[float, float]] = {}
        for name, body in BODY_MAP.items():
            vals, _ = swe.calc_ut(jd_ut, body, flags)
            sid_lon = norm360(vals[0] - ayanamsa_deg)
            raw_planets[name] = (sid_lon, vals[3])

        rahu_vals, _ = swe.calc_ut(jd_ut, node_body, flags)
        rahu_lon = norm360(rahu_vals[0] - ayanamsa_deg)
        rahu_speed = rahu_vals[3]
        ketu_lon = norm360(rahu_lon + 180.0)
        raw_planets["Rahu"] = (rahu_lon, rahu_speed)
        raw_planets["Ketu"] = (ketu_lon, rahu_speed)

        hsys_bytes = HOUSE_CODE_MAP[effective_house_system]
        cusps_trop, ascmc_trop = swe.houses(jd_ut, lat, lon, hsys_bytes)
        asc_lon = norm360(ascmc_trop[0] - ayanamsa_deg)
        mc_lon = norm360(ascmc_trop[1] - ayanamsa_deg)
        cusps_sid = [norm360(c - ayanamsa_deg) for c in cusps_trop]

        # Also always calculate Placidus cusps for KP analyzer (if latitude permits)
        if abs(lat) <= 65.5:
            p_cusps_trop, _ = swe.houses(jd_ut, lat, lon, b"P")
            placidus_cusps = [norm360(c - ayanamsa_deg) for c in p_cusps_trop]
        else:
            placidus_cusps = cusps_sid

    asc_sign = int(asc_lon // 30.0)
    asc_deg = asc_lon - asc_sign * 30.0
    all_signs = {name: int(pos[0] // 30.0) for name, pos in raw_planets.items()}
    sun_lon = raw_planets["Sun"][0]

    # Build rich planet dictionary
    planets = []
    for name in ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Rahu", "Ketu"]:
        plon, speed = raw_planets[name]
        sign_idx = int(plon // 30.0)
        deg_in_sign = plon - sign_idx * 30.0
        is_retro = (name in ("Rahu", "Ketu")) or (speed < 0 and name not in ("Sun", "Moon"))

        is_combust = False
        combust_orb = None
        if name in COMBUSTION_ORBS:
            orb_dir, orb_ret = COMBUSTION_ORBS[name]
            combust_orb = orb_ret if is_retro else orb_dir
            is_combust = angular_diff(plon, sun_lon) <= combust_orb

        kp = get_kp_lords(plon)
        dignity = evaluate_dignity(name, sign_idx, deg_in_sign, all_signs)
        house_whole = (sign_idx - asc_sign) % 12 + 1
        house_num = _find_house_for_lon(plon, cusps_sid, effective_house_system, asc_sign)
        vargas = compute_vargas_for_lon(plon)

        # Functional relationship with Lagna
        meta = PLANET_META[name]
        planets.append({
            "name": name,
            "sanskrit": meta["sanskrit"],
            "abbr": meta["abbr"],
            "color": meta["color"],
            "natural_nature": meta["natural"],
            "longitude": round(plon, 6),
            "sign_index": sign_idx,
            "sign": SIGNS[sign_idx]["name"],
            "sign_sanskrit": SIGNS[sign_idx]["sanskrit"],
            "sign_lord": SIGNS[sign_idx]["lord"],
            "degree_in_sign": round(deg_in_sign, 4),
            "dms": deg_to_dms(deg_in_sign),
            "house": house_num,
            "house_whole_sign": house_whole,
            "speed": round(speed, 5),
            "is_retrograde": is_retro,
            "is_combust": is_combust,
            "nakshatra_index": kp["nakshatra_index"],
            "nakshatra": kp["nakshatra"],
            "pada": kp["pada"],
            "star_lord": kp["star_lord"],
            "sub_lord": kp["sub_lord"],
            "sub_sub_lord": kp["sub_sub_lord"],
            "dignity": dignity["label"],
            "dignity_score": dignity["score"],
            "dignity_tier": dignity["tier"],
            "vargas": vargas,
        })

    asc_kp = get_kp_lords(asc_lon)
    asc_vargas = compute_vargas_for_lon(asc_lon)

    # House lordship mapping (Whole Sign standard for Parashari)
    houses = []
    for h in range(1, 13):
        s_idx = (asc_sign + h - 1) % 12
        occupants = [p["name"] for p in planets if p["house_whole_sign"] == h]
        houses.append({
            "house": h,
            "sign_index": s_idx,
            "sign": SIGNS[s_idx]["name"],
            "sign_sanskrit": SIGNS[s_idx]["sanskrit"],
            "lord": SIGNS[s_idx]["lord"],
            "cusp_lon": round(cusps_sid[h - 1], 4) if effective_house_system != "WHOLE_SIGN" else round(s_idx * 30.0, 4),
            "occupants": occupants,
        })

    return {
        "jd_ut": round(jd_ut, 6),
        "ayanamsa_key": ayanamsa_key.upper(),
        "ayanamsa_deg": round(ayanamsa_deg, 6),
        "ayanamsa_dms": deg_to_dms(ayanamsa_deg),
        "node_type": node_type.upper(),
        "house_system": effective_house_system,
        "ascendant": {
            "longitude": round(asc_lon, 6),
            "sign_index": asc_sign,
            "sign": SIGNS[asc_sign]["name"],
            "sign_sanskrit": SIGNS[asc_sign]["sanskrit"],
            "sign_lord": SIGNS[asc_sign]["lord"],
            "degree_in_sign": round(asc_deg, 4),
            "dms": deg_to_dms(asc_deg),
            "nakshatra": asc_kp["nakshatra"],
            "pada": asc_kp["pada"],
            "star_lord": asc_kp["star_lord"],
            "sub_lord": asc_kp["sub_lord"],
            "vargas": asc_vargas,
        },
        "mc_longitude": round(mc_lon, 6),
        "placidus_cusps": [round(c, 6) for c in placidus_cusps],
        "planets": planets,
        "houses": houses,
    }


def compute_full_ephemeris(
    birth_date: str,
    birth_time: str,
    lat: float,
    lon: float,
    iana_tz: str,
    ayanamsa: str = "LAHIRI",
    node_type: str = "TRUE_NODE",
    house_system: str = "WHOLE_SIGN",
    as_of_date: str | None = None,
) -> dict:
    """High-level entry point computing natal chart, panchang, Vimshottari dasha, and current transits."""
    time_info = resolve_local_to_utc(birth_date, birth_time, iana_tz)
    birth_utc = time_info["utc_dt"]

    if as_of_date:
        # Use noon local time on `as_of_date` for representative daily transit positions
        as_of_info = resolve_local_to_utc(as_of_date, "12:00:00", iana_tz)
        as_of_utc = as_of_info["utc_dt"]
        as_of_str = as_of_date
    else:
        as_of_utc = datetime.now(timezone.utc)
        as_of_str = as_of_utc.astimezone(ZoneInfo(iana_tz)).date().isoformat()

    natal = compute_sidereal_positions(birth_utc, lat, lon, ayanamsa, node_type, house_system)
    transit = compute_sidereal_positions(as_of_utc, lat, lon, ayanamsa, node_type, "WHOLE_SIGN")

    p_map = {p["name"]: p for p in natal["planets"]}
    t_map = {p["name"]: p for p in transit["planets"]}

    natal_panchang = compute_panchang(birth_utc, p_map["Sun"]["longitude"], p_map["Moon"]["longitude"], lat, lon, iana_tz)
    current_panchang = compute_panchang(as_of_utc, t_map["Sun"]["longitude"], t_map["Moon"]["longitude"], lat, lon, iana_tz)
    dashas = compute_vimshottari_dasha(birth_utc, p_map["Moon"]["longitude"], as_of_utc)

    return {
        "input": {
            "birth_date": birth_date,
            "birth_time": birth_time,
            "latitude": lat,
            "longitude": lon,
            "iana_timezone": iana_tz,
            "utc_offset_label": time_info["utc_offset_label"],
            "utc_offset_minutes": time_info["utc_offset_minutes"],
            "is_dst": time_info["is_dst"],
            "birth_utc": time_info["utc_iso"],
            "as_of_date": as_of_str,
            "as_of_utc": as_of_utc.isoformat(),
        },
        "natal": natal,
        "transit": transit,
        "natal_panchang": natal_panchang,
        "current_panchang": current_panchang,
        "dashas": dashas,
    }
