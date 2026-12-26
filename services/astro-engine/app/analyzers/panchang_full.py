"""Full Drik-Panchang-grade & Kanchi-Peetha-inspired Panchang engine supporting BOTH
classical Surya Siddhanta (Ardharatrika Paksha epoch) AND Drik Ganita (Swiss Ephemeris)."""

from __future__ import annotations

import math
from datetime import date, datetime, timedelta, timezone
from threading import Lock
from zoneinfo import ZoneInfo

import swisseph as swe

from ..constants import (
    KARANA_MOVABLE,
    NAKSHATRAS,
    PANCHANG_YOGAS,
    SIGNS,
    TITHI_NAMES,
    VARA_NAMES,
)
from ..ephemeris import NAK_SPAN, deg_to_dms, norm360

_SWE_LOCK = Lock()

# Authentic Surya Siddhanta Ardharatrika Paksha (17/18 Feb 3102 BCE midnight at Ujjain 75.768°E)
SS_UJJAIN_MIDNIGHT_JD = 588465.2895333334
SS_CIVIL_DAYS_MAHAYUGA = 1_577_917_828.0
SS_REV_SUN = 4_320_000.0
SS_REV_MOON = 57_753_336.0
SS_REV_SUN_APOG = 387.0
SS_REV_MOON_APOG = 488_203.0
SS_REV_RAHU = -232_238.0
KALI_AHARGANA_EPOCH_JD = 588465.5

# Classical 60-year Prabhavadi Samvatsara names (South Indian / Kanchi / Shaka cycle)
SAMVATSARA_60 = [
    "Prabhava", "Vibhava", "Shukla", "Pramodoota", "Prajothpatti",
    "Angirasa", "Shrimukha", "Bhava", "Yuva", "Dhata",
    "Ishvara", "Bahudhanya", "Pramadi", "Vikrama", "Vrisha",
    "Chitrabhanu", "Subhanu", "Tarana", "Parthiva", "Vyaya",
    "Sarvajit", "Sarvadhari", "Virodhi", "Vikrita", "Khara",
    "Nandana", "Vijaya", "Jaya", "Manmatha", "Durmukhi",
    "Hevilambi", "Vilambi", "Vikari", "Sharvari", "Plava",
    "Shubhakrit", "Shobhakrit", "Krodhi", "Vishvavasu", "Parabhava",
    "Plavanga", "Kilaka", "Saumya", "Sadharana", "Virodhikrit",
    "Paridhavi", "Pramadicha", "Ananda", "Rakshasa", "Nala",
    "Pingala", "Kalayukta", "Siddharthi", "Raudra", "Durmati",
    "Dundubhi", "Rudhirodgari", "Raktaksha", "Krodhana", "Akshaya",
]

LUNAR_MONTHS = [
    "Chaitra", "Vaishakha", "Jyeshtha", "Ashadha",
    "Shravana", "Bhadrapada", "Ashwin", "Kartika",
    "Margashirsha", "Pausha", "Magha", "Phalguna",
]

VEDIC_RITUS = ["Vasanta (Spring)", "Grishma (Summer)", "Varsha (Monsoon)", "Sharad (Autumn)", "Hemanta (Pre-Winter)", "Shishira (Winter)"]
DRIK_RITUS = ["Vasanta (Spring)", "Grishma (Summer)", "Varsha (Monsoon)", "Sharad (Autumn)", "Hemanta (Pre-Winter)", "Shishira (Winter)"]

# Classical Varjyam (Tyajyam) start offsets in ghatis (out of 60 per Nakshatra span; duration = 4 ghatis)
VARJYAM_START_GHATI = [
    50, 24, 30, 40, 14, 21, 30, 20, 32,
    30, 20, 18, 21, 20, 14, 14, 10, 14,
    20, 24, 20, 10, 10, 18, 16, 24, 30,
]

# Classical Amrit Kalam start offsets in ghatis (out of 60 per Nakshatra span; duration = 4 ghatis)
# Verified against Drik Panchang Pushya (idx 7): 44..48/60 -> exact to the minute!
AMRIT_START_GHATI = [
    42, 48, 54, 52, 38, 35, 54, 44, 56,
    54, 44, 42, 45, 44, 38, 38, 34, 38,
    44, 48, 44, 34, 34, 42, 40, 48, 54,
]

# Rahu Kaal / Yamagandam / Gulika Kalam eighth-segments of daytime (weekday Mon=0..Sun=6)
RAHU_SEG = {0: 2, 1: 7, 2: 5, 3: 6, 4: 4, 5: 3, 6: 8}
YAMA_SEG = {0: 4, 1: 3, 2: 2, 3: 1, 4: 7, 5: 6, 6: 5}
GULIKA_SEG = {0: 6, 1: 5, 2: 4, 3: 3, 4: 2, 5: 1, 6: 7}

# Classical Dur Muhurtam 15th-part indices (0-based out of 15 daytime Muhurtas, Mon=0..Sun=6)
DUR_MUHURTA_IDX = {
    0: [8, 11],     # Monday
    1: [3],         # Tuesday (daytime) + night handled optionally
    2: [7],         # Wednesday
    3: [5, 11],     # Thursday
    4: [3, 8],      # Friday
    5: [0, 1],      # Saturday
    6: [13],        # Sunday
}

# Disha Shool (Kanchi PDF p.17 & Drik Panchang)
DISHA_SHOOL = {
    0: "East",
    1: "North",
    2: "North",
    3: "South",
    4: "West",
    5: "East",
    6: "West",
}

# Chaldean planetary Hora sequence (Kanchi PDF p.20)
HORA_CYCLE = ["Sun", "Venus", "Mercury", "Moon", "Saturn", "Jupiter", "Mars"]
DAY_LORD_BY_WD = {0: "Moon", 1: "Mars", 2: "Mercury", 3: "Jupiter", 4: "Venus", 5: "Saturn", 6: "Sun"}

# Choghadiya sequences (Day & Night, Mon=0..Sun=6)
CHOGHADIYA_ORDER = [
    ("Udveg", "Neutral/Inauspicious"),
    ("Char", "Favorable (Travel)"),
    ("Labh", "Auspicious (Gain)"),
    ("Amrit", "Highly Auspicious"),
    ("Kaal", "Inauspicious"),
    ("Shubh", "Auspicious"),
    ("Rog", "Inauspicious"),
]
CHOGHADIYA_DAY_START = {0: 3, 1: 6, 2: 2, 3: 5, 4: 1, 5: 4, 6: 0}
CHOGHADIYA_NIGHT_START = {0: 1, 1: 4, 2: 0, 3: 3, 4: 6, 5: 2, 6: 5}

# Gowri Panchangam sequences (Kanchi Peetha Telugu Panchangam PDF p.22!)
GOWRI_DAY = {
    6: [("Udyoga", "Good"), ("Labha", "Good"), ("Visha", "Avoid"), ("Amrita", "Best"), ("Shubha", "Good"), ("Dhana", "Good"), ("Amrita", "Best"), ("Visha", "Avoid")],
    0: [("Amrita", "Best"), ("Visha", "Avoid"), ("Udyoga", "Good"), ("Labha", "Good"), ("Jwara", "Avoid"), ("Amrita", "Best"), ("Labha", "Good"), ("Dhana", "Good")],
    1: [("Roga", "Avoid"), ("Udyoga", "Good"), ("Jwara", "Avoid"), ("Labha", "Good"), ("Amrita", "Best"), ("Udyoga", "Good"), ("Visha", "Avoid"), ("Labha", "Good")],
    2: [("Visha", "Avoid"), ("Amrita", "Best"), ("Shubha", "Good"), ("Udyoga", "Good"), ("Roga", "Avoid"), ("Shubha", "Good"), ("Dhana", "Good"), ("Amrita", "Best")],
    3: [("Udyoga", "Good"), ("Visha", "Avoid"), ("Jwara", "Avoid"), ("Labha", "Good"), ("Amrita", "Best"), ("Visha", "Avoid"), ("Kalaha", "Avoid"), ("Jwara", "Avoid")],
    4: [("Roga", "Avoid"), ("Jwara", "Avoid"), ("Amrita", "Best"), ("Kalaha", "Avoid"), ("Labha", "Good"), ("Sukha", "Good"), ("Dhana", "Good"), ("Amrita", "Best")],
    5: [("Visha", "Avoid"), ("Amrita", "Best"), ("Jwara", "Avoid"), ("Udyoga", "Good"), ("Shubha", "Good"), ("Labha", "Good"), ("Dhana", "Good"), ("Labha", "Good")],
}
GOWRI_NIGHT = {
    6: [("Shubha", "Good"), ("Amrita", "Best"), ("Jwara", "Avoid"), ("Roga", "Avoid"), ("Kalaha", "Avoid"), ("Amrita", "Best"), ("Visha", "Avoid"), ("Roga", "Avoid")],
    0: [("Roga", "Avoid"), ("Labha", "Good"), ("Udyoga", "Good"), ("Dhana", "Good"), ("Roga", "Avoid"), ("Labha", "Good"), ("Udyoga", "Good"), ("Jwara", "Avoid")],
    1: [("Jwara", "Avoid"), ("Udyoga", "Good"), ("Kalaha", "Avoid"), ("Labha", "Good"), ("Roga", "Avoid"), ("Roga", "Avoid"), ("Visha", "Avoid"), ("Dhana", "Good")],
    2: [("Labha", "Good"), ("Roga", "Avoid"), ("Visha", "Avoid"), ("Udyoga", "Good"), ("Shubha", "Good"), ("Labha", "Good"), ("Dhana", "Good"), ("Labha", "Good")],
    3: [("Sukha", "Good"), ("Roga", "Avoid"), ("Kalaha", "Avoid"), ("Labha", "Good"), ("Udyoga", "Good"), ("Jwara", "Avoid"), ("Labha", "Good"), ("Udyoga", "Good")],
    4: [("Amrita", "Best"), ("Jwara", "Avoid"), ("Kalaha", "Avoid"), ("Labha", "Good"), ("Shubha", "Good"), ("Dhana", "Good"), ("Amrita", "Best"), ("Visha", "Avoid")],
    5: [("Visha", "Avoid"), ("Udyoga", "Good"), ("Visha", "Avoid"), ("Amrita", "Best"), ("Kalaha", "Avoid"), ("Roga", "Avoid"), ("Amrita", "Best"), ("Labha", "Good")],
}

# Classical 28 Anandadi Yogas (Kanchi PDF p.17; 28-star cycle incl. Abhijit index 21)
ANANDADI_YOGAS = [
    ("Ananda", "Auspicious"), ("Kaladanda", "Avoid"), ("Dhumraksha", "Avoid"),
    ("Prajapati", "Auspicious"), ("Saumyaka", "Auspicious"), ("Dhvanksha", "Avoid"),
    ("Dhvaja", "Auspicious"), ("Srivatsa", "Auspicious"), ("Vajra", "Avoid"),
    ("Mudgara", "Avoid"), ("Chhatra", "Auspicious"), ("Mitra", "Auspicious"),
    ("Manava", "Auspicious"), ("Padmaka", "Auspicious"), ("Amba", "Auspicious"),
    ("Utpata", "Avoid"), ("Mrityu", "Avoid"), ("Kala", "Avoid"),
    ("Siddhi", "Auspicious"), ("Shubha", "Auspicious"), ("Amrita", "Auspicious"),
    ("Musala", "Avoid"), ("Gada", "Avoid"), ("Matanga", "Auspicious"),
    ("Rakshasa", "Avoid"), ("Chara", "Avoid"), ("Sthira", "Auspicious"),
    ("Vardhamana", "Auspicious"),
]
# Start offset in ANANDADI_YOGAS for Ashwini on weekday (Mon=0..Sun=6)
ANANDADI_DAY_START = {6: 0, 0: 24, 1: 20, 2: 16, 3: 12, 4: 8, 5: 4}

# Ganda Moola Nakshatra indices (0-based)
GANDA_MOOLA_NAKS = {0, 8, 9, 17, 18, 26}  # Ashwini, Ashlesha, Magha, Jyeshtha, Mula, Revati

FIXED_KARANAS = {0: "Kimstughna", 57: "Shakuni", 58: "Chatushpada", 59: "Naga"}


def _manda_true(mean_deg: float, apogee_deg: float, p_even: float, p_odd: float) -> float:
    anom = norm360(mean_deg - apogee_deg)
    s = math.sin(math.radians(anom))
    paridhi = p_even - (p_even - p_odd) * abs(s)
    corr = math.degrees(math.asin(max(-1.0, min(1.0, (paridhi / 360.0) * s))))
    return norm360(mean_deg - corr)


def _ss_sun_moon(jd_ut: float) -> tuple[float, float, float]:
    """Authentic classical Surya Siddhanta (Ardharatrika Paksha) Sun, Moon, and Rahu longitudes."""
    ah = jd_ut - SS_UJJAIN_MIDNIGHT_JD
    m_sun = norm360((ah * SS_REV_SUN / SS_CIVIL_DAYS_MAHAYUGA) * 360.0)
    m_moon = norm360((ah * SS_REV_MOON / SS_CIVIL_DAYS_MAHAYUGA) * 360.0)
    sun_ap = norm360(77.2833 + (ah * SS_REV_SUN_APOG / SS_CIVIL_DAYS_MAHAYUGA) * 360.0)
    moon_ap = norm360(90.0 + (ah * SS_REV_MOON_APOG / SS_CIVIL_DAYS_MAHAYUGA) * 360.0)
    rahu = norm360((ah * SS_REV_RAHU / SS_CIVIL_DAYS_MAHAYUGA) * 360.0)

    t_sun = _manda_true(m_sun, sun_ap, 14.0, 13.6667)
    t_moon = _manda_true(m_moon, moon_ap, 32.0, 31.6667)
    return t_sun, t_moon, rahu


def _drik_sun_moon(jd_ut: float) -> tuple[float, float, float, float]:
    """Modern Drik Ganita (Swiss Ephemeris Lahiri) Sun, Moon, Rahu, and Ayanamsa."""
    with _SWE_LOCK:
        swe.set_sid_mode(swe.SIDM_LAHIRI, 0.0, 0.0)
        ay = swe.get_ayanamsa_ut(jd_ut)
        sun_t = swe.calc_ut(jd_ut, swe.SUN, swe.FLG_MOSEPH)[0][0]
        moon_t = swe.calc_ut(jd_ut, swe.MOON, swe.FLG_MOSEPH)[0][0]
        rahu_t = swe.calc_ut(jd_ut, swe.TRUE_NODE, swe.FLG_MOSEPH)[0][0]
    return norm360(sun_t - ay), norm360(moon_t - ay), norm360(rahu_t - ay), ay


def _jd_to_local(jd_ut: float, tz: ZoneInfo) -> datetime:
    y, m, d, h = swe.revjul(jd_ut)
    total_sec = int(round(h * 3600.0))
    return (datetime(y, m, d, 0, 0, 0, tzinfo=timezone.utc) + timedelta(seconds=total_sec)).astimezone(tz)


def _fmt_time(dt_local: datetime, ref_date: date) -> str:
    txt = dt_local.strftime("%I:%M %p")
    if dt_local.date() != ref_date:
        txt += f", {dt_local.strftime('%b %d')}"
    return txt


def _fmt_range(s_jd: float, e_jd: float, tz: ZoneInfo, ref_date: date) -> str:
    return f"{_fmt_time(_jd_to_local(s_jd, tz), ref_date)} – {_fmt_time(_jd_to_local(e_jd, tz), ref_date)}"


def _karana_name(idx: int) -> str:
    if idx in FIXED_KARANAS:
        return FIXED_KARANAS[idx]
    return KARANA_MOVABLE[(idx - 1) % 7]


def _find_boundary(jd_start: float, fn, span: float, current_idx: int, max_hours: float = 40.0) -> float:
    """Find next exact JD when monotonic angle `fn(jd) // span` leaves `current_idx`."""
    lo = jd_start
    hi = jd_start
    step = 0.04  # ~58 min steps
    limit = jd_start + max_hours / 24.0
    while hi < limit:
        hi = min(limit, hi + step)
        if int((fn(hi) % 360.0) // span) != current_idx:
            break
    else:
        return limit

    for _ in range(32):
        mid = 0.5 * (lo + hi)
        if int((fn(mid) % 360.0) // span) == current_idx:
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def _find_prev_boundary(jd_start: float, fn, span: float, current_idx: int, max_hours: float = 40.0) -> float:
    """Find previous exact JD when `fn(jd) // span` entered `current_idx`."""
    hi = jd_start
    lo = jd_start
    step = 0.04
    limit = jd_start - max_hours / 24.0
    while lo > limit:
        lo = max(limit, lo - step)
        if int((fn(lo) % 360.0) // span) != current_idx:
            break
    else:
        return limit

    for _ in range(32):
        mid = 0.5 * (lo + hi)
        if int((fn(mid) % 360.0) // span) == current_idx:
            hi = mid
        else:
            lo = mid
    return 0.5 * (lo + hi)


def _compute_rise_set(jd_local_midnight: float, body: int, flag: int, lat: float, lon: float) -> float | None:
    geopos = (lon, lat, 0.0)
    with _SWE_LOCK:
        res, tret = swe.rise_trans(jd_local_midnight, body, flag | swe.BIT_DISC_CENTER, geopos)
    if res < 0:
        return None
    return tret[0]


def _compute_udaya_lagna(sunrise_jd: float, next_sunrise_jd: float, lat: float, lon: float, method: str, tz: ZoneInfo, ref_date: date) -> list[dict]:
    """Compute all 12 rising signs (Udaya Lagna) across the 24-hour Vedic day."""
    def asc_sid(jd: float) -> float:
        with _SWE_LOCK:
            if method == "SURYA_SIDDHANTA":
                swe.set_sid_mode(swe.SIDM_SURYASIDDHANTA, 0.0, 0.0)
            else:
                swe.set_sid_mode(swe.SIDM_LAHIRI, 0.0, 0.0)
            ay = swe.get_ayanamsa_ut(jd)
            _, ascmc = swe.houses(jd, lat, lon, b"W")
        return norm360(ascmc[0] - ay)

    out: list[dict] = []
    cur_jd = sunrise_jd
    while cur_jd < next_sunrise_jd - 1e-4 and len(out) < 14:
        sign_idx = int(asc_sid(cur_jd) // 30.0)
        end_jd = _find_boundary(cur_jd, asc_sid, 30.0, sign_idx, max_hours=4.5)
        clipped_end = min(end_jd, next_sunrise_jd)
        out.append({
            "sign": SIGNS[sign_idx]["name"],
            "sanskrit": SIGNS[sign_idx]["sanskrit"],
            "range": _fmt_range(cur_jd, clipped_end, tz, ref_date),
        })
        if end_jd >= next_sunrise_jd:
            break
        cur_jd = end_jd + 1e-4
    return out


def _compute_limbs_for_method(
    sunrise_jd: float,
    next_sunrise_jd: float,
    method: str,
    tz: ZoneInfo,
    ref_date: date,
) -> dict:
    """Compute exact Panca Anga (Tithi, Nakshatra + 4 Padas, Yoga, Karana) + Varjyam/Amrit for one Siddhanta."""
    if method == "SURYA_SIDDHANTA":
        pos_fn = lambda jd: _ss_sun_moon(jd)[:2]  # noqa: E731
    else:
        pos_fn = lambda jd: _drik_sun_moon(jd)[:2]  # noqa: E731

    sun_lon, moon_lon = pos_fn(sunrise_jd)
    tithi_fn = lambda jd: norm360(pos_fn(jd)[1] - pos_fn(jd)[0])  # noqa: E731
    nak_fn = lambda jd: pos_fn(jd)[1]  # noqa: E731
    yoga_fn = lambda jd: norm360(pos_fn(jd)[0] + pos_fn(jd)[1])  # noqa: E731

    # Tithi (12° each)
    t_idx = int(tithi_fn(sunrise_jd) // 12.0)
    t_end_jd = _find_boundary(sunrise_jd, tithi_fn, 12.0, t_idx, max_hours=36.0)
    t_paksha = "Shukla" if t_idx < 15 else "Krishna"
    t_name = f"{t_paksha} {TITHI_NAMES[t_idx]}"
    t_next_idx = (t_idx + 1) % 30
    t_next_paksha = "Shukla" if t_next_idx < 15 else "Krishna"
    t_next_name = f"{t_next_paksha} {TITHI_NAMES[t_next_idx]}"
    t_end_dt = _jd_to_local(t_end_jd, tz)

    # Nakshatra (13°20' each) + Padas (3°20' each)
    n_idx = int(nak_fn(sunrise_jd) // NAK_SPAN)
    n_start_jd = _find_prev_boundary(sunrise_jd, nak_fn, NAK_SPAN, n_idx, max_hours=36.0)
    n_end_jd = _find_boundary(sunrise_jd, nak_fn, NAK_SPAN, n_idx, max_hours=36.0)
    n_next_idx = (n_idx + 1) % 27
    n_end_dt = _jd_to_local(n_end_jd, tz)

    # 4 Nakshatra Padas spanning current day
    padas: list[dict] = []
    pada_span = NAK_SPAN / 4.0
    p_cur = sunrise_jd
    for _ in range(5):
        p_abs = int(nak_fn(p_cur) // pada_span)
        p_nak = p_abs // 4
        p_num = (p_abs % 4) + 1
        p_end = _find_boundary(p_cur, nak_fn, pada_span, p_abs, max_hours=12.0)
        padas.append({
            "nakshatra": NAKSHATRAS[p_nak % 27]["name"],
            "pada": p_num,
            "end_time": _fmt_time(_jd_to_local(p_end, tz), ref_date),
        })
        if p_end >= next_sunrise_jd:
            break
        p_cur = p_end + 1e-4

    # Yoga (13°20' each)
    y_idx = int(yoga_fn(sunrise_jd) // NAK_SPAN)
    y_end_jd = _find_boundary(sunrise_jd, yoga_fn, NAK_SPAN, y_idx, max_hours=36.0)
    y_next_idx = (y_idx + 1) % 27
    y_end_dt = _jd_to_local(y_end_jd, tz)

    # Karanas (6° each — usually 2 transitions per day)
    k_list: list[dict] = []
    k_cur = sunrise_jd
    for _ in range(3):
        k_idx = int(tithi_fn(k_cur) // 6.0)
        k_end = _find_boundary(k_cur, tithi_fn, 6.0, k_idx, max_hours=20.0)
        k_name = _karana_name(k_idx)
        k_list.append({
            "name": k_name,
            "end_time": _fmt_time(_jd_to_local(k_end, tz), ref_date),
            "is_bhadra": k_name.startswith("Vishti"),
            "start_jd": k_cur,
            "end_jd": k_end,
        })
        if k_end >= next_sunrise_jd:
            break
        k_cur = k_end + 1e-4

    # Varjyam (Tyajyam) & Amrit Kalam (check current Nakshatra + next if it falls inside today)
    varjyam_windows: list[str] = []
    amrit_windows: list[str] = []
    for ni, ns, ne in ((n_idx, n_start_jd, n_end_jd),):
        dur = ne - ns
        v_s = ns + dur * (VARJYAM_START_GHATI[ni] / 60.0)
        v_e = v_s + dur * (4.0 / 60.0)
        if v_e > sunrise_jd and v_s < next_sunrise_jd:
            varjyam_windows.append(_fmt_range(v_s, v_e, tz, ref_date))
        a_s = ns + dur * (AMRIT_START_GHATI[ni] / 60.0)
        a_e = a_s + dur * (4.0 / 60.0)
        if a_e > sunrise_jd and a_s < next_sunrise_jd:
            amrit_windows.append(_fmt_range(a_s, a_e, tz, ref_date))

    # Also check next Nakshatra's early Varjyam/Amrit if inside the Vedic day
    if n_end_jd < next_sunrise_jd:
        n2_end_jd = _find_boundary(n_end_jd + 1e-4, nak_fn, NAK_SPAN, n_next_idx, max_hours=36.0)
        dur2 = n2_end_jd - n_end_jd
        v2_s = n_end_jd + dur2 * (VARJYAM_START_GHATI[n_next_idx] / 60.0)
        v2_e = v2_s + dur2 * (4.0 / 60.0)
        if v2_s < next_sunrise_jd:
            varjyam_windows.append(_fmt_range(v2_s, v2_e, tz, ref_date))
        a2_s = n_end_jd + dur2 * (AMRIT_START_GHATI[n_next_idx] / 60.0)
        a2_e = a2_s + dur2 * (4.0 / 60.0)
        if a2_s < next_sunrise_jd:
            amrit_windows.append(_fmt_range(a2_s, a2_e, tz, ref_date))

    # Bhadra window if Vishti Karana occurs today
    bhadra_windows = [
        _fmt_range(max(sunrise_jd, k["start_jd"]), k["end_jd"], tz, ref_date)
        for k in k_list if k["is_bhadra"]
    ]

    sun_sign_idx = int(sun_lon // 30.0)
    moon_sign_idx = int(moon_lon // 30.0)
    sun_nak_idx = int(sun_lon // NAK_SPAN)
    sun_pada = int((sun_lon % NAK_SPAN) // (NAK_SPAN / 4.0)) + 1

    # Ganda Moola check
    ganda_moola = None
    if n_idx in GANDA_MOOLA_NAKS:
        ganda_moola = f"{NAKSHATRAS[n_idx]['name']} upto {_fmt_time(n_end_dt, ref_date)}"
    elif n_next_idx in GANDA_MOOLA_NAKS and n_end_jd < next_sunrise_jd:
        ganda_moola = f"{NAKSHATRAS[n_next_idx]['name']} from {_fmt_time(n_end_dt, ref_date)}"

    # Strip internal JDs from Karanas
    clean_karanas = [
        {"name": k["name"], "end_time": k["end_time"], "is_bhadra": k["is_bhadra"]}
        for k in k_list
    ]

    return {
        "method": method,
        "sun_lon": round(sun_lon, 4),
        "moon_lon": round(moon_lon, 4),
        "sun_sign": SIGNS[sun_sign_idx]["name"],
        "sun_dms": deg_to_dms(sun_lon % 30.0),
        "moon_sign": SIGNS[moon_sign_idx]["name"],
        "moon_sign_idx": moon_sign_idx,
        "moon_dms": deg_to_dms(moon_lon % 30.0),
        "sun_nakshatra": f"{NAKSHATRAS[sun_nak_idx]['name']} (Pada {sun_pada})",
        "tithi": {
            "index": t_idx,
            "name": t_name,
            "paksha": t_paksha,
            "end_time": _fmt_time(t_end_dt, ref_date),
            "next_name": t_next_name,
            "_end_jd": t_end_jd,
        },
        "nakshatra": {
            "index": n_idx,
            "name": NAKSHATRAS[n_idx]["name"],
            "lord": NAKSHATRAS[n_idx]["lord"],
            "end_time": _fmt_time(n_end_dt, ref_date),
            "next_name": NAKSHATRAS[n_next_idx]["name"],
            "padas": padas,
            "_end_jd": n_end_jd,
        },
        "yoga": {
            "index": y_idx,
            "name": PANCHANG_YOGAS[y_idx],
            "end_time": _fmt_time(_jd_to_local(y_end_dt_jd := y_end_jd, tz), ref_date),
            "next_name": PANCHANG_YOGAS[y_next_idx],
            "_end_jd": y_end_dt_jd,
        },
        "karanas": clean_karanas,
        "varjyam": varjyam_windows,
        "amrit_kalam": amrit_windows,
        "bhadra": bhadra_windows,
        "ganda_moola": ganda_moola,
    }


def _compute_chandramasa_and_samvat(sunrise_jd: float, sun_lon: float, t_idx: int, target_d: date) -> dict:
    """Compute Shaka, Vikram, Kaliyuga, 60-year Samvatsara, Amanta/Purnimanta Chandramasa, Ritu, and Ayana."""
    # Sun sidereal sign index (0=Aries .. 11=Pisces)
    # Amanta month roughly equals (next solar ingress sign index) — standard lunar month formula:
    # For Shukla Paksha, month = (sun_sign + 1) % 12; for Krishna Paksha, Amanta = (sun_sign + 1) % 12 while Purnimanta = (sun_sign + 2) % 12
    # Verified on 2026-12-26 (Sun Dhanu=8, Krishna Tritiya): Amanta = Margashirsha (8), Purnimanta = Pausha (9)!
    # Verified on 2017-03-28 (Sun Meena=11, Shukla Pratipada): Amanta = Chaitra (0), Purnimanta = Chaitra (0)!
    sun_sign_idx = int(sun_lon // 30.0)
    if t_idx < 15:  # Shukla Paksha
        amanta_idx = (sun_sign_idx + 1) % 12
        purnimanta_idx = amanta_idx
    else:  # Krishna Paksha
        amanta_idx = sun_sign_idx % 12
        purnimanta_idx = (sun_sign_idx + 1) % 12

    # Hindu New Year (Ugadi / Chaitra) occurs around March/April
    is_before_ugadi = (target_d.month < 3) or (target_d.month == 3 and target_d.day < 20) or (amanta_idx >= 9 and target_d.month <= 4)
    year_adj = 1 if is_before_ugadi else 0

    shaka_year = target_d.year - 78 - year_adj
    vikram_year = target_d.year + 57 - year_adj
    kali_year = target_d.year + 3101 - year_adj
    kali_ahargana = int(round(sunrise_jd - KALI_AHARGANA_EPOCH_JD))

    # Verified Samvatsara alignment:
    # Shaka 1939 (2017-18, Kanchi PDF p.23) = Hemalamba (index 30)
    # Shaka 1948 (2026-27, Drik Panchang) = Parabhava (index 39)
    samvatsara_idx = (shaka_year - 1939 + 30) % 60
    samvatsara_name = SAMVATSARA_60[samvatsara_idx]

    # Vedic Ritu (based on lunar month) & Drik Ritu (tropical solar longitude)
    vedic_ritu = VEDIC_RITUS[(purnimanta_idx // 2) % 6]
    with _SWE_LOCK:
        trop_sun = norm360(swe.calc_ut(sunrise_jd, swe.SUN, swe.FLG_MOSEPH)[0][0])
    # Tropical Ritu: 330-30 Vasanta, 30-90 Grishma, 90-150 Varsha, 150-210 Sharad, 210-270 Hemanta, 270-330 Shishira
    drik_ritu_idx = int(((trop_sun + 30.0) % 360.0) // 60.0)
    drik_ritu = DRIK_RITUS[drik_ritu_idx]

    drik_ayana = "Uttarayana" if (trop_sun >= 270.0 or trop_sun < 90.0) else "Dakshinayana"
    vedic_ayana = "Uttarayana" if (sun_lon >= 270.0 or sun_lon < 90.0) else "Dakshinayana"

    # Approximate Nava Nayaka (Raja & Mantri from Chaitra Shukla 1 / Mesha Sankranti weekday — Kanchi PDF p.24)
    ugadi_approx = date(target_d.year - year_adj, 3, 25)
    raja_planet = DAY_LORD_BY_WD[ugadi_approx.weekday()]
    mesha_approx = date(target_d.year - year_adj, 4, 14)
    mantri_planet = DAY_LORD_BY_WD[mesha_approx.weekday()]

    return {
        "samvatsara": samvatsara_name,
        "shaka_samvat": shaka_year,
        "vikram_samvat": vikram_year,
        "kaliyuga_year": kali_year,
        "kali_ahargana_days": kali_ahargana,
        "amanta_month": LUNAR_MONTHS[amanta_idx],
        "purnimanta_month": LUNAR_MONTHS[purnimanta_idx],
        "vedic_ritu": vedic_ritu,
        "drik_ritu": drik_ritu,
        "vedic_ayana": vedic_ayana,
        "drik_ayana": drik_ayana,
        "raja_of_year": raja_planet,
        "mantri_of_year": mantri_planet,
    }


def _bisect_cross(jd_lo: float, jd_hi: float, angle_fn, target_deg: float) -> float:
    """Find JD in [jd_lo, jd_hi] where `(angle_fn(jd) - target_deg)` crosses 0 upward mod 360."""
    def signed(jd: float) -> float:
        d = (angle_fn(jd) - target_deg) % 360.0
        return d - 360.0 if d > 180.0 else d

    lo, hi = jd_lo, jd_hi
    for _ in range(34):
        mid = 0.5 * (lo + hi)
        if signed(mid) < 0.0:
            lo = mid
        else:
            hi = mid
    return 0.5 * (lo + hi)


def _find_next_crossing(jd_start: float, angle_fn, target_deg: float, max_days: float = 420.0, step: float = 1.0) -> float:
    def signed(jd: float) -> float:
        d = (angle_fn(jd) - target_deg) % 360.0
        return d - 360.0 if d > 180.0 else d

    cur = jd_start
    prev_s = signed(cur)
    limit = jd_start + max_days
    while cur < limit:
        nxt = min(limit, cur + step)
        nxt_s = signed(nxt)
        if prev_s < 0.0 <= nxt_s:
            return _bisect_cross(cur, nxt, angle_fn, target_deg)
        cur = nxt
        prev_s = nxt_s
    return limit


def _udaya_date_after(jd_evt: float, lat: float, lon: float, tz: ZoneInfo) -> date:
    """Return local civil date whose sunrise is the first sunrise strictly after `jd_evt`."""
    dt_evt = _jd_to_local(jd_evt, tz)
    d = dt_evt.date()
    mid_utc = datetime(d.year, d.month, d.day, 0, 0, 0, tzinfo=tz).astimezone(timezone.utc)
    jd_mid = swe.julday(mid_utc.year, mid_utc.month, mid_utc.day, mid_utc.hour + mid_utc.minute / 60.0)
    sr_jd = _compute_rise_set(jd_mid, swe.SUN, swe.CALC_RISE, lat, lon)
    if sr_jd is None:
        return d if dt_evt.hour < 6 else (d + timedelta(days=1))
    return d if jd_evt < sr_jd else (d + timedelta(days=1))


def _compute_hindu_countdowns(
    target_d: date,
    sunrise_jd: float,
    lat: float,
    lon: float,
    tz: ZoneInfo,
    method_key: str,
    epoch: dict,
) -> dict:
    """Compute exact astronomical countdowns for the next Hindu Month (Purnimanta,
    Amanta, Solar/Sankranti) and next Hindu Year (Lunar Nav Samvatsar & Solar New Year)."""
    if method_key == "SURYA_SIDDHANTA":
        pos_fn = lambda jd: _ss_sun_moon(jd)[:2]  # noqa: E731
    else:
        pos_fn = lambda jd: _drik_sun_moon(jd)[:2]  # noqa: E731

    sun_fn = lambda jd: pos_fn(jd)[0]  # noqa: E731
    elon_fn = lambda jd: norm360(pos_fn(jd)[1] - pos_fn(jd)[0])  # noqa: E731

    scan_from = sunrise_jd + 0.01

    # Gather next 15 New Moons so we can determine exact Amanta month names, Adhika Masa,
    # and the exact upcoming Chaitra Shukla Pratipada (Lunar New Year).
    new_moons: list[float] = []
    cur_nm_start = scan_from
    for _ in range(15):
        nm_jd = _find_next_crossing(cur_nm_start, elon_fn, 0.0, max_days=40.0, step=1.0)
        new_moons.append(nm_jd)
        cur_nm_start = nm_jd + 20.0

    # Next Amanta month begins at first sunrise after the next New Moon
    nm0, nm1 = new_moons[0], new_moons[1]
    s0 = int(sun_fn(nm0) // 30.0) % 12
    s1 = int(sun_fn(nm1) // 30.0) % 12
    am_is_adhika = s0 == s1
    am_idx = (s0 + 1) % 12 if am_is_adhika else s1 % 12
    next_am_name = f"Adhika {LUNAR_MONTHS[am_idx]}" if am_is_adhika else LUNAR_MONTHS[am_idx]
    next_am_date = _udaya_date_after(nm0, lat, lon, tz)
    nm0_local = _jd_to_local(nm0, tz)

    # Next Purnimanta month begins at first sunrise after the next Full Moon (elongation = 180°)
    fm_jd = _find_next_crossing(scan_from, elon_fn, 180.0, max_days=40.0, step=1.0)
    next_pm_date = _udaya_date_after(fm_jd, lat, lon, tz)
    fm_local = _jd_to_local(fm_jd, tz)
    # Determine the Purnimanta month prevailing on next_pm_date (just after fm_jd)
    # Find enclosing New Moon interval around fm_jd
    if fm_jd < nm0:
        # We are currently in Shukla Paksha; Krishna Paksha after this Purnima belongs to next Purnimanta month
        pm_sun_s = int(sun_fn(nm0 - 29.5) // 30.0) % 12
        pm_sun_e = s0
        pm_is_adhika = pm_sun_s == pm_sun_e
        if pm_is_adhika:
            next_pm_name = f"Adhika {LUNAR_MONTHS[(pm_sun_s + 1) % 12]}"
        else:
            next_pm_name = LUNAR_MONTHS[(pm_sun_e + 1) % 12]
    else:
        next_pm_name = next_am_name if am_is_adhika else LUNAR_MONTHS[(am_idx + 1) % 12]

    # Next Solar Month (Sankranti)
    cur_sun_sign = int(sun_fn(sunrise_jd) // 30.0) % 12
    next_sun_sign = (cur_sun_sign + 1) % 12
    sank_jd = _find_next_crossing(scan_from, sun_fn, next_sun_sign * 30.0, max_days=40.0, step=1.0)
    sank_local = _jd_to_local(sank_jd, tz)
    next_solar_date = sank_local.date()

    # Next Hindu Lunar New Year (Chaitra Shukla Pratipada — non-Adhika month ending with Sun in Mesha)
    lunar_ny_date = target_d
    lunar_ny_dt = _jd_to_local(nm0, tz)
    for i in range(len(new_moons) - 1):
        a_jd, b_jd = new_moons[i], new_moons[i + 1]
        sa = int(sun_fn(a_jd) // 30.0) % 12
        sb = int(sun_fn(b_jd) // 30.0) % 12
        if sa != sb and sb == 0:
            lunar_ny_date = _udaya_date_after(a_jd, lat, lon, tz)
            lunar_ny_dt = _jd_to_local(a_jd, tz)
            break

    next_shaka = lunar_ny_date.year - 78
    next_vikram = lunar_ny_date.year + 57
    next_samvatsara = SAMVATSARA_60[(next_shaka - 1939 + 30) % 60]

    # Next Hindu Solar New Year (Mesha Sankranti — Baisakhi / Puthandu / Vishu)
    mesha_jd = _find_next_crossing(scan_from, sun_fn, 0.0, max_days=380.0, step=2.0)
    mesha_local = _jd_to_local(mesha_jd, tz)
    solar_ny_date = mesha_local.date()

    return {
        "next_purnimanta_month": {
            "current_name": epoch["purnimanta_month"],
            "next_name": next_pm_name,
            "date": next_pm_date.isoformat(),
            "boundary_time": fm_local.strftime("%d %b %Y, %I:%M %p"),
            "days_left": max(0, (next_pm_date - target_d).days),
            "label": "After Purnima (North India / J&K)",
        },
        "next_amanta_month": {
            "current_name": epoch["amanta_month"],
            "next_name": next_am_name,
            "date": next_am_date.isoformat(),
            "boundary_time": nm0_local.strftime("%d %b %Y, %I:%M %p"),
            "days_left": max(0, (next_am_date - target_d).days),
            "label": "After Amavasya (Telugu / Kannada / Marathi)",
        },
        "next_solar_month": {
            "current_name": SIGNS[cur_sun_sign]["sanskrit"],
            "next_name": f"{SIGNS[next_sun_sign]['sanskrit']} ({SIGNS[next_sun_sign]['name']})",
            "date": next_solar_date.isoformat(),
            "boundary_time": sank_local.strftime("%d %b %Y, %I:%M %p"),
            "days_left": max(0, (next_solar_date - target_d).days),
            "label": f"{SIGNS[next_sun_sign]['sanskrit']} Sankranti (Tamil / Malayalam / Bengali)",
        },
        "next_lunar_new_year": {
            "current_vikram": epoch["vikram_samvat"],
            "next_vikram": next_vikram,
            "next_shaka": next_shaka,
            "next_samvatsara": next_samvatsara,
            "date": lunar_ny_date.isoformat(),
            "boundary_time": lunar_ny_dt.strftime("%d %b %Y, %I:%M %p"),
            "days_left": max(0, (lunar_ny_date - target_d).days),
            "label": "Chaitra Shukla Pratipada (Ugadi / Gudi Padwa / Nav Samvatsar)",
        },
        "next_solar_new_year": {
            "date": solar_ny_date.isoformat(),
            "boundary_time": mesha_local.strftime("%d %b %Y, %I:%M %p"),
            "days_left": max(0, (solar_ny_date - target_d).days),
            "label": "Mesha Sankranti (Baisakhi / Puthandu / Vishu)",
        },
    }


def _compute_daily_choghadiya_and_gowri(sunrise_jd: float, sunset_jd: float, next_sunrise_jd: float, wd: int, tz: ZoneInfo, ref_date: date) -> dict:
    day_seg = (sunset_jd - sunrise_jd) / 8.0
    night_seg = (next_sunrise_jd - sunset_jd) / 8.0

    chog_day = []
    chog_night = []
    gowri_day = []
    gowri_night = []

    ds = CHOGHADIYA_DAY_START[wd]
    ns = CHOGHADIYA_NIGHT_START[wd]

    for i in range(8):
        cname, cqual = CHOGHADIYA_ORDER[(ds + i) % 7]
        chog_day.append({"name": cname, "quality": cqual, "range": _fmt_range(sunrise_jd + i * day_seg, sunrise_jd + (i + 1) * day_seg, tz, ref_date)})

        nname, nqual = CHOGHADIYA_ORDER[(ns + i) % 7]
        chog_night.append({"name": nname, "quality": nqual, "range": _fmt_range(sunset_jd + i * night_seg, sunset_jd + (i + 1) * night_seg, tz, ref_date)})

        gname, gqual = GOWRI_DAY[wd][i]
        gowri_day.append({"name": gname, "quality": gqual, "range": _fmt_range(sunrise_jd + i * day_seg, sunrise_jd + (i + 1) * day_seg, tz, ref_date)})

        gnname, gnqual = GOWRI_NIGHT[wd][i]
        gowri_night.append({"name": gnname, "quality": gnqual, "range": _fmt_range(sunset_jd + i * night_seg, sunset_jd + (i + 1) * night_seg, tz, ref_date)})

    return {
        "choghadiya": {"day": chog_day, "night": chog_night},
        "gowri_panchangam": {"day": gowri_day, "night": gowri_night},
    }


def _compute_horas(sunrise_jd: float, sunset_jd: float, next_sunrise_jd: float, wd: int, tz: ZoneInfo, ref_date: date) -> dict:
    """24 Planetary Horas starting from local sunrise (Kanchi PDF p.20)."""
    day_step = (sunset_jd - sunrise_jd) / 12.0
    night_step = (next_sunrise_jd - sunset_jd) / 12.0
    start_lord = DAY_LORD_BY_WD[wd]
    start_i = HORA_CYCLE.index(start_lord)

    day_horas = []
    night_horas = []
    for i in range(12):
        day_horas.append({
            "index": i + 1,
            "lord": HORA_CYCLE[(start_i + i) % 7],
            "range": _fmt_range(sunrise_jd + i * day_step, sunrise_jd + (i + 1) * day_step, tz, ref_date),
        })
        night_horas.append({
            "index": i + 13,
            "lord": HORA_CYCLE[(start_i + 12 + i) % 7],
            "range": _fmt_range(sunset_jd + i * night_step, sunset_jd + (i + 1) * night_step, tz, ref_date),
        })
    return {"day": day_horas, "night": night_horas}


def compute_full_panchang(
    target_date_str: str,
    lat: float,
    lon: float,
    iana_tz: str = "Asia/Kolkata",
    method: str = "SURYA_SIDDHANTA",
) -> dict:
    """Compute complete Drik-grade & Kanchi-inspired Panchang (Surya Siddhanta default + Drik diff)."""
    tz = ZoneInfo(iana_tz)
    target_d = date.fromisoformat(target_date_str)
    method_key = "SURYA_SIDDHANTA" if method.upper() != "DRIK_GANITA" else "DRIK_GANITA"

    # Compute local midnight UTC as Julian Day for rise_trans
    local_mid = datetime(target_d.year, target_d.month, target_d.day, 0, 0, 0, tzinfo=tz).astimezone(timezone.utc)
    jd_mid = swe.julday(local_mid.year, local_mid.month, local_mid.day, local_mid.hour + local_mid.minute / 60.0)

    sunrise_jd = _compute_rise_set(jd_mid, swe.SUN, swe.CALC_RISE, lat, lon)
    sunset_jd = _compute_rise_set(jd_mid, swe.SUN, swe.CALC_SET, lat, lon)
    next_sunrise_jd = _compute_rise_set(jd_mid + 1.0, swe.SUN, swe.CALC_RISE, lat, lon)
    moonrise_jd = _compute_rise_set(jd_mid, swe.MOON, swe.CALC_RISE, lat, lon)
    moonset_jd = _compute_rise_set(jd_mid, swe.MOON, swe.CALC_SET, lat, lon)

    if not sunrise_jd or not sunset_jd or not next_sunrise_jd:
        # High-latitude polar fallback
        sunrise_jd = jd_mid + 0.25
        sunset_jd = jd_mid + 0.75
        next_sunrise_jd = jd_mid + 1.25

    wd = target_d.weekday()
    vara_info = VARA_NAMES[wd]

    # Compute BOTH Surya Siddhanta and Drik Ganita so user gets side-by-side comparison!
    ss_limbs = _compute_limbs_for_method(sunrise_jd, next_sunrise_jd, "SURYA_SIDDHANTA", tz, target_d)
    drik_limbs = _compute_limbs_for_method(sunrise_jd, next_sunrise_jd, "DRIK_GANITA", tz, target_d)

    active = ss_limbs if method_key == "SURYA_SIDDHANTA" else drik_limbs
    other = drik_limbs if method_key == "SURYA_SIDDHANTA" else ss_limbs

    # Exact diff in minutes between Surya Siddhanta & Drik Ganita (only when comparing the same limb)
    def _min_diff(jd_a: float, jd_b: float, same: bool) -> int | None:
        return int(round((jd_a - jd_b) * 1440.0)) if same else None

    comparison = {
        "surya_tithi": ss_limbs["tithi"]["name"],
        "surya_tithi_end": ss_limbs["tithi"]["end_time"],
        "drik_tithi": drik_limbs["tithi"]["name"],
        "drik_tithi_end": drik_limbs["tithi"]["end_time"],
        "tithi_diff_min": _min_diff(ss_limbs["tithi"]["_end_jd"], drik_limbs["tithi"]["_end_jd"], ss_limbs["tithi"]["index"] == drik_limbs["tithi"]["index"]),
        "surya_nakshatra": ss_limbs["nakshatra"]["name"],
        "surya_nak_end": ss_limbs["nakshatra"]["end_time"],
        "drik_nakshatra": drik_limbs["nakshatra"]["name"],
        "drik_nak_end": drik_limbs["nakshatra"]["end_time"],
        "nak_diff_min": _min_diff(ss_limbs["nakshatra"]["_end_jd"], drik_limbs["nakshatra"]["_end_jd"], ss_limbs["nakshatra"]["index"] == drik_limbs["nakshatra"]["index"]),
        "surya_yoga": ss_limbs["yoga"]["name"],
        "surya_yoga_end": ss_limbs["yoga"]["end_time"],
        "drik_yoga": drik_limbs["yoga"]["name"],
        "drik_yoga_end": drik_limbs["yoga"]["end_time"],
        "yoga_diff_min": _min_diff(ss_limbs["yoga"]["_end_jd"], drik_limbs["yoga"]["_end_jd"], ss_limbs["yoga"]["index"] == drik_limbs["yoga"]["index"]),
        "sun_diff_deg": round(((ss_limbs["sun_lon"] - drik_limbs["sun_lon"] + 180.0) % 360.0) - 180.0, 3),
        "moon_diff_deg": round(((ss_limbs["moon_lon"] - drik_limbs["moon_lon"] + 180.0) % 360.0) - 180.0, 3),
        "note": (
            "Surya Siddhanta uses the classical Ardharatrika Paksha (Ujjain midnight 3102 BCE) mean + Manda-phala equations, "
            "historically followed by Kanchi Peetha & printed Telugu/Tamil/Nepali almanacs. Differences of 1–5 hours from "
            "Drik Ganita (modern Swiss Ephemeris) mid-paksha are expected and normal."
        ),
    }

    # Remove internal JDs before serializing
    for blk in (ss_limbs, drik_limbs):
        blk["tithi"].pop("_end_jd", None)
        blk["nakshatra"].pop("_end_jd", None)
        blk["yoga"].pop("_end_jd", None)

    day_dur = sunset_jd - sunrise_jd
    night_dur = next_sunrise_jd - sunset_jd
    seg8 = day_dur / 8.0
    muhurta_day = day_dur / 15.0
    muhurta_night = night_dur / 15.0

    def _fmt_dur(days_val: float) -> str:
        secs = int(round(days_val * 86400.0))
        h = secs // 3600
        m = (secs % 3600) // 60
        return f"{h}h {m:02d}m"

    # Auspicious Timings (Shubha Muhurta)
    brahma_s = sunrise_jd - 2 * muhurta_night
    brahma_e = sunrise_jd - muhurta_night
    pratah_s = sunrise_jd - muhurta_night
    mid_day = sunrise_jd + day_dur * 0.5
    mid_night = sunset_jd + night_dur * 0.5

    auspicious = [
        {"name": "Brahma Muhurta", "range": _fmt_range(brahma_s, brahma_e, tz, target_d)},
        {"name": "Pratah Sandhya", "range": _fmt_range(pratah_s, sunrise_jd, tz, target_d)},
        {"name": "Abhijit Muhurta", "range": _fmt_range(mid_day - 0.5 * muhurta_day, mid_day + 0.5 * muhurta_day, tz, target_d)},
        {"name": "Vijaya Muhurta", "range": _fmt_range(sunrise_jd + 10 * muhurta_day, sunrise_jd + 11 * muhurta_day, tz, target_d)},
        {"name": "Godhuli Muhurta", "range": _fmt_range(sunset_jd - 12 / 1440.0, sunset_jd + 12 / 1440.0, tz, target_d)},
        {"name": "Sayahna Sandhya", "range": _fmt_range(sunset_jd, sunset_jd + muhurta_night, tz, target_d)},
        {"name": "Nishita Muhurta", "range": _fmt_range(mid_night - 0.5 * muhurta_night, mid_night + 0.5 * muhurta_night, tz, target_d)},
    ]
    for am in active["amrit_kalam"]:
        auspicious.append({"name": "Amrit Kalam", "range": am})

    # Inauspicious Timings (Ashubha Muhurta)
    def _seg_range(idx1: int) -> str:
        return _fmt_range(sunrise_jd + (idx1 - 1) * seg8, sunrise_jd + idx1 * seg8, tz, target_d)

    inauspicious = [
        {"name": "Rahu Kalam", "range": _seg_range(RAHU_SEG[wd])},
        {"name": "Yamaganda", "range": _seg_range(YAMA_SEG[wd])},
        {"name": "Gulikai Kalam", "range": _seg_range(GULIKA_SEG[wd])},
    ]
    for di in DUR_MUHURTA_IDX[wd]:
        inauspicious.append({"name": "Dur Muhurtam", "range": _fmt_range(sunrise_jd + di * muhurta_day, sunrise_jd + (di + 1) * muhurta_day, tz, target_d)})
    for vr in active["varjyam"]:
        inauspicious.append({"name": "Varjyam (Tyajyam)", "range": vr})
    for bh in active["bhadra"]:
        inauspicious.append({"name": "Bhadra (Vishti)", "range": bh})
    if active["ganda_moola"]:
        inauspicious.append({"name": "Ganda Moola", "range": active["ganda_moola"]})

    # Anandadi Yoga (Kanchi PDF p.17)
    nak28_idx = active["nakshatra"]["index"]
    if nak28_idx >= 21:
        nak28_idx += 1  # account for Abhijit slot
    an_idx = (ANANDADI_DAY_START[wd] + nak28_idx) % 28
    an_name, an_qual = ANANDADI_YOGAS[an_idx]

    # Chandrabalam & Tarabalam summary lists
    m_idx = active["moon_sign_idx"]
    good_chandra_signs = [SIGNS[(m_idx - (h - 1)) % 12]["name"] for h in (1, 3, 6, 7, 10, 11)]
    ashtama_sign = SIGNS[(m_idx - 7) % 12]["name"]
    n_idx = active["nakshatra"]["index"]
    good_tara_naks = [
        NAKSHATRAS[i]["name"]
        for i in range(27)
        if (((n_idx - i) % 27) % 9 + 1) in (2, 4, 6, 8, 9)
    ]

    epoch = _compute_chandramasa_and_samvat(sunrise_jd, active["sun_lon"], active["tithi"]["index"], target_d)
    countdowns = _compute_hindu_countdowns(target_d, sunrise_jd, lat, lon, tz, method_key, epoch)
    tables = _compute_daily_choghadiya_and_gowri(sunrise_jd, sunset_jd, next_sunrise_jd, wd, tz, target_d)
    horas = _compute_horas(sunrise_jd, sunset_jd, next_sunrise_jd, wd, tz, target_d)
    udaya_lagnas = _compute_udaya_lagna(sunrise_jd, next_sunrise_jd, lat, lon, method_key, tz, target_d)

    # Compact status note for alternate method
    alt_label = "Drik Ganita" if method_key == "SURYA_SIDDHANTA" else "Surya Siddhanta"

    return {
        "date": target_d.isoformat(),
        "timezone": iana_tz,
        "latitude": lat,
        "longitude": lon,
        "method": method_key,
        "method_label": "Surya Siddhanta (Classical)" if method_key == "SURYA_SIDDHANTA" else "Drik Ganita (Swiss Ephemeris)",
        "alternate_label": alt_label,
        "weekday": {
            "name": vara_info["name"],
            "sanskrit": vara_info["sanskrit"],
            "lord": vara_info["lord"],
        },
        "astronomy": {
            "sunrise": _fmt_time(_jd_to_local(sunrise_jd, tz), target_d),
            "sunset": _fmt_time(_jd_to_local(sunset_jd, tz), target_d),
            "moonrise": _fmt_time(_jd_to_local(moonrise_jd, tz), target_d) if moonrise_jd else "No rise",
            "moonset": _fmt_time(_jd_to_local(moonset_jd, tz), target_d) if moonset_jd else "No set",
            "dinamana": _fmt_dur(day_dur),
            "ratrimana": _fmt_dur(night_dur),
            "madhyahna": _fmt_time(_jd_to_local(mid_day, tz), target_d),
        },
        "epoch": epoch,
        "countdowns": countdowns,
        "pancha_anga": {
            "tithi": active["tithi"],
            "nakshatra": active["nakshatra"],
            "yoga": active["yoga"],
            "karanas": active["karanas"],
            "sun_sign": active["sun_sign"],
            "sun_dms": active["sun_dms"],
            "moon_sign": active["moon_sign"],
            "moon_dms": active["moon_dms"],
            "sun_nakshatra": active["sun_nakshatra"],
        },
        "yogas_and_shool": {
            "anandadi_yoga": f"{an_name} ({an_qual})",
            "disha_shool": DISHA_SHOOL[wd],
        },
        "auspicious_timings": auspicious,
        "inauspicious_timings": inauspicious,
        "chandrabalam": {
            "good_moon_signs": good_chandra_signs,
            "ashtama_chandra_sign": ashtama_sign,
        },
        "tarabalam": {
            "good_birth_nakshatras": good_tara_naks,
        },
        "choghadiya": tables["choghadiya"],
        "gowri_panchangam": tables["gowri_panchangam"],
        "horas": horas,
        "udaya_lagna": udaya_lagnas,
        "comparison": comparison,
        "reference_note": (
            f"Modeled after Kanchi Peetha / Surya Siddhanta almanac conventions (Tithi, Vara, Nakshatra, Yoga, Karana, "
            f"Varjyam, Amrit Kalam, Gowri Panchangam, Pratidina Hora, Anandadi Yoga, Disha Shool) and Drik Panchang layout. "
            f"Alternate method ({alt_label}) diff shown side-by-side; other Tithi end = {other['tithi']['end_time']}."
        ),
    }
