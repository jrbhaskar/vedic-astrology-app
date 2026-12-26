import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus, Scale, SlidersHorizontal, Trash2 } from 'lucide-react';
import { fetchAyanamsaDiff, runBtrRectification } from '../api';
import type { AyanamsaDiffResult, BirthInput, BtrEventInput, BtrResult } from '../types';

const BTR_CATEGORIES = [
  { id: 'CAREER', label: 'Career / Job / Promotion' },
  { id: 'MARRIAGE', label: 'Marriage / Partnership' },
  { id: 'EDUCATION', label: 'Education / Degree / Exam' },
  { id: 'RELOCATION', label: 'Relocation / Foreign Travel' },
  { id: 'FINANCE_PROPERTY', label: 'Property / Major Purchase' },
  { id: 'HEALTH_SURGERY', label: 'Health Event / Surgery' },
  { id: 'CHILDBIRTH', label: 'Childbirth / Family Milestone' },
  { id: 'LOSS_CRISIS', label: 'Major Loss / Turning Point' },
];

export function BtrPanel({ form }: { form: BirthInput }) {
  const [events, setEvents] = useState<BtrEventInput[]>([
    { category: 'CAREER', event_date: '', description: '' },
    { category: 'RELOCATION', event_date: '', description: '' },
  ]);
  const [windowMinutes, setWindowMinutes] = useState(15);
  const [stepMinutes, setStepMinutes] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BtrResult | null>(null);

  const updateRow = (idx: number, patch: Partial<BtrEventInput>) => {
    setEvents((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const addRow = () => {
    if (events.length >= 10) return;
    setEvents((prev) => [...prev, { category: 'MARRIAGE', event_date: '', description: '' }]);
  };

  const removeRow = (idx: number) => {
    if (events.length <= 1) return;
    setEvents((prev) => prev.filter((_, i) => i !== idx));
  };

  const runScan = async () => {
    const valid = events.filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.event_date));
    if (valid.length === 0) {
      setError('Enter at least one valid milestone date (YYYY-MM-DD) before running BTR.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setResult(await runBtrRectification(form, valid, windowMinutes, stepMinutes));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'BTR scan failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
        <div>
          <h2>Birth-Time Rectification (BTR) — Past Life Events Check</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
            Tests minute-by-minute birth times around <strong className="mono">{form.birth_time}</strong> against your verified life milestones using Vimshottari MD/AD/PD, D9/D10 placement, Double Transit, and KP Sub-Lords.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="field" style={{ minWidth: 115 }}>
            <label htmlFor="btr-window">Search Window</label>
            <select id="btr-window" value={windowMinutes} onChange={(e) => setWindowMinutes(Number(e.target.value))}>
              <option value={10}>±10 min</option>
              <option value={15}>±15 min</option>
              <option value={30}>±30 min</option>
              <option value={60}>±60 min</option>
            </select>
          </div>
          <div className="field" style={{ minWidth: 95 }}>
            <label htmlFor="btr-step">Step</label>
            <select id="btr-step" value={stepMinutes} onChange={(e) => setStepMinutes(Number(e.target.value))}>
              <option value={1}>1 min</option>
              <option value={2}>2 min</option>
              <option value={5}>5 min</option>
            </select>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
        {events.map((ev, idx) => (
          <div
            key={idx}
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(180px, 1.3fr) minmax(145px, 0.9fr) minmax(160px, 1.4fr) auto',
              gap: 8,
              alignItems: 'center',
            }}
          >
            <select value={ev.category} onChange={(e) => updateRow(idx, { category: e.target.value })}>
              {BTR_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.label}</option>
              ))}
            </select>
            <input
              type="date"
              value={ev.event_date}
              onChange={(e) => updateRow(idx, { event_date: e.target.value })}
              aria-label={`Event ${idx + 1} date`}
            />
            <input
              type="text"
              placeholder="Optional note (e.g., first job offer)"
              value={ev.description}
              onChange={(e) => updateRow(idx, { description: e.target.value })}
            />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => removeRow(idx)}
              disabled={events.length <= 1}
              title="Remove event"
            >
              <Trash2 size={14} />
            </button>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
        <button type="button" className="btn btn-sm" onClick={addRow} disabled={events.length >= 10}>
          <Plus size={14} /> Add Milestone
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={runScan} disabled={loading}>
          <SlidersHorizontal size={14} /> {loading ? 'Scanning minutes...' : 'Run BTR Calibration'}
        </button>
        <span style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
          Best accuracy: 3–5 varied, verified dates (career, marriage, relocation, health).
        </span>
      </div>

      {error && (
        <div className="notice notice-error" style={{ marginBottom: 12 }}>
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className={`notice ${result.confidence_status === 'SHIFT_SUGGESTED' ? 'notice-warn' : ''}`}>
            {result.confidence_status === 'RECORDED_SUPPORTED' ? (
              <CheckCircle2 size={16} color="#1e6b48" style={{ flexShrink: 0, marginTop: 2 }} />
            ) : (
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <div>
              <strong>
                {result.confidence_status.replaceAll('_', ' ')} · Recommended Window:{' '}
                <span className="mono">{result.recommended_window}</span>{' '}
              </strong>
              <span style={{ fontSize: '0.82rem' }}>
                (Scanned {result.candidates_scanned} candidate minutes · Score spread: {result.score_spread_pts} pts · Recorded time scored {result.recorded_time_result.score_pct}%)
              </span>
              <div style={{ fontSize: '0.82rem', marginTop: 3 }}>{result.confidence_note}</div>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Offset</th>
                  <th>Candidate Time</th>
                  <th>Alignment Score</th>
                  <th>D1 / D9 / D10 Lagna</th>
                  <th>Lagna / Moon Sub-Lord</th>
                  <th>Matched</th>
                </tr>
              </thead>
              <tbody>
                {result.top_candidates.map((cand) => (
                  <tr key={`${cand.offset_minutes}-${cand.candidate_time}`}>
                    <td className="mono">
                      {cand.offset_minutes === 0 ? '0 min (recorded)' : `${cand.offset_minutes > 0 ? '+' : ''}${cand.offset_minutes} min`}
                    </td>
                    <td className="mono"><strong>{cand.candidate_time}</strong></td>
                    <td>
                      <span className={`badge ${cand.score_pct >= 65 ? 'badge-support' : cand.score_pct >= 45 ? 'badge-watch' : 'badge-neutral'}`}>
                        {cand.score_pct}%
                      </span>
                    </td>
                    <td>{cand.lagna_sign} / {cand.d9_lagna} / {cand.d10_lagna}</td>
                    <td>{cand.lagna_sub_lord} / {cand.moon_sub_lord}</td>
                    <td className="mono">{cand.matched_events}/{cand.total_events}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="panel-subtle">
            <div className="stat-label" style={{ marginBottom: 6 }}>
              Top Candidate Milestone Breakdown ({result.top_candidates[0].candidate_time})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {result.top_candidates[0].event_breakdown.map((b, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, fontSize: '0.82rem' }}>
                  <span>
                    <strong>{b.label}</strong> ({b.event_date}) · <span className="mono">{b.dasha_active}</span>
                  </span>
                  <span style={{ color: 'var(--ink-secondary)' }}>
                    <strong>{b.score}%</strong>{b.reasons.length ? ` — ${b.reasons.join(' · ')}` : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{result.disclaimer}</p>
        </div>
      )}
    </div>
  );
}

export function AyanamsaDiffPanel({ form }: { form: BirthInput }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AyanamsaDiffResult | null>(null);

  const runCompare = async () => {
    setLoading(true);
    setError(null);
    try {
      setResult(await fetchAyanamsaDiff(form));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Ayanamsa comparison failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
        <div>
          <h2>Ayanamsa Sensitivity Comparison (6 Systems)</h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
            Checks whether your Lagna, D9/D10, Moon Nakshatra, or KP Sub-Lords flip when switching between Lahiri, True Chitrapaksha, KP New, B.V. Raman, Pushya Paksha, and Surya Siddhanta.
          </p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={runCompare} disabled={loading}>
          <Scale size={14} /> {loading ? 'Comparing...' : 'Compare 6 Ayanamsas'}
        </button>
      </div>

      {error && (
        <div className="notice notice-error" style={{ marginBottom: 12 }}>
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className={`notice ${result.stability_verdict === 'BORDERLINE_SENSITIVE' ? 'notice-warn' : ''}`}>
            {result.stability_verdict === 'CONSISTENT' ? (
              <CheckCircle2 size={16} color="#1e6b48" style={{ flexShrink: 0, marginTop: 2 }} />
            ) : (
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            )}
            <div>
              <strong>Stability: {result.stability_verdict.replaceAll('_', ' ')}</strong> — {result.summary}
            </div>
          </div>

          <div className="two-col">
            <div className="panel-subtle">
              <div className="stat-label" style={{ marginBottom: 4 }}>Lagna Boundary Clearance (Lahiri)</div>
              <div className="mono" style={{ fontSize: '0.82rem' }}>
                Sign edge: <strong>{result.boundary_distances.lagna.sign_boundary_arcmin}′</strong> ·
                Nakshatra edge: <strong>{result.boundary_distances.lagna.nakshatra_boundary_arcmin}′</strong> ·
                KP Sub-Lord edge: <strong>{result.boundary_distances.lagna.sub_lord_boundary_arcmin}′</strong>
              </div>
            </div>
            <div className="panel-subtle">
              <div className="stat-label" style={{ marginBottom: 4 }}>Moon Boundary Clearance (Lahiri)</div>
              <div className="mono" style={{ fontSize: '0.82rem' }}>
                Sign edge: <strong>{result.boundary_distances.moon.sign_boundary_arcmin}′</strong> ·
                Nakshatra edge: <strong>{result.boundary_distances.moon.nakshatra_boundary_arcmin}′</strong> ·
                KP Sub-Lord edge: <strong>{result.boundary_distances.moon.sub_lord_boundary_arcmin}′</strong>
              </div>
            </div>
          </div>

          {result.core_flips.length > 0 && (
            <div className="panel-subtle">
              <div className="stat-label" style={{ marginBottom: 4 }}>Core Modern Ayanamsa Shifts (Lahiri / True Citra / KP New)</div>
              <div style={{ fontSize: '0.81rem', color: 'var(--moderate)' }}>
                {result.core_flips.map((f, i) => (
                  <div key={i}>• {f}</div>
                ))}
              </div>
            </div>
          )}

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ayanamsa</th>
                  <th>Value (Δ vs Lahiri)</th>
                  <th>Lagna (D1 / D9 / D10)</th>
                  <th>Lagna KP Sub</th>
                  <th>Moon Sign &amp; Nakshatra</th>
                  <th>Moon KP Sub</th>
                  <th>Sun Sign</th>
                </tr>
              </thead>
              <tbody>
                {result.comparisons.map((row) => (
                  <tr key={row.key}>
                    <td><strong>{row.label}</strong></td>
                    <td className="mono">
                      {row.ayanamsa_dms}{' '}
                      <span style={{ color: 'var(--ink-muted)' }}>
                        ({row.delta_from_lahiri_arcmin === 0 ? 'ref' : `${row.delta_from_lahiri_arcmin > 0 ? '+' : ''}${row.delta_from_lahiri_arcmin}′`})
                      </span>
                    </td>
                    <td>{row.lagna.sign} / {row.lagna.d9} / {row.lagna.d10}</td>
                    <td>{row.lagna.sub_lord}</td>
                    <td>{row.moon.sign} · {row.moon.nakshatra} (P{row.moon.pada})</td>
                    <td>{row.moon.sub_lord}</td>
                    <td>{row.sun_sign}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>{result.disclaimer}</p>
        </div>
      )}
    </div>
  );
}
