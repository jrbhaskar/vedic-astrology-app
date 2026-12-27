import { useEffect, useState } from 'react';
import { AlertCircle, CalendarClock, Compass, HelpCircle, Scale, SlidersHorizontal } from 'lucide-react';
import { fetchMuhurta, fetchPrashna, fetchVarshaphal } from '../api';
import type { BirthInput, MuhurtaResult, PrashnaResult, VarshaphalResult } from '../types';
import { AyanamsaDiffPanel, BtrPanel } from './CalibrationPanels';
import { VedicChartSvg } from './VedicChartSvg';

export type ToolsSubTab = 'VARSHAPHAL' | 'MUHURTA' | 'PRASHNA' | 'BTR' | 'AYANAMSA';

interface ToolsTabProps {
  form: BirthInput;
  chartStyle: 'NORTH' | 'SOUTH' | 'EAST';
  signs: { index: number; name: string; sanskrit: string; abbr: string; lord: string }[];
  initialSub?: ToolsSubTab;
  navNonce?: number;
}

export function ToolsTab({ form, chartStyle, signs, initialSub, navNonce }: ToolsTabProps) {
  const [sub, setSub] = useState<ToolsSubTab>(initialSub ?? 'VARSHAPHAL');
  useEffect(() => {
    if (initialSub) setSub(initialSub);
  }, [initialSub, navNonce]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Varshaphal state
  const [targetYear, setTargetYear] = useState<number>(new Date().getFullYear());
  const [varsha, setVarsha] = useState<VarshaphalResult | null>(null);

  // Muhurta state
  const [eventType, setEventType] = useState('BUSINESS');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [days, setDays] = useState(14);
  const [muhurta, setMuhurta] = useState<MuhurtaResult | null>(null);

  // KP Prashna state
  const [seed, setSeed] = useState(108);
  const [topic, setTopic] = useState('CAREER');
  const [question, setQuestion] = useState('');
  const [prashna, setPrashna] = useState<PrashnaResult | null>(null);

  const runVarsha = async () => {
    setLoading(true);
    setError(null);
    try {
      setVarsha(await fetchVarshaphal(form, targetYear));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Varshaphal calculation failed.');
    } finally {
      setLoading(false);
    }
  };

  const runMuhurta = async () => {
    setLoading(true);
    setError(null);
    try {
      setMuhurta(await fetchMuhurta(form, eventType, startDate, days));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Muhurta scan failed.');
    } finally {
      setLoading(false);
    }
  };

  const runPrashna = async () => {
    setLoading(true);
    setError(null);
    try {
      setPrashna(await fetchPrashna({
        seed_number: seed,
        topic,
        question,
        latitude: form.latitude,
        longitude: form.longitude,
        iana_timezone: form.iana_timezone,
      }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'KP Prashna failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="section-stack">
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <button type="button" className={`btn btn-sm ${sub === 'VARSHAPHAL' ? 'btn-primary' : ''}`} onClick={() => setSub('VARSHAPHAL')}>
          <Compass size={14} /> Tajika / Varshaphal
        </button>
        <button type="button" className={`btn btn-sm ${sub === 'MUHURTA' ? 'btn-primary' : ''}`} onClick={() => setSub('MUHURTA')}>
          <CalendarClock size={14} /> Muhurta Scanner
        </button>
        <button type="button" className={`btn btn-sm ${sub === 'PRASHNA' ? 'btn-primary' : ''}`} onClick={() => setSub('PRASHNA')}>
          <HelpCircle size={14} /> KP Prashna (1–249)
        </button>
        <button type="button" className={`btn btn-sm ${sub === 'BTR' ? 'btn-primary' : ''}`} onClick={() => setSub('BTR')}>
          <SlidersHorizontal size={14} /> BTR (Past Events)
        </button>
        <button type="button" className={`btn btn-sm ${sub === 'AYANAMSA' ? 'btn-primary' : ''}`} onClick={() => setSub('AYANAMSA')}>
          <Scale size={14} /> Ayanamsa Diff
        </button>
      </div>

      {error && (
        <div className="notice notice-error">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {sub === 'VARSHAPHAL' && (
        <div className="section-stack" style={{ marginTop: 0 }}>
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h2>Tajika Varshaphal (Annual Solar Return)</h2>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                  Exact Swiss Ephemeris Solar Return moment, Muntha, Varshesh (Lord of the Year), Tajika Yogas, and Mudda Dasha.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
                <div className="field" style={{ width: 120 }}>
                  <label htmlFor="varsha-year">Target Year</label>
                  <input id="varsha-year" type="number" min={1950} max={2080} value={targetYear} onChange={(e) => setTargetYear(Number(e.target.value))} />
                </div>
                <button type="button" className="btn btn-primary" onClick={runVarsha} disabled={loading}>
                  {loading ? 'Calculating...' : 'Generate Varshaphal'}
                </button>
              </div>
            </div>
          </div>

          {varsha && (
            <>
              <div className="three-col">
                <div className="stat-tile">
                  <div className="stat-label">Exact Solar Return</div>
                  <div className="stat-value mono" style={{ fontSize: '0.96rem' }}>{varsha.solar_return_local}</div>
                  <div className="stat-sub">Completed year {varsha.completed_years} · Varsha Lagna: {varsha.varsha_lagna}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Muntha &amp; Placement</div>
                  <div className="stat-value">{varsha.muntha.sign} (House {varsha.muntha.house_in_varsha})</div>
                  <div className="stat-sub">{varsha.muntha.verdict}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Varshesh (Lord of Year)</div>
                  <div className="stat-value" style={{ color: 'var(--accent-ink)' }}>{varsha.varshesh}</div>
                  <div className="stat-sub">Muntha Lord: {varsha.muntha.lord} · Varsha Lord: {varsha.varsha_lagna_lord}</div>
                </div>
              </div>

              <div className="two-col">
                <VedicChartSvg
                  chart={varsha.varsha_chart}
                  vargaKey="D1"
                  title={`Varshaphal Chart · ${varsha.target_year}`}
                  subtitle={`Muntha in ${varsha.muntha.sign}`}
                  styleMode={chartStyle}
                  signs={signs}
                />

                <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <h3 style={{ marginBottom: 8 }}>Mudda Dasha (Annual Compressed Timeline)</h3>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Lord</th>
                            <th>Days</th>
                            <th>Window</th>
                          </tr>
                        </thead>
                        <tbody>
                          {varsha.mudda_dasha.map((m, i) => (
                            <tr key={i} style={m.is_active ? { background: 'var(--support-soft)' } : undefined}>
                              <td><strong>{m.lord}</strong> {m.is_active && <span className="badge badge-support">Active</span>}</td>
                              <td className="mono">{m.days}</td>
                              <td className="mono" style={{ fontSize: '0.78rem' }}>{m.start} → {m.end}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>

              <div className="panel">
                <h3 style={{ marginBottom: 10 }}>Tajika Yogas (Ithasala / Ishrafa)</h3>
                <div className="two-col">
                  {varsha.tajika_yogas.map((y, i) => (
                    <div key={i} className="panel-subtle">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{y.name}: {y.pair}</strong>
                        <span className={`badge ${y.name === 'Ithasala' ? 'badge-support' : 'badge-neutral'}`}>{y.aspect} ({y.orb_deg}°)</span>
                      </div>
                      <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{y.effect}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {sub === 'MUHURTA' && (
        <div className="section-stack" style={{ marginTop: 0 }}>
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h2>Muhurta Date-Range Scanner</h2>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                  Scores dates using personalized Tarabala, Chandrabala, Abhijit Muhurta, Rahu Kaal, Bhadra, and Panchak checks.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                <div className="field" style={{ minWidth: 140 }}>
                  <label htmlFor="muh-event">Event Type</label>
                  <select id="muh-event" value={eventType} onChange={(e) => setEventType(e.target.value)}>
                    <option value="GENERAL">General</option>
                    <option value="BUSINESS">Business Launch</option>
                    <option value="MARRIAGE">Marriage (Vivah)</option>
                    <option value="GRIHA_PRAVESH">Griha Pravesh</option>
                    <option value="UPANAYAN">Upanayanam</option>
                    <option value="PROPERTY">Property / Home</option>
                    <option value="TRAVEL">Travel</option>
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="muh-start">Start Date</label>
                  <input id="muh-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                </div>
                <div className="field" style={{ width: 90 }}>
                  <label htmlFor="muh-days">Days</label>
                  <input id="muh-days" type="number" min={1} max={45} value={days} onChange={(e) => setDays(Number(e.target.value))} />
                </div>
                <button type="button" className="btn btn-primary" onClick={runMuhurta} disabled={loading}>
                  {loading ? 'Scanning...' : 'Scan Dates'}
                </button>
              </div>
            </div>
          </div>

          {muhurta && (
            <div className="panel">
              <h3 style={{ marginBottom: 10 }}>Top Auspicious Windows ({muhurta.event_type})</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Score</th>
                      <th>Verdict</th>
                      <th>Tithi / Nakshatra</th>
                      <th>Tarabala</th>
                      <th>Abhijit Muhurta</th>
                      <th>Avoid Rahu Kaal</th>
                      <th>Cautions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {muhurta.all_dates.map((d) => (
                      <tr key={d.date}>
                        <td className="mono"><strong>{d.date}</strong><div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{d.weekday}</div></td>
                        <td className="mono"><strong>{d.score}</strong></td>
                        <td>
                          <span className={`badge ${d.verdict === 'HIGHLY_AUSPICIOUS' ? 'badge-support' : d.verdict === 'SUITABLE' ? 'badge-watch' : d.verdict === 'MODERATE' ? 'badge-moderate' : 'badge-friction'}`}>
                            {d.verdict.replaceAll('_', ' ')}
                          </span>
                        </td>
                        <td style={{ fontSize: '0.8rem' }}>{d.tithi}<div style={{ color: 'var(--ink-muted)' }}>{d.nakshatra}</div></td>
                        <td style={{ fontSize: '0.78rem' }}>{d.tarabala}</td>
                        <td className="mono" style={{ fontSize: '0.78rem', color: 'var(--support)' }}>{d.abhijit_muhurta}</td>
                        <td className="mono" style={{ fontSize: '0.78rem', color: 'var(--friction)' }}>{d.rahu_kaal}</td>
                        <td style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>{d.flags.join(', ') || 'Clear'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 10 }}>{muhurta.note}</p>
            </div>
          )}
        </div>
      )}

      {sub === 'PRASHNA' && (
        <div className="section-stack" style={{ marginTop: 0 }}>
          <div className="panel">
            <h2 style={{ marginBottom: 4 }}>KP Prashna / Horary Judgment (1–249)</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginBottom: 14 }}>
              Pick a sincere integer seed between 1 and 249. Casts the exact KP Sub-Lord Ascendant and evaluates the primary cusp for your question.
            </p>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="prashna-seed">Seed Number (1–249)</label>
                <input id="prashna-seed" type="number" min={1} max={249} value={seed} onChange={(e) => setSeed(Number(e.target.value))} />
              </div>
              <div className="field">
                <label htmlFor="prashna-topic">Topic</label>
                <select id="prashna-topic" value={topic} onChange={(e) => setTopic(e.target.value)}>
                  <option value="CAREER">Career / Job / Promotion</option>
                  <option value="MARRIAGE">Marriage / Relationship</option>
                  <option value="FINANCE">Finance / Gains</option>
                  <option value="PROPERTY">Property / Home</option>
                  <option value="HEALTH">Health / Recovery</option>
                  <option value="LEGAL">Legal / Dispute</option>
                  <option value="TRAVEL">Foreign Travel / Move</option>
                  <option value="EDUCATION">Exam / Education</option>
                </select>
              </div>
              <div className="field" style={{ gridColumn: 'span 2' }}>
                <label htmlFor="prashna-q">Focused Question (optional)</label>
                <div style={{ display: 'flex', gap: 10 }}>
                  <input
                    id="prashna-q"
                    type="text"
                    placeholder="e.g. Will my job change go through in the next 3 months?"
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                  />
                  <button type="button" className="btn btn-primary" onClick={runPrashna} disabled={loading}>
                    {loading ? 'Casting...' : 'Cast Prashna'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {prashna && (
            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                <div>
                  <h3>{prashna.topic_label}</h3>
                  {prashna.question && <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 2 }}>“{prashna.question}”</p>}
                </div>
                <span className={`badge ${prashna.verdict === 'YES_FAVORABLE' ? 'badge-support' : prashna.verdict === 'CONDITIONAL_DELAYED' ? 'badge-moderate' : 'badge-friction'}`} style={{ fontSize: '0.84rem', padding: '5px 12px' }}>
                  {prashna.verdict_label}
                </span>
              </div>
              <p style={{ fontSize: '0.9rem', marginBottom: 12 }}>{prashna.summary}</p>
              <div className="three-col">
                <div className="panel-subtle">
                  <div className="stat-label">Horary Ascendant (#{prashna.seed_number})</div>
                  <div className="stat-value">{prashna.horary_ascendant.sign} {prashna.horary_ascendant.dms}</div>
                  <div className="stat-sub">Star: {prashna.horary_ascendant.star_lord} · Sub: {prashna.horary_ascendant.sub_lord}</div>
                </div>
                <div className="panel-subtle">
                  <div className="stat-label">Primary Cusp ({prashna.primary_cusp}) Sub-Lord</div>
                  <div className="stat-value">{prashna.cuspal_sub_lord}</div>
                  <div className="stat-sub mono">Support: [{prashna.support_hits.join(',') || '—'}] · Oppose: [{prashna.oppose_hits.join(',') || '—'}]</div>
                </div>
                <div className="panel-subtle">
                  <div className="stat-label">Moon Confirmation &amp; RP</div>
                  <div className="stat-value">{prashna.moon_confirms ? 'Confirms' : 'Mixed / Cautious'}</div>
                  <div className="stat-sub">RP: {prashna.ruling_planets.join(' · ')}</div>
                </div>
              </div>
              <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 12 }}>{prashna.disclaimer}</p>
            </div>
          )}
        </div>
      )}

      {sub === 'BTR' && <BtrPanel form={form} />}
      {sub === 'AYANAMSA' && <AyanamsaDiffPanel form={form} />}
    </div>
  );
}
