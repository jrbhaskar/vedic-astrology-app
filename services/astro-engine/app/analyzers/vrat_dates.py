"""Comprehensive annual Vrat & Upavas date calculator (18 classical categories)
computed directly from Surya Siddhanta or Drik Ganita (Swiss Ephemeris)."""

from __future__ import annotations

from datetime import date, timedelta
from zoneinfo import ZoneInfo

from .panchang_calendar import (
    EKADASHI_NAMES,
    SPECIAL_PRADOSH,
    _compute_amanta_months,
    _day_snapshot,
    _find_solar_ingresses,
)

# Classical names for Krishna Chaturthi (Sankashti Chaturthi) by Amanta month index (0=Chaitra)
SANKASHTI_NAMES = {
    0: "Vikata Sankashti Chaturthi",
    1: "Ekadanta Sankashti Chaturthi",
    2: "Krishnapingala Sankashti Chaturthi",
    3: "Gajanana Sankashti Chaturthi",
    4: "Heramba Sankashti Chaturthi",
    5: "Vighnaraja Sankashti Chaturthi",
    6: "Vakratunda Sankashti Chaturthi",
    7: "Ganadhipa Sankashti Chaturthi",
    8: "Akhuratha Sankashti Chaturthi",
    9: "Lambodara Sankashti Chaturthi",
    10: "Dwijapriya Sankashti Chaturthi",
    11: "Bhalachandra Sankashti Chaturthi",
}

# Pitru Paksha 16-day Shraddha names (starting Bhadrapada Purnima -> Ashwin Amavasya)
PITRU_TITHI_LABELS = {
    14: "Purnima Shraddha",
    15: "Pratipada Shraddha",
    16: "Dwitiya Shraddha",
    17: "Tritiya Shraddha",
    18: "Chaturthi Shraddha",
    19: "Panchami Shraddha",
    20: "Shashthi Shraddha",
    21: "Saptami Shraddha",
    22: "Ashtami Shraddha",
    23: "Navami Shraddha (Matri Navami)",
    24: "Dashami Shraddha",
    25: "Ekadashi Shraddha",
    26: "Dwadashi Shraddha",
    27: "Trayodashi Shraddha",
    28: "Chaturdashi Shraddha",
    29: "Sarva Pitru Amavasya (Mahalaya)",
}

# Short public-domain-style titles for the 10 headline annual festivals
TOP_10_KEYWORDS = [
    ("makara sankranti", "Makara Sankranti / Pongal"),
    ("maha shivaratri", "Maha Shivaratri"),
    ("holika dahan", "Holi / Holika Dahan"),
    ("ugadi", "Chaitra Navratri / Ugadi / Gudi Padwa"),
    ("rama navami", "Rama Navami"),
    ("raksha bandhan", "Raksha Bandhan"),
    ("janmashtami", "Krishna Janmashtami"),
    ("ganesh chaturthi", "Ganesh Chaturthi"),
    ("vijayadashami", "Vijayadashami (Dussehra)"),
    ("diwali", "Diwali (Deepavali)"),
]

VRAT_CATEGORIES = [
    {"id": "SANKASHTI", "label": "Sankashti Chaturthi"},
    {"id": "EKADASHI", "label": "Ekadashi Dates"},
    {"id": "ISKCON_EKADASHI", "label": "ISKCON Ekadashi"},
    {"id": "DWADASHI", "label": "Dwadashi Dates"},
    {"id": "PURNIMA", "label": "Purnima Dates"},
    {"id": "AMAVASYA", "label": "Amavasya Dates"},
    {"id": "GANESHA_CHATURTHI", "label": "Ganesha Chaturthi"},
    {"id": "CHANDRA_DARSHAN", "label": "Chandra Darshan"},
    {"id": "PRADOSHAM", "label": "Pradosham Dates"},
    {"id": "SANKRANTI", "label": "Sankranti Dates"},
    {"id": "SATYANARAYANA", "label": "Satyanarayana Puja"},
    {"id": "MASIK_SHIVARATRI", "label": "Masik Shivaratri"},
    {"id": "DURGASHTAMI", "label": "Masik Durgashtami"},
    {"id": "KALASHTAMI", "label": "Masik Kalashtami"},
    {"id": "SKANDA_SASHTI", "label": "Skanda Sashti"},
    {"id": "KARTHIGAI", "label": "Karthigai Dates"},
    {"id": "SHRADDHA", "label": "Shraddha Dates"},
    {"id": "JANMASHTAMI", "label": "Janmashtami Dates"},
]


def _entry(snap: dict, title: str, detail: str, badge: str = "") -> dict:
    return {
        "date": snap["date"],
        "weekday": snap["weekday"],
        "title": title,
        "detail": detail,
        "tithi": snap["tithi_name"],
        "nakshatra": snap["nakshatra"],
        "amanta_month": snap["amanta_month"],
        "purnimanta_month": snap["purnimanta_month"],
        "sunrise": snap["sunrise"],
        "badge": badge,
    }


def compute_annual_vrats(
    year: int,
    lat: float,
    lon: float,
    iana_tz: str,
    method: str = "SURYA_SIDDHANTA",
) -> dict:
    tz = ZoneInfo(iana_tz)
    method_key = "SURYA_SIDDHANTA" if method.upper() != "DRIK_GANITA" else "DRIK_GANITA"
    start_d = date(year, 1, 1)
    end_d = date(year, 12, 31)
    prev_d = start_d - timedelta(days=1)

    months = _compute_amanta_months(prev_d, end_d, method_key)
    ingresses = _find_solar_ingresses(year, tz, method_key)

    cats: dict[str, list[dict]] = {c["id"]: [] for c in VRAT_CATEGORIES}

    # Populate all 12 Sankrantis directly from exact solar ingress solver
    for ing in ingresses:
        cats["SANKRANTI"].append({
            "date": ing["date"],
            "weekday": date.fromisoformat(ing["date"]).strftime("%A"),
            "title": ing["title"],
            "detail": f"Sun enters {ing['sanskrit']} ({ing['sign']}) at {ing['time']} · {ing['note']}",
            "tithi": "—",
            "nakshatra": "—",
            "amanta_month": ing["sanskrit"],
            "purnimanta_month": ing["sanskrit"],
            "sunrise": ing["time"],
            "badge": ing["sign"],
        })

    prev_snap = _day_snapshot(prev_d, lat, lon, tz, method_key, months, include_ends=False)
    d = start_d
    while d <= end_d:
        snap = _day_snapshot(d, lat, lon, tz, method_key, months, include_ends=False)
        t_idx = snap["tithi_index"]
        prev_t = prev_snap["tithi_index"]
        n_idx = snap["nak_idx"]
        prev_n = prev_snap["nak_idx"]
        am_idx = snap["amanta_idx"]
        wd = d.weekday()

        # Helper to trigger once when a tithi begins at sunrise (Udaya Tithi transition)
        is_new_tithi = t_idx != prev_t

        if is_new_tithi:
            if t_idx == 18:  # Krishna Chaturthi (Sankashti)
                name = SANKASHTI_NAMES.get(am_idx, "Sankashti Chaturthi")
                badge = "Angarki" if wd == 1 else ""
                title = f"Angarki {name}" if wd == 1 else name
                cats["SANKASHTI"].append(_entry(snap, title, "Moonrise vrat dedicated to Lord Ganesha", badge))

            if t_idx == 3:  # Shukla Chaturthi (Vinayaka / Ganesha Chaturthi)
                if am_idx == 5:
                    cats["GANESHA_CHATURTHI"].append(_entry(snap, "Ganesh Chaturthi (Main)", "Bhadrapada Shukla Chaturthi — Ganeshotsav begins", "Major"))
                else:
                    cats["GANESHA_CHATURTHI"].append(_entry(snap, f"Vinayaka Chaturthi ({snap['purnimanta_month']})", "Monthly Shukla Chaturthi dedicated to Lord Ganesha"))

            if t_idx in (10, 25):  # Ekadashi (both pakshas)
                pak = "Shukla" if t_idx == 10 else "Krishna"
                ek_name = EKADASHI_NAMES.get((am_idx, pak), f"{pak} Ekadashi")
                # Exact Arunodaya check (Dashami-viddha 96 min before sunrise -> Vaishnava/ISKCON shifts +1 day)
                shifted = snap.get("_t_arunodaya") in (9, 24)
                cats["EKADASHI"].append(_entry(snap, ek_name, f"{pak} Ekadashi fasting observance", "Smarta"))
                isk_date = (d + timedelta(days=1)).isoformat() if shifted else snap["date"]
                isk_entry = _entry(
                    snap,
                    f"{ek_name} (ISKCON)",
                    f"Vaishnava / ISKCON fasting date{' (shifted +1 day for pure Arunodaya)' if shifted else ' (matches Smarta date)'}",
                    "Vaishnava",
                )
                isk_entry["date"] = isk_date
                cats["ISKCON_EKADASHI"].append(isk_entry)

            if t_idx in (11, 26):  # Dwadashi
                pak = "Shukla" if t_idx == 11 else "Krishna"
                cats["DWADASHI"].append(_entry(snap, f"{snap['purnimanta_month']} {pak} Dwadashi", "Ekadashi Parana & Lord Vishnu worship"))

            if t_idx in (12, 27):  # Pradosham (Trayodashi)
                pak = "Shukla" if t_idx == 12 else "Krishna"
                pr_name = SPECIAL_PRADOSH.get(wd, "Pradosham")
                cats["PRADOSHAM"].append(_entry(snap, f"{pr_name} ({pak})", "Twilight Shiva worship during Pradosha Kaal", pr_name.split()[0] if wd in SPECIAL_PRADOSH else ""))

            if t_idx == 14:  # Purnima + Satyanarayana Puja
                cats["PURNIMA"].append(_entry(snap, f"{snap['purnimanta_month']} Purnima", "Full moon observance, snana & charity"))
                cats["SATYANARAYANA"].append(_entry(snap, f"Satyanarayana Puja ({snap['purnimanta_month']})", "Evening Purnima puja & katha dedicated to Lord Vishnu"))

            if t_idx == 29:  # Amavasya + monthly Shraddha / Pitru Tarpan
                cats["AMAVASYA"].append(_entry(snap, f"{snap['amanta_month']} Amavasya", "New moon Pitru Tarpan & remembrance"))
                cats["SHRADDHA"].append(_entry(snap, f"Amavasya Shraddha ({snap['amanta_month']})", "Monthly Pitru Tarpan & ancestral offering"))

            if t_idx == 0:  # Shukla Pratipada (Chandra Darshan evening sighting)
                cats["CHANDRA_DARSHAN"].append(_entry(snap, f"Chandra Darshan ({snap['amanta_month']})", "First waxing crescent moon sighting after Amavasya"))

            if t_idx == 28:  # Krishna Chaturdashi (Masik Shivaratri)
                if am_idx == 10:
                    cats["MASIK_SHIVARATRI"].append(_entry(snap, "Maha Shivaratri", "Major annual Nishita-kaal vigil for Lord Shiva", "Major"))
                else:
                    cats["MASIK_SHIVARATRI"].append(_entry(snap, f"Masik Shivaratri ({snap['purnimanta_month']})", "Monthly Krishna Chaturdashi vigil for Lord Shiva"))

            if t_idx == 7:  # Shukla Ashtami (Masik Durgashtami)
                title = "Maha Ashtami (Durga Ashtami)" if am_idx == 6 else f"Masik Durgashtami ({snap['purnimanta_month']})"
                cats["DURGASHTAMI"].append(_entry(snap, title, "Monthly Shukla Ashtami Devi worship", "Major" if am_idx == 6 else ""))

            if t_idx == 22:  # Krishna Ashtami (Masik Kalashtami + Janmashtami!)
                if am_idx == 4:
                    cats["KALASHTAMI"].append(_entry(snap, "Krishna Janmashtami / Kalashtami", "Shravana Krishna Ashtami (Purnimanta Bhadrapada)", "Major"))
                    cats["JANMASHTAMI"].append(_entry(snap, "Krishna Janmashtami (Main)", "Annual appearance festival of Lord Sri Krishna", "Major"))
                else:
                    cats["KALASHTAMI"].append(_entry(snap, f"Kalashtami ({snap['purnimanta_month']})", "Monthly Krishna Ashtami dedicated to Lord Kalabhairava"))
                    cats["JANMASHTAMI"].append(_entry(snap, f"Masik Krishna Janmashtami ({snap['purnimanta_month']})", "Monthly Krishna Ashtami remembrance"))

            if t_idx == 5:  # Shukla Shashthi (Skanda Sashti)
                title = "Skanda Sashti (Soorasamharam)" if am_idx == 6 else f"Skanda Sashti ({snap['purnimanta_month']})"
                cats["SKANDA_SASHTI"].append(_entry(snap, title, "Monthly Shukla Shashthi dedicated to Lord Murugan / Kartikeya", "Major" if am_idx == 6 else ""))

            # Pitru Paksha 16-day Shraddha window (Bhadrapada Purnima & Ashwin Krishna Paksha -> Amanta month 5, tithi 14..29)
            if am_idx == 5 and 14 <= t_idx <= 29:
                p_label = PITRU_TITHI_LABELS.get(t_idx, f"Shraddha ({snap['tithi_name']})")
                cats["SHRADDHA"].append(_entry(snap, f"Pitru Paksha — {p_label}", "Annual ancestral remembrance tithi", "Pitru Paksha"))

        # Monthly Karthigai (Krittika Nakshatra index == 2)
        if n_idx == 2 and prev_n != 2:
            is_main = am_idx == 7  # Kartika month Krittika -> Karthigai Deepam
            cats["KARTHIGAI"].append(
                _entry(
                    snap,
                    "Karthigai Deepam (Main)" if is_main else f"Karthigai Vrat ({snap['amanta_month']})",
                    "Monthly Krittika Nakshatra lamp observance dedicated to Lord Murugan & Shiva",
                    "Major" if is_main else "",
                )
            )

        prev_snap = snap
        d += timedelta(days=1)

    return {
        "year": year,
        "timezone": iana_tz,
        "method": method_key,
        "method_label": "Surya Siddhanta (Classical)" if method_key == "SURYA_SIDDHANTA" else "Drik Ganita (Swiss Ephemeris)",
        "categories": VRAT_CATEGORIES,
        "counts": {k: len(v) for k, v in cats.items()},
        "items": cats,
    }
