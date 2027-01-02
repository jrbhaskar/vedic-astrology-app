import type {
  AnalysisResponse,
  AnnualFestivalsData,
  AyanamsaDiffResult,
  BabyNamesResult,
  BirthInput,
  BtrEventInput,
  BtrResult,
  DailyRashifalResult,
  DualZodiacResult,
  EclipsesResult,
  ForecastsData,
  FullPanchangData,
  LiveSkyResult,
  MatchmakingResult,
  MonthlyPanchangData,
  MuhurtaResult,
  NadiReportData,
  NumerologyResult,
  PlaceItem,
  PrashnaResult,
  SystemsMeta,
  VarshaphalResult,
} from './types';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) detail = String(body.detail);
    } catch {
      // Ignore parse error and use status message
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

function authHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

export function searchPlaces(query: string, signal?: AbortSignal): Promise<{ places: PlaceItem[] }> {
  return requestJson(`/api/v1/places/search?q=${encodeURIComponent(query)}&limit=15`, { signal });
}

export function fetchSystemsMeta(): Promise<SystemsMeta> {
  return requestJson('/api/v1/meta/systems');
}

export function analyzeHoroscope(payload: BirthInput): Promise<AnalysisResponse> {
  return requestJson('/api/v1/diagnose', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function runMatchmaking(partnerA: BirthInput, partnerB: BirthInput): Promise<MatchmakingResult> {
  return requestJson('/api/v1/matchmaking', {
    method: 'POST',
    body: JSON.stringify({ partner_a: partnerA, partner_b: partnerB }),
  });
}

export function fetchVarshaphal(payload: BirthInput, targetYear: number): Promise<VarshaphalResult> {
  return requestJson('/api/v1/varshaphal', {
    method: 'POST',
    body: JSON.stringify({ ...payload, target_year: targetYear }),
  });
}

export function fetchMuhurta(
  payload: BirthInput,
  eventType: string,
  startDate: string,
  days: number,
): Promise<MuhurtaResult> {
  return requestJson('/api/v1/muhurta', {
    method: 'POST',
    body: JSON.stringify({ ...payload, event_type: eventType, start_date: startDate, days }),
  });
}

export function fetchPrashna(params: {
  seed_number: number;
  topic: string;
  question: string;
  latitude: number;
  longitude: number;
  iana_timezone: string;
}): Promise<PrashnaResult> {
  return requestJson('/api/v1/prashna', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function fetchAyanamsaDiff(payload: BirthInput): Promise<AyanamsaDiffResult> {
  return requestJson('/api/v1/ayanamsa-diff', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function runBtrRectification(
  payload: BirthInput,
  events: BtrEventInput[],
  windowMinutes: number,
  stepMinutes: number,
): Promise<BtrResult> {
  return requestJson('/api/v1/btr', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      events,
      window_minutes: windowMinutes,
      step_minutes: stepMinutes,
    }),
  });
}

export function fetchPeriodicForecasts(
  payload: BirthInput,
  targetDate?: string,
  targetYear?: number,
): Promise<ForecastsData> {
  return requestJson('/api/v1/forecasts', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      target_date: targetDate,
      target_year: targetYear,
    }),
  });
}

export function fetchFullPanchang(params: {
  date: string;
  latitude: number;
  longitude: number;
  iana_timezone: string;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
}): Promise<FullPanchangData> {
  return requestJson('/api/v1/panchang/full', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function fetchMonthlyPanchang(params: {
  year: number;
  month: number;
  latitude: number;
  longitude: number;
  iana_timezone: string;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
  tradition?: string;
}): Promise<MonthlyPanchangData> {
  return requestJson('/api/v1/panchang/month', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function fetchAnnualFestivals(params: {
  year: number;
  latitude: number;
  longitude: number;
  iana_timezone: string;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
  tradition?: string;
}): Promise<AnnualFestivalsData> {
  return requestJson('/api/v1/panchang/festivals', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function fetchNadiReport(payload: BirthInput): Promise<NadiReportData> {
  return requestJson('/api/v1/nadi-report', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchNumerology(params: {
  full_name: string;
  birth_date: string;
  lucky_input?: string;
  partner_name?: string;
  partner_dob?: string;
  as_of_date?: string;
}): Promise<NumerologyResult> {
  return requestJson('/api/v1/calculators/numerology', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export function fetchDualZodiac(payload: BirthInput): Promise<DualZodiacResult> {
  return requestJson('/api/v1/calculators/dual-zodiac', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchBabyNames(q = ''): Promise<BabyNamesResult> {
  return requestJson(`/api/v1/calculators/baby-names?q=${encodeURIComponent(q)}`);
}

export function fetchLiveSky(lat = 28.6139, lon = 77.209, tz = 'Asia/Kolkata'): Promise<LiveSkyResult> {
  return requestJson(`/api/v1/sky/now?lat=${lat}&lon=${lon}&tz=${encodeURIComponent(tz)}`);
}

export function fetchEclipses(year: number, tz = 'Asia/Kolkata'): Promise<EclipsesResult> {
  return requestJson(`/api/v1/sky/eclipses?year=${year}&tz=${encodeURIComponent(tz)}`);
}

export function fetchDailyRashifal(date?: string, tz = 'Asia/Kolkata'): Promise<DailyRashifalResult> {
  const qs = date ? `date=${encodeURIComponent(date)}&tz=${encodeURIComponent(tz)}` : `tz=${encodeURIComponent(tz)}`;
  return requestJson(`/api/v1/rashifal/daily?${qs}`);
}

// --- C# platform-api Cloud Auth, Profiles, Remedy Tracker, Alerts & QuestPDF ---

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  preferredAyanamsa?: string;
  preferredChartStyle?: string;
}

export interface CloudProfile {
  id: string;
  fullName: string;
  birthDate: string;
  birthTime: string;
  placeName: string;
  latitude: number;
  longitude: number;
  ianaTimezone: string;
  ayanamsa: string;
  nodeType: string;
}

export interface CloudRemedyPlan {
  id: string;
  planet: string;
  category: string;
  tradition: string;
  title: string;
  instructions: string;
  safetyNote?: string;
  startDate: string;
  targetDays: number;
  completedDays: number;
  lastCheckInDate?: string;
  status: string;
}

export interface TransitAlertItem {
  id: string;
  profileName: string;
  alertType: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export function registerAccount(email: string, password: string, displayName: string): Promise<{ token: string; user: AuthUser }> {
  return requestJson('/api/v1/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, displayName }),
  });
}

export function loginAccount(email: string, password: string): Promise<{ token: string; user: AuthUser }> {
  return requestJson('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function fetchCloudProfiles(token: string): Promise<{ profiles: CloudProfile[] }> {
  return requestJson('/api/v1/profiles', { headers: authHeaders(token) });
}

export function saveCloudProfile(token: string, input: BirthInput): Promise<CloudProfile> {
  return requestJson('/api/v1/profiles', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({
      fullName: input.full_name,
      birthDate: input.birth_date,
      birthTime: input.birth_time,
      placeName: input.place_name,
      latitude: input.latitude,
      longitude: input.longitude,
      ianaTimezone: input.iana_timezone,
      ayanamsa: input.ayanamsa,
      nodeType: input.node_type,
    }),
  });
}

export function deleteCloudProfile(token: string, id: string): Promise<void> {
  return requestJson(`/api/v1/profiles/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
}

export function fetchRemedyPlans(token: string): Promise<{ plans: CloudRemedyPlan[] }> {
  return requestJson('/api/v1/remedy-plans', { headers: authHeaders(token) });
}

export function createRemedyPlan(
  token: string,
  plan: { planet: string; category: string; tradition: string; title: string; instructions: string; safetyNote?: string; targetDays?: number },
): Promise<CloudRemedyPlan> {
  return requestJson('/api/v1/remedy-plans', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(plan),
  });
}

export function checkInRemedyPlan(token: string, id: string): Promise<CloudRemedyPlan> {
  return requestJson(`/api/v1/remedy-plans/${id}/checkin`, {
    method: 'POST',
    headers: authHeaders(token),
    body: '{}',
  });
}

export function deleteRemedyPlan(token: string, id: string): Promise<void> {
  return requestJson(`/api/v1/remedy-plans/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
}

export function fetchTransitAlerts(token: string): Promise<{ alerts: TransitAlertItem[] }> {
  return requestJson('/api/v1/alerts', { headers: authHeaders(token) });
}

export function markAlertRead(token: string, id: string): Promise<TransitAlertItem> {
  return requestJson(`/api/v1/alerts/${id}/read`, {
    method: 'POST',
    headers: authHeaders(token),
    body: '{}',
  });
}

export async function downloadQuestPdfReport(payload: BirthInput): Promise<void> {
  const res = await fetch('/api/v1/reports/pdf', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`PDF export failed (${res.status})`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = (payload.full_name || 'jyotish').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  a.href = url;
  a.download = `${safeName}-vedic-analysis.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export interface SiteHitsResult {
  total: number | null;
  today: number | null;
  today_date: string;
  source: string;
  available: boolean;
}

export function fetchSiteHits(): Promise<SiteHitsResult> {
  return requestJson('/api/v1/stats/hits');
}

export function recordSiteHit(): Promise<SiteHitsResult> {
  return requestJson('/api/v1/stats/hit', { method: 'POST', body: '{}' });
}

export interface MuhuratDailyResult {
  date: string;
  timezone: string;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
  method_label: string;
  panchang: import('./types').FullPanchangData;
  do_ghati: {
    day: { index: number; name: string; quality: string; range: string; note: string }[];
    night: { index: number; name: string; quality: string; range: string; note: string }[];
  };
  panchaka_rahita: {
    formula: string;
    monthly_panchak_active: boolean;
    monthly_panchak_note: string;
    slots: { lagna: string; range: string; remainder: number; status: string; quality: string; note: string }[];
  };
  jain_pachchakkhan: {
    sunrise: string;
    sunset: string;
    timings: { name: string; hindi: string; time: string; rule: string }[];
    note: string;
  };
  auspicious_yogas_today: { name: string; nature: string; rule: string }[];
  auspicious_yogas_next_30d: { date: string; weekday: string; nakshatra: string; tithi: string; name: string; nature: string; rule: string }[];
  week_timings: {
    date: string;
    weekday: string;
    sunrise: string;
    sunset: string;
    abhijit: string;
    abhijit_caution: boolean;
    rahu: string;
    yama: string;
    gulika: string;
  }[];
}

export interface PersonBalaEval {
  label: string;
  janma_nakshatra: string | null;
  janma_rashi: string | null;
  tarabala: { index: number; name: string; quality: string; score: number; note: string } | null;
  chandrabala: { house: number; quality: string } | null;
  guru_bala: { house: number; quality: string } | null;
  ravi_bala: { house: number; quality: string } | null;
  score_delta: number;
  verdict: 'GOOD' | 'NEUTRAL' | 'CAUTION' | 'AVOID';
  flags: string[];
}

export interface ShubhaDatesResult {
  category: string;
  category_label: string;
  person_mode?: 'DAMPATI_BOTH' | 'DAMPATI_OPTIONAL' | 'SINGLE_BOY';
  mode?: 'RANGE' | 'SPECIFIC_DATES';
  personal_active?: boolean;
  method: string;
  method_label: string;
  start_date: string;
  days_scanned: number;
  recommended_count: number;
  top_dates: {
    date: string;
    weekday: string;
    score: number;
    verdict: string;
    tithi: string;
    paksha: string;
    nakshatra: string;
    moon_rashi?: string;
    sun_rashi?: string;
    ayana?: string;
    kharmas?: boolean;
    guru_asta?: boolean;
    shukra_asta?: boolean;
    yoga: string;
    special_yogas: string[];
    abhijit: string;
    rahu: string;
    person1?: PersonBalaEval | null;
    person2?: PersonBalaEval | null;
    flags: string[];
  }[];
  all_dates: ShubhaDatesResult['top_dates'];
  note: string;
}

export interface AnnualVratsResult {
  year: number;
  timezone: string;
  method: string;
  method_label: string;
  categories: { id: string; label: string }[];
  counts: Record<string, number>;
  items: Record<
    string,
    {
      date: string;
      weekday: string;
      title: string;
      detail: string;
      tithi: string;
      nakshatra: string;
      amanta_month: string;
      purnimanta_month: string;
      sunrise: string;
      badge?: string;
    }[]
  >;
}

export function fetchMuhuratDaily(payload: {
  date: string;
  latitude: number;
  longitude: number;
  iana_timezone: string;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
}): Promise<MuhuratDailyResult> {
  return requestJson('/api/v1/muhurat/daily', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchShubhaDates(payload: {
  category: string;
  start_date: string;
  days: number;
  latitude: number;
  longitude: number;
  iana_timezone: string;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
  specific_dates?: string[];
  person1_nakshatra?: number | null;
  person1_rashi?: number | null;
  person1_label?: string;
  person2_nakshatra?: number | null;
  person2_rashi?: number | null;
  person2_label?: string;
}): Promise<ShubhaDatesResult> {
  return requestJson('/api/v1/muhurat/shubha-dates', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAnnualVrats(payload: {
  year: number;
  latitude: number;
  longitude: number;
  iana_timezone: string;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
}): Promise<AnnualVratsResult> {
  return requestJson('/api/v1/vrats/annual', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export interface DikshaMuhuratResult {
  lineage: string;
  lineage_label: string;
  mode: 'RANGE' | 'SPECIFIC_DATES';
  personal_active: boolean;
  method: string;
  method_label: string;
  start_date: string;
  days_scanned: number;
  recommended_count: number;
  top_dates: ShubhaDatesResult['top_dates'];
  all_dates: ShubhaDatesResult['top_dates'];
  note: string;
}

export interface VrataDikshaItem {
  id: string;
  name: string;
  tradition: string;
  durations: string;
  start_date: string;
  end_date: string;
  anchor_label: string;
  secondary_window: string | null;
  attire: string;
  summary: string;
  confirm_note: string;
}

export interface AnnualDikshaResult {
  year: number;
  timezone: string;
  method: string;
  method_label: string;
  special_parvas: { date: string; title: string; lineage: string; note: string }[];
  vrata_dikshas: VrataDikshaItem[];
  grahan_note: string;
  mantra_chakra_note: string;
}

export interface ReverseDikshaResult {
  target_date: string;
  duration_days: number;
  start_date_inclusive: string;
  start_date_exclusive: string;
  start_weekday: string;
  tithi: string;
  paksha: string;
  nakshatra: string;
  moon_rashi: string;
  yoga: string;
  ayana: string;
  abhijit: string;
  rahu: string;
  special_yogas: string[];
  cautions: string[];
  method_label: string;
  note: string;
}

export function fetchDikshaMuhurat(payload: {
  lineage: string;
  start_date: string;
  days: number;
  latitude: number;
  longitude: number;
  iana_timezone: string;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
  specific_dates?: string[];
  person1_nakshatra?: number | null;
  person1_rashi?: number | null;
  person2_nakshatra?: number | null;
  person2_rashi?: number | null;
}): Promise<DikshaMuhuratResult> {
  return requestJson('/api/v1/diksha/muhurat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchAnnualDiksha(payload: {
  year: number;
  latitude: number;
  longitude: number;
  iana_timezone: string;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
}): Promise<AnnualDikshaResult> {
  return requestJson('/api/v1/diksha/annual', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function fetchReverseDiksha(payload: {
  target_date: string;
  duration_days: number;
  latitude: number;
  longitude: number;
  iana_timezone: string;
  method: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
}): Promise<ReverseDikshaResult> {
  return requestJson('/api/v1/diksha/reverse', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}


