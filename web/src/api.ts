import type { AnalysisResponse, BirthInput, MatchmakingResult, PlaceItem, SystemsMeta } from './types';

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
