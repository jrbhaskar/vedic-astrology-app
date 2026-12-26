import type {
  AnalysisResponse,
  BirthInput,
  MatchmakingResult,
  MuhurtaResult,
  PlaceItem,
  PrashnaResult,
  SystemsMeta,
  VarshaphalResult,
} from './types';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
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
  return res.json() as Promise<T>;
}

export function searchPlaces(query: string): Promise<{ places: PlaceItem[] }> {
  return requestJson(`/api/v1/places/search?q=${encodeURIComponent(query)}&limit=10`);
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
