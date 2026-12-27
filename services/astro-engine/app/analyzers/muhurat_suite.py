"""Public Muhurat Suite matching classical Drik & Surya Siddhanta almanac conventions:
- Do Ghati Muhurat (15 Daytime + 15 Nighttime named Muhurtas)
- Panchaka Rahita Muhurta (5-fold exclusion per rising Lagna)
- Auspicious Yogas (Sarvartha Siddhi, Amrit Siddhi, Ravi/Guru Pushya, Dwi/Tripushkar)
- Jain Pachchakkhan (sunrise/sunset vow timings)
- Abhijit Muhurat & 7-day Rahu / Yamaganda / Gulikai table
- Public Shubha Dates scanner (Vivah, Griha Pravesh, Property, Vehicle, Business, Travel, All)
"""

from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import swisseph as swe

from ..constants import NAKSHATRAS, PANCHANG_YOGAS, SIGNS, TITHI_NAMES, VARA_NAMES
from ..ephemeris import NAK_SPAN, norm360
from .panchang_full import (
    GULIKA_SEG,
    RAHU_SEG,
    YAMA_SEG,
    _SWE_LOCK,
    _compute_rise_set,
    _drik_sun_moon,
    _find_boundary,
    _fmt_range,
    _fmt_time,
    _jd_to_local,
    _ss_sun_moon,
    compute_full_panchang,
)

# Classical 15 Daytime Muhurta names (each = Dinamana / 15 ≈ 2 ghatis / 48 min)
DAY_MUHURTAS = [
    ("Rudra", "Avoid", "Fierce / destructive energy"),
    ("Ahi (Sarpa)", "Avoid", "Unfavorable for new ventures"),
    ("Mitra", "Good", "Friendly & harmonious"),
    ("Pitri", "Avoid", "Reserved for ancestral rites"),
    ("Vasu", "Good", "Wealth & steady progress"),
    ("Varaha", "Good", "Stability & grounding"),
    ("Vishvedeva", "Good", "Universal goodwill"),
    ("Vidhi (Abhijit)", "Best", "Abhijit midday victory window (caution Wed)"),
    ("Satamukhi", "Good", "Bright & constructive"),
    ("Puruhuta", "Avoid", "Restless / contested"),
    ("Vahini", "Avoid", "Fiery / harsh"),
    ("Naktankara", "Avoid", "Not ideal for auspicious work"),
    ("Varuna", "Good", "Calm, travel & agreements"),
    ("Aryama", "Good", "Honor, partnerships & duties"),
    ("Bhaga", "Good", "Prosperity & evening blessings"),
]

# Classical 15 Nighttime Muhurta names (each = Ratrimana / 15)
NIGHT_MUHURTAS = [
    ("Girisha", "Good", "Calm evening devotion (Pradosha)"),
    ("Ajapada", "Avoid", "Unsettled"),
    ("Ahirbudhnya", "Good", "Deep focus & study"),
    ("Pusha", "Good", "Nourishing & restorative"),
    ("Ashwini", "Good", "Quick healing & travel"),
    ("Yama", "Avoid", "Rest / caution"),
    ("Agni", "Avoid", "Fiery / harsh"),
    ("Vidhata (Nishita)", "Good", "Nishita midnight worship & mantra"),
    ("Kanda", "Avoid", "Cautionary"),
    ("Aditi", "Good", "Renewal & clarity"),
    ("Jiva (Amrita)", "Best", "Calm, auspicious reflection"),
    ("Vishnu", "Good", "Peaceful & protective"),
    ("Dyumadgadyuti", "Good", "Pre-dawn spiritual clarity"),
    ("Brahma Muhurta", "Best", "Premier window for meditation & study"),
    ("Samudram", "Good", "Dawn preparation & Sankhya"),
]

# Panchaka Rahita classical mod-9 exclusion table (Python wd Mon=0..Sun=6 -> classical Sun=1..Sat=7)
CLASSICAL_WD_NUM = {6: 1, 0: 2, 1: 3, 2: 4, 3: 5, 4: 6, 5: 7}
PANCHAKA_MAP = {
    1: ("Mrityu Panchaka", "Avoid", "Risk of obstacles / severe strain"),
    2: ("Agni Panchaka", "Avoid", "Fire / heated conflict risk"),
    4: ("Raja Panchaka", "Avoid", "Authority / legal friction risk"),
    6: ("Chora Panchaka", "Avoid", "Loss / theft caution"),
    8: ("Roga Panchaka", "Avoid", "Health / fatigue caution"),
}

# Sarvartha Siddhi Yoga: Python wd (Mon=0..Sun=6) -> set of Nakshatra indices (0..26)
SARVARTHA_SIDDHI: dict[int, set[int]] = {
    6: {0, 7, 11, 12, 18, 20, 25},           # Sun: Ashwini, Pushya, U.Phal, Hasta, Mula, U.Ash, U.Bhad
    0: {3, 4, 7, 16, 21},                    # Mon: Rohini, Mrig, Pushya, Anuradha, Shravana
    1: {0, 2, 8, 26},                        # Tue: Ashwini, Krittika, Ashlesha, Revati
    2: {2, 3, 4, 12, 16},                    # Wed: Krittika, Rohini, Mrig, Hasta, Anuradha
    3: {0, 6, 7, 16, 26},                    # Thu: Ashwini, Punarvasu, Pushya, Anuradha, Revati
    4: {0, 6, 16, 21, 26},                   # Fri: Ashwini, Punarvasu, Anuradha, Shravana, Revati
    5: {3, 14, 21},                          # Sat: Rohini, Swati, Shravana
}

# Amrit Siddhi Yoga: Python wd -> Nakshatra index
AMRIT_SIDDHI: dict[int, int] = {
    6: 12,  # Sun + Hasta
    0: 4,   # Mon + Mrigashira
    1: 0,   # Tue + Ashwini
    2: 16,  # Wed + Anuradha
    3: 7,   # Thu + Pushya
    4: 26,  # Fri + Revati
    5: 3,   # Sat + Rohini
}

# Bhadra/Rikta + weekday combinations for Dwipushkar & Tripushkar Yogas
BHADRA_TITHIS_0 = {1, 6, 11, 16, 21, 26}  # Dwitiya, Saptami, Dwadashi (both pakshas)
TRIPUSHKAR_NAKS = {2, 6, 11, 15, 20, 24}  # Krittika, Punarvasu, U.Phal, Vishakha, U.Ash, P.Bhad
DWIPUSHKAR_NAKS = {4, 13, 22}             # Mrigashira, Chitra, Dhanishta

# Event-specific classical rules for public Shubha Dates finder (no birth chart required)
SHUBHA_RULES: dict[str, dict] = {
    "ALL": {
        "label": "All Shubha Dates",
        "good_naks": {0, 3, 4, 6, 7, 11, 12, 13, 14, 16, 20, 21, 22, 25, 26},
        "good_wd": {0, 2, 3, 4},
        "avoid_wd": set(),
        "note": "General auspicious dates favoring benefic nakshatras, clean tithis, and favorable weekdays.",
    },
    "VIVAH": {
        "label": "Vivah Muhurat (Marriage)",
        "good_naks": {3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26},
        "good_wd": {0, 2, 3, 4},
        "avoid_wd": {1, 5},
        "note": "Traditional Vivah Nakshatras (Rohini, Mrigashira, Magha, U.Phalguni, Hasta, Swati, Anuradha, Mula, U.Ashadha, U.Bhadrapada, Revati). Always verify Bride/Groom Lagna Shuddhi, Tarabala & Guru/Shukra combustion.",
    },
    "GRIHA_PRAVESH": {
        "label": "Griha Pravesh (Housewarming)",
        "good_naks": {3, 4, 11, 13, 16, 20, 22, 25, 26},
        "good_wd": {0, 2, 3, 4},
        "avoid_wd": {1, 6},
        "note": "Fixed & soft Nakshatras classically favored for entering a new home. Shukla Paksha is traditionally preferred; verify exact Lagna & Vastu consultation.",
    },
    "PROPERTY": {
        "label": "Property Purchase",
        "good_naks": {0, 3, 4, 6, 10, 11, 16, 19, 20, 24, 25, 26},
        "good_wd": {3, 4},
        "avoid_wd": {1},
        "note": "Thursdays and Fridays with stable/favorable Nakshatras are classically preferred for property deeds and land registration.",
    },
    "VEHICLE": {
        "label": "Vehicle Purchase",
        "good_naks": {0, 6, 7, 12, 13, 14, 21, 22, 23, 26},
        "good_wd": {0, 2, 3, 4},
        "avoid_wd": {1, 5},
        "note": "Movable (Chara) and swift (Laghu) Nakshatras favor smooth vehicles and transport purchases. Avoid Rahu Kalam during delivery.",
    },
    "BUSINESS": {
        "label": "Business Opening",
        "good_naks": {0, 3, 6, 7, 11, 12, 13, 14, 16, 21, 22, 26},
        "good_wd": {2, 3, 4},
        "avoid_wd": set(),
        "note": "Mercury, Jupiter, and Venus weekdays with Pushya, Rohini, Hasta, Chitra, Swati, or Revati favor commerce and launches.",
    },
    "TRAVEL": {
        "label": "Travel & Yatra",
        "good_naks": {0, 4, 6, 7, 12, 16, 21, 22, 26},
        "good_wd": {0, 2, 3, 4},
        "avoid_wd": set(),
        "note": "Check Disha Shool direction on the chosen day alongside Nakshatra and Abhijit Muhurta.",
    },
}

RICTA_TITHIS_0 = {3, 8, 13, 18, 23, 28}  # Chaturthi, Navami, Chaturdashi


def _pos_fn(method_key: str):
    if method_key == "SURYA_SIDDHANTA":
        return lambda jd: _ss_sun_moon(jd)[:2]
    return lambda jd: _drik_sun_moon(jd)[:2]


def _sunrise_snapshot(d: date, lat: float, lon: float, tz: ZoneInfo, method_key: str) -> dict | None:
    mid_utc = datetime(d.year, d.month, d.day, 0, 0, 0, tzinfo=tz).astimezone(timezone.utc)
    jd_mid = swe.julday(mid_utc.year, mid_utc.month, mid_utc.day, mid_utc.hour + mid_utc.minute / 60.0)
    sr_jd = _compute_rise_set(jd_mid, swe.SUN, swe.CALC_RISE, lat, lon)
    ss_jd = _compute_rise_set(sr_jd, swe.SUN, swe.CALC_SET, lat, lon) if sr_jd else None
    nsr_jd = _compute_rise_set(jd_mid + 1.0, swe.SUN, swe.CALC_RISE, lat, lon)
    if not sr_jd or not ss_jd or not nsr_jd:
        return None
    sun_lon, moon_lon = _pos_fn(method_key)(sr_jd)
    elon = norm360(moon_lon - sun_lon)
    t_idx = int(elon // 12.0) % 30
    n_idx = int(moon_lon // NAK_SPAN) % 27
    y_idx = int(norm360(sun_lon + moon_lon) // NAK_SPAN) % 27
    wd = d.weekday()
    return {
        "date": d.isoformat(),
        "weekday_idx": wd,
        "weekday": VARA_NAMES[wd]["name"],
        "sunrise_jd": sr_jd,
        "sunset_jd": ss_jd,
        "next_sunrise_jd": nsr_jd,
        "sun_lon": sun_lon,
        "moon_lon": moon_lon,
        "tithi_idx": t_idx,
        "tithi_name": TITHI_NAMES[t_idx],
        "paksha": "Shukla" if t_idx < 15 else "Krishna",
        "nak_idx": n_idx,
        "nak_name": NAKSHATRAS[n_idx]["name"],
        "yoga_name": PANCHANG_YOGAS[y_idx],
    }


def _detect_yogas(wd: int, t_idx: int, n_idx: int) -> list[dict]:
    yogas: list[dict] = []
    if n_idx in SARVARTHA_SIDDHI[wd]:
        yogas.append({
            "name": "Sarvartha Siddhi Yoga",
            "nature": "Highly Auspicious",
            "rule": f"{VARA_NAMES[wd]['name']} + {NAKSHATRAS[n_idx]['name']} Nakshatra — supports success in most beginnings.",
        })
    if AMRIT_SIDDHI[wd] == n_idx:
        yogas.append({
            "name": "Amrit Siddhi Yoga",
            "nature": "Supreme",
            "rule": f"{VARA_NAMES[wd]['name']} + {NAKSHATRAS[n_idx]['name']} — classically honored nectar-like yoga (check weekday caveats).",
        })
    if wd == 6 and n_idx == 7:
        yogas.append({
            "name": "Ravi Pushya Yoga",
            "nature": "Supreme",
            "rule": "Sunday + Pushya Nakshatra — prized for gold, learning, mantras, and property beginnings.",
        })
    if wd == 3 and n_idx == 7:
        yogas.append({
            "name": "Guru Pushya Yoga",
            "nature": "Supreme",
            "rule": "Thursday + Pushya Nakshatra — rare premier yoga for wealth, education, and auspicious starts.",
        })
    if wd in (1, 5, 6) and t_idx in BHADRA_TITHIS_0:
        if n_idx in TRIPUSHKAR_NAKS:
            yogas.append({
                "name": "Tripushkar Yoga",
                "nature": "Amplifier (3×)",
                "rule": f"{VARA_NAMES[wd]['name']} + Bhadra Tithi + {NAKSHATRAS[n_idx]['name']} — events tend to repeat threefold; favor good deeds.",
            })
        elif n_idx in DWIPUSHKAR_NAKS:
            yogas.append({
                "name": "Dwipushkar Yoga",
                "nature": "Amplifier (2×)",
                "rule": f"{VARA_NAMES[wd]['name']} + Bhadra Tithi + {NAKSHATRAS[n_idx]['name']} — results tend to double; favor auspicious actions.",
            })
    return yogas


def _compute_do_ghati(snap: dict, tz: ZoneInfo, ref_d: date) -> dict:
    sr, ss, nsr = snap["sunrise_jd"], snap["sunset_jd"], snap["next_sunrise_jd"]
    day_step = (ss - sr) / 15.0
    night_step = (nsr - ss) / 15.0
    wd = snap["weekday_idx"]

    day_list = []
    for i, (name, qual, note) in enumerate(DAY_MUHURTAS):
        q = qual
        n = note
        if i == 7 and wd == 2:
            q = "Caution"
            n = "Wednesday Abhijit — classically avoided in some North Indian traditions."
        day_list.append({
            "index": i + 1,
            "name": name,
            "quality": q,
            "range": _fmt_range(sr + i * day_step, sr + (i + 1) * day_step, tz, ref_d),
            "note": n,
        })

    night_list = []
    for i, (name, qual, note) in enumerate(NIGHT_MUHURTAS):
        night_list.append({
            "index": i + 1,
            "name": name,
            "quality": qual,
            "range": _fmt_range(ss + i * night_step, ss + (i + 1) * night_step, tz, ref_d),
            "note": note,
        })

    return {"day": day_list, "night": night_list}


def _compute_panchaka_rahita(snap: dict, lat: float, lon: float, method_key: str, tz: ZoneInfo, ref_d: date) -> dict:
    sr, nsr = snap["sunrise_jd"], snap["next_sunrise_jd"]
    tithi_1 = (snap["tithi_idx"] % 30) + 1
    wd_1 = CLASSICAL_WD_NUM[snap["weekday_idx"]]
    nak_1 = snap["nak_idx"] + 1

    def asc_sid(jd: float) -> float:
        with _SWE_LOCK:
            if method_key == "SURYA_SIDDHANTA":
                swe.set_sid_mode(swe.SIDM_SURYASIDDHANTA, 0.0, 0.0)
            else:
                swe.set_sid_mode(swe.SIDM_LAHIRI, 0.0, 0.0)
            ay = swe.get_ayanamsa_ut(jd)
            _, ascmc = swe.houses(jd, lat, lon, b"W")
        return norm360(ascmc[0] - ay)

    slots = []
    cur_jd = sr
    while cur_jd < nsr - 1e-4 and len(slots) < 14:
        sign_idx = int(asc_sid(cur_jd) // 30.0) % 12
        end_jd = _find_boundary(cur_jd, asc_sid, 30.0, sign_idx, max_hours=4.5)
        clipped = min(end_jd, nsr)
        lagna_1 = sign_idx + 1
        total = tithi_1 + wd_1 + nak_1 + lagna_1
        rem = total % 9
        if rem in PANCHAKA_MAP:
            p_name, p_qual, p_note = PANCHAKA_MAP[rem]
        else:
            p_name, p_qual, p_note = ("Good (Panchaka Rahita)", "Good", "Free of the five Panchaka doshas")
        slots.append({
            "lagna": f"{SIGNS[sign_idx]['name']} ({SIGNS[sign_idx]['sanskrit']})",
            "range": _fmt_range(cur_jd, clipped, tz, ref_d),
            "remainder": rem,
            "status": p_name,
            "quality": p_qual,
            "note": p_note,
        })
        if end_jd >= nsr:
            break
        cur_jd = end_jd + 1e-4

    # Monthly Panchak (Moon longitude >= 293°20' i.e. second half of Dhanishta through Revati)
    monthly_panchak_active = snap["moon_lon"] >= (22 * NAK_SPAN + NAK_SPAN / 2.0)

    return {
        "formula": f"Tithi({tithi_1}) + Weekday({wd_1}) + Nakshatra({nak_1}) + Lagna(1–12) mod 9",
        "monthly_panchak_active": monthly_panchak_active,
        "monthly_panchak_note": (
            "Moon is in Dhanishta (last half) – Revati: 5-day Panchak period is active."
            if monthly_panchak_active
            else "No monthly 5-day Panchak active at sunrise."
        ),
        "slots": slots,
    }


def _compute_jain_pachchakkhan(snap: dict, tz: ZoneInfo, ref_d: date) -> dict:
    sr, ss = snap["sunrise_jd"], snap["sunset_jd"]
    day_len = ss - sr
    # Exact classical Jain Pachchakkhan offsets from local sunrise
    navkarshi_jd = sr + 48.0 / 1440.0
    porshi_jd = sr + day_len * 0.25
    sadh_porshi_jd = sr + day_len * 0.375
    purimaddha_jd = sr + day_len * 0.50
    avaddha_jd = sr + day_len * 0.75

    def fmt(jd: float) -> str:
        return _fmt_time(_jd_to_local(jd, tz), ref_d)

    return {
        "sunrise": fmt(sr),
        "sunset": fmt(ss),
        "timings": [
            {"name": "Navkarshi", "hindi": "नवकारशी", "time": fmt(navkarshi_jd), "rule": "48 minutes after local sunrise — first food/water vow (after Navkar Mantra)"},
            {"name": "Porshi (1 Prahar)", "hindi": "पोरसी", "time": fmt(porshi_jd), "rule": "¼ of daytime duration after sunrise"},
            {"name": "Sadh-Porshi (1½ Prahar)", "hindi": "साढ़-पोरसी", "time": fmt(sadh_porshi_jd), "rule": "⅜ of daytime duration after sunrise"},
            {"name": "Purimaddha (2 Prahar)", "hindi": "पुरिमद्ध", "time": fmt(purimaddha_jd), "rule": "Midday (½ of daytime duration after sunrise)"},
            {"name": "Avaddha (3 Prahar)", "hindi": "अवद्ध", "time": fmt(avaddha_jd), "rule": "¾ of daytime duration after sunrise"},
            {"name": "Chauvihar (Sunset)", "hindi": "चौविहार", "time": fmt(ss), "rule": "Abstain from all 4 types of food & water from sunset until next sunrise/Navkarshi"},
            {"name": "Tivihar", "hindi": "तिविहार", "time": fmt(ss), "rule": "Abstain from food from sunset onward (boiled water permitted only when vowed)"},
        ],
        "note": "Exact timings shift daily with local sunrise and day length (Dinamana). Follow your Sangh / Acharya's Pachchakkhan sutra text.",
    }


def compute_daily_muhurat_suite(
    target_date: str,
    lat: float,
    lon: float,
    iana_tz: str,
    method: str = "SURYA_SIDDHANTA",
) -> dict:
    tz = ZoneInfo(iana_tz)
    method_key = "SURYA_SIDDHANTA" if method.upper() != "DRIK_GANITA" else "DRIK_GANITA"
    d = date.fromisoformat(target_date)
    snap = _sunrise_snapshot(d, lat, lon, tz, method_key)
    if not snap:
        raise ValueError("Unable to compute sunrise/sunset for the selected latitude and date.")

    full_panchang = compute_full_panchang(target_date, lat, lon, iana_tz, method_key)
    do_ghati = _compute_do_ghati(snap, tz, d)
    panchaka_rahita = _compute_panchaka_rahita(snap, lat, lon, method_key, tz, d)
    jain = _compute_jain_pachchakkhan(snap, tz, d)
    today_yogas = _detect_yogas(snap["weekday_idx"], snap["tithi_idx"], snap["nak_idx"])

    # Next 30 days auspicious yoga calendar
    upcoming_yogas = []
    for off in range(30):
        dd = d + timedelta(days=off)
        sn = snap if off == 0 else _sunrise_snapshot(dd, lat, lon, tz, method_key)
        if not sn:
            continue
        ys = _detect_yogas(sn["weekday_idx"], sn["tithi_idx"], sn["nak_idx"])
        for y in ys:
            upcoming_yogas.append({
                "date": sn["date"],
                "weekday": sn["weekday"],
                "nakshatra": sn["nak_name"],
                "tithi": sn["tithi_name"],
                **y,
            })

    # 7-day Abhijit / Rahu / Yama / Gulika table
    week_timings = []
    for off in range(7):
        dd = d + timedelta(days=off)
        sn = snap if off == 0 else _sunrise_snapshot(dd, lat, lon, tz, method_key)
        if not sn:
            continue
        sr, ss = sn["sunrise_jd"], sn["sunset_jd"]
        seg = (ss - sr) / 8.0
        mid = sr + (ss - sr) * 0.5
        half_m = (ss - sr) / 30.0
        wd = sn["weekday_idx"]
        week_timings.append({
            "date": sn["date"],
            "weekday": sn["weekday"],
            "sunrise": _fmt_time(_jd_to_local(sr, tz), dd),
            "sunset": _fmt_time(_jd_to_local(ss, tz), dd),
            "abhijit": _fmt_range(mid - half_m, mid + half_m, tz, dd),
            "abhijit_caution": wd == 2,
            "rahu": _fmt_range(sr + (RAHU_SEG[wd] - 1) * seg, sr + RAHU_SEG[wd] * seg, tz, dd),
            "yama": _fmt_range(sr + (YAMA_SEG[wd] - 1) * seg, sr + YAMA_SEG[wd] * seg, tz, dd),
            "gulika": _fmt_range(sr + (GULIKA_SEG[wd] - 1) * seg, sr + GULIKA_SEG[wd] * seg, tz, dd),
        })

    return {
        "date": target_date,
        "timezone": iana_tz,
        "latitude": lat,
        "longitude": lon,
        "method": method_key,
        "method_label": "Surya Siddhanta (Classical)" if method_key == "SURYA_SIDDHANTA" else "Drik Ganita (Swiss Ephemeris)",
        "panchang": full_panchang,
        "do_ghati": do_ghati,
        "panchaka_rahita": panchaka_rahita,
        "jain_pachchakkhan": jain,
        "auspicious_yogas_today": today_yogas,
        "auspicious_yogas_next_30d": upcoming_yogas,
        "week_timings": week_timings,
    }


def compute_shubha_dates(
    category: str,
    start_date: str,
    days: int,
    lat: float,
    lon: float,
    iana_tz: str,
    method: str = "SURYA_SIDDHANTA",
) -> dict:
    cat = category.upper().strip()
    if cat not in SHUBHA_RULES:
        cat = "ALL"
    rule = SHUBHA_RULES[cat]
    days_clamped = max(7, min(90, int(days)))
    tz = ZoneInfo(iana_tz)
    method_key = "SURYA_SIDDHANTA" if method.upper() != "DRIK_GANITA" else "DRIK_GANITA"
    base_d = date.fromisoformat(start_date)

    rows = []
    for off in range(days_clamped):
        dd = base_d + timedelta(days=off)
        sn = _sunrise_snapshot(dd, lat, lon, tz, method_key)
        if not sn:
            continue
        wd = sn["weekday_idx"]
        t_idx = sn["tithi_idx"]
        n_idx = sn["nak_idx"]
        sr, ss = sn["sunrise_jd"], sn["sunset_jd"]
        seg = (ss - sr) / 8.0
        mid = sr + (ss - sr) * 0.5
        half_m = (ss - sr) / 30.0

        yogas = _detect_yogas(wd, t_idx, n_idx)
        nak_ok = n_idx in rule["good_naks"]
        wd_ok = wd in rule["good_wd"]
        wd_avoid = wd in rule["avoid_wd"]

        flags = []
        if t_idx in RICTA_TITHIS_0:
            flags.append(f"Rikta Tithi ({sn['tithi_name']})")
        if t_idx == 29:
            flags.append("Amavasya")
        if wd_avoid:
            flags.append(f"Caution weekday ({sn['weekday']})")
        if sn["moon_lon"] >= (22 * NAK_SPAN + NAK_SPAN / 2.0):
            flags.append("Panchak")

        score = 52
        if nak_ok:
            score += 24
        else:
            score -= 12
        if wd_ok:
            score += 10
        if wd_avoid:
            score -= 16
        if sn["paksha"] == "Shukla":
            score += 5
        if yogas:
            score += min(16, 10 * len(yogas))
        if t_idx in RICTA_TITHIS_0:
            score -= 20
        if t_idx == 29:
            score -= 28
        if "Panchak" in flags and cat in ("GRIHA_PRAVESH", "PROPERTY", "VIVAH"):
            score -= 10
        score = max(5, min(98, score))

        if score >= 78 and "Amavasya" not in flags and not any("Rikta" in f for f in flags):
            verdict = "HIGHLY_AUSPICIOUS"
        elif score >= 62 and "Amavasya" not in flags:
            verdict = "SUITABLE"
        elif score >= 45:
            verdict = "MODERATE"
        else:
            verdict = "AVOID"

        rows.append({
            "date": sn["date"],
            "weekday": sn["weekday"],
            "score": score,
            "verdict": verdict,
            "tithi": sn["tithi_name"],
            "paksha": sn["paksha"],
            "nakshatra": sn["nak_name"],
            "yoga": sn["yoga_name"],
            "special_yogas": [y["name"] for y in yogas],
            "abhijit": _fmt_range(mid - half_m, mid + half_m, tz, dd),
            "rahu": _fmt_range(sr + (RAHU_SEG[wd] - 1) * seg, sr + RAHU_SEG[wd] * seg, tz, dd),
            "flags": flags,
        })

    recommended = [r for r in rows if r["verdict"] in ("HIGHLY_AUSPICIOUS", "SUITABLE")]
    recommended.sort(key=lambda r: (-r["score"], r["date"]))
    return {
        "category": cat,
        "category_label": rule["label"],
        "method": method_key,
        "method_label": "Surya Siddhanta (Classical)" if method_key == "SURYA_SIDDHANTA" else "Drik Ganita (Swiss Ephemeris)",
        "start_date": start_date,
        "days_scanned": days_clamped,
        "recommended_count": len(recommended),
        "top_dates": recommended[:12],
        "all_dates": rows,
        "note": rule["note"],
    }
