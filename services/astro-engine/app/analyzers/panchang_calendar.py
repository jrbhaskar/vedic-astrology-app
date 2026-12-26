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

    # Also evaluate tithi at sunset (+30m for Pradosh) and local midnight (Nishita)
    t_sunset = int(tithi_fn(ss + 30.0 / 1440.0) // 12.0) % 30
    t_pradosh = int(tithi_fn(ss + 72.0 / 1440.0) // 12.0) % 30
    # Local night midpoint (~6h after sunset)
    t_night = int(tithi_fn(ss + 6.0 / 24.0) // 12.0) % 30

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
        "tithi_index": t_sr,
        "tithi_short": t_short,
        "tithi_name": t_full,
        "tithi_end": t_end_str,
        "paksha": t_paksha,
        "nakshatra": NAKSHATRAS[n_sr]["name"],
        "nakshatra_end": n_end_str,
        "yoga": PANCHANG_YOGAS[y_sr],
        "amanta_idx": amanta_m["amanta_idx"],
        "amanta_month": amanta_m["amanta_name"],
        "is_adhika": amanta_m["is_adhika"],
        "purnimanta_idx": p_idx,
        "purnimanta_month": p_name,
        "_t_sunset": t_sunset,
        "_t_pradosh": t_pradosh,
        "_t_night": t_night,
        "_amanta_sunset": amanta_sunset_m,
        "_amanta_night": amanta_night_m,
        "_sr": sr,
    }


def _collect_tags_for_day(
    snap: dict,
    prev_snap: dict | None,
    sankranti_by_date: dict[str, list[dict]],
    lohri_date: str | None,
) -> list[dict]:
    """Attach festival & vrat tags to a single day (deduped by category/title)."""
    tags: list[dict] = []
    seen: set[tuple[str, str]] = set()

    def add_tag(title: str, category: str, detail: str = "") -> None:
        key = (category, title)
        if key in seen:
            return
        seen.add(key)
        tags.append({"title": title, "category": category, "detail": detail})

    t_sr = snap["tithi_index"]
    a_idx = snap["amanta_idx"]
    paksha = snap["paksha"]
    is_adhika = snap["is_adhika"]
    prev_t = prev_snap["tithi_index"] if prev_snap else None
    t_end_note = f" (upto {snap['tithi_end']})" if snap["tithi_end"] else ""

    # 1. Ekadashi (Udaya Tithi — skip duplicate day if previous sunrise also had same Ekadashi)
    if t_sr in (10, 25) and (prev_t != t_sr):
        if is_adhika:
            ek_name = "Padmini Ekadashi" if t_sr == 10 else "Parama Ekadashi"
        else:
            ek_name = EKADASHI_NAMES[(a_idx, paksha)]
        add_tag(ek_name, "EKADASHI", f"{snap['purnimanta_month']} {paksha} Ekadashi{t_end_note}")

    # 2. Pradosham (Trayodashi at Pradosh Kaal ~72m after sunset)
    if snap["_t_pradosh"] in (12, 27):
        p_label = SPECIAL_PRADOSH.get(snap["wd_idx"], f"{paksha} Pradosham")
        if snap["wd_idx"] not in SPECIAL_PRADOSH:
            p_paksha = "Shukla" if snap["_t_pradosh"] == 12 else "Krishna"
            p_label = f"{p_paksha} Pradosham"
        add_tag(p_label, "PRADOSHAM", f"Trayodashi active at Pradosh Kaal ({snap['sunset']}+)")

    # 3. Chaturthi Vrats
    if t_sr == 3 and prev_t != 3:
        add_tag("Vinayaka Chaturthi", "CHATURTHI", f"Shukla Chaturthi{t_end_note}")
    if snap["_t_sunset"] == 18 and (not prev_snap or prev_snap["_t_sunset"] != 18):
        add_tag("Sankashti Chaturthi", "CHATURTHI", "Krishna Chaturthi at evening moonrise")

    # 4. Purnima & Amavasya
    if t_sr == 14 and prev_t != 14:
        add_tag(f"{snap['amanta_month']} Purnima", "PURNIMA_AMAVASYA", f"Full Moon{t_end_note}")
    if t_sr == 29 and prev_t != 29:
        add_tag(f"{snap['amanta_month']} Amavasya", "PURNIMA_AMAVASYA", f"New Moon{t_end_note}")

    # 5. Monthly minor vrats
    if snap["_t_night"] == 28 and (not prev_snap or prev_snap["_t_night"] != 28):
        add_tag("Masik Shivaratri", "VRAT", "Krishna Chaturdashi Nishita observance")
    if t_sr == 7 and prev_t != 7:
        add_tag("Masik Durgashtami", "VRAT", f"Shukla Ashtami{t_end_note}")
    if t_sr == 22 and prev_t != 22:
        add_tag("Kalashtami", "VRAT", f"Krishna Ashtami{t_end_note}")

    # 6. Major Lunar Festivals (skip Adhika Masa for annual festivals)
    for m_idx, target_t, rule, title, note in LUNAR_FESTIVALS:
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
                add_tag(title, "MAJOR", note)
            elif is_kshaya:
                add_tag(title, "MAJOR", f"{note} (Kshaya Tithi — spanned between sunrises)")
        elif rule == "SUNSET":
            am_s = snap["_amanta_sunset"]
            if (not am_s["is_adhika"]) and am_s["amanta_idx"] == m_idx and snap["_t_sunset"] == target_t:
                if not prev_snap or prev_snap["_t_sunset"] != target_t:
                    add_tag(title, "MAJOR", note)
        elif rule == "MIDNIGHT":
            am_n = snap["_amanta_night"]
            if (not am_n["is_adhika"]) and am_n["amanta_idx"] == m_idx and snap["_t_night"] == target_t:
                if not prev_snap or prev_snap["_t_night"] != target_t:
                    add_tag(title, "MAJOR", note)

    # Rangwali Holi (Chaitra Krishna Pratipada — day immediately after Phalguna Purnima)
    if (not is_adhika) and a_idx == 11 and t_sr == 15 and prev_t != 15:
        add_tag("Rangwali Holi (Dhulandi)", "MAJOR", "Festival of colors — day after Holika Dahan")

    # 7. Lohri (eve of Makara Sankranti — important across Jammu, Rajouri & Punjab!)
    if lohri_date and snap["date"] == lohri_date:
        add_tag("Lohri", "MAJOR", "Winter bonfire festival on the eve of Makara Sankranti (Jammu / Punjab)")

    # 8. Sankrantis
    for sk in sankranti_by_date.get(snap["date"], []):
        add_tag(sk["title"], "SANKRANTI", f"Ingress at {sk['time']} — {sk['note']}")
        if sk["sign_index"] in (0, 9):
            add_tag(sk["title"], "MAJOR", f"Ingress at {sk['time']} — {sk['note']}")

    return tags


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
) -> dict:
    """Compute full monthly calendar grid with Tithi, Nakshatra, Yoga, Sunrise/Sunset,
    Rahu Kalam, Purnimanta/Amanta months, and festival/vrat tags."""
    tz = ZoneInfo(iana_tz)
    method_key = "SURYA_SIDDHANTA" if method.upper() != "DRIK_GANITA" else "DRIK_GANITA"
    _, num_days = calendar.monthrange(year, month)

    first_d = date(year, month, 1)
    last_d = date(year, month, num_days)
    prev_d = first_d - timedelta(days=1)

    months = _compute_amanta_months(prev_d, last_d, method_key)
    ingresses = _find_solar_ingresses(year, tz, method_key)
    sankranti_by_date: dict[str, list[dict]] = {}
    lohri_date = None
    for sk in ingresses:
        sankranti_by_date.setdefault(sk["date"], []).append(sk)
        if sk["sign_index"] == 9:
            lohri_date = (date.fromisoformat(sk["date"]) - timedelta(days=1)).isoformat()

    prev_snap = _day_snapshot(prev_d, lat, lon, tz, method_key, months)
    days_out: list[dict] = []
    for day_num in range(1, num_days + 1):
        d = date(year, month, day_num)
        snap = _day_snapshot(d, lat, lon, tz, method_key, months)
        tags = _collect_tags_for_day(snap, prev_snap, sankranti_by_date, lohri_date)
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
            "tags": tags,
        })
        prev_snap = snap

    # Distinct months spanned in this Gregorian month
    amanta_span = list(dict.fromkeys(x["amanta_month"] for x in days_out))
    purnimanta_span = list(dict.fromkeys(x["purnimanta_month"] for x in days_out))
    mid_snap = days_out[min(14, len(days_out) - 1)]
    mid_amanta_idx = LUNAR_MONTHS.index(mid_snap["amanta_month"].replace("Adhika ", ""))
    samvat = _samvat_summary(date(year, month, 15), mid_amanta_idx)

    # First weekday column (0=Sunday .. 6=Saturday for standard calendar grid)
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
        "samvat": samvat,
        "amanta_months": amanta_span,
        "purnimanta_months": purnimanta_span,
        "days": days_out,
        "note": (
            "Dates reflect local sunrise (Udaya Tithi), sunset (Pradosh/Sankashti/Diwali), and Nishita rules for the selected location. "
            "Surya Siddhanta and Drik Ganita may occasionally differ by 1 day near boundary transitions."
        ),
    }


def compute_annual_festivals(
    year: int,
    lat: float,
    lon: float,
    iana_tz: str = "Asia/Kolkata",
    method: str = "SURYA_SIDDHANTA",
) -> dict:
    """Compute categorized annual calendar of Major Festivals, Ekadashis, Pradoshams,
    Chaturthi Vrats, Purnima/Amavasya, and all 12 Sankrantis."""
    tz = ZoneInfo(iana_tz)
    method_key = "SURYA_SIDDHANTA" if method.upper() != "DRIK_GANITA" else "DRIK_GANITA"

    start_d = date(year, 1, 1)
    end_d = date(year, 12, 31)
    prev_d = start_d - timedelta(days=1)

    months = _compute_amanta_months(prev_d, end_d, method_key)
    ingresses = _find_solar_ingresses(year, tz, method_key)
    sankranti_by_date: dict[str, list[dict]] = {}
    lohri_date = None
    for sk in ingresses:
        sankranti_by_date.setdefault(sk["date"], []).append(sk)
        if sk["sign_index"] == 9:
            lohri_date = (date.fromisoformat(sk["date"]) - timedelta(days=1)).isoformat()

    categories: dict[str, list[dict]] = {
        "major_festivals": [],
        "ekadashi": [],
        "pradosham": [],
        "chaturthi": [],
        "purnima_amavasya": [],
        "sankranti": [],
    }

    prev_snap = _day_snapshot(prev_d, lat, lon, tz, method_key, months, include_ends=False)
    d = start_d
    while d <= end_d:
        snap = _day_snapshot(d, lat, lon, tz, method_key, months, include_ends=False)
        tags = _collect_tags_for_day(snap, prev_snap, sankranti_by_date, lohri_date)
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
            }
            cat = t["category"]
            if cat == "MAJOR":
                categories["major_festivals"].append(entry)
            elif cat == "EKADASHI":
                categories["ekadashi"].append(entry)
            elif cat == "PRADOSHAM":
                categories["pradosham"].append(entry)
            elif cat == "CHATURTHI":
                categories["chaturthi"].append(entry)
            elif cat == "PURNIMA_AMAVASYA":
                categories["purnima_amavasya"].append(entry)
            elif cat == "SANKRANTI":
                categories["sankranti"].append(entry)
        prev_snap = snap
        d += timedelta(days=1)

    return {
        "year": year,
        "timezone": iana_tz,
        "latitude": lat,
        "longitude": lon,
        "method": method_key,
        "method_label": "Surya Siddhanta (Classical)" if method_key == "SURYA_SIDDHANTA" else "Drik Ganita (Swiss Ephemeris)",
        "counts": {k: len(v) for k, v in categories.items()},
        **categories,
        "note": (
            "Computed specifically for the selected city's local sunrise, sunset, and midnight times. "
            "North India (incl. Jammu & Rajouri) observes Purnimanta months; South India & Kanchi Peetha observe Amanta months. "
            "Ekadashi and festival observance may vary by one day across Smarta / Vaishnava Sampradayas or Surya Siddhanta vs Drik Ganita."
        ),
    }
