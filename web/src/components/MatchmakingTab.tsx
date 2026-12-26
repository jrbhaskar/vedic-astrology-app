import { useState } from 'react';
import { HeartHandshake, AlertCircle, Save } from 'lucide-react';
import { runMatchmaking } from '../api';
import { auth, signInWithGoogle } from '../firebase';
import { createMatchmakingRecordDoc } from '../firestoreService';
import type { BirthInput, MatchmakingResult, PlaceItem } from '../types';
import { PlaceAutocomplete } from './PlaceAutocomplete';

const DEFAULT_A: BirthInput = {
  full_name: 'Partner A',
  birth_date: '1992-03-10',
  birth_time: '08:00',
  place_name: 'New Delhi, India',
  latitude: 28.6139,
  longitude: 77.2090,
  iana_timezone: 'Asia/Kolkata',
  ayanamsa: 'LAHIRI',
  node_type: 'TRUE_NODE',
  house_system: 'WHOLE_SIGN',
};

const DEFAULT_B: BirthInput = {
  full_name: 'Partner B',
  birth_date: '1994-11-22',
  birth_time: '14:30',
  place_name: 'Mumbai, India',
  latitude: 19.0760,
  longitude: 72.8777,
  iana_timezone: 'Asia/Kolkata',
  ayanamsa: 'LAHIRI',
  node_type: 'TRUE_NODE',
  house_system: 'WHOLE_SIGN',
};

export function MatchmakingTab() {
  const [a, setA] = useState<BirthInput>(DEFAULT_A);
  const [b, setB] = useState<BirthInput>(DEFAULT_B);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<MatchmakingResult | null>(null);

  const selectPlace = (side: 'A' | 'B', place: PlaceItem) => {
    const updater = (prev: BirthInput) => ({
      ...prev,
      place_name: `${place.name}, ${place.country}`,
      latitude: place.lat,
      longitude: place.lon,
      iana_timezone: place.tz,
    });
    if (side === 'A') setA(updater);
    else setB(updater);
  };

  const handleCompare = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await runMatchmaking(a, b);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Matchmaking calculation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveMatch = async () => {
    if (!result) return;
    try {
      let current = auth.currentUser;
      if (!current) {
        current = await signInWithGoogle();
      }
      if (!current) return;
      await createMatchmakingRecordDoc(current.uid, {
        partnerAName: result.partner_a.label,
        partnerBName: result.partner_b.label,
        totalScore: result.total_score,
        verdict: result.verdict,
        summary: result.mangal_comparison,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in with Google to save comparisons.');
    }
  };

  return (
    <div className="section-stack">
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2>Ashta Koota Matchmaking (Gun Milan)</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
              36-point Moon Nakshatra compatibility with Nadi/Bhakoot cancellation rules and Mangal Dosha comparison.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {result && (
              <button type="button" className="btn" onClick={handleSaveMatch}>
                <Save size={15} />
                Save Result
              </button>
            )}
            <button type="button" className="btn btn-primary" onClick={handleCompare} disabled={loading}>
              <HeartHandshake size={16} />
              {loading ? 'Calculating...' : 'Compare Charts'}
            </button>
          </div>
        </div>

        <div className="two-col">
          {([
            ['A', a, setA],
            ['B', b, setB],
          ] as const).map(([label, state, setState]) => (
            <div key={label} className="panel-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 style={{ color: 'var(--accent-ink)' }}>Partner {label}</h3>
              <div className="form-grid" style={{ gridTemplateColumns: '1fr 1fr' }}>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor={`mm-name-${label}`}>Name</label>
                  <input
                    id={`mm-name-${label}`}
                    type="text"
                    value={state.full_name}
                    onChange={(e) => setState({ ...state, full_name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`mm-date-${label}`}>Date of Birth</label>
                  <input
                    id={`mm-date-${label}`}
                    type="date"
                    value={state.birth_date}
                    onChange={(e) => setState({ ...state, birth_date: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`mm-time-${label}`}>Time of Birth</label>
                  <input
                    id={`mm-time-${label}`}
                    type="time"
                    value={state.birth_time}
                    onChange={(e) => setState({ ...state, birth_time: e.target.value })}
                  />
                </div>
                <div className="field" style={{ gridColumn: '1 / -1' }}>
                  <label htmlFor={`mm-place-${label}`}>Place of Birth</label>
                  <PlaceAutocomplete
                    id={`mm-place-${label}`}
                    value={state.place_name}
                    onTextChange={(t) => setState({ ...state, place_name: t })}
                    onSelect={(p) => selectPlace(label, p)}
                  />
                  <span className="field-hint mono">
                    {state.latitude.toFixed(2)}°, {state.longitude.toFixed(2)}° · {state.iana_timezone}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {error && (
          <div className="notice notice-error" style={{ marginTop: 14 }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {result && (
        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14, marginBottom: 16 }}>
            <div>
              <h3>{result.verdict}</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
                {result.partner_a.label} ({result.partner_a.moon_sign} / {result.partner_a.nakshatra})
                &nbsp;×&nbsp;
                {result.partner_b.label} ({result.partner_b.moon_sign} / {result.partner_b.nakshatra})
              </p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="mono" style={{ fontSize: '1.8rem', fontWeight: 700, color: result.total_score >= 22 ? 'var(--support)' : result.total_score >= 18 ? 'var(--moderate)' : 'var(--friction)' }}>
                {result.total_score} / {result.max_score}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Total Gunas</div>
            </div>
          </div>

          <div className="notice notice-warn" style={{ marginBottom: 14 }}>
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <div>
              <strong>Mangal Dosha Check:</strong> {result.mangal_comparison}
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Koota</th>
                  <th>Score</th>
                  <th>Maximum</th>
                  <th>Observation &amp; Cancellation</th>
                </tr>
              </thead>
              <tbody>
                {result.kootas.map((k) => (
                  <tr key={k.name}>
                    <td><strong>{k.name}</strong></td>
                    <td className="mono"><strong>{k.score}</strong></td>
                    <td className="mono" style={{ color: 'var(--ink-muted)' }}>{k.max}</td>
                    <td style={{ color: 'var(--ink-secondary)' }}>{k.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 12 }}>{result.disclaimer}</p>
        </div>
      )}
    </div>
  );
}
