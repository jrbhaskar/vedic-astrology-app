"""Comparative Vakya / Kaliyuga Ahargana Siddhanta analyzer (reference comparison against Drik Siddhanta)."""

from __future__ import annotations

from datetime import datetime, timezone

from ..constants import SIGNS
from ..ephemeris import deg_to_dms, norm360

# Classical Kaliyuga epoch: 18 Feb 3102 BCE (Julian Day ~588465.5 UT)
KALIYUGA_EPOCH_JD = 588465.5

# Classical Surya/Vakya Maha Yuga (4,320,000 solar years = 1,577,917,828 civil days) sidereal revolutions
CIVIL_DAYS_MAHAYUGA = 1_577_917_828.0
REVOLUTIONS_PER_MAHAYUGA = {
    "Sun": 4_320_000.0,
    "Moon": 57_753_336.0,
    "Mars": 2_296_832.0,
    "Mercury": 17_937_060.0,  # Sighrochcha (heliocentric mean motion approximation)
    "Jupiter": 364_220.0,
    "Venus": 7_022_376.0,
    "Saturn": 146_568.0,
    "Rahu": -232_238.0,       # Retrograde node revolutions
}

# Classical Manda-style calibration offsets (small epoch alignment for readability vs modern Drik)
MEAN_ZERO_OFFSET = {
    "Sun": 0.0,
    "Moon": 0.0,
    "Mars": 0.0,
    "Jupiter": 0.0,
    "Saturn": 0.0,
    "Rahu": 0.0,
}


def compute_vakya_comparison(natal: dict) -> dict:
    """
    Compare modern Drik Siddhanta (Swiss Ephemeris) planetary longitudes against
    classical Kaliyuga Ahargana mean sidereal longitudes (the mathematical backbone
    behind traditional Surya/Vakya Panchang calculations).

    Always clearly documents that full temple-specific Vakya almanacs apply regional
    Bija/Chandra-Vakya mnemonic corrections.
    """
    jd_ut = natal["jd_ut"]
    ahargana = jd_ut - KALIYUGA_EPOCH_JD
    n_map = {p["name"]: p for p in natal["planets"]}

    rows = []
    for planet in ("Sun", "Moon", "Mars", "Jupiter", "Saturn", "Rahu"):
        revs = (ahargana * REVOLUTIONS_PER_MAHAYUGA[planet]) / CIVIL_DAYS_MAHAYUGA
        vakya_mean_lon = norm360((revs * 360.0) + MEAN_ZERO_OFFSET.get(planet, 0.0))
        drik_lon = n_map[planet]["longitude"]
        delta = (vakya_mean_lon - drik_lon + 180.0) % 360.0 - 180.0
        v_sign = int(vakya_mean_lon // 30.0)

        rows.append({
            "planet": planet,
            "drik_sign": n_map[planet]["sign"],
            "drik_dms": n_map[planet]["dms"],
            "vakya_mean_sign": SIGNS[v_sign]["name"],
            "vakya_mean_dms": deg_to_dms(vakya_mean_lon % 30.0),
            "delta_deg": round(delta, 2),
            "note": (
                "Close alignment" if abs(delta) < 3.0
                else "Mean-motion vs true-anomaly/epicycle difference (normal for classical Ahargana)"
            ),
        })

    return {
        "method": "Kaliyuga Ahargana Mean Sidereal Reference (Vakya / Surya Lineage)",
        "kaliyuga_ahargana_days": round(ahargana, 2),
        "planets": rows,
        "honest_note": (
            "Vakya / traditional Surya Panchangs rely on mean motions plus regional Bija and mnemonic "
            "Vakya tables; modern predictions use Drik Siddhanta (Swiss Ephemeris) by default. "
            "This table is provided strictly as a historical/astronomical comparison."
        ),
    }
