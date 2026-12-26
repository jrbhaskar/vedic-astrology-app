"""Monthly Panchang Calendar & Annual Festival/Vrat engine supporting both
classical Surya Siddhanta (Ardharatrika Paksha) and Drik Ganita (Swiss Ephemeris)."""

from __future__ import annotations

import calendar
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo

import swisseph as swe

from ..constants import NAKSHATRAS, PANCHANG_YOGAS, SIGNS, TITHI_NAMES, VARA_NAMES
from ..ephemeris import NAK_SPAN, norm360
from .panchang_full import (
    GULIKA_SEG,
    LUNAR_MONTHS,
    RAHU_SEG,
    SAMVATSARA_60,
    YAMA_SEG,
    _compute_rise_set,
    _find_boundary,
    _fmt_range,
    _fmt_time,
    _jd_to_local,
    _ss_sun_moon,
)
from .panchang_traditions import (
    ALL_TRADITION_IDS,
    LUNAR_TRADITION_FESTIVALS,
    SANKRANTI_TRADITION_MAP,
    TRADITION_MAP,
    TRADITIONS,
    format_tradition_labels,
)

# Classical names for the 24 Ekadashis keyed by (amanta_month_index, paksha)
EKADASHI_NAMES: dict[tuple[int, str], str] = {
    (0, "Shukla"): "Kamada Ekadashi",
    (0, "Krishna"): "Varuthini Ekadashi",
    (1, "Shukla"): "Mohini Ekadashi",
    (1, "Krishna"): "Apara Ekadashi",
    (2, "Shukla"): "Nirjala Ekadashi",
    (2, "Krishna"): "Yogini Ekadashi",
    (3, "Shukla"): "Devshayani Ekadashi",
    (3, "Krishna"): "Kamika Ekadashi",
    (4, "Shukla"): "Shravana Putrada Ekadashi",
    (4, "Krishna"): "Aja Ekadashi",
    (5, "Shukla"): "Parsva Ekadashi",
    (5, "Krishna"): "Indira Ekadashi",
    (6, "Shukla"): "Papankusha Ekadashi",
    (6, "Krishna"): "Rama Ekadashi",
    (7, "Shukla"): "Devutthana Ekadashi",
    (7, "Krishna"): "Utpanna Ekadashi",
    (8, "Shukla"): "Mokshada Ekadashi",
    (8, "Krishna"): "Saphala Ekadashi",
    (9, "Shukla"): "Pausha Putrada Ekadashi",
    (9, "Krishna"): "Shattila Ekadashi",
    (10, "Shukla"): "Jaya Ekadashi",
    (10, "Krishna"): "Vijaya Ekadashi",
    (11, "Shukla"): "Amalaki Ekadashi",
    (11, "Krishna"): "Papamochani Ekadashi",
}

# Major Lunar Festivals keyed by (amanta_month_index, tithi_idx_0_to_29, timing_rule)
# timing_rule: "SUNRISE" (Udaya Tithi), "SUNSET" (Pradosh/evening), "MIDNIGHT" (Nishita Kaal)
LUNAR_FESTIVALS: list[tuple[int, int, str, str, str]] = [
    (0, 0, "SUNRISE", "Chaitra Navratri / Ugadi / Gudi Padwa", "Hindu New Year (Shaka/Vikram) & Vasant Navratri begins"),
    (0, 8, "SUNRISE", "Rama Navami", "Appearance day of Lord Sri Rama"),
    (0, 14, "SUNRISE", "Hanuman Jayanti / Chaitra Purnima", "Birth festival of Lord Hanuman (North India)"),
    (1, 2, "SUNRISE", "Akshaya Tritiya", "Auspicious day of enduring prosperity & charity"),
    (1, 14, "SUNRISE", "Buddha Purnima / Vaishakha Purnima", "Vaishakha Purnima observance"),
    (3, 1, "SUNRISE", "Rath Yatra", "Chariot festival of Lord Jagannath"),
    (3, 14, "SUNRISE", "Guru Purnima / Vyasa Purnima", "Day honoring spiritual & academic teachers"),
    (4, 4, "SUNRISE", "Nag Panchami", "Shravana Shukla Panchami observance"),
    (4, 14, "SUNRISE", "Raksha Bandhan", "Shravana Purnima sibling bond festival"),
    (4, 22, "MIDNIGHT", "Krishna Janmashtami", "Nishita-kaal observance of Lord Krishna's birth"),
    (5, 3, "SUNRISE", "Ganesh Chaturthi", "Vinayaka Chaturthi — arrival of Lord Ganesha"),
    (5, 13, "SUNRISE", "Anant Chaturdashi", "Concluding day of Ganeshotsav"),
    (6, 0, "SUNRISE", "Sharad Navratri Begins", "Ghatasthapana & nine nights of Devi worship"),
    (6, 7, "SUNRISE", "Maha Ashtami (Durga Ashtami)", "Eighth day of Sharad Navratri"),
    (6, 8, "SUNRISE", "Maha Navami", "Ninth day of Sharad Navratri / Ayudha Puja"),
    (6, 9, "SUNRISE", "Vijayadashami (Dussehra)", "Victory of Dharma — tenth day of Ashwin Shukla"),
    (6, 14, "SUNRISE", "Sharad Purnima (Kojagiri)", "Autumn harvest full moon"),
    (6, 18, "SUNSET", "Karwa Chauth", "Kartika Krishna Chaturthi (Purnimanta) evening moonrise vrat"),
    (6, 27, "SUNSET", "Dhanteras (Dhanatrayodashi)", "Beginning of Deepavali festival & Dhanvantari worship"),
    (6, 28, "SUNRISE", "Naraka Chaturdashi (Chhoti Diwali)", "Fourteenth day of Kartika Krishna (Ashwin Amanta)"),
    (6, 29, "SUNSET", "Diwali (Lakshmi Puja)", "Evening Amavasya worship of Goddess Lakshmi (Kartika Purnimanta / Ashwin Amanta)"),
    (7, 0, "SUNRISE", "Govardhan Puja / Annakut", "Kartika Shukla Pratipada"),
    (7, 1, "SUNRISE", "Bhai Dooj (Yama Dwitiya)", "Sister–brother blessing festival"),
    (7, 5, "SUNRISE", "Chhath Puja", "Surya Shashthi evening arghya"),
    (7, 14, "SUNRISE", "Kartika Purnima / Dev Deepawali", "Sacred lamp festival on Kartika full moon"),
    (10, 4, "SUNRISE", "Vasant Panchami", "Worship of Goddess Saraswati"),
    (10, 28, "MIDNIGHT", "Maha Shivaratri", "Nishita-kaal vigil dedicated to Lord Shiva"),
    (11, 14, "SUNSET", "Holika Dahan", "Evening bonfire on Phalguna Purnima"),
]

# Additional Sankranti festival tags (sign_index entered by Sun -> (title, note))
SANKRANTI_NOTES: dict[int, tuple[str, str]] = {
    0: ("Mesha Sankranti (Baisakhi / Vishu)", "Solar New Year in North/South traditions; harvest festival in Jammu & Punjab"),
    1: ("Vrishabha Sankranti", "Sun enters Taurus"),
    2: ("Mithuna Sankranti", "Sun enters Gemini (Raja Parba)"),
    3: ("Karka Sankranti", "Sun enters Cancer — Vedic Dakshinayana begins"),
    4: ("Simha Sankranti", "Sun enters Leo"),
    5: ("Kanya Sankranti", "Sun enters Virgo (Vishwakarma Puja)"),
    6: ("Tula Sankranti", "Sun enters Libra"),
    7: ("Vrishchika Sankranti", "Sun enters Scorpio"),
    8: ("Dhanu Sankranti", "Sun enters Sagittarius (Dhanurmas / Kharmas begins)"),
    9: ("Makara Sankranti", "Sun enters Capricorn — major harvest & solar festival"),
    10: ("Kumbha Sankranti", "Sun enters Aquarius"),
    11: ("Meena Sankranti", "Sun enters Pisces"),
}

SPECIAL_PRADOSH = {0: "Soma Pradosham", 1: "Bhauma Pradosham", 5: "Shani Pradosham"}


def _drik_sun_moon_fast(jd_ut: float) -> tuple[float, float]:
    from .panchang_full import _SWE_LOCK
    with _SWE_LOCK:
        swe.set_sid_mode(swe.SIDM_LAHIRI, 0.0, 0.0)
        ay = swe.get_ayanamsa_ut(jd_ut)
        sun_t = swe.calc_ut(jd_ut, swe.SUN, swe.FLG_MOSEPH)[0][0]
        moon_t = swe.calc_ut(jd_ut, swe.MOON, swe.FLG_MOSEPH)[0][0]
    return norm360(sun_t - ay), norm360(moon_t - ay)


def _pos_fn_for(method: str):
    if method == "SURYA_SIDDHANTA":
        return lambda jd: _ss_sun_moon(jd)[:2]
    return _drik_sun_moon_fast


def _bisect_root(jd_lo: float, jd_hi: float, angle_fn, target_deg: float) -> float:
    """Find JD where `(angle_fn(jd) - target_deg)` crosses 0 modulo 360 upward."""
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


def _compute_amanta_months(start_d: date, end_d: date, method: str) -> list[dict]:
    """Build exact Amavasya-to-Amavasya Chandramasa intervals covering [start_d, end_d].
    Properly detects Adhika Masa (no solar ingress between two consecutive New Moons)."""
    pos_fn = _pos_fn_for(method)
    elon_fn = lambda jd: norm360(pos_fn(jd)[1] - pos_fn(jd)[0])  # noqa: E731

    jd_start = swe.julday(start_d.year, start_d.month, start_d.day, 0.0) - 40.0
    jd_end = swe.julday(end_d.year, end_d.month, end_d.day, 0.0) + 40.0

    new_moons: list[float] = []
    cur = jd_start
    prev_e = elon_fn(cur)
    while cur < jd_end:
        nxt = cur + 1.0
        nxt_e = elon_fn(nxt)
        # Wrapped across 360 -> 0 (New Moon / Amavasya)
        if prev_e > 300.0 and nxt_e < 60.0:
            nm_jd = _bisect_root(cur, nxt, elon_fn, 0.0)
            new_moons.append(nm_jd)
            cur = nm_jd + 20.0
            prev_e = elon_fn(cur)
            continue
        cur = nxt
        prev_e = nxt_e

    months: list[dict] = []
    for i in range(len(new_moons) - 1):
        nm_s = new_moons[i]
        nm_e = new_moons[i + 1]
        sun_s = int(pos_fn(nm_s)[0] // 30.0) % 12
        sun_e = int(pos_fn(nm_e)[0] // 30.0) % 12
        is_adhika = sun_s == sun_e
        if is_adhika:
            idx = (sun_s + 1) % 12
            name = f"Adhika {LUNAR_MONTHS[idx]}"
        else:
            idx = sun_e % 12
            name = LUNAR_MONTHS[idx]
        months.append({
            "start_jd": nm_s,
            "end_jd": nm_e,
            "amanta_idx": idx,
            "amanta_name": name,
            "is_adhika": is_adhika,
        })
    return months


def _month_for_jd(months: list[dict], jd: float) -> dict:
    for m in months:
        if m["start_jd"] <= jd < m["end_jd"]:
            return m
    return months[-1]


def _purnimanta_label(amanta_m: dict, t_idx: int) -> tuple[int, str]:
    """Convert Amanta month + Tithi index to North Indian Purnimanta month."""
    idx = amanta_m["amanta_idx"]
    if t_idx < 15:
        return idx, amanta_m["amanta_name"]
    p_idx = (idx + 1) % 12
    # In Adhika Masa, both pakshas remain inside the Adhika month for Purnimanta
    if amanta_m["is_adhika"]:
        return idx, amanta_m["amanta_name"]
    return p_idx, LUNAR_MONTHS[p_idx]


def _find_solar_ingresses(year: int, tz: ZoneInfo, method: str) -> list[dict]:
    """Compute exact dates and local times for all 12 sidereal Sankrantis in `year`."""
    pos_fn = _pos_fn_for(method)
    sun_fn = lambda jd: pos_fn(jd)[0]  # noqa: E731

    jd_cur = swe.julday(year, 1, 1, 0.0) - 1.0
    jd_end = swe.julday(year + 1, 1, 2, 0.0)
    prev_sign = int(sun_fn(jd_cur) // 30.0) % 12

    out: list[dict] = []
    while jd_cur < jd_end:
        nxt = jd_cur + 1.0
        nxt_sign = int(sun_fn(nxt) // 30.0) % 12
        if nxt_sign != prev_sign:
            ingress_jd = _bisect_root(jd_cur, nxt, sun_fn, nxt_sign * 30.0)
            dt_loc = _jd_to_local(ingress_jd, tz)
            if dt_loc.year == year:
                title, note = SANKRANTI_NOTES[nxt_sign]
                out.append({
                    "date": dt_loc.date().isoformat(),
                    "time": dt_loc.strftime("%I:%M %p"),
                    "sign_index": nxt_sign,
                    "sign": SIGNS[nxt_sign]["name"],
                    "sanskrit": SIGNS[nxt_sign]["sanskrit"],
                    "title": title,
                    "note": note,
                    "jd": ingress_jd,
                })
            prev_sign = nxt_sign
        jd_cur = nxt
    return out


def _day_snapshot(
    d: date,
    lat: float,
    lon: float,
    tz: ZoneInfo,
    method: str,
    months: list[dict],
    include_ends: bool = True,
) -> dict:
    """Fast daily snapshot for monthly grid & annual festival scan."""
    pos_fn = _pos_fn_for(method)
    local_mid = datetime(d.year, d.month, d.day, 0, 0, 0, tzinfo=tz).astimezone(timezone.utc)
    jd_mid = swe.julday(local_mid.year, local_mid.month, local_mid.day, local_mid.hour + local_mid.minute / 60.0)

    sr = _compute_rise_set(jd_mid, swe.SUN, swe.CALC_RISE, lat, lon)
    ss = _compute_rise_set(jd_mid, swe.SUN, swe.CALC_SET, lat, lon)
    if not sr or not ss:
        sr = jd_mid + 0.25
        ss = jd_mid + 0.75

    wd = d.weekday()
    seg8 = (ss - sr) / 8.0
    rahu = _fmt_range(sr + (RAHU_SEG[wd] - 1) * seg8, sr + RAHU_SEG[wd] * seg8, tz, d)
    yama = _fmt_range(sr + (YAMA_SEG[wd] - 1) * seg8, sr + YAMA_SEG[wd] * seg8, tz, d)
    gulika = _fmt_range(sr + (GULIKA_SEG[wd] - 1) * seg8, sr + GULIKA_SEG[wd] * seg8, tz, d)

    tithi_fn = lambda jd: norm360(pos_fn(jd)[1] - pos_fn(jd)[0])  # noqa: E731
    nak_fn = lambda jd: pos_fn(jd)[1]  # noqa: E731
    yoga_fn = lambda jd: norm360(pos_fn(jd)[0] + pos_fn(jd)[1])  # noqa: E731

    sun_sr, moon_sr = pos_fn(sr)
    t_sr = int(norm360(moon_sr - sun_sr) // 12.0) % 30
    t_end_str = _fmt_time(_jd_to_local(_find_boundary(sr, tithi_fn, 12.0, t_sr, max_hours=36.0), tz), d) if include_ends else ""
    t_paksha = "Shukla" if t_sr < 15 else "Krishna"
    t_short = TITHI_NAMES[t_sr]
    t_full = f"{t_paksha} {t_short}"

    n_sr = int(moon_sr // NAK_SPAN) % 27
    n_end_str = _fmt_time(_jd_to_local(_find_boundary(sr, nak_fn, NAK_SPAN, n_sr, max_hours=36.0), tz), d) if include_ends else ""

    y_sr = int(norm360(sun_sr + moon_sr) // NAK_SPAN) % 27

    # Also evaluate tithi at Arunodaya (96m before sunrise — Vaishnava Ekadashi rule),
    # sunset (+30m), Pradosh (+72m), and local midnight (Nishita)
    t_arunodaya = int(tithi_fn(sr - 96.0 / 1440.0) // 12.0) % 30
    t_sunset = int(tithi_fn(ss + 30.0 / 1440.0) // 12.0) % 30
    t_pradosh = int(tithi_fn(ss + 72.0 / 1440.0) // 12.0) % 30
    t_night = int(tithi_fn(ss + 6.0 / 24.0) // 12.0) % 30
    sun_sign_idx = int(sun_sr // 30.0) % 12

    amanta_m = _month_for_jd(months, sr)
    p_idx, p_name = _purnimanta_label(amanta_m, t_sr)
    amanta_night_m = _month_for_jd(months, ss + 6.0 / 24.0)
    amanta_sunset_m = _month_for_jd(months, ss + 30.0 / 1440.0)

    return {
        "date": d.isoformat(),
        "day": d.day,
        "weekday": VARA_NAMES[wd]["name"],
        "weekday_sanskrit": VARA_NAMES[wd]["sanskrit"],
        "wd_idx": wd,
        "sunrise": _fmt_time(_jd_to_local(sr, tz), d),
        "sunset": _fmt_time(_jd_to_local(ss, tz), d),
        "rahu_kalam": rahu,
        "yamaganda": yama,
        "gulikai_kalam": gulika,
        "sun_sign_idx": sun_sign_idx,
        "tithi_index": t_sr,
        "tithi_short": t_short,
        "tithi_name": t_full,
        "tithi_end": t_end_str,
        "paksha": t_paksha,
        "nak_idx": n_sr,
        "nakshatra": NAKSHATRAS[n_sr]["name"],
        "nakshatra_end": n_end_str,
        "yoga": PANCHANG_YOGAS[y_sr],
        "amanta_idx": amanta_m["amanta_idx"],
        "amanta_month": amanta_m["amanta_name"],
        "is_adhika": amanta_m["is_adhika"],
        "purnimanta_idx": p_idx,
        "purnimanta_month": p_name,
        "_t_arunodaya": t_arunodaya,
        "_t_sunset": t_sunset,
        "_t_pradosh": t_pradosh,
        "_t_night": t_night,
        "_amanta_sunset": amanta_sunset_m,
        "_amanta_night": amanta_night_m,
        "_sr": sr,
    }


def _build_solar_date_map(ingresses: list[dict]) -> dict[str, dict]:
    """Derive exact relative solar-festival dates (Bhogi/Lohri, Mattu/Kanuma, Kaanum, Aadi Perukku)."""
    info: dict[str, dict] = {
        "mesha_date": None,
        "lohri_date": None,
        "mattu_date": None,
        "kaanum_date": None,
        "aadi_perukku_date": None,
        "sankranti_by_date": {},
    }
    for sk in ingresses:
        info["sankranti_by_date"].setdefault(sk["date"], []).append(sk)
        if sk["sign_index"] == 0:  # Mesha Sankranti (Medam 1)
            info["mesha_date"] = sk["date"]
        elif sk["sign_index"] == 9:  # Makara Sankranti
            ms_d = date.fromisoformat(sk["date"])
            info["lohri_date"] = (ms_d - timedelta(days=1)).isoformat()
            info["mattu_date"] = (ms_d + timedelta(days=1)).isoformat()
            info["kaanum_date"] = (ms_d + timedelta(days=2)).isoformat()
        elif sk["sign_index"] == 3:  # Karka Sankranti -> Aadi 18
            info["aadi_perukku_date"] = (date.fromisoformat(sk["date"]) + timedelta(days=17)).isoformat()
    return info


_ALL_HINDU_VRAT_TRADITIONS: tuple[str, ...] = (
    "NORTH_INDIA",
    "JAMMU_KASHMIR",
    "TELUGU_KANNADA",
    "TAMIL",
    "MALAYALAM",
    "MARATHI_GUJARATI",
    "BENGALI_ODIA_ASSAMESE",
    "VAISHNAVA",
)


def _normalize_tradition(tradition: str | None) -> str:
    if not tradition:
        return "ALL"
    t = tradition.strip().upper()
    return t if (t == "ALL" or t in TRADITION_MAP) else "ALL"


def _collect_tags_for_day(
    snap: dict,
    prev_snap: dict | None,
    solar_map: dict[str, dict],
) -> list[dict]:
    """Attach multi-tradition festival & vrat tags to a single day."""
    tags: list[dict] = []
    seen: set[tuple[str, str]] = set()

    def add_tag(
        title: str,
        category: str,
        detail: str = "",
        traditions: tuple[str, ...] | list[str] = _ALL_HINDU_VRAT_TRADITIONS,
        extra: dict | None = None,
    ) -> None:
        key = (category, title)
        if key in seen:
            return
        seen.add(key)
        t_ids = list(dict.fromkeys(traditions))
        item = {
            "title": title,
            "category": category,
            "detail": detail,
            "traditions": t_ids,
            "tradition_labels": format_tradition_labels(t_ids),
        }
        if extra:
            item.update(extra)
        tags.append(item)

    t_sr = snap["tithi_index"]
    a_idx = snap["amanta_idx"]
    paksha = snap["paksha"]
    is_adhika = snap["is_adhika"]
    sun_sign = snap["sun_sign_idx"]
    nak_idx = snap["nak_idx"]
    wd_idx = snap["wd_idx"]
    prev_t = prev_snap["tithi_index"] if prev_snap else None
    t_end_note = f" (upto {snap['tithi_end']})" if snap["tithi_end"] else ""
    d_obj = date.fromisoformat(snap["date"])

    # 1. Ekadashi (Smarta Udaya Tithi + Vaishnava/ISKCON Arunodaya Shuddha check)
    if t_sr in (10, 25) and prev_t != t_sr:
        if is_adhika:
            ek_name = "Padmini Ekadashi" if t_sr == 10 else "Parama Ekadashi"
        else:
            ek_name = EKADASHI_NAMES[(a_idx, paksha)]
        if t_sr == 10 and sun_sign == 8 and not is_adhika:
            ek_name = f"{ek_name} (Vaikuntha Ekadashi)"
        # Arunodaya check: Dashami (9 or 24) lingering 96 min before sunrise -> Vaishnava shifts +1 day
        is_viddha = snap["_t_arunodaya"] in (9, 24)
        vaishnava_date = (d_obj + timedelta(days=1)).isoformat() if is_viddha else snap["date"]
        ek_detail = f"{snap['purnimanta_month']} {paksha} Ekadashi{t_end_note}"
        if is_viddha:
            ek_detail += f" · Smarta: {snap['date']} | Vaishnava / ISKCON: {vaishnava_date} (Dashami at Arunodaya)"
        add_tag(
            ek_name,
            "EKADASHI",
            ek_detail,
            _ALL_HINDU_VRAT_TRADITIONS,
            extra={
                "smarta_date": snap["date"],
                "vaishnava_date": vaishnava_date,
                "is_vaishnava_shifted": is_viddha,
            },
        )
        # Also flag Vaikuntha Ekadashi inside Major Festivals for South/Vaishnava
        if t_sr == 10 and sun_sign == 8 and not is_adhika:
            add_tag(
                "Vaikuntha Ekadashi / Mukkoti Ekadashi",
                "MAJOR",
                f"Dhanurmasam Shukla Ekadashi — major temple observance (Tirumala, Srirangam){' · Vaishnava: ' + vaishnava_date if is_viddha else ''}",
                ("TELUGU_KANNADA", "TAMIL", "VAISHNAVA"),
            )

    # 2. Pradosham (Trayodashi at Pradosh Kaal ~72m after sunset)
    if snap["_t_pradosh"] in (12, 27):
        p_label = SPECIAL_PRADOSH.get(wd_idx, f"{paksha} Pradosham")
        if wd_idx not in SPECIAL_PRADOSH:
            p_paksha = "Shukla" if snap["_t_pradosh"] == 12 else "Krishna"
            p_label = f"{p_paksha} Pradosham"
        add_tag(
            p_label,
            "PRADOSHAM",
            f"Trayodashi active at Pradosh Kaal ({snap['sunset']}+)",
            ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "TAMIL", "MALAYALAM", "MARATHI_GUJARATI"),
        )

    # 3. Chaturthi Vrats
    if t_sr == 3 and prev_t != 3:
        add_tag(
            "Vinayaka Chaturthi",
            "CHATURTHI",
            f"Shukla Chaturthi{t_end_note}",
            ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "TAMIL", "MARATHI_GUJARATI", "MALAYALAM"),
        )
    if snap["_t_sunset"] == 18 and (not prev_snap or prev_snap["_t_sunset"] != 18):
        add_tag(
            "Sankashti Chaturthi",
            "CHATURTHI",
            "Krishna Chaturthi at evening moonrise",
            ("NORTH_INDIA", "JAMMU_KASHMIR", "TELUGU_KANNADA", "TAMIL", "MARATHI_GUJARATI"),
        )

    # 4. Purnima & Amavasya
    if t_sr == 14 and prev_t != 14:
        add_tag(f"{snap['amanta_month']} Purnima", "PURNIMA_AMAVASYA", f"Full Moon{t_end_note}", ALL_TRADITION_IDS)
    if t_sr == 29 and prev_t != 29:
        add_tag(f"{snap['amanta_month']} Amavasya", "PURNIMA_AMAVASYA", f"New Moon{t_end_note}", ALL_TRADITION_IDS)

    # 5. Monthly minor vrats
    if snap["_t_night"] == 28 and (not prev_snap or prev_snap["_t_night"] != 28):
        add_tag("Masik Shivaratri", "VRAT", "Krishna Chaturdashi Nishita observance", _ALL_HINDU_VRAT_TRADITIONS)
    if t_sr == 7 and prev_t != 7:
        add_tag("Masik Durgashtami", "VRAT", f"Shukla Ashtami{t_end_note}", ("NORTH_INDIA", "JAMMU_KASHMIR", "BENGALI_ODIA_ASSAMESE"))
    if t_sr == 22 and prev_t != 22:
        add_tag("Kalashtami", "VRAT", f"Krishna Ashtami{t_end_note}", ("NORTH_INDIA", "JAMMU_KASHMIR"))

    # 6. Multi-tradition Lunar Festivals (skip Adhika Masa for annual festivals)
    for m_idx, target_t, rule, title, note, trads in LUNAR_TRADITION_FESTIVALS:
        if rule == "SUNRISE":
            is_udaya = (not is_adhika) and a_idx == m_idx and t_sr == target_t and prev_t != target_t
            is_kshaya = (
                (not is_adhika)
                and a_idx == m_idx
                and prev_t is not None
                and ((target_t - prev_t) % 30 == 1)
                and ((t_sr - target_t) % 30 == 1)
            )
            if is_udaya:
                add_tag(title, "MAJOR", note, trads)
            elif is_kshaya:
                add_tag(title, "MAJOR", f"{note} (Kshaya Tithi — spanned between sunrises)", trads)
        elif rule == "SUNSET":
            am_s = snap["_amanta_sunset"]
            if (not am_s["is_adhika"]) and am_s["amanta_idx"] == m_idx and snap["_t_sunset"] == target_t:
                if not prev_snap or prev_snap["_t_sunset"] != target_t:
                    add_tag(title, "MAJOR", note, trads)
        elif rule == "MIDNIGHT":
            am_n = snap["_amanta_night"]
            if (not am_n["is_adhika"]) and am_n["amanta_idx"] == m_idx and snap["_t_night"] == target_t:
                if not prev_snap or prev_snap["_t_night"] != target_t:
                    add_tag(title, "MAJOR", note, trads)

    # 7. Weekday / Solar / Nakshatra Regional Festivals
    # Varalakshmi Vratam: Friday in Shravana Shukla Paksha (week before Purnima)
    if (not is_adhika) and a_idx == 4 and wd_idx == 4 and 8 <= t_sr <= 14:
        add_tag("Varalakshmi Vratam", "MAJOR", "Shravana Shukla Friday before Purnima (Telugu, Kannada & Tamil)", ("TELUGU_KANNADA", "TAMIL"))

    # Tamil solar-month Purnima / Amavasya festivals
    if t_sr == 14 and prev_t != 14:
        if sun_sign == 9:
            add_tag("Thaipusam", "MAJOR", "Thai Purnima (Pushya) — major Lord Murugan festival", ("TAMIL",))
        elif sun_sign == 11:
            add_tag("Panguni Uthiram", "MAJOR", "Panguni Purnima (Uttara Phalguni) — celestial wedding festival", ("TAMIL",))
        elif sun_sign == 0:
            add_tag("Chitra Pournami", "MAJOR", "Chithirai Purnima observance in Tamil tradition", ("TAMIL",))
        elif sun_sign == 1:
            add_tag("Vaikasi Visakam", "MAJOR", "Vaikasi Purnima (Vishakha) — birth star of Lord Murugan", ("TAMIL",))
        elif sun_sign == 7:
            add_tag("Karthigai Deepam", "MAJOR", "Karthigai Purnima (Krittika) — sacred festival of lamps", ("TAMIL",))
        elif sun_sign == 10:
            add_tag("Attukal Pongala", "MAJOR", "Kumbham Purnima (Purva Phalguni) women's offering in Kerala", ("MALAYALAM",))
    if t_sr == 29 and prev_t != 29 and sun_sign == 8:
        add_tag("Tamil Hanumath Jayanti", "MAJOR", "Margazhi Amavasya (Mula) observance in Tamil Nadu", ("TAMIL",))

    # Malayalam Nakshatra festivals: Onam (Chingam + Shravana) & Thrissur Pooram (Medam + Purva Phalguni)
    prev_nak = prev_snap["nak_idx"] if prev_snap else None
    if sun_sign == 4 and nak_idx == 21 and prev_nak != 21:
        add_tag("Onam (Thiruvonam)", "MAJOR", "Kerala harvest festival — Shravana star in Chingam (Simha) month", ("MALAYALAM",))
    if sun_sign == 0 and nak_idx == 10 and prev_nak != 10:
        mesha_d = date.fromisoformat(solar_map["mesha_date"]) if solar_map.get("mesha_date") else None
        if mesha_d is None or 0 <= (d_obj - mesha_d).days < 26:
            add_tag("Thrissur Pooram", "MAJOR", "Medam Pooram temple festival in Kerala (Purva Phalguni)", ("MALAYALAM",))

    # 8. Relative Solar Dates (Lohri/Bhogi, Mattu Pongal/Kanuma, Kaanum Pongal, Aadi Perukku)
    if solar_map["lohri_date"] and snap["date"] == solar_map["lohri_date"]:
        add_tag("Lohri / Bhogi", "MAJOR", "Eve of Makara Sankranti — Lohri (J&K, Punjab, Sikh) & Bhogi (Telugu, Tamil)", ("NORTH_INDIA", "JAMMU_KASHMIR", "SIKH", "TELUGU_KANNADA", "TAMIL"))
    if solar_map["mattu_date"] and snap["date"] == solar_map["mattu_date"]:
        add_tag("Mattu Pongal / Kanuma", "MAJOR", "Day after Makara Sankranti — cattle harvest festival (Tamil & Telugu)", ("TAMIL", "TELUGU_KANNADA"))
    if solar_map["kaanum_date"] and snap["date"] == solar_map["kaanum_date"]:
        add_tag("Kaanum Pongal / Mukkanuma", "MAJOR", "Final day of Pongal / Sankranti celebrations", ("TAMIL", "TELUGU_KANNADA"))
    if solar_map["aadi_perukku_date"] and snap["date"] == solar_map["aadi_perukku_date"]:
        add_tag("Aadi Perukku (Aadi 18)", "MAJOR", "Tamil monsoon river-gratitude festival (18th day of Aadi)", ("TAMIL",))

    # 9. Sankrantis (Solar Ingresses)
    for sk in solar_map["sankranti_by_date"].get(snap["date"], []):
        s_title, s_detail, s_trads = SANKRANTI_TRADITION_MAP[sk["sign_index"]]
        detail = f"Ingress at {sk['time']} — {s_detail}"
        add_tag(s_title, "SANKRANTI", detail, s_trads)
        if sk["sign_index"] in (0, 9):
            add_tag(s_title, "MAJOR", detail, s_trads)

    return tags


def _filter_tags_by_tradition(tags: list[dict], tradition: str) -> list[dict]:
    if tradition == "ALL":
        return tags
    return [t for t in tags if tradition in t.get("traditions", ())]


def _samvat_summary(d: date, amanta_idx: int) -> dict:
    is_before_ugadi = (d.month < 3) or (d.month == 3 and d.day < 20) or (amanta_idx >= 9 and d.month <= 4)
    adj = 1 if is_before_ugadi else 0
    shaka = d.year - 78 - adj
    vikram = d.year + 57 - adj
    samvatsara = SAMVATSARA_60[(shaka - 1939 + 30) % 60]
    return {"shaka_samvat": shaka, "vikram_samvat": vikram, "samvatsara": samvatsara}


def compute_monthly_panchang(
    year: int,
    month: int,
    lat: float,
    lon: float,
    iana_tz: str = "Asia/Kolkata",
    method: str = "SURYA_SIDDHANTA",
    tradition: str = "ALL",
) -> dict:
    """Compute full monthly calendar grid with Tithi, Nakshatra, Yoga, Sunrise/Sunset,
    Rahu Kalam, Purnimanta/Amanta months, and multi-tradition festival/vrat tags."""
    tz = ZoneInfo(iana_tz)
    method_key = "SURYA_SIDDHANTA" if method.upper() != "DRIK_GANITA" else "DRIK_GANITA"
    trad_key = _normalize_tradition(tradition)
    _, num_days = calendar.monthrange(year, month)

    first_d = date(year, month, 1)
    last_d = date(year, month, num_days)
    prev_d = first_d - timedelta(days=1)

    months = _compute_amanta_months(prev_d, last_d, method_key)
    ingresses = _find_solar_ingresses(year, tz, method_key)
    solar_map = _build_solar_date_map(ingresses)

    prev_snap = _day_snapshot(prev_d, lat, lon, tz, method_key, months)
    days_out: list[dict] = []
    for day_num in range(1, num_days + 1):
        d = date(year, month, day_num)
        snap = _day_snapshot(d, lat, lon, tz, method_key, months)
        all_tags = _collect_tags_for_day(snap, prev_snap, solar_map)
        days_out.append({
            "date": snap["date"],
            "day": snap["day"],
            "weekday": snap["weekday"],
            "weekday_sanskrit": snap["weekday_sanskrit"],
            "sunrise": snap["sunrise"],
            "sunset": snap["sunset"],
            "rahu_kalam": snap["rahu_kalam"],
            "yamaganda": snap["yamaganda"],
            "gulikai_kalam": snap["gulikai_kalam"],
            "tithi_index": snap["tithi_index"],
            "tithi_short": snap["tithi_short"],
            "tithi_name": snap["tithi_name"],
            "tithi_end": snap["tithi_end"],
            "paksha": snap["paksha"],
            "nakshatra": snap["nakshatra"],
            "nakshatra_end": snap["nakshatra_end"],
            "yoga": snap["yoga"],
            "amanta_month": snap["amanta_month"],
            "purnimanta_month": snap["purnimanta_month"],
            "is_adhika": snap["is_adhika"],
            "tags": _filter_tags_by_tradition(all_tags, trad_key),
        })
        prev_snap = snap

    amanta_span = list(dict.fromkeys(x["amanta_month"] for x in days_out))
    purnimanta_span = list(dict.fromkeys(x["purnimanta_month"] for x in days_out))
    mid_snap = days_out[min(14, len(days_out) - 1)]
    mid_amanta_idx = LUNAR_MONTHS.index(mid_snap["amanta_month"].replace("Adhika ", ""))
    samvat = _samvat_summary(date(year, month, 15), mid_amanta_idx)
    first_wd_sun0 = (first_d.weekday() + 1) % 7

    return {
        "year": year,
        "month": month,
        "month_name": calendar.month_name[month],
        "num_days": num_days,
        "first_weekday_sun0": first_wd_sun0,
        "timezone": iana_tz,
        "latitude": lat,
        "longitude": lon,
        "method": method_key,
        "method_label": "Surya Siddhanta (Classical)" if method_key == "SURYA_SIDDHANTA" else "Drik Ganita (Swiss Ephemeris)",
        "selected_tradition": trad_key,
        "traditions": TRADITIONS,
        "samvat": samvat,
        "amanta_months": amanta_span,
        "purnimanta_months": purnimanta_span,
        "days": days_out,
        "note": (
            "Dates reflect local sunrise (Udaya Tithi), Arunodaya (Vaishnava Ekadashi), sunset (Pradosh/Sankashti/Diwali), "
            "and Nishita rules across all 10 Indian regional & sectarian traditions."
        ),
    }


def compute_annual_festivals(
    year: int,
    lat: float,
    lon: float,
    iana_tz: str = "Asia/Kolkata",
    method: str = "SURYA_SIDDHANTA",
    tradition: str = "ALL",
) -> dict:
    """Compute categorized annual calendar of Festivals, Vrats, Ekadashis (with Smarta vs
    Vaishnava Arunodaya dates), and all 12 Sankrantis across all 10 Indian traditions."""
    tz = ZoneInfo(iana_tz)
    method_key = "SURYA_SIDDHANTA" if method.upper() != "DRIK_GANITA" else "DRIK_GANITA"
    trad_key = _normalize_tradition(tradition)

    start_d = date(year, 1, 1)
    end_d = date(year, 12, 31)
    prev_d = start_d - timedelta(days=1)

    months = _compute_amanta_months(prev_d, end_d, method_key)
    ingresses = _find_solar_ingresses(year, tz, method_key)
    solar_map = _build_solar_date_map(ingresses)

    all_categories: dict[str, list[dict]] = {
        "major_festivals": [],
        "ekadashi": [],
        "pradosham": [],
        "chaturthi": [],
        "purnima_amavasya": [],
        "sankranti": [],
    }
    counts_by_tradition: dict[str, int] = {tid: 0 for tid in ALL_TRADITION_IDS}

    prev_snap = _day_snapshot(prev_d, lat, lon, tz, method_key, months, include_ends=False)
    d = start_d
    while d <= end_d:
        snap = _day_snapshot(d, lat, lon, tz, method_key, months, include_ends=False)
        tags = _collect_tags_for_day(snap, prev_snap, solar_map)
        for t in tags:
            entry = {
                "date": snap["date"],
                "weekday": snap["weekday"],
                "title": t["title"],
                "detail": t["detail"],
                "tithi": snap["tithi_name"],
                "nakshatra": snap["nakshatra"],
                "amanta_month": snap["amanta_month"],
                "purnimanta_month": snap["purnimanta_month"],
                "sunrise": snap["sunrise"],
                "traditions": t.get("traditions", []),
                "tradition_labels": t.get("tradition_labels", []),
            }
            if "smarta_date" in t:
                entry["smarta_date"] = t["smarta_date"]
                entry["vaishnava_date"] = t["vaishnava_date"]
                entry["is_vaishnava_shifted"] = t["is_vaishnava_shifted"]

            cat = t["category"]
            if cat == "MAJOR":
                for tid in entry["traditions"]:
                    if tid in counts_by_tradition:
                        counts_by_tradition[tid] += 1
                all_categories["major_festivals"].append(entry)
            elif cat == "EKADASHI":
                all_categories["ekadashi"].append(entry)
            elif cat == "PRADOSHAM":
                all_categories["pradosham"].append(entry)
            elif cat == "CHATURTHI":
                all_categories["chaturthi"].append(entry)
            elif cat == "PURNIMA_AMAVASYA":
                all_categories["purnima_amavasya"].append(entry)
            elif cat == "SANKRANTI":
                all_categories["sankranti"].append(entry)
        prev_snap = snap
        d += timedelta(days=1)

    if trad_key == "ALL":
        categories = all_categories
    else:
        categories = {
            k: [e for e in v if trad_key in e.get("traditions", [])]
            for k, v in all_categories.items()
        }

    vaishnava_shifts = sum(1 for e in categories["ekadashi"] if e.get("is_vaishnava_shifted"))

    return {
        "year": year,
        "timezone": iana_tz,
        "latitude": lat,
        "longitude": lon,
        "method": method_key,
        "method_label": "Surya Siddhanta (Classical)" if method_key == "SURYA_SIDDHANTA" else "Drik Ganita (Swiss Ephemeris)",
        "selected_tradition": trad_key,
        "traditions": TRADITIONS,
        "counts": {k: len(v) for k, v in categories.items()},
        "counts_by_tradition": counts_by_tradition,
        "total_major_all_traditions": len(all_categories["major_festivals"]),
        "vaishnava_shifts": vaishnava_shifts,
        **categories,
        "note": (
            "Includes 10 Indian regional & sectarian traditions (North Indian Purnimanta, Jammu/Rajouri & Kashmiri, "
            "Telugu & Kannada Amanta, Tamil Solar, Malayalam Solar, Marathi & Gujarati, Bengali/Odia/Assamese, Sikh, Jain, "
            "and Vaishnava / ISKCON). Ekadashi dates show Smarta vs Vaishnava Arunodaya (sunrise − 96 min) checks."
        ),
    }
