"""Diksha (Initiation) Muhurat Calculator, Annual Diksha Tithis & Parvas,
Vrata / Mala Diksha Planner (13 traditions), and Custom Reverse Date Calculator.

Computes all dates deterministically using Surya Siddhanta or Drik Ganita
(Swiss Ephemeris). Reuses existing helpers from `muhurat_suite` and
`panchang_calendar` to keep astronomy consistent across Spanchang.
"""

from __future__ import annotations

from datetime import date, timedelta
from zoneinfo import ZoneInfo

from ..constants import NAKSHATRAS, SIGNS
from ..ephemeris import NAK_SPAN, norm360
from .muhurat_suite import (
    RAHU_SEG,
    RICTA_TITHIS_0,
    _ang_diff,
    _detect_yogas,
    _eval_person_bala,
    _fmt_range,
    _sidereal_jup_ven_sun,
    _sunrise_snapshot,
)
from .panchang_calendar import compute_annual_festivals

# Classical lineage rules for Mantra / Guru Diksha (0-indexed tithi 0..29, weekday Mon=0..Sun=6, nakshatra 0..26)
DIKSHA_GOOD_NAKS = {0, 3, 4, 6, 7, 11, 12, 13, 14, 16, 20, 21, 22, 23, 25, 26}

DIKSHA_LINEAGES: dict[str, dict] = {
    "GENERAL_VEDIC": {
        "label": "General / Vedic (Smarta)",
        "good_tithis_0": {1, 2, 4, 6, 9, 10, 11, 12, 14},  # Shukla 2,3,5,7,10,11,12,13,Purnima
        "allow_krishna": False,
        "good_wd": {0, 2, 3, 4},  # Mon, Wed, Thu, Fri
        "conditional_wd": {6},    # Sun (accepted for Surya/Gayatri)
        "avoid_wd": {1, 5},       # Tue, Sat
        "note": "Favors Shukla Paksha (Dwitiya, Tritiya, Panchami, Saptami, Dashami, Ekadashi, Dwadashi, Trayodashi, Purnima), Uttarayana, Mon/Wed/Thu/Fri, and avoiding Kharmas, Guru/Shukra Asta & Rikta tithis. Confirm Mantra-Akshara suitability directly with your Guru.",
    },
    "VAISHNAVA": {
        "label": "Vaishnava / Narayana",
        "good_tithis_0": {1, 2, 4, 6, 9, 10, 11, 14},  # Shukla 2,3,5,7,10,11,12,Purnima
        "allow_krishna": False,
        "good_wd": {0, 2, 3, 4},
        "conditional_wd": {6},
        "avoid_wd": {1, 5},
        "note": "Especially honors Shukla Ekadashi, Dwadashi, Purnima, and Shravana/Revati/Pushya Nakshatras. Avoids Amavasya, Rikta tithis, and Guru/Shukra Asta.",
    },
    "SHAIVA": {
        "label": "Shaiva / Shiva Lineage",
        "good_tithis_0": {1, 2, 4, 6, 9, 10, 11, 12, 14, 16, 17, 19, 21, 24, 25, 27},
        "allow_krishna": True,
        "good_wd": {0, 2, 3, 4},
        "conditional_wd": {6},
        "avoid_wd": {1, 5},
        "note": "Honors Somavara (Monday), Trayodashi (Pradosha), Panchami, Ekadashi, and Purnima. Selected Krishna Paksha tithis are permitted in Shaiva/Agama lineages; confirm with Acharya.",
    },
    "SHAKTA_TANTRIC": {
        "label": "Shakta / Tantric",
        "good_tithis_0": {1, 2, 4, 6, 7, 8, 9, 10, 12, 14, 16, 17, 19, 21, 22, 24, 25, 27, 28, 29},
        "allow_krishna": True,
        "good_wd": {0, 2, 3, 4, 6},
        "conditional_wd": {1},
        "avoid_wd": {5},
        "note": "Includes lineage-specific exceptions (such as Ashtami, Navami, Chaturdashi, or Amavasya) recognized in Shakta/Tantric texts ONLY under a qualified Guru's direct instruction.",
    },
}

# Avoided lunar months label note (traditional solar sun-sign check for Pausha/Dhanu, Meena)
def compute_diksha_muhurat(
    lineage: str,
    start_date: str,
    days: int,
    lat: float,
    lon: float,
    iana_tz: str,
    method: str = "SURYA_SIDDHANTA",
    specific_dates: list[str] | None = None,
    person1_nakshatra: int | None = None,
    person1_rashi: int | None = None,
    person2_nakshatra: int | None = None,
    person2_rashi: int | None = None,
) -> dict:
    lin_key = lineage.upper().strip()
    if lin_key not in DIKSHA_LINEAGES:
        lin_key = "GENERAL_VEDIC"
    rule = DIKSHA_LINEAGES[lin_key]
    days_clamped = max(7, min(90, int(days)))
    tz = ZoneInfo(iana_tz)
    method_key = "SURYA_SIDDHANTA" if method.upper() != "DRIK_GANITA" else "DRIK_GANITA"

    mode = "SPECIFIC_DATES" if specific_dates else "RANGE"
    if specific_dates:
        parsed_dates: list[date] = []
        seen: set[str] = set()
        for ds in specific_dates[:20]:
            s = ds.strip()
            if s and s not in seen:
                seen.add(s)
                parsed_dates.append(date.fromisoformat(s))
        parsed_dates.sort()
        date_list = parsed_dates
    else:
        base_d = date.fromisoformat(start_date)
        date_list = [base_d + timedelta(days=off) for off in range(days_clamped)]

    personal_active = (
        person1_nakshatra is not None
        or person1_rashi is not None
        or person2_nakshatra is not None
        or person2_rashi is not None
    )

    rows = []
    for dd in date_list:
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

        sun_sid, jup_sid, ven_sid = _sidereal_jup_ven_sun(sr, method_key)
        sun_rashi = int(sun_sid // 30.0) % 12
        jup_rashi = int(jup_sid // 30.0) % 12
        day_rashi = int(sn["moon_lon"] // 30.0) % 12

        is_uttarayana = (sun_sid >= 270.0) or (sun_sid < 90.0)
        ayana = "Uttarayana" if is_uttarayana else "Dakshinayana"
        kharmas = sun_rashi in (8, 11)
        guru_asta = _ang_diff(sun_sid, jup_sid) <= 11.0
        shukra_asta = _ang_diff(sun_sid, ven_sid) <= 9.0

        elon = norm360(sn["moon_lon"] - sn["sun_lon"])
        karana_num = int(elon // 6.0) % 60
        bhadra_active = (1 <= karana_num <= 56) and ((karana_num - 1) % 7 == 6)

        yogas = _detect_yogas(wd, t_idx, n_idx)
        nak_ok = n_idx in DIKSHA_GOOD_NAKS
        tithi_ok = t_idx in rule["good_tithis_0"]
        wd_ok = wd in rule["good_wd"]
        wd_cond = wd in rule["conditional_wd"]
        wd_avoid = wd in rule["avoid_wd"]

        flags: list[str] = []
        if not rule["allow_krishna"] and t_idx >= 15:
            flags.append("Krishna Paksha (preferred Shukla)")
        if t_idx in RICTA_TITHIS_0 and lin_key != "SHAKTA_TANTRIC":
            flags.append(f"Rikta Tithi ({sn['tithi_name']})")
        if t_idx == 29 and lin_key != "SHAKTA_TANTRIC":
            flags.append("Amavasya")
        if wd_avoid:
            flags.append(f"Caution weekday ({sn['weekday']})")
        elif wd_cond:
            flags.append(f"Conditional weekday ({sn['weekday']})")
        if sn["moon_lon"] >= (22 * NAK_SPAN + NAK_SPAN / 2.0):
            flags.append("Panchak")
        if bhadra_active:
            flags.append("Vishti (Bhadra)")
        if kharmas and lin_key in ("GENERAL_VEDIC", "VAISHNAVA"):
            flags.append(f"Kharmas (Sun in {SIGNS[sun_rashi]['name']})")
        if not is_uttarayana and lin_key == "GENERAL_VEDIC":
            flags.append("Dakshinayana (confirm lineage)")
        if guru_asta and lin_key != "SHAKTA_TANTRIC":
            flags.append("Guru Asta (Jupiter combust)")
        if shukra_asta and lin_key != "SHAKTA_TANTRIC":
            flags.append("Shukra Asta (Venus combust)")

        score = 50
        score += 18 if tithi_ok else -14
        score += 18 if nak_ok else -10
        if wd_ok:
            score += 9
        elif wd_avoid:
            score -= 15
        if yogas:
            score += min(16, 10 * len(yogas))
        if not rule["allow_krishna"] and t_idx >= 15:
            score -= 8
        if t_idx in RICTA_TITHIS_0 and lin_key != "SHAKTA_TANTRIC":
            score -= 16
        if t_idx == 29 and lin_key != "SHAKTA_TANTRIC":
            score -= 26
        if bhadra_active:
            score -= 10
        if kharmas and lin_key in ("GENERAL_VEDIC", "VAISHNAVA"):
            score -= 16
        if guru_asta and lin_key != "SHAKTA_TANTRIC":
            score -= 16
        if shukra_asta and lin_key != "SHAKTA_TANTRIC":
            score -= 12

        p1_eval = _eval_person_bala(
            "Shishya (Initiate)", person1_nakshatra, person1_rashi, n_idx, day_rashi, jup_rashi, sun_rashi, "UPANAYAN"
        )
        p2_eval = _eval_person_bala(
            "Co-Initiate / Spouse", person2_nakshatra, person2_rashi, n_idx, day_rashi, jup_rashi, sun_rashi, "UPANAYAN"
        )

        person_verdicts = []
        if p1_eval:
            score += int(round(p1_eval["score_delta"] * (0.75 if p2_eval else 1.0)))
            flags.extend(p1_eval["flags"])
            person_verdicts.append(p1_eval["verdict"])
        if p2_eval:
            score += int(round(p2_eval["score_delta"] * 0.75))
            flags.extend(p2_eval["flags"])
            person_verdicts.append(p2_eval["verdict"])

        score = max(5, min(98, score))

        hard_avoid = (
            ("Amavasya" in flags and lin_key != "SHAKTA_TANTRIC")
            or ("AVOID" in person_verdicts)
            or any("Guru Asta" in f or "Shukra Asta" in f for f in flags)
        )

        if score >= 76 and not hard_avoid:
            verdict = "HIGHLY_AUSPICIOUS"
        elif score >= 60 and "AVOID" not in person_verdicts and ("Amavasya" not in flags or lin_key == "SHAKTA_TANTRIC"):
            verdict = "SUITABLE"
        elif score >= 44:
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
            "moon_rashi": SIGNS[day_rashi]["name"],
            "sun_rashi": SIGNS[sun_rashi]["name"],
            "ayana": ayana,
            "kharmas": kharmas,
            "guru_asta": guru_asta,
            "shukra_asta": shukra_asta,
            "yoga": sn["yoga_name"],
            "special_yogas": [y["name"] for y in yogas],
            "abhijit": _fmt_range(mid - half_m, mid + half_m, tz, dd),
            "rahu": _fmt_range(sr + (RAHU_SEG[wd] - 1) * seg, sr + RAHU_SEG[wd] * seg, tz, dd),
            "person1": p1_eval,
            "person2": p2_eval,
            "flags": flags,
        })

    recommended = [r for r in rows if r["verdict"] in ("HIGHLY_AUSPICIOUS", "SUITABLE")]
    recommended.sort(key=lambda r: (-r["score"], r["date"]))
    return {
        "lineage": lin_key,
        "lineage_label": rule["label"],
        "mode": mode,
        "personal_active": personal_active,
        "method": method_key,
        "method_label": "Surya Siddhanta (Classical)" if method_key == "SURYA_SIDDHANTA" else "Drik Ganita (Swiss Ephemeris)",
        "start_date": date_list[0].isoformat() if date_list else start_date,
        "days_scanned": len(rows),
        "recommended_count": len(recommended),
        "top_dates": recommended[:12],
        "all_dates": rows,
        "note": rule["note"],
    }


def _find_fest(items: list[dict], keyword: str) -> dict | None:
    kw = keyword.lower()
    # 1. Exact match (avoids e.g. "Maha Shivaratri" matching "Herath (Kashmiri Maha Shivaratri)")
    for it in items:
        nm = (it.get("name") or it.get("title") or "").strip().lower()
        if nm == kw:
            return it
    # 2. Prefix match
    for it in items:
        nm = (it.get("name") or it.get("title") or "").strip().lower()
        if nm.startswith(kw):
            return it
    # 3. Fallback substring match
    for it in items:
        nm = (it.get("name") or it.get("title") or "").lower()
        if kw in nm:
            return it
    return None


def _shift_iso(iso_d: str, delta_days: int) -> str:
    return (date.fromisoformat(iso_d) + timedelta(days=delta_days)).isoformat()


def compute_annual_diksha_guide(
    year: int,
    lat: float,
    lon: float,
    iana_tz: str,
    method: str = "SURYA_SIDDHANTA",
) -> dict:
    method_key = "SURYA_SIDDHANTA" if method.upper() != "DRIK_GANITA" else "DRIK_GANITA"
    tz = ZoneInfo(iana_tz)
    fest = compute_annual_festivals(year, lat, lon, iana_tz, method_key, "ALL")

    major = fest.get("major_festivals", [])
    ekadashis = fest.get("ekadashi", [])
    purn_ama = fest.get("purnima_amavasya", [])
    sankrantis = fest.get("sankranti", [])

    # Build Annual Special Diksha Parvas
    parva_specs = [
        ("Vasant Panchami", "Vasant Panchami", "All Lineages", "Magha Shukla Panchami — auspicious for Saraswati, Vidya & Mantra Diksha."),
        ("Maha Shivaratri", "Maha Shivaratri", "Shaiva", "Premier night for Shiva & Om Namah Shivaya initiations."),
        ("Chaitra Navratri", "Chaitra Navratri", "Shakta / Vedic", "Spring 9-night Devi anushthanam & initiation period."),
        ("Rama Navami", "Rama Navami", "Vaishnava", "Ideal for Rama Taraka & Sattvic household vows."),
        ("Akshaya Tritiya", "Akshaya Tritiya", "All Lineages", "Unfading (Akshaya) merit — prized across Vedic, Vaishnava & Jain traditions."),
        ("Vaishakha Purnima", "Vaishakha Purnima", "All Lineages", "Sacred spring Purnima for spiritual vows & Guru reverence."),
        ("Guru Purnima", "Guru Purnima", "All Lineages", "Most widely honored annual day for Guru & Mantra Diksha (Ashadha Purnima)."),
        ("Krishna Janmashtami", "Krishna Janmashtami", "Vaishnava", "Honored for Krishna / Gopal / Narayana mantra initiations."),
        ("Sharad Navratri", "Sharad Navratri", "Shakta / Vedic", "Autumn 9-night Devi sadhana; Panchami, Ashtami & Vijaya Dashami widely observed."),
        ("Sharad Purnima", "Sharad Purnima", "All Lineages", "Kojagiri Purnima — luminous autumn full moon initiation window."),
        ("Kartika Purnima", "Kartika Purnima", "All Lineages", "Dev Deepawali / Tripurari Purnima — prized across Shaiva & Vaishnava traditions."),
        ("Datta Jayanti", "Margashirsha Purnima", "Datta / Guru", "Margashirsha Purnima — culmination of Datta Mala & Guru tradition observances."),
    ]
    special_parvas = []
    search_pool = major + purn_ama
    seen_parva_keys: set[str] = set()
    for label, kw, lin_tag, note in parva_specs:
        hit = _find_fest(search_pool, kw)
        if hit and label not in seen_parva_keys:
            seen_parva_keys.add(label)
            special_parvas.append({
                "date": hit["date"],
                "title": label,
                "lineage": lin_tag,
                "note": note,
            })

    # Scan full year for premier Guru Pushya & Ravi Pushya yogas
    pushya_yogas = []
    d = date(year, 1, 1)
    while d.year == year:
        sn = _sunrise_snapshot(d, lat, lon, tz, method_key)
        if sn and sn["nak_idx"] == 7 and sn["weekday_idx"] in (3, 6):
            pushya_yogas.append({
                "date": sn["date"],
                "title": "Guru Pushya Yoga" if sn["weekday_idx"] == 3 else "Ravi Pushya Yoga",
                "lineage": "All Lineages (Supreme)",
                "note": f"{sn['weekday']} + Pushya Nakshatra ({sn['tithi_name']}) — rare supreme window for Mantra Diksha, gold & sacred beginnings.",
            })
        d += timedelta(days=1)

    special_parvas.extend(pushya_yogas)
    special_parvas.sort(key=lambda x: x["date"])

    # Anchor dates for all 13 Vrata / Mala Dikshas
    vrishchika = _find_fest(sankrantis, "Vrishchika")
    makara = _find_fest(sankrantis, "Makara")
    marg_purnima = _find_fest(purn_ama, "Margashirsha Purnima")
    hanuman_n = _find_fest(major, "Hanuman Jayanti (North")
    hanuman_t = _find_fest(major, "Telugu Hanuman")
    shivaratri = _find_fest(major, "Maha Shivaratri")
    thaipusam = _find_fest(major, "Thaipusam")
    skanda = _find_fest(major, "Skanda Sashti")
    mokshada = _find_fest(ekadashis, "Mokshada")
    chaitra_nav = _find_fest(major, "Chaitra Navratri")
    sharad_nav = _find_fest(major, "Sharad Navratri")
    devshayani = _find_fest(ekadashis, "Devshayani")
    devutthana = _find_fest(ekadashis, "Devutthana")
    ganesh = _find_fest(major, "Ganesh Chaturthi")
    vijayadashami = _find_fest(major, "Vijayadashami")
    narasimha = _find_fest(major, "Narasimha")
    shravana_p = _find_fest(purn_ama, "Shravana Purnima")

    vrata_dikshas = [
        {
            "id": "AYYAPPA",
            "name": "Ayyappa Diksha",
            "tradition": "Sabarimala · Kerala / South India",
            "durations": "41 days (Mandalam) · also 11 / 21d",
            "start_date": vrishchika["date"] if vrishchika else f"{year}-11-16",
            "end_date": _shift_iso(vrishchika["date"], 40) if vrishchika else f"{year}-12-26",
            "anchor_label": "Mandala Kalam (Vrishchika Sankranti → Mandala Puja)",
            "secondary_window": f"Makaravilakku ends {makara['date']} (41d starts {_shift_iso(makara['date'], -40)})" if makara else None,
            "attire": "Black, blue, or saffron · Rudraksha / Tulsi mala",
            "summary": "Taken under a Guruswami with twice-daily bath, Sharanam prayers, brahmacharya, sattvic food, and concluding with Irumudi Kettu pilgrimage.",
            "confirm_note": "Verify exact Sabarimala Nada opening & Mandala Puja date with Travancore Devaswom Board / Guruswami.",
        },
        {
            "id": "BHAVANI",
            "name": "Bhavani Diksha",
            "tradition": "Kanaka Durga · Andhra & Telangana",
            "durations": "41 days (Mandala) · 21 days (Ardha)",
            "start_date": _shift_iso(marg_purnima["date"], -40) if marg_purnima else f"{year}-11-04",
            "end_date": marg_purnima["date"] if marg_purnima else f"{year}-12-14",
            "anchor_label": "Margashirsha window → Viramana (approx. Purnima anchor)",
            "secondary_window": f"21-day Ardha-Mandala starts ~{_shift_iso(marg_purnima['date'], -20)}" if marg_purnima else None,
            "attire": "Red / vermilion robes · Sacred Bhavani mala",
            "summary": "Devi austerity observed with Kumkumarchana, Lalita Sahasranama, sattvic discipline, and concluding with Irumudi offering at Indrakeeladri (Vijayawada).",
            "confirm_note": "Exact annual Bhavani Diksha Dharana & Viramana dates are formally announced by the Kanaka Durga Temple Trust.",
        },
        {
            "id": "HANUMAN",
            "name": "Hanuman (Anjaneya) Diksha",
            "tradition": "AP, TS, KA & North / Central India",
            "durations": "41 days · 21 days",
            "start_date": _shift_iso(hanuman_n["date"], -40) if hanuman_n else f"{year}-03-11",
            "end_date": hanuman_n["date"] if hanuman_n else f"{year}-04-20",
            "anchor_label": "North / Marathi Hanuman Jayanti (Chaitra Purnima)",
            "secondary_window": f"Telugu Hanuman Jayanti ({hanuman_t['date']}): 41d starts {_shift_iso(hanuman_t['date'], -40)}" if hanuman_t else None,
            "attire": "Saffron / orange attire",
            "summary": "Focused on Hanuman Chalisa, Sundara Kanda recitation, brahmacharya, sattvic diet, and temple Viramana on Tuesday, Saturday, or Hanuman Jayanti.",
            "confirm_note": "Regional shrines also host Kartika/Margashirsha cycles; confirm with your local Anjaneya temple.",
        },
        {
            "id": "SHIVA",
            "name": "Shiva Diksha",
            "tradition": "Srisailam, Vemulawada, TN & Pan-India",
            "durations": "41, 21, or 11 days",
            "start_date": _shift_iso(shivaratri["date"], -40) if shivaratri else f"{year}-01-25",
            "end_date": shivaratri["date"] if shivaratri else f"{year}-03-06",
            "anchor_label": "Leading up to Maha Shivaratri",
            "secondary_window": f"21d starts {_shift_iso(shivaratri['date'], -20)} · 11d starts {_shift_iso(shivaratri['date'], -10)}" if shivaratri else None,
            "attire": "Black, white, or ochre · Rudraksha & Vibhuti",
            "summary": "Observed with Om Namah Shivaya japa, Bilva offerings, Abhishekam, and simple living; also widely undertaken in Shravana and Kartika months.",
            "confirm_note": "Shrine traditions differ on attire color and Upavasa rules.",
        },
        {
            "id": "MURUGAN",
            "name": "Murugan / Subrahmanya Diksha",
            "tradition": "Tamil Nadu, Kerala, KA & Diaspora",
            "durations": "48 days (Tamil Mandalam) · 6 days (Sashti)",
            "start_date": _shift_iso(thaipusam["date"], -47) if thaipusam else f"{year-1}-12-06",
            "end_date": thaipusam["date"] if thaipusam else f"{year}-01-22",
            "anchor_label": "48-day Mandalam → Thaipusam",
            "secondary_window": f"Skanda Sashti 6-day vow ends {skanda['date']} (starts {_shift_iso(skanda['date'], -5)})" if skanda else None,
            "attire": "Saffron, yellow, or green · Vel / Kavadi vow",
            "summary": "Includes fasting/sattvic meals, Kanda Sashti Kavacham recitation, and culminating in Kavadi or milk-pot offering on Thaipusam or Skanda Sashti.",
            "confirm_note": "Many devotees also count 48 days prior to Panguni Uthiram.",
        },
        {
            "id": "DATTA",
            "name": "Datta Mala Diksha",
            "tradition": "Ganagapur, Pithapuram, MH, KA, AP & TS",
            "durations": "41 days · 21 days",
            "start_date": _shift_iso(marg_purnima["date"], -40) if marg_purnima else f"{year}-11-04",
            "end_date": marg_purnima["date"] if marg_purnima else f"{year}-12-13",
            "anchor_label": "Culminating on Datta Jayanti (Margashirsha Purnima)",
            "secondary_window": f"21-day cycle starts {_shift_iso(marg_purnima['date'], -20)}" if marg_purnima else None,
            "attire": "Saffron or white attire · Guru Charitra parayana",
            "summary": "Devoted to Lord Dattatreya with daily Guru Charitra reading, bhiksha/charity, sattvic vows, and temple darshan on Datta Jayanti.",
            "confirm_note": "Peetham schedules may shift by 1 day based on Purnima Udaya/Vyapti.",
        },
        {
            "id": "VENKATESWARA",
            "name": "Venkateswara (Govinda) Diksha",
            "tradition": "Tirumala · AP, TS & TN",
            "durations": "41, 21, or 11 days",
            "start_date": _shift_iso(mokshada["date"], -40) if mokshada else f"{year}-10-30",
            "end_date": mokshada["date"] if mokshada else f"{year}-12-09",
            "anchor_label": "Aligned to Vaikunta / Mokshada Ekadashi",
            "secondary_window": f"21d starts {_shift_iso(mokshada['date'], -20)}" if mokshada else None,
            "attire": "Saffron / yellow robes · Tulsi mala",
            "summary": "Govinda Namavali chanting, sattvic vegetarian diet, early bath, and concluding with Tirumala / local Balaji darshan.",
            "confirm_note": "Also commonly aligned to Purattasi Saturdays or Ratha Saptami; verify Vaikunta Ekadashi date with TTD Panchangam.",
        },
        {
            "id": "NAVRATRI",
            "name": "Durga / Navratri Anushthanam",
            "tradition": "Pan-India (Vaishno Devi, Bengal, Gujarat, South)",
            "durations": "9 days (Chaitra & Sharad) · 21 / 41d",
            "start_date": chaitra_nav["date"] if chaitra_nav else f"{year}-04-07",
            "end_date": _shift_iso(chaitra_nav["date"], 8) if chaitra_nav else f"{year}-04-15",
            "anchor_label": "Chaitra Navratri (Pratipada → Navami)",
            "secondary_window": f"Sharad Navratri: {sharad_nav['date']} → {_shift_iso(sharad_nav['date'], 8)}" if sharad_nav else None,
            "attire": "Red, yellow, or festive sattvic attire",
            "summary": "Kalasha sthapana, Akhanda Jyoti, Devi Mahatmyam / Durga Saptashati or Lalita Sahasranama recitation, and Sattvic / phalahara fasting.",
            "confirm_note": "Magha & Ashadha Gupta Navratri are also observed by Shakta initiates.",
        },
        {
            "id": "CHATURMASYA",
            "name": "Chaturmasya Vrata",
            "tradition": "Pan-India · Smarta, Vaishnava & Jain",
            "durations": "4 lunar months (~118–120 days)",
            "start_date": devshayani["date"] if devshayani else f"{year}-07-14",
            "end_date": devutthana["date"] if devutthana else f"{year}-11-10",
            "anchor_label": "Devshayani Ekadashi → Devutthana Ekadashi",
            "secondary_window": None,
            "attire": "Simple sattvic lifestyle · Dietary & study vows",
            "summary": "Four-month monsoon austerity emphasizing japa, scripture study, charity, and refraining from grand celebrations such as weddings.",
            "confirm_note": "Specific dietary abstentions differ across Smarta, Vaishnava, and Jain lineages.",
        },
        {
            "id": "GANESH",
            "name": "Ganesh / Vinayaka Diksha",
            "tradition": "MH, AP, TS, KA & Pan-India",
            "durations": "11 days · 21 days",
            "start_date": _shift_iso(ganesh["date"], -10) if ganesh else f"{year}-08-25",
            "end_date": ganesh["date"] if ganesh else f"{year}-09-04",
            "anchor_label": "Leading up to Ganesh Chaturthi (or Chaturthi → Ananta Chaturdashi)",
            "secondary_window": f"10-day festival runs {ganesh['date']} → {_shift_iso(ganesh['date'], 9)}" if ganesh else None,
            "attire": "Red, saffron, or white attire",
            "summary": "Sankata Nashana Ganesha Stotram / Atharvashirsha recitation, Modaka offering, and removing obstacles before major undertakings.",
            "confirm_note": "Choose pre-Chaturthi completion or post-Chaturthi 11/21d vow as per local temple custom.",
        },
        {
            "id": "SAI",
            "name": "Shirdi Sai Diksha",
            "tradition": "Maharashtra, AP, TS, KA & Global",
            "durations": "9, 21, or 41 days",
            "start_date": _shift_iso(vijayadashami["date"], -40) if vijayadashami else f"{year}-08-31",
            "end_date": vijayadashami["date"] if vijayadashami else f"{year}-10-10",
            "anchor_label": "Culminating on Vijayadashami (Mahasamadhi Day)",
            "secondary_window": f"21d starts {_shift_iso(vijayadashami['date'], -20)} · 9d starts {_shift_iso(vijayadashami['date'], -8)}" if vijayadashami else None,
            "attire": "Saffron or yellow robes · Simple living",
            "summary": "Sai Satcharitra parayana (7-day saptaha), Thursday fasting/annadanam, humility, and Shirdi / local Sai temple visit.",
            "confirm_note": "Also widely observed around Guru Purnima & Rama Navami.",
        },
        {
            "id": "NARASIMHA",
            "name": "Narasimha Diksha",
            "tradition": "Ahobilam, Yadadri, Simhachalam & South India",
            "durations": "21 days · 41 days",
            "start_date": _shift_iso(narasimha["date"], -20) if narasimha else f"{year}-04-28",
            "end_date": narasimha["date"] if narasimha else f"{year}-05-18",
            "anchor_label": "Culminating on Narasimha Jayanti (Vaishakha Shukla 14)",
            "secondary_window": f"41d cycle starts {_shift_iso(narasimha['date'], -40)}" if narasimha else None,
            "attire": "Red, orange, or yellow sattvic attire",
            "summary": "Focused on courage, protection, and steadiness through Narasimha Kavacham / Karavalamba Stotra and evening prayers.",
            "confirm_note": "Confirm exact evening Swati/Chaturdashi timing with your Acharya or shrine.",
        },
        {
            "id": "RAGHAVENDRA",
            "name": "Raghavendra Swamy Diksha",
            "tradition": "Mantralayam · KA, AP, TS & TN",
            "durations": "7, 21, or 41 days",
            "start_date": _shift_iso(shravana_p["date"], -18) if shravana_p else f"{year}-07-30",
            "end_date": _shift_iso(shravana_p["date"], 2) if shravana_p else f"{year}-08-19",
            "anchor_label": "Aradhana Mahotsava (Shravana Krishna Dwitiya approx.)",
            "secondary_window": f"7-day Sapta starts ~{_shift_iso(shravana_p['date'], -4)}" if shravana_p else None,
            "attire": "Traditional Madhwa / saffron / white attire",
            "summary": "Honoring Sri Raghavendra Teertharu with Guru Stotra, Vishnu Sahasranama, Thursday devotion, and anna-dana.",
            "confirm_note": "Verify exact Aradhana dates with Mantralayam Sri Matha official Panchangam.",
        },
    ]

    return {
        "year": year,
        "timezone": iana_tz,
        "method": method_key,
        "method_label": "Surya Siddhanta (Classical)" if method_key == "SURYA_SIDDHANTA" else "Drik Ganita (Swiss Ephemeris)",
        "special_parvas": special_parvas,
        "vrata_dikshas": vrata_dikshas,
        "grahan_note": "Surya & Chandra Grahan (Eclipses) are noted separately as specialized Tantric/Mantra Siddhi windows in some lineages — NOT general householder initiation days. Always confirm with your Guru.",
        "mantra_chakra_note": "Traditional Mantra-Akshara / Akathaha chakra matching requires the exact mantra syllable imparted by your Guru and cannot be guessed automatically.",
    }


def compute_reverse_diksha_start(
    target_date: str,
    duration_days: int,
    lat: float,
    lon: float,
    iana_tz: str,
    method: str = "SURYA_SIDDHANTA",
) -> dict:
    dur = max(1, min(180, int(duration_days)))
    tz = ZoneInfo(iana_tz)
    method_key = "SURYA_SIDDHANTA" if method.upper() != "DRIK_GANITA" else "DRIK_GANITA"
    tgt = date.fromisoformat(target_date)
    # Inclusive traditional count: Day 1 = Mala Dharana, Day N = Viramana / Darshan
    start_inclusive = tgt - timedelta(days=dur - 1)
    start_exclusive = tgt - timedelta(days=dur)

    sn = _sunrise_snapshot(start_inclusive, lat, lon, tz, method_key)
    if not sn:
        raise ValueError("Unable to compute Panchang for the calculated start date.")
    sr, ss = sn["sunrise_jd"], sn["sunset_jd"]
    seg = (ss - sr) / 8.0
    mid = sr + (ss - sr) * 0.5
    half_m = (ss - sr) / 30.0
    wd = sn["weekday_idx"]
    sun_sid, jup_sid, ven_sid = _sidereal_jup_ven_sun(sr, method_key)
    sun_rashi = int(sun_sid // 30.0) % 12
    day_rashi = int(sn["moon_lon"] // 30.0) % 12
    ayana = "Uttarayana" if (sun_sid >= 270.0 or sun_sid < 90.0) else "Dakshinayana"
    kharmas = sun_rashi in (8, 11)
    yogas = _detect_yogas(wd, sn["tithi_idx"], sn["nak_idx"])

    cautions = []
    if sn["tithi_idx"] in RICTA_TITHIS_0:
        cautions.append(f"Rikta Tithi ({sn['tithi_name']})")
    if sn["tithi_idx"] == 29:
        cautions.append("Amavasya")
    if kharmas:
        cautions.append(f"Kharmas (Sun in {SIGNS[sun_rashi]['name']})")
    if sn["moon_lon"] >= (22 * NAK_SPAN + NAK_SPAN / 2.0):
        cautions.append("Panchak")

    return {
        "target_date": tgt.isoformat(),
        "duration_days": dur,
        "start_date_inclusive": start_inclusive.isoformat(),
        "start_date_exclusive": start_exclusive.isoformat(),
        "start_weekday": sn["weekday"],
        "tithi": sn["tithi_name"],
        "paksha": sn["paksha"],
        "nakshatra": sn["nak_name"],
        "moon_rashi": SIGNS[day_rashi]["name"],
        "yoga": sn["yoga_name"],
        "ayana": ayana,
        "abhijit": _fmt_range(mid - half_m, mid + half_m, tz, start_inclusive),
        "rahu": _fmt_range(sr + (RAHU_SEG[wd] - 1) * seg, sr + RAHU_SEG[wd] * seg, tz, start_inclusive),
        "special_yogas": [y["name"] for y in yogas],
        "cautions": cautions,
        "method_label": "Surya Siddhanta (Classical)" if method_key == "SURYA_SIDDHANTA" else "Drik Ganita (Swiss Ephemeris)",
        "note": "Inclusive count treats Mala Dharana as Day 1 and your target Darshan/Viramana as Day N. Avoid Rahu Kalam during Mala Dharana and confirm with your Guruswami / temple.",
    }
