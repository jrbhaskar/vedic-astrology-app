"""FastAPI entrypoint for the stateless Vedic Astrology Calculation & Diagnosis Engine."""

from __future__ import annotations

from datetime import datetime, timezone
from zoneinfo import ZoneInfo

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .analyzers.calculators import compute_dual_zodiac_and_returns, compute_numerology_profile, get_baby_name_syllables
from .analyzers.calibration import EVENT_CATEGORIES, compare_ayanamsas, run_btr_rectification
from .analyzers.concern_answer import build_concern_answer
from .analyzers.dashas_extra import compute_ashtottari_dasha, compute_sudarshana_chakra, compute_yogini_dasha
from .analyzers.diagnosis import run_problem_diagnosis
from .analyzers.events import analyze_detailed_events
from .analyzers.forecasts import build_all_forecasts
from .analyzers.matchmaking import compute_ashta_koota
from .analyzers.muhurta import scan_muhurta_dates
from .analyzers.nadi import analyze_bnn
from .analyzers.nadi_report import build_nadi_report
from .analyzers.narrative import build_grounded_narrative
from .analyzers.paddhatis import analyze_jaimini, analyze_kp, analyze_lal_kitab
from .analyzers.panchang_calendar import compute_annual_festivals, compute_monthly_panchang
from .analyzers.panchang_full import compute_full_panchang
from .analyzers.parashari import analyze_parashari
from .analyzers.prashna import PRASHNA_TOPICS, evaluate_kp_prashna
from .analyzers.sbc import analyze_sbc
from .analyzers.shadbala import compute_full_shadbala
from .analyzers.sky_events import compute_daily_rashifal, compute_eclipses, compute_live_sky
from .analyzers.tajika import compute_varshaphal
from .analyzers.vakya import compute_vakya_comparison
from .constants import AVAILABLE_SYSTEMS, LIFE_DOMAINS, SIGNS
from .ephemeris import compute_full_ephemeris, compute_panchang, compute_sidereal_positions
from .places import search_places

app = FastAPI(
    title="Vedic Astrology Engine (Jyotish API)",
    version="2.0.0",
    description="Deterministic Swiss Ephemeris & multi-paddhati Vedic astrology calculation engine.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class BirthData(BaseModel):
    full_name: str = Field(default="Native", max_length=120)
    birth_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$", description="YYYY-MM-DD")
    birth_time: str = Field(..., pattern=r"^\d{2}:\d{2}(:\d{2})?$", description="HH:MM or HH:MM:SS (24h local civil time)")
    place_name: str = Field(default="New Delhi, India", max_length=160)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)
    iana_timezone: str = Field(default="Asia/Kolkata")
    ayanamsa: str = Field(default="LAHIRI")
    node_type: str = Field(default="TRUE_NODE")
    house_system: str = Field(default="WHOLE_SIGN")
    as_of_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


class DiagnoseRequest(BirthData):
    life_domain: str = Field(default="ALL")
    user_concern: str | None = Field(default=None, max_length=500)


class MatchmakingRequest(BaseModel):
    partner_a: BirthData
    partner_b: BirthData


class VarshaphalRequest(BirthData):
    target_year: int = Field(..., ge=1900, le=2100)


class MuhurtaRequest(BirthData):
    event_type: str = Field(default="GENERAL")
    start_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    days: int = Field(default=21, ge=1, le=60)


class PrashnaRequest(BaseModel):
    seed_number: int = Field(..., ge=1, le=249)
    topic: str = Field(default="CAREER")
    question: str = Field(default="", max_length=300)
    latitude: float = Field(default=28.6139, ge=-90.0, le=90.0)
    longitude: float = Field(default=77.2090, ge=-180.0, le=180.0)
    iana_timezone: str = Field(default="Asia/Kolkata")


class BtrEventItem(BaseModel):
    category: str = Field(default="CAREER")
    event_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    description: str = Field(default="", max_length=120)


class BtrRequest(BirthData):
    events: list[BtrEventItem] = Field(..., min_length=1, max_length=10)
    window_minutes: int = Field(default=15, ge=5, le=60)
    step_minutes: int = Field(default=1, ge=1, le=5)


class ForecastsRequest(BirthData):
    target_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")
    target_year: int | None = Field(default=None, ge=1900, le=2100)


class FullPanchangRequest(BaseModel):
    date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    latitude: float = Field(default=28.6139, ge=-90.0, le=90.0)
    longitude: float = Field(default=77.2090, ge=-180.0, le=180.0)
    iana_timezone: str = Field(default="Asia/Kolkata")
    method: str = Field(default="SURYA_SIDDHANTA")


class MonthlyPanchangRequest(BaseModel):
    year: int = Field(..., ge=1900, le=2100)
    month: int = Field(..., ge=1, le=12)
    latitude: float = Field(default=28.6139, ge=-90.0, le=90.0)
    longitude: float = Field(default=77.2090, ge=-180.0, le=180.0)
    iana_timezone: str = Field(default="Asia/Kolkata")
    method: str = Field(default="SURYA_SIDDHANTA")
    tradition: str = Field(default="ALL")


class FestivalsRequest(BaseModel):
    year: int = Field(..., ge=1900, le=2100)
    latitude: float = Field(default=28.6139, ge=-90.0, le=90.0)
    longitude: float = Field(default=77.2090, ge=-180.0, le=180.0)
    iana_timezone: str = Field(default="Asia/Kolkata")
    method: str = Field(default="SURYA_SIDDHANTA")
    tradition: str = Field(default="ALL")


class NumerologyRequest(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=120)
    birth_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    lucky_input: str = Field(default="", max_length=40)
    partner_name: str = Field(default="", max_length=120)
    partner_dob: str = Field(default="", max_length=10)
    as_of_date: str | None = Field(default=None, pattern=r"^\d{4}-\d{2}-\d{2}$")


def _build_full_analysis(req: BirthData, user_concern: str | None = None, life_domain: str = "ALL") -> dict:
    try:
        eph = compute_full_ephemeris(
            birth_date=req.birth_date,
            birth_time=req.birth_time,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            ayanamsa=req.ayanamsa,
            node_type=req.node_type,
            house_system=req.house_system,
            as_of_date=req.as_of_date,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid birth date/time/timezone input: {exc}") from exc

    parashari = analyze_parashari(eph["natal"])
    shadbala = compute_full_shadbala(eph["natal"], eph["natal_panchang"])
    kp = analyze_kp(eph["natal"], eph["transit"], eph["current_panchang"])
    jaimini = analyze_jaimini(eph["natal"], req.birth_date, eph["input"]["as_of_date"])
    lal_kitab = analyze_lal_kitab(eph["natal"])
    bnn = analyze_bnn(eph["natal"], eph["transit"])
    sbc = analyze_sbc(eph["natal"], eph["transit"])
    sudarshana = compute_sudarshana_chakra(eph["natal"])
    vakya_comparison = compute_vakya_comparison(eph["natal"])

    birth_utc = datetime.fromisoformat(eph["input"]["birth_utc"])
    as_of_utc = datetime.fromisoformat(eph["input"]["as_of_utc"])
    moon_lon = next(p["longitude"] for p in eph["natal"]["planets"] if p["name"] == "Moon")
    yogini_dasha = compute_yogini_dasha(birth_utc, moon_lon, as_of_utc)
    ashtottari_dasha = compute_ashtottari_dasha(birth_utc, moon_lon, as_of_utc, eph["natal"], eph["natal_panchang"])

    diagnosis = run_problem_diagnosis(
        eph,
        parashari,
        kp,
        jaimini,
        user_concern=user_concern,
        selected_domain=life_domain,
    )
    extra_dashas = {
        "yogini": yogini_dasha,
        "ashtottari": ashtottari_dasha,
    }
    event_forecast = analyze_detailed_events(
        eph, parashari, shadbala, extra_dashas, jaimini, kp, diagnosis
    )
    forecasts = build_all_forecasts(eph, parashari)

    payload = {
        "meta": {
            "engine_version": "2.9.0",
            "ephemeris": "Swiss Ephemeris (pyswisseph / Moshier)",
            "full_name": req.full_name,
            "place_name": req.place_name,
        },
        "input": eph["input"],
        "natal": eph["natal"],
        "transit": eph["transit"],
        "natal_panchang": eph["natal_panchang"],
        "current_panchang": eph["current_panchang"],
        "dashas": eph["dashas"],
        "extra_dashas": extra_dashas,
        "parashari": parashari,
        "shadbala": shadbala,
        "sudarshana": sudarshana,
        "kp": kp,
        "jaimini": jaimini,
        "lal_kitab": lal_kitab,
        "bnn": bnn,
        "sbc": sbc,
        "vakya_comparison": vakya_comparison,
        "diagnosis": diagnosis,
        "event_forecast": event_forecast,
        "forecasts": forecasts,
        "signs": SIGNS,
    }
    payload["concern_answer"] = build_concern_answer(
        user_concern, diagnosis, shadbala, event_forecast
    )
    payload["narrative"] = build_grounded_narrative(payload)
    return payload


@app.post("/api/v1/events")
def get_event_forecast(req: BirthData) -> dict:
    return _build_full_analysis(req)["event_forecast"]


@app.post("/api/v1/forecasts")
def get_periodic_forecasts(req: ForecastsRequest) -> dict:
    try:
        eph = compute_full_ephemeris(
            birth_date=req.birth_date,
            birth_time=req.birth_time,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            ayanamsa=req.ayanamsa,
            node_type=req.node_type,
            house_system=req.house_system,
            as_of_date=req.target_date or req.as_of_date,
        )
        parashari = analyze_parashari(eph["natal"])
        return build_all_forecasts(
            eph, parashari, target_date_str=req.target_date, target_year=req.target_year
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Forecast calculation failed: {exc}") from exc


@app.post("/api/v1/panchang/full")
def get_full_panchang(req: FullPanchangRequest) -> dict:
    try:
        return compute_full_panchang(
            target_date_str=req.date,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            method=req.method,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Full panchang calculation failed: {exc}") from exc


@app.post("/api/v1/panchang/month")
def get_monthly_panchang(req: MonthlyPanchangRequest) -> dict:
    try:
        return compute_monthly_panchang(
            year=req.year,
            month=req.month,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            method=req.method,
            tradition=req.tradition,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Monthly panchang calculation failed: {exc}") from exc


@app.post("/api/v1/panchang/festivals")
def get_annual_festivals(req: FestivalsRequest) -> dict:
    try:
        return compute_annual_festivals(
            year=req.year,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            method=req.method,
            tradition=req.tradition,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Annual festivals calculation failed: {exc}") from exc


@app.post("/api/v1/nadi-report")
def get_nadi_report(req: BirthData) -> dict:
    try:
        eph = compute_full_ephemeris(
            birth_date=req.birth_date,
            birth_time=req.birth_time,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            ayanamsa=req.ayanamsa,
            node_type=req.node_type,
            house_system=req.house_system,
            as_of_date=req.as_of_date,
        )
        parashari = analyze_parashari(eph["natal"])
        shadbala = compute_full_shadbala(eph["natal"], eph["natal_panchang"])
        return build_nadi_report(eph, shadbala, parashari)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Nadi report failed: {exc}") from exc


@app.post("/api/v1/calculators/numerology")
def get_numerology(req: NumerologyRequest) -> dict:
    try:
        return compute_numerology_profile(
            full_name=req.full_name,
            birth_date=req.birth_date,
            lucky_input=req.lucky_input,
            partner_name=req.partner_name,
            partner_dob=req.partner_dob,
            as_of_date=req.as_of_date,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Numerology calculation failed: {exc}") from exc


@app.post("/api/v1/calculators/dual-zodiac")
def get_dual_zodiac(req: BirthData) -> dict:
    try:
        return compute_dual_zodiac_and_returns(
            birth_date=req.birth_date,
            birth_time=req.birth_time,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Dual-zodiac calculation failed: {exc}") from exc


@app.get("/api/v1/calculators/baby-names")
def get_baby_names(q: str = Query(default="")) -> dict:
    return get_baby_name_syllables(q)


@app.get("/api/v1/sky/now")
def get_sky_now(
    lat: float = Query(default=28.6139, ge=-90.0, le=90.0),
    lon: float = Query(default=77.2090, ge=-180.0, le=180.0),
    tz: str = Query(default="Asia/Kolkata"),
) -> dict:
    try:
        return compute_live_sky(lat=lat, lon=lon, iana_tz=tz)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Live sky calculation failed: {exc}") from exc


@app.get("/api/v1/sky/eclipses")
def get_eclipses(
    year: int = Query(default=2027, ge=1900, le=2100),
    tz: str = Query(default="Asia/Kolkata"),
) -> dict:
    try:
        return compute_eclipses(year=year, iana_tz=tz)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Eclipse calculation failed: {exc}") from exc


@app.get("/api/v1/rashifal/daily")
def get_daily_rashifal(
    date: str | None = Query(default=None),
    tz: str = Query(default="Asia/Kolkata"),
) -> dict:
    try:
        return compute_daily_rashifal(target_date_str=date, iana_tz=tz)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Daily rashifal calculation failed: {exc}") from exc


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "astro-engine", "version": "2.9.0"}


@app.get("/api/v1/meta/systems")
def get_systems() -> dict:
    return {
        **AVAILABLE_SYSTEMS,
        "life_domains": [{"id": k, "label": v["label"]} for k, v in LIFE_DOMAINS.items()],
        "prashna_topics": [{"id": k, "label": v[3]} for k, v in PRASHNA_TOPICS.items()],
        "btr_categories": [{"id": k, "label": v["label"]} for k, v in EVENT_CATEGORIES.items()],
    }


@app.get("/api/v1/places/search")
def places_search(q: str = Query(default=""), limit: int = Query(default=12, ge=1, le=50)) -> dict:
    return {"places": search_places(q, limit=limit)}


@app.get("/api/v1/panchang/today")
def panchang_today(
    lat: float = Query(default=28.6139, ge=-90.0, le=90.0),
    lon: float = Query(default=77.2090, ge=-180.0, le=180.0),
    tz: str = Query(default="Asia/Kolkata"),
    ayanamsa: str = Query(default="LAHIRI"),
) -> dict:
    try:
        now_utc = datetime.now(timezone.utc)
        ZoneInfo(tz)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid timezone: {exc}") from exc
    pos = compute_sidereal_positions(now_utc, lat, lon, ayanamsa=ayanamsa)
    p_map = {p["name"]: p for p in pos["planets"]}
    panchang = compute_panchang(now_utc, p_map["Sun"]["longitude"], p_map["Moon"]["longitude"], lat, lon, tz)
    return {
        "as_of_utc": now_utc.isoformat(),
        "timezone": tz,
        "ayanamsa": ayanamsa.upper(),
        "panchang": panchang,
        "ascendant": pos["ascendant"],
        "planets": pos["planets"],
    }


@app.post("/api/v1/chart")
def calculate_chart(req: BirthData) -> dict:
    return _build_full_analysis(req)


@app.post("/api/v1/diagnose")
def diagnose_problems(req: DiagnoseRequest) -> dict:
    return _build_full_analysis(req, user_concern=req.user_concern, life_domain=req.life_domain)


@app.post("/api/v1/varshaphal")
def varshaphal(req: VarshaphalRequest) -> dict:
    try:
        eph = compute_full_ephemeris(
            req.birth_date, req.birth_time, req.latitude, req.longitude,
            req.iana_timezone, req.ayanamsa, req.node_type, req.house_system,
        )
        return compute_varshaphal(
            eph["natal"], req.birth_date, req.target_year,
            req.latitude, req.longitude, req.iana_timezone, req.ayanamsa, req.node_type,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Varshaphal calculation failed: {exc}") from exc


@app.post("/api/v1/muhurta")
def muhurta(req: MuhurtaRequest) -> dict:
    try:
        eph = compute_full_ephemeris(
            req.birth_date, req.birth_time, req.latitude, req.longitude,
            req.iana_timezone, req.ayanamsa, req.node_type, req.house_system,
        )
        moon = next(p for p in eph["natal"]["planets"] if p["name"] == "Moon")
        return scan_muhurta_dates(
            natal_moon_sign=moon["sign_index"],
            natal_moon_nak_idx=moon["nakshatra_index"],
            event_type=req.event_type,
            start_date=req.start_date,
            days=req.days,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            ayanamsa=req.ayanamsa,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Muhurta scan failed: {exc}") from exc


@app.post("/api/v1/prashna")
def prashna(req: PrashnaRequest) -> dict:
    try:
        return evaluate_kp_prashna(
            seed_number=req.seed_number,
            topic=req.topic,
            question=req.question,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"KP Prashna failed: {exc}") from exc


@app.post("/api/v1/matchmaking")
def matchmaking(req: MatchmakingRequest) -> dict:
    try:
        eph_a = compute_full_ephemeris(
            req.partner_a.birth_date, req.partner_a.birth_time,
            req.partner_a.latitude, req.partner_a.longitude,
            req.partner_a.iana_timezone, req.partner_a.ayanamsa,
            req.partner_a.node_type, req.partner_a.house_system,
        )
        eph_b = compute_full_ephemeris(
            req.partner_b.birth_date, req.partner_b.birth_time,
            req.partner_b.latitude, req.partner_b.longitude,
            req.partner_b.iana_timezone, req.partner_b.ayanamsa,
            req.partner_b.node_type, req.partner_b.house_system,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid partner birth data: {exc}") from exc

    return compute_ashta_koota(
        eph_a["natal"], eph_b["natal"],
        label_a=req.partner_a.full_name,
        label_b=req.partner_b.full_name,
    )


@app.post("/api/v1/ayanamsa-diff")
def ayanamsa_diff(req: BirthData) -> dict:
    try:
        return compare_ayanamsas(
            birth_date=req.birth_date,
            birth_time=req.birth_time,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            node_type=req.node_type,
            house_system=req.house_system,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Ayanamsa comparison failed: {exc}") from exc


@app.post("/api/v1/btr")
def btr_rectification(req: BtrRequest) -> dict:
    try:
        return run_btr_rectification(
            birth_date=req.birth_date,
            birth_time=req.birth_time,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            events=[ev.model_dump() for ev in req.events],
            ayanamsa=req.ayanamsa,
            node_type=req.node_type,
            house_system=req.house_system,
            window_minutes=req.window_minutes,
            step_minutes=req.step_minutes,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"BTR evaluation failed: {exc}") from exc


from .hit_counter import get_hits, record_hit


@app.get("/api/v1/stats/hits")
def get_site_hits() -> dict:
    return get_hits()


@app.post("/api/v1/stats/hit")
def post_site_hit() -> dict:
    return record_hit()


from .analyzers.muhurat_suite import compute_daily_muhurat_suite, compute_shubha_dates


class MuhuratDailyRequest(BaseModel):
    date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    latitude: float = Field(default=28.6139, ge=-90.0, le=90.0)
    longitude: float = Field(default=77.2090, ge=-180.0, le=180.0)
    iana_timezone: str = Field(default="Asia/Kolkata")
    method: str = Field(default="SURYA_SIDDHANTA")


class MuhuratShubhaRequest(BaseModel):
    category: str = Field(default="ALL")
    start_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    days: int = Field(default=45, ge=7, le=90)
    latitude: float = Field(default=28.6139, ge=-90.0, le=90.0)
    longitude: float = Field(default=77.2090, ge=-180.0, le=180.0)
    iana_timezone: str = Field(default="Asia/Kolkata")
    method: str = Field(default="SURYA_SIDDHANTA")
    specific_dates: list[str] | None = None
    person1_nakshatra: int | None = Field(default=None, ge=0, le=26)
    person1_rashi: int | None = Field(default=None, ge=0, le=11)
    person1_label: str | None = None
    person2_nakshatra: int | None = Field(default=None, ge=0, le=26)
    person2_rashi: int | None = Field(default=None, ge=0, le=11)
    person2_label: str | None = None


@app.post("/api/v1/muhurat/daily")
def muhurat_daily(req: MuhuratDailyRequest) -> dict:
    try:
        return compute_daily_muhurat_suite(
            target_date=req.date,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            method=req.method,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Muhurat calculation failed: {exc}") from exc


@app.post("/api/v1/muhurat/shubha-dates")
def muhurat_shubha_dates(req: MuhuratShubhaRequest) -> dict:
    try:
        import re
        cleaned_dates: list[str] | None = None
        if req.specific_dates:
            cleaned_dates = [d.strip() for d in req.specific_dates if re.match(r"^\d{4}-\d{2}-\d{2}$", d.strip())]
            if not cleaned_dates:
                cleaned_dates = None
        return compute_shubha_dates(
            category=req.category,
            start_date=req.start_date,
            days=req.days,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            method=req.method,
            specific_dates=cleaned_dates,
            person1_nakshatra=req.person1_nakshatra,
            person1_rashi=req.person1_rashi,
            person1_label=req.person1_label,
            person2_nakshatra=req.person2_nakshatra,
            person2_rashi=req.person2_rashi,
            person2_label=req.person2_label,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Shubha dates scan failed: {exc}") from exc


from .analyzers.vrat_dates import compute_annual_vrats


@app.post("/api/v1/vrats/annual")
def vrats_annual(req: FestivalsRequest) -> dict:
    try:
        return compute_annual_vrats(
            year=req.year,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            method=req.method,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Annual vrats calculation failed: {exc}") from exc


from .analyzers.diksha import (
    compute_annual_diksha_guide,
    compute_diksha_muhurat,
    compute_reverse_diksha_start,
)


class DikshaMuhuratRequest(BaseModel):
    lineage: str = Field(default="GENERAL_VEDIC")
    start_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    days: int = Field(default=45, ge=7, le=90)
    latitude: float = Field(default=28.6139, ge=-90.0, le=90.0)
    longitude: float = Field(default=77.2090, ge=-180.0, le=180.0)
    iana_timezone: str = Field(default="Asia/Kolkata")
    method: str = Field(default="SURYA_SIDDHANTA")
    specific_dates: list[str] | None = None
    person1_nakshatra: int | None = Field(default=None, ge=0, le=26)
    person1_rashi: int | None = Field(default=None, ge=0, le=11)
    person2_nakshatra: int | None = Field(default=None, ge=0, le=26)
    person2_rashi: int | None = Field(default=None, ge=0, le=11)


class DikshaReverseRequest(BaseModel):
    target_date: str = Field(..., pattern=r"^\d{4}-\d{2}-\d{2}$")
    duration_days: int = Field(default=41, ge=1, le=180)
    latitude: float = Field(default=28.6139, ge=-90.0, le=90.0)
    longitude: float = Field(default=77.2090, ge=-180.0, le=180.0)
    iana_timezone: str = Field(default="Asia/Kolkata")
    method: str = Field(default="SURYA_SIDDHANTA")


@app.post("/api/v1/diksha/muhurat")
def diksha_muhurat(req: DikshaMuhuratRequest) -> dict:
    try:
        import re
        cleaned: list[str] | None = None
        if req.specific_dates:
            cleaned = [d.strip() for d in req.specific_dates if re.match(r"^\d{4}-\d{2}-\d{2}$", d.strip())]
            if not cleaned:
                cleaned = None
        return compute_diksha_muhurat(
            lineage=req.lineage,
            start_date=req.start_date,
            days=req.days,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            method=req.method,
            specific_dates=cleaned,
            person1_nakshatra=req.person1_nakshatra,
            person1_rashi=req.person1_rashi,
            person2_nakshatra=req.person2_nakshatra,
            person2_rashi=req.person2_rashi,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Diksha muhurat calculation failed: {exc}") from exc


@app.post("/api/v1/diksha/annual")
def diksha_annual(req: FestivalsRequest) -> dict:
    try:
        return compute_annual_diksha_guide(
            year=req.year,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            method=req.method,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Annual Diksha guide failed: {exc}") from exc


@app.post("/api/v1/diksha/reverse")
def diksha_reverse(req: DikshaReverseRequest) -> dict:
    try:
        return compute_reverse_diksha_start(
            target_date=req.target_date,
            duration_days=req.duration_days,
            lat=req.latitude,
            lon=req.longitude,
            iana_tz=req.iana_timezone,
            method=req.method,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Reverse Diksha calculation failed: {exc}") from exc


# Serve built React SPA when deployed as a unified service (./static directory present)
from pathlib import Path
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

_STATIC_DIR = Path(__file__).resolve().parent.parent / "static"
if (_STATIC_DIR / "index.html").is_file():
    if (_STATIC_DIR / "assets").is_dir():
        app.mount("/assets", StaticFiles(directory=str(_STATIC_DIR / "assets")), name="assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/") or full_path == "health":
            raise HTTPException(status_code=404, detail="Not found")
        candidate = (_STATIC_DIR / full_path).resolve()
        try:
            candidate.relative_to(_STATIC_DIR.resolve())
        except ValueError as exc:
            raise HTTPException(status_code=403, detail="Forbidden") from exc
        if full_path and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(_STATIC_DIR / "index.html"))
