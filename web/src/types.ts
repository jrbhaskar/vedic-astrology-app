export interface PlaceItem {
  id: number;
  name: string;
  admin2?: string;
  admin1: string;
  country: string;
  country_code: string;
  lat: number;
  lon: number;
  tz: string;
}

export interface BirthInput {
  full_name: string;
  birth_date: string;
  birth_time: string;
  place_name: string;
  latitude: number;
  longitude: number;
  iana_timezone: string;
  ayanamsa: string;
  node_type: string;
  house_system: string;
  as_of_date?: string;
  user_concern?: string;
}

export interface PlanetPos {
  name: string;
  sanskrit: string;
  abbr: string;
  color: string;
  natural_nature: string;
  longitude: number;
  sign_index: number;
  sign: string;
  sign_sanskrit: string;
  sign_lord: string;
  degree_in_sign: number;
  dms: string;
  house: number;
  house_whole_sign: number;
  speed: number;
  is_retrograde: boolean;
  is_combust: boolean;
  nakshatra_index: number;
  nakshatra: string;
  pada: number;
  star_lord: string;
  sub_lord: string;
  sub_sub_lord: string;
  dignity: string;
  dignity_score: number;
  dignity_tier: string;
  vargas: Record<string, number>;
}

export interface ChartSnapshot {
  jd_ut: number;
  ayanamsa_key: string;
  ayanamsa_deg: number;
  ayanamsa_dms: string;
  node_type: string;
  house_system: string;
  ascendant: {
    longitude: number;
    sign_index: number;
    sign: string;
    sign_sanskrit: string;
    sign_lord: string;
    degree_in_sign: number;
    dms: string;
    nakshatra: string;
    pada: number;
    star_lord: string;
    sub_lord: string;
    vargas: Record<string, number>;
  };
  planets: PlanetPos[];
  houses: {
    house: number;
    sign_index: number;
    sign: string;
    sign_sanskrit: string;
    lord: string;
    cusp_lon: number;
    occupants: string[];
  }[];
}

export interface PanchangInfo {
  vedic_date: string;
  tithi: string;
  tithi_number: number;
  paksha: string;
  vara: string;
  vara_sanskrit: string;
  vara_lord: string;
  nakshatra: string;
  nakshatra_pada: number;
  nakshatra_lord: string;
  yoga: string;
  karana: string;
  sunrise_local: string | null;
  sunset_local: string | null;
}

export interface DashaNode {
  lord: string;
  years?: number;
  start: string;
  end: string;
  is_active: boolean;
  antardashas?: DashaNode[];
  pratyantardashas?: DashaNode[];
}

export interface EvidenceItem {
  layer: string;
  system: string;
  factor: string;
  polarity: 'FRICTION' | 'SUPPORT' | 'NEUTRAL';
}

export interface RemedyItem {
  planet: string;
  approach: string;
  functional_role: string;
  category: string;
  priority: string;
  tradition: string;
  title: string;
  instructions: string;
  support_stotra?: string;
  safety_note: string;
}

export interface GemstoneAuditItem {
  planet: string;
  gemstone: string;
  verdict: 'ELIGIBLE_WITH_CONSULTATION' | 'NOT_RECOMMENDED' | 'UNNECESSARY';
  reason: string;
}

export interface DomainReport {
  domain: string;
  label: string;
  is_concern_match: boolean;
  primary_house: number;
  primary_lord: string;
  pressure_score: number;
  status: string;
  status_label: string;
  layer_scores: { natal: number; dasha: number; transit: number };
  consensus: string;
  root_planets: string[];
  evidence: EvidenceItem[];
  remedies: RemedyItem[];
  gemstone_audit: GemstoneAuditItem[];
  disclaimer: string | null;
}

export interface AnalysisResponse {
  meta: {
    engine_version: string;
    ephemeris: string;
    full_name: string;
    place_name: string;
  };
  input: {
    birth_date: string;
    birth_time: string;
    latitude: number;
    longitude: number;
    iana_timezone: string;
    utc_offset_label: string;
    is_dst: boolean;
    as_of_date: string;
  };
  natal: ChartSnapshot;
  transit: ChartSnapshot;
  natal_panchang: PanchangInfo;
  current_panchang: PanchangInfo;
  dashas: {
    birth_balance: { lord: string; nakshatra: string; label: string };
    active: {
      mahadasha: { lord: string; start: string; end: string };
      antardasha: { lord: string; start: string; end: string };
      pratyantardasha: { lord: string; start: string; end: string };
    };
    mahadashas: DashaNode[];
  };
  parashari: {
    functional_roles: Record<string, { role: string; label: string; houses_ruled: number[]; is_maraka: boolean; is_badhaka: boolean; gemstone_safe: boolean }>;
    badhaka_house: number;
    ashtakavarga: {
      bav: Record<string, number[]>;
      sav_by_sign: number[];
      sav_by_house: number[];
      sav_total: number;
      bav_totals: Record<string, number>;
    };
    strength_index: Record<string, { ratio: number; tier: string; bav_in_sign: number; is_combust: boolean; is_retrograde: boolean }>;
    yogas: { name: string; category: string; strength: string; rule: string; effect: string }[];
    doshas: { name: string; present: boolean; severity: string; details: string; cancellations: string[]; note: string }[];
  };
  shadbala?: {
    planets: {
      planet: string;
      sthana_bala: number;
      dig_bala: number;
      kala_bala: number;
      cheshta_bala: number;
      naisargika_bala: number;
      drik_bala: number;
      total_shashtiamsas: number;
      total_rupas: number;
      required_rupas: number;
      ratio: number;
      ishta_phala: number;
      kashta_phala: number;
      tier: string;
    }[];
    strongest_planet: string;
    weakest_planet: string;
    note: string;
  };
  extra_dashas?: {
    yogini: {
      cycle_years: number;
      birth_yogini: string;
      active: { yogini: string; lord: string; start: string; end: string; years: number };
      periods: { yogini: string; lord: string; start: string; end: string; years: number; is_active: boolean }[];
    };
    ashtottari: {
      cycle_years: number;
      classically_applicable: boolean;
      applicability_note: string;
      active: { lord: string; start: string; end: string; years: number };
      periods: { lord: string; start: string; end: string; years: number; is_active: boolean }[];
    };
  };
  sudarshana?: {
    rings: {
      house: number;
      lagna_sign: string;
      lagna_planets: string[];
      moon_sign: string;
      moon_planets: string[];
      sun_sign: string;
      sun_planets: string[];
    }[];
  };
  bnn?: {
    method: string;
    note: string;
    chains: {
      karaka: string;
      role: string;
      natal_sign: string;
      element: string;
      trine_1_5_9: { planet: string; sign: string; house_rel: number; position: string }[];
      insights: string[];
      transit_triggers: string[];
    }[];
  };
  sbc?: {
    janma_nakshatra: string;
    malefic_vedha_count: number;
    benefic_vedha_count: number;
    summary: string;
    sensitive_stars: {
      label: string;
      nakshatra: string;
      meaning: string;
      hits: { transit_planet: string; from_nakshatra: string; polarity: string }[];
    }[];
    note: string;
  };
  narrative?: {
    mode: string;
    headline: string;
    paragraphs: string[];
    disclaimer: string;
  };
  vakya_comparison?: {
    method: string;
    kaliyuga_ahargana_days: number;
    planets: {
      planet: string;
      drik_sign: string;
      drik_dms: string;
      vakya_mean_sign: string;
      vakya_mean_dms: string;
      delta_deg: number;
      note: string;
    }[];
    honest_note: string;
  };
  event_forecast?: EventForecastData;
  kp: {
    cusps: { cusp: number; longitude: number; sign: string; dms: string; sign_lord: string; star_lord: string; sub_lord: string; sub_sub_lord: string }[];
    planet_significators: Record<string, { bhava: number; star_lord: string; sub_lord: string; signifies_houses: number[] }>;
    house_significators: Record<string, string[]>;
    ruling_planets: { day_lord: string; moon_sign_lord: string; moon_star_lord: string; lagna_sign_lord: string; lagna_star_lord: string; unique_list: string[] };
  };
  jaimini: {
    chara_karakas: { code: string; title: string; planet: string; dms: string; sign: string; d9_sign: string }[];
    atmakaraka: string;
    amatyakaraka: string;
    darakaraka: string;
    karakamsha_sign: string;
    arudha_lagna: string;
    arudha_lagna_house: number;
    upapada_lagna: string;
    upapada_lagna_house: number;
    chara_dasha: {
      active: { sign: string; lord: string; start: string; end: string; years: number };
      periods: { sign: string; sign_sanskrit: string; lord: string; start: string; end: string; years: number; is_active: boolean }[];
    };
  };
  lal_kitab: {
    house_placements: { planet: string; lk_house: number; is_pacca_ghar: boolean; note: string; upaya: string }[];
    karmic_rins: { name: string; trigger: string; remedy: string }[];
    tradition_note: string;
  };
  diagnosis: {
    as_of_date: string;
    user_concern: string | null;
    matched_domains: string[];
    overall_pressure_score: number;
    priority_root_planets: string[];
    gochara: {
      sade_sati: { active: boolean; phase: string; severity: string; description: string };
      dhaiya: { active: boolean; name: string; description: string } | null;
      saturn_house_from_moon: number;
      jupiter_house_from_moon: number;
      double_transit_houses: number[];
      planets: {
        planet: string;
        sign: string;
        dms: string;
        is_retrograde: boolean;
        house_from_moon: number;
        house_from_lagna: number;
        bav_bindus: number | null;
        vedha_by: string[];
        effect: string;
      }[];
    };
    domains: DomainReport[];
    relief_windows: { date: string; type: string; title: string; impact: string }[];
    master_remedies: RemedyItem[];
    gemstone_safety_audit: GemstoneAuditItem[];
  };
  concern_answer?: ConcernAnswerData | null;
  forecasts?: ForecastsData;
  signs: { index: number; name: string; sanskrit: string; abbr: string; lord: string }[];
}

export interface MatchmakingResult {
  partner_a: { label: string; moon_sign: string; nakshatra: string; mangal_dosha: boolean };
  partner_b: { label: string; moon_sign: string; nakshatra: string; mangal_dosha: boolean };
  total_score: number;
  max_score: number;
  verdict: string;
  mangal_comparison: string;
  kootas: { name: string; max: number; score: number; note: string }[];
  disclaimer: string;
}

export interface VarshaphalResult {
  target_year: number;
  completed_years: number;
  solar_return_local: string;
  varsha_lagna: string;
  varsha_lagna_lord: string;
  muntha: { sign: string; house_in_varsha: number; lord: string; verdict: string };
  varshesh: string;
  varsha_chart: ChartSnapshot;
  tajika_yogas: { name: string; pair: string; aspect: string; orb_deg: number; effect: string }[];
  mudda_dasha: { lord: string; days: number; start: string; end: string; is_active: boolean }[];
}

export interface MuhurtaResult {
  event_type: string;
  start_date: string;
  days_scanned: number;
  top_dates: MuhurtaDay[];
  all_dates: MuhurtaDay[];
  note: string;
}

export interface MuhurtaDay {
  date: string;
  weekday: string;
  score: number;
  verdict: string;
  tithi: string;
  nakshatra: string;
  yoga: string;
  karana: string;
  tarabala: string;
  chandrabala_house: number;
  abhijit_muhurta: string;
  rahu_kaal: string;
  flags: string[];
}

export interface PrashnaResult {
  seed_number: number;
  horary_ascendant: { longitude: number; sign: string; dms: string; star_lord: string; sub_lord: string };
  topic: string;
  topic_label: string;
  question: string;
  primary_cusp: number;
  cuspal_sub_lord: string;
  sub_lord_signified: number[];
  support_hits: number[];
  oppose_hits: number[];
  moon_confirms: boolean;
  ruling_planets: string[];
  verdict: string;
  verdict_label: string;
  summary: string;
  disclaimer: string;
}

export interface SystemsMeta {
  siddhantas: { id: string; name: string; status: string; description: string }[];
  ayanamsas: { id: string; name: string; status: string }[];
  paddhatis: { id: string; name: string; status: string; description: string }[];
}

export interface KakshyaInfo {
  planet?: string;
  sign?: string;
  degree_in_sign?: number;
  dms?: string;
  kakshya_index: number;
  kakshya_lord: string;
  deg_range: string;
  has_bindu: boolean | null;
  label: string;
}

export interface DetailedEventItem {
  id: string;
  domain: string;
  headline: string;
  nature_tag: string;
  polarity: 'CONSTRUCTIVE' | 'MIXED' | 'CHALLENGING';
  impact_level: 'LOW' | 'MODERATE' | 'HIGH' | 'TRANSFORMATIVE';
  impact_label: string;
  confidence_score: number;
  confidence_label: string;
  timing: {
    is_active_now: boolean;
    start_date: string;
    peak_date: string;
    end_date: string;
    min_orb_deg: number;
    window_label: string;
  };
  trigger: {
    transit_planet: string;
    transit_sign: string;
    house_from_moon: number;
    house_from_lagna: number;
    is_retrograde: boolean;
    natal_target: string;
    aspect: string;
    kakshya: KakshyaInfo;
  };
  meaning: string;
  assessment: string;
  confirmations: string[];
  cautions: string[];
}

export interface EventForecastData {
  as_of_date: string;
  horizon_months: number;
  active_events_count: number;
  upcoming_events_count: number;
  birth_time_sensitivity: {
    stability: 'STABLE' | 'MODERATE' | 'SENSITIVE_CUSPAL';
    flips_4min: string[];
    flips_15min: string[];
    note: string;
  };
  current_kakshyas: KakshyaInfo[];
  events: DetailedEventItem[];
  accuracy_techniques: {
    name: string;
    status: string;
    why_it_improves_accuracy: string;
  }[];
  disclaimer: string;
}

export interface AyanamsaRow {
  key: string;
  label: string;
  ayanamsa_deg: number;
  ayanamsa_dms: string;
  delta_from_lahiri_arcmin: number;
  lagna: {
    sign: string;
    dms: string;
    nakshatra: string;
    pada: number;
    star_lord: string;
    sub_lord: string;
    d9: string;
    d10: string;
  };
  moon: {
    sign: string;
    dms: string;
    nakshatra: string;
    pada: number;
    star_lord: string;
    sub_lord: string;
  };
  sun_sign: string;
}

export interface AyanamsaDiffResult {
  birth_date: string;
  birth_time: string;
  node_type: string;
  stability_verdict: 'CONSISTENT' | 'MODERATELY_SENSITIVE' | 'BORDERLINE_SENSITIVE';
  summary: string;
  boundary_distances: {
    lagna: { sign_boundary_arcmin: number; nakshatra_boundary_arcmin: number; sub_lord_boundary_arcmin: number };
    moon: { sign_boundary_arcmin: number; nakshatra_boundary_arcmin: number; sub_lord_boundary_arcmin: number };
  };
  core_flips: string[];
  all_flips: string[];
  comparisons: AyanamsaRow[];
  disclaimer: string;
}

export interface BtrEventInput {
  category: string;
  event_date: string;
  description: string;
}

export interface BtrCandidate {
  offset_minutes: number;
  candidate_time: string;
  candidate_date: string;
  score_pct: number;
  matched_events: number;
  total_events: number;
  lagna_sign: string;
  lagna_dms: string;
  lagna_sub_lord: string;
  d9_lagna: string;
  d10_lagna: string;
  moon_sub_lord: string;
  event_breakdown: {
    category: string;
    label: string;
    event_date: string;
    dasha_active: string;
    score: number;
    reasons: string[];
  }[];
}

export interface BtrResult {
  recorded_birth_time: string;
  ayanamsa: string;
  window_minutes: number;
  step_minutes: number;
  candidates_scanned: number;
  score_spread_pts: number;
  recorded_time_result: BtrCandidate;
  recommended_window: string;
  confidence_status: 'FLAT_PLATEAU' | 'RECORDED_SUPPORTED' | 'SHIFT_SUGGESTED';
  confidence_note: string;
  top_candidates: BtrCandidate[];
  disclaimer: string;
}

export interface ConcernAnswerData {
  question: string;
  matched_explicitly: boolean;
  detected_intents: string[];
  matched_domains: {
    domain: string;
    label: string;
    pressure_score: number;
    status: string;
    status_label: string;
    root_planets: string[];
    consensus: string;
  }[];
  headline: string;
  direct_answer: string;
  why_happening: {
    friction: EvidenceItem[];
    support: EvidenceItem[];
  };
  timing_shifts: {
    date: string;
    type: string;
    title: string;
    impact: string;
  }[];
  related_events: {
    headline: string;
    polarity: 'CONSTRUCTIVE' | 'MIXED' | 'CHALLENGING';
    impact_label: string;
    nature_tag: string;
    confidence_score: number;
    is_active_now: boolean;
    window_label: string;
    meaning: string;
  }[];
  remedies: {
    planet: string;
    title: string;
    category: string;
    instructions: string;
    safety_note?: string | null;
  }[];
  practical_steps: string[];
  gemstone_warnings: string[];
  timing_caution: string | null;
  disclaimer: string;
}

export interface DailyForecastData {
  date: string;
  weekday: string;
  score: number;
  verdict: 'FAVORABLE' | 'BALANCED' | 'WATCHFUL' | 'CAUTIOUS';
  verdict_label: string;
  headline: string;
  summary: string;
  panchang: {
    tithi: string;
    nakshatra: string;
    yoga: string;
    karana: string;
    sunrise: string | null;
    sunset: string | null;
    abhijit_muhurta: string;
    rahu_kaal: string;
  };
  chandrabala: { house: number; label: string; note: string; is_chandrashtama: boolean };
  tarabala: { name: string; score: number; note: string };
  moon_kakshya: KakshyaInfo;
  active_dasha: {
    mahadasha: { lord: string; start: string; end: string };
    antardasha: { lord: string; start: string; end: string };
    pratyantardasha: { lord: string; start: string; end: string };
  };
  areas: { area: string; score: number; summary: string }[];
  focus_on: string[];
  avoid: string[];
  active_sky: {
    planet: string;
    sign: string;
    dms: string;
    is_retrograde: boolean;
    house_from_moon: number;
    house_from_lagna: number;
    favorable_from_moon: boolean;
  }[];
}

export interface WeeklyForecastDay {
  date: string;
  weekday: string;
  score: number;
  verdict: string;
  verdict_label: string;
  moon_sign: string;
  moon_nakshatra: string;
  moon_house_from_moon: number;
  tarabala: string;
  is_chandrashtama: boolean;
  kakshya_active: boolean | null;
  highlight: string;
}

export interface WeeklyForecastData {
  start_date: string;
  end_date: string;
  average_score: number;
  verdict: string;
  verdict_label: string;
  trend: 'RISING' | 'STEADY' | 'EASING';
  trend_note: string;
  best_day: { date: string; weekday: string; score: number };
  cautious_day: { date: string; weekday: string; score: number };
  summary: string;
  shifts: { date: string; planet: string; event: string; effect: string }[];
  days: WeeklyForecastDay[];
}

export interface YearlyForecastMonth {
  month: number;
  month_name: string;
  mid_date: string;
  score: number;
  verdict: string;
  verdict_label: string;
  dasha: string;
  jupiter: string;
  saturn: string;
  rahu: string;
  double_transit_houses: string;
  events: string[];
  theme: string;
}

export interface YearlyForecastData {
  year: number;
  average_score: number;
  verdict: string;
  verdict_label: string;
  headline: string;
  summary: string;
  best_months: { month: string; score: number }[];
  watchful_months: { month: string; score: number }[];
  major_shifts: { month: string; planet: string; event: string }[];
  varshaphal: {
    solar_return_local: string;
    varsha_lagna: string;
    varshesh: string;
    muntha: { sign: string; house_in_varsha: number; lord: string; verdict: string };
    top_yogas: { name: string; pair: string; aspect: string; orb_deg: number; effect: string }[];
    mudda_dasha: { lord: string; days: number; start: string; end: string; is_active: boolean }[];
  } | null;
  months: YearlyForecastMonth[];
}

export interface ForecastsData {
  as_of_date: string;
  year: number;
  daily: DailyForecastData;
  weekly: WeeklyForecastData;
  yearly: YearlyForecastData;
  disclaimer: string;
}

export interface PanchangSlot {
  name: string;
  range: string;
  quality?: string;
}

export interface FullPanchangData {
  date: string;
  timezone: string;
  latitude: number;
  longitude: number;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
  method_label: string;
  alternate_label: string;
  weekday: { name: string; sanskrit: string; lord: string };
  astronomy: {
    sunrise: string;
    sunset: string;
    moonrise: string;
    moonset: string;
    dinamana: string;
    ratrimana: string;
    madhyahna: string;
  };
  epoch: {
    samvatsara: string;
    shaka_samvat: number;
    vikram_samvat: number;
    kaliyuga_year: number;
    kali_ahargana_days: number;
    amanta_month: string;
    purnimanta_month: string;
    vedic_ritu: string;
    drik_ritu: string;
    vedic_ayana: string;
    drik_ayana: string;
    raja_of_year: string;
    mantri_of_year: string;
  };
  countdowns?: {
    next_purnimanta_month: {
      current_name: string;
      next_name: string;
      date: string;
      boundary_time: string;
      days_left: number;
      label: string;
    };
    next_amanta_month: {
      current_name: string;
      next_name: string;
      date: string;
      boundary_time: string;
      days_left: number;
      label: string;
    };
    next_solar_month: {
      current_name: string;
      next_name: string;
      date: string;
      boundary_time: string;
      days_left: number;
      label: string;
    };
    next_lunar_new_year: {
      current_vikram: number;
      next_vikram: number;
      next_shaka: number;
      next_samvatsara: string;
      date: string;
      boundary_time: string;
      days_left: number;
      label: string;
    };
    next_solar_new_year: {
      date: string;
      boundary_time: string;
      days_left: number;
      label: string;
    };
  };
  pancha_anga: {
    tithi: { index: number; name: string; paksha: string; end_time: string; next_name: string };
    nakshatra: {
      index: number;
      name: string;
      lord: string;
      end_time: string;
      next_name: string;
      padas: { nakshatra: string; pada: number; end_time: string }[];
    };
    yoga: { index: number; name: string; end_time: string; next_name: string };
    karanas: { name: string; end_time: string; is_bhadra: boolean }[];
    sun_sign: string;
    sun_dms: string;
    moon_sign: string;
    moon_dms: string;
    sun_nakshatra: string;
  };
  yogas_and_shool: {
    anandadi_yoga: string;
    disha_shool: string;
  };
  auspicious_timings: PanchangSlot[];
  inauspicious_timings: PanchangSlot[];
  chandrabalam: { good_moon_signs: string[]; ashtama_chandra_sign: string };
  tarabalam: { good_birth_nakshatras: string[] };
  choghadiya: { day: PanchangSlot[]; night: PanchangSlot[] };
  gowri_panchangam: { day: PanchangSlot[]; night: PanchangSlot[] };
  horas: { day: { index: number; lord: string; range: string }[]; night: { index: number; lord: string; range: string }[] };
  udaya_lagna: { sign: string; sanskrit: string; range: string }[];
  comparison: {
    surya_tithi: string;
    surya_tithi_end: string;
    drik_tithi: string;
    drik_tithi_end: string;
    tithi_diff_min: number | null;
    surya_nakshatra: string;
    surya_nak_end: string;
    drik_nakshatra: string;
    drik_nak_end: string;
    nak_diff_min: number | null;
    surya_yoga: string;
    surya_yoga_end: string;
    drik_yoga: string;
    drik_yoga_end: string;
    yoga_diff_min: number | null;
    sun_diff_deg: number;
    moon_diff_deg: number;
    note: string;
  };
  reference_note: string;
}

export interface TraditionInfo {
  id: string;
  label: string;
  short_label: string;
  region: string;
  calendar_system: string;
}

export interface PanchangTag {
  title: string;
  category: 'MAJOR' | 'EKADASHI' | 'PRADOSHAM' | 'CHATURTHI' | 'PURNIMA_AMAVASYA' | 'SANKRANTI' | 'VRAT';
  detail: string;
  traditions?: string[];
  tradition_labels?: string[];
  smarta_date?: string;
  vaishnava_date?: string;
  is_vaishnava_shifted?: boolean;
}

export interface MonthlyPanchangDay {
  date: string;
  day: number;
  weekday: string;
  weekday_sanskrit: string;
  sunrise: string;
  sunset: string;
  rahu_kalam: string;
  yamaganda: string;
  gulikai_kalam: string;
  tithi_index: number;
  tithi_short: string;
  tithi_name: string;
  tithi_end: string;
  paksha: string;
  nakshatra: string;
  nakshatra_end: string;
  yoga: string;
  amanta_month: string;
  purnimanta_month: string;
  is_adhika: boolean;
  tags: PanchangTag[];
}

export interface MonthlyPanchangData {
  year: number;
  month: number;
  month_name: string;
  num_days: number;
  first_weekday_sun0: number;
  timezone: string;
  latitude: number;
  longitude: number;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
  method_label: string;
  selected_tradition: string;
  traditions: TraditionInfo[];
  samvat: { shaka_samvat: number; vikram_samvat: number; samvatsara: string };
  amanta_months: string[];
  purnimanta_months: string[];
  days: MonthlyPanchangDay[];
  note: string;
}

export interface FestivalEntry {
  date: string;
  weekday: string;
  title: string;
  detail: string;
  tithi: string;
  nakshatra: string;
  amanta_month: string;
  purnimanta_month: string;
  sunrise: string;
  traditions: string[];
  tradition_labels: string[];
  smarta_date?: string;
  vaishnava_date?: string;
  is_vaishnava_shifted?: boolean;
}

export interface AnnualFestivalsData {
  year: number;
  timezone: string;
  latitude: number;
  longitude: number;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
  method_label: string;
  selected_tradition: string;
  traditions: TraditionInfo[];
  counts: {
    major_festivals: number;
    ekadashi: number;
    pradosham: number;
    chaturthi: number;
    purnima_amavasya: number;
    sankranti: number;
  };
  counts_by_tradition: Record<string, number>;
  total_major_all_traditions: number;
  vaishnava_shifts: number;
  major_festivals: FestivalEntry[];
  ekadashi: FestivalEntry[];
  pradosham: FestivalEntry[];
  chaturthi: FestivalEntry[];
  purnima_amavasya: FestivalEntry[];
  sankranti: FestivalEntry[];
  note: string;
}

export interface NadiReportData {
  title: string;
  method: string;
  foundation: {
    lagna: string;
    moon_sign: string;
    sun_sign: string;
    dominant_element: string;
    dominant_element_note: string;
    element_groups: Record<string, string[]>;
    planets: {
      planet: string;
      sign: string;
      element: string;
      dms: string;
      house: number;
      nakshatra: string;
      pada: number;
      dignity: string;
      is_retrograde: boolean;
      is_combust: boolean;
    }[];
  };
  strengths: {
    strong: { planet: string; rupas: number; ratio: number; sign: string; note: string }[];
    needs_support: { planet: string; rupas: number; ratio: number; sign: string; note: string }[];
  };
  current_phase: { transit_planet: string; transit_sign: string; activates: string[]; theme: string }[];
  destiny_vs_free_will: {
    prarabdha_pct: number;
    kriyamana_pct: number;
    fixed_patterns: string[];
    free_will_levers: string[];
  };
  life_areas: {
    key: string;
    label: string;
    karaka: string;
    karaka_sign: string;
    karaka_dignity: string;
    score: number;
    status: 'SUPPORTIVE' | 'MIXED' | 'WATCHFUL';
    summary: string;
    supporting_links: string[];
    watchout_links: string[];
    active_transits: string[];
    trine_planets: string[];
  }[];
  nodal_axis: {
    rahu: { sign: string; house: number; dms: string; nakshatra: string; dispositor: string; trines: string[] };
    ketu: { sign: string; house: number; dms: string; nakshatra: string; dispositor: string; trines: string[] };
    growth_direction: string;
    release_lesson: string;
    note: string;
  };
  dosha_snapshot: {
    manglik: boolean;
    manglik_note: string;
    kaal_sarp: boolean;
    kaal_sarp_note: string;
    sade_sati: boolean;
    sade_sati_note: string;
  };
  remedies: { planet: string; title: string; guidance: string; category: string }[];
  disclaimer: string;
}

export interface NumerologyCompat {
  score: number;
  verdict: string;
  note: string;
}

export interface NumerologyResult {
  full_name: string;
  birth_date: string;
  as_of_date: string;
  mulank: { number: number; planet: string; meaning: string };
  bhagyank: { number: number; display: string; compound: number; planet: string; meaning: string };
  personal_cycle: {
    personal_year: { number: number; planet: string; meaning: string };
    personal_month: { number: number; planet: string };
    personal_day: { number: number; planet: string };
  };
  name_numerology: {
    chaldean_compound: number;
    chaldean_root: number;
    chaldean_planet: string;
    pythagorean_expression: number;
    soul_urge: number;
    personality: number;
    harmony_with_mulank: NumerologyCompat | null;
    harmony_with_bhagyank: NumerologyCompat | null;
  };
  lo_shu_grid: {
    counts: Record<string, number>;
    layout: { number: number; count: number; planet: string }[][];
    present: number[];
    missing: number[];
    repeating: { number: number; count: number; planet: string }[];
    planes: { name: string; numbers: number[]; completed: boolean; meaning: string }[];
  };
  karmic_debts: string[];
  lucky_number_check: {
    input: string;
    compound: number;
    root: number;
    planet: string;
    vs_mulank: NumerologyCompat;
    vs_bhagyank: NumerologyCompat;
    verdict: string;
  } | null;
  compatibility: {
    partner_name: string;
    partner_dob: string;
    partner_mulank: number;
    partner_bhagyank: number;
    overall_score: number;
    mulank_match: NumerologyCompat;
    bhagyank_match: NumerologyCompat;
    name_match: NumerologyCompat | null;
  } | null;
  friendly_numbers: number[];
  note: string;
}

export interface BabyNamesResult {
  total_nakshatras: number;
  items: {
    index: number;
    nakshatra: string;
    lord: string;
    deity: string;
    padas: { pada: number; syllable: string }[];
  }[];
}

export interface DualZodiacResult {
  ayanamsa_deg: number;
  shifted_count: number;
  comparison: {
    planet: string;
    vedic_sign: string;
    vedic_deg: number;
    western_sign: string;
    western_deg: number;
    shifted: boolean;
  }[];
  birth_moon_phase: { name: string; illumination_pct: number; elongation_deg: number };
  part_of_fortune: { sign: string; deg: number; is_day_chart: boolean };
  annual_profection: { age: number; profected_house: number; sign: string; time_lord: string };
  returns: {
    saturn: { cycle: number; approx_age: number; date: string; is_future: boolean }[];
    jupiter: { cycle: number; approx_age: number; date: string; is_future: boolean }[];
    nodal: { cycle: number; approx_age: number; date: string; is_future: boolean }[];
  };
  note: string;
}

export interface LiveSkyResult {
  as_of_utc: string;
  as_of_local: string;
  timezone: string;
  ayanamsa_deg: number;
  mercury_retrograde: boolean;
  moon_phase: { name: string; illumination_pct: number; elongation_deg: number };
  planets: {
    planet: string;
    vedic_sign: string;
    vedic_dms: string;
    western_sign: string;
    nakshatra: string;
    pada: number;
    speed_deg_day: number;
    is_retrograde: boolean;
  }[];
  upcoming_ingresses: { date: string; time: string; planet: string; from_sign: string; to_sign: string }[];
}

export interface EclipsesResult {
  year: number;
  timezone: string;
  count: number;
  eclipses: {
    kind: 'SOLAR' | 'LUNAR';
    sanskrit: string;
    type: string;
    date: string;
    local_peak: string;
    sign: string;
    nakshatra: string;
  }[];
  note: string;
}

export interface DailyRashifalResult {
  date: string;
  moon_sign_today: string;
  jupiter_sign_today: string;
  saturn_sign_today: string;
  rashis: {
    sign_index: number;
    sign: string;
    sanskrit: string;
    score: number;
    verdict: string;
    moon_house: number;
    is_chandrashtama: boolean;
    theme: string;
    focus: string;
    caution: string;
    favorable_transits: string[];
    watchful_transits: string[];
    lucky_color: string;
    lucky_number: number;
  }[];
  note: string;
}





