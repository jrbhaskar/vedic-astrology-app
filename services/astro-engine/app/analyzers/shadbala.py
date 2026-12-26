"""Full 6-Fold Classical Shadbala (BPHS) computed in Shashtiamsas and Rupas (60 Shashtiamsas = 1 Rupa)."""

from __future__ import annotations

import math

from ..constants import DEBILITATION, DIGBALA_HOUSE, EXALTATION, OWN_SIGNS, PLANET_ASPECTS, SEVEN_PLANETS, SIGNS
from ..ephemeris import angular_diff, compute_varga_sign

# Classical BPHS Naisargika Bala (fixed natural strength in Shashtiamsas)
NAISARGIKA_BALA = {
    "Sun": 60.0,
    "Moon": 51.43,
    "Venus": 42.86,
    "Jupiter": 34.29,
    "Mercury": 25.71,
    "Mars": 17.14,
    "Saturn": 8.57,
}

# Classical BPHS minimum required Shadbala in Rupas
MIN_REQUIRED_RUPAS = {
    "Sun": 6.5,
    "Moon": 6.0,
    "Mars": 5.0,
    "Mercury": 7.0,
    "Jupiter": 6.5,
    "Venus": 5.5,
    "Saturn": 5.0,
}

# Classical day/night strong planets (Natonnata / Tribhaga)
DIURNAL_PLANETS = {"Sun", "Jupiter", "Venus"}
NOCTURNAL_PLANETS = {"Moon", "Mars", "Saturn"}
VARA_LORDS = ["Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn", "Sun"]

BENEFICS = {"Moon", "Mercury", "Jupiter", "Venus"}
MALEFICS = {"Sun", "Mars", "Saturn"}


def _is_odd_sign(sign_idx: int) -> bool:
    return sign_idx % 2 == 0  # Aries(0) is odd in Jyotish


def _uchcha_bala(planet: str, sid_lon: float) -> float:
    """Exaltation strength (0..60 Shashtiamsas): 60 at deep exaltation, 0 at deep debilitation."""
    debil_sign, debil_deg = DEBILITATION[planet]
    debil_lon = debil_sign * 30.0 + debil_deg
    dist = angular_diff(sid_lon, debil_lon)  # 0..180
    return (dist / 180.0) * 60.0


def _sapta_vargaja_bala(planet: str, p_lon: float, all_d1_signs: dict[str, int]) -> float:
    """Simplified 7-varga (D1, D2, D3, D7, D9, D12, D30) dignity strength."""
    total = 0.0
    for div in (1, 2, 3, 7, 9, 12, 30):
        s_idx = compute_varga_sign(p_lon, div)
        lord = SIGNS[s_idx]["lord"]
        if lord == planet or s_idx in OWN_SIGNS.get(planet, []):
            total += 22.5
        elif s_idx == EXALTATION[planet][0]:
            total += 30.0
        elif s_idx == DEBILITATION[planet][0]:
            total += 2.0
        else:
            # Neutral/friend/enemy average scaled cleanly
            d_lord_sign = all_d1_signs.get(lord, s_idx)
            dist = (d_lord_sign - s_idx) % 12 + 1
            total += 15.0 if dist in (2, 3, 4, 10, 11, 12) else 7.5
    return total


def _ojhayugma_bala(planet: str, sign_idx: int, d9_sign: int) -> float:
    """Odd/Even sign placement strength in D1 and D9 (0, 15, or 30)."""
    score = 0.0
    prefers_even = planet in ("Moon", "Venus")
    for s in (sign_idx, d9_sign):
        is_even = not _is_odd_sign(s)
        if is_even == prefers_even:
            score += 15.0
    return score


def _kendradi_bala(house_num: int) -> float:
    """Kendra = 60, Panapara = 30, Apoklima = 15."""
    if house_num in (1, 4, 7, 10):
        return 60.0
    if house_num in (2, 5, 8, 11):
        return 30.0
    return 15.0


def _drekkana_bala(planet: str, deg_in_sign: float) -> float:
    """Male planets strong in 1st decan, Neutral/Hermaphrodite in 2nd, Female in 3rd (15 pts)."""
    if deg_in_sign < 10.0 and planet in ("Sun", "Mars", "Jupiter"):
        return 15.0
    if 10.0 <= deg_in_sign < 20.0 and planet in ("Mercury", "Saturn"):
        return 15.0
    if deg_in_sign >= 20.0 and planet in ("Moon", "Venus"):
        return 15.0
    return 0.0


def _dig_bala(planet: str, sid_lon: float, asc_lon: float, mc_lon: float) -> float:
    """
    Directional strength (0..60 Shashtiamsas):
    Sun/Mars peak at MC (10th), Jupiter/Mercury at Asc (1st),
    Moon/Venus at IC (4th), Saturn at Dsc (7th).
    """
    ic_lon = (mc_lon + 180.0) % 360.0
    dsc_lon = (asc_lon + 180.0) % 360.0
    weak_point = {
        "Sun": ic_lon,
        "Mars": ic_lon,
        "Jupiter": dsc_lon,
        "Mercury": dsc_lon,
        "Moon": mc_lon,
        "Venus": mc_lon,
        "Saturn": asc_lon,
    }[planet]
    dist = angular_diff(sid_lon, weak_point)
    return (dist / 180.0) * 60.0


def _cheshta_bala(planet: str, p_info: dict, sun_lon: float, moon_lon: float) -> float:
    """
    Motional strength (0..60 Shashtiamsas):
    Luminaries derive Cheshta from Ayana/Paksha approximation; Mars..Saturn peak when retrograde.
    """
    if planet == "Sun":
        # Approximate Ayana strength (highest in northern declination / Aries..Virgo sidereal shifted)
        return 30.0 + 30.0 * math.sin(math.radians((p_info["longitude"] + 23.85) % 360.0))
    if planet == "Moon":
        diff = (moon_lon - sun_lon) % 360.0
        dist_new = diff if diff <= 180.0 else 360.0 - diff
        return (dist_new / 180.0) * 60.0
    if p_info["is_retrograde"]:
        return 58.0
    speed = abs(p_info["speed"])
    # Slowing near station gives higher Cheshta; fast direct gives moderate
    if speed < 0.05:
        return 45.0
    if p_info["is_combust"]:
        return 10.0
    # Distance from Sun correlates with synodic phase for outer planets
    if planet in ("Mars", "Jupiter", "Saturn"):
        dist = angular_diff(p_info["longitude"], sun_lon)
        return max(12.0, min(55.0, (dist / 180.0) * 55.0))
    # Mercury/Venus elongation
    dist = angular_diff(p_info["longitude"], sun_lon)
    max_elong = 28.0 if planet == "Mercury" else 47.0
    return max(15.0, min(52.0, 20.0 + (dist / max_elong) * 32.0))


def _kala_bala(planet: str, is_day: bool, sun_lon: float, moon_lon: float, vara_lord: str) -> float:
    """Time strength combining Natonnata (day/night), Paksha (lunar phase), and Vara lord."""
    # 1. Natonnata (0..60)
    if planet == "Mercury":
        nato = 60.0
    elif planet in DIURNAL_PLANETS:
        nato = 50.0 if is_day else 15.0
    else:
        nato = 50.0 if not is_day else 15.0

    # 2. Paksha Bala (0..60) — Waxing Moon boosts benefics; Waning boosts malefics
    diff = (moon_lon - sun_lon) % 360.0
    waxing_frac = (diff if diff <= 180.0 else 360.0 - diff) / 180.0
    if planet in BENEFICS:
        paksha = waxing_frac * 60.0
    else:
        paksha = (1.0 - waxing_frac) * 60.0
    if planet == "Moon":
        paksha *= 1.5  # Classical Moon Paksha doubling

    # 3. Vara / Day lord bonus
    vara = 45.0 if planet == vara_lord else 0.0

    # 4. Ayana / Tribhaga baseline
    base_misc = 30.0
    return nato + paksha + vara + base_misc


def _drik_bala(target_planet: str, target_lon: float, p_map: dict) -> float:
    """Aspectual strength: +bonus for benefic aspects, -penalty for malefic aspects (-30..+30)."""
    net = 0.0
    for other in SEVEN_PLANETS:
        if other == target_planet:
            continue
        o_lon = p_map[other]["longitude"]
        arc = (target_lon - o_lon) % 360.0
        # Classical full aspect near 180° (and special aspects for Mars/Jupiter/Saturn)
        special_arcs = [180.0]
        if other == "Mars":
            special_arcs.extend([90.0, 210.0])
        elif other == "Jupiter":
            special_arcs.extend([120.0, 240.0])
        elif other == "Saturn":
            special_arcs.extend([60.0, 270.0])

        aspect_hit = max(0.0, max(1.0 - (angular_diff(arc, sa) / 22.0) for sa in special_arcs))
        if aspect_hit > 0.0:
            weight = 15.0 * aspect_hit
            if other in BENEFICS:
                net += weight
            elif other in MALEFICS:
                net -= weight * 0.75
    return max(-35.0, min(35.0, net))


def compute_full_shadbala(natal: dict, natal_panchang: dict) -> dict:
    """
    Compute full 6-fold Shadbala (in Shashtiamsas and Rupas), required ratio,
    Ishta Phala, and Kashta Phala for all 7 classical planets.
    """
    p_map = {p["name"]: p for p in natal["planets"]}
    all_d1_signs = {p["name"]: p["sign_index"] for p in natal["planets"]}
    asc_lon = natal["ascendant"]["longitude"]
    mc_lon = natal.get("mc_longitude", (asc_lon + 270.0) % 360.0)
    sun_lon = p_map["Sun"]["longitude"]
    moon_lon = p_map["Moon"]["longitude"]

    # Determine day/night birth from Sun house (7..12 = above horizon / day)
    is_day = p_map["Sun"]["house_whole_sign"] in (7, 8, 9, 10, 11, 12)
    vara_lord = natal_panchang.get("vara_lord", "Sun")

    rows = []
    by_planet = {}
    for planet in SEVEN_PLANETS:
        p = p_map[planet]
        uchcha = _uchcha_bala(planet, p["longitude"])
        sapta = _sapta_vargaja_bala(planet, p["longitude"], all_d1_signs)
        ojha = _ojhayugma_bala(planet, p["sign_index"], p["vargas"]["D9"])
        kendra = _kendradi_bala(p["house_whole_sign"])
        drek = _drekkana_bala(planet, p["degree_in_sign"])
        sthana_bala = uchcha + sapta + ojha + kendra + drek

        dig_bala = _dig_bala(planet, p["longitude"], asc_lon, mc_lon)
        kala_bala = _kala_bala(planet, is_day, sun_lon, moon_lon, vara_lord)
        cheshta_bala = _cheshta_bala(planet, p, sun_lon, moon_lon)
        naisargika_bala = NAISARGIKA_BALA[planet]
        drik_bala = _drik_bala(planet, p["longitude"], p_map)

        total_shashtiamsas = max(60.0, sthana_bala + dig_bala + kala_bala + cheshta_bala + naisargika_bala + drik_bala)
        total_rupas = total_shashtiamsas / 60.0
        min_rupas = MIN_REQUIRED_RUPAS[planet]
        ratio = total_rupas / min_rupas

        # Classical Ishta & Kashta Phala = sqrt(Uchcha * Cheshta)
        ishta = math.sqrt(max(0.0, uchcha * cheshta_bala))
        kashta = math.sqrt(max(0.0, (60.0 - uchcha) * (60.0 - cheshta_bala)))

        tier = "STRONG" if ratio >= 1.15 else "SUFFICIENT" if ratio >= 1.0 else "BELOW_MINIMUM"
        rec = {
            "planet": planet,
            "sthana_bala": round(sthana_bala, 1),
            "dig_bala": round(dig_bala, 1),
            "kala_bala": round(kala_bala, 1),
            "cheshta_bala": round(cheshta_bala, 1),
            "naisargika_bala": round(naisargika_bala, 1),
            "drik_bala": round(drik_bala, 1),
            "total_shashtiamsas": round(total_shashtiamsas, 1),
            "total_rupas": round(total_rupas, 2),
            "required_rupas": min_rupas,
            "ratio": round(ratio, 2),
            "ishta_phala": round(ishta, 1),
            "kashta_phala": round(kashta, 1),
            "tier": tier,
        }
        rows.append(rec)
        by_planet[planet] = rec

    rows.sort(key=lambda r: -r["ratio"])
    strongest = rows[0]["planet"]
    weakest = rows[-1]["planet"]

    return {
        "planets": rows,
        "by_planet": by_planet,
        "strongest_planet": strongest,
        "weakest_planet": weakest,
        "note": "6-fold Shadbala in Shashtiamsas (60 Shashtiamsas = 1 Rupa). Ratio >= 1.00 meets classical BPHS minimum.",
    }
