export interface PlaceItem {
  id: number;
  name: string;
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

export interface SystemsMeta {
  siddhantas: { id: string; name: string; status: string; description: string }[];
  ayanamsas: { id: string; name: string; status: string }[];
  paddhatis: { id: string; name: string; status: string; description: string }[];
}
