import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
  Sun,
} from 'lucide-react';
import { fetchPeriodicForecasts } from '../api';
import type { BirthInput, ForecastsData } from '../types';

interface ForecastsPanelProps {
  initialData: ForecastsData;
  form: BirthInput;
}

function verdictBadge(verdict: string): string {
  if (verdict === 'FAVORABLE') return 'badge-support';
  if (verdict === 'BALANCED') return 'badge-neutral';
  if (verdict === 'WATCHFUL') return 'badge-watch';
  return 'badge-friction';
}

function scoreBarColor(score: number): string {
  if (score >= 72) return '#1e6b48';
  if (score >= 54) return '#a65e1e';
  if (score >= 40) return '#b45309';
  return '#b83c2b';
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const dt = new Date(`${iso}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

export function ForecastsPanel({ initialData, form }: ForecastsPanelProps) {
  const [mode, setMode] = useState<'DAILY' | 'WEEKLY' | 'YEARLY'>('DAILY');
  const [data, setData] = useState<ForecastsData>(initialData);
  const [selectedDate, setSelectedDate] = useState(initialData.as_of_date);
  const [selectedYear, setSelectedYear] = useState(initialData.year);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setData(initialData);
    setSelectedDate(initialData.as_of_date);
    setSelectedYear(initialData.year);
  }, [initialData]);

  const reload = async (nextDate: string, nextYear: number) => {
    setLoading(true);
    setError(null);
    setSelectedDate(nextDate);
    setSelectedYear(nextYear);
    try {
      const updated = await fetchPeriodicForecasts(form, nextDate, nextYear);
      setData(updated);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update forecast.');
    } finally {
      setLoading(false);
    }
  };

  const { daily, weekly, yearly } = data;
  const yearOptions = Array.from({ length: 11 }, (_, i) => new Date().getFullYear() - 1 + i);

  return (
    <section className="panel" aria-label="Daily, weekly, and yearly predictions">
      {/* Header & Mode Switcher */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
        <div>
          <h2>Daily, Weekly &amp; Yearly Predictions</h2>
          <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
            Computed directly from live sidereal planetary positions, Panchang, Tarabala, Chandrabala, Kakshya, Dasha, and Tajika Varshaphal.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className={`btn btn-sm ${mode === 'DAILY' ? 'btn-primary' : ''}`} onClick={() => setMode('DAILY')}>
            <Sun size={14} /> Daily
          </button>
          <button type="button" className={`btn btn-sm ${mode === 'WEEKLY' ? 'btn-primary' : ''}`} onClick={() => setMode('WEEKLY')}>
            <CalendarDays size={14} /> Weekly (7 Days)
          </button>
          <button type="button" className={`btn btn-sm ${mode === 'YEARLY' ? 'btn-primary' : ''}`} onClick={() => setMode('YEARLY')}>
            <CalendarRange size={14} /> Yearly (12 Months)
          </button>
        </div>
      </div>

      {/* Controls Bar */}
      {(mode === 'DAILY' || mode === 'WEEKLY') && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <button type="button" className="btn btn-sm" disabled={loading} onClick={() => reload(shiftIsoDate(selectedDate, mode === 'WEEKLY' ? -7 : -1), selectedYear)}>
            <ChevronLeft size={14} /> {mode === 'WEEKLY' ? 'Prev Week' : 'Prev Day'}
          </button>
          <input
            type="date"
            value={selectedDate}
            disabled={loading}
            onChange={(e) => {
              if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) {
                reload(e.target.value, Number(e.target.value.slice(0, 4)));
              }
            }}
            style={{ width: 150 }}
            aria-label="Forecast date"
          />
          <button type="button" className="btn btn-sm" disabled={loading} onClick={() => reload(shiftIsoDate(selectedDate, mode === 'WEEKLY' ? 7 : 1), selectedYear)}>
            {mode === 'WEEKLY' ? 'Next Week' : 'Next Day'} <ChevronRight size={14} />
          </button>
          {loading && <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>Calculating transits...</span>}
        </div>
      )}

      {mode === 'YEARLY' && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <label htmlFor="forecast-year" style={{ fontSize: '0.82rem', fontWeight: 600 }}>Target Year:</label>
          <select
            id="forecast-year"
            value={selectedYear}
            disabled={loading}
            onChange={(e) => reload(selectedDate, Number(e.target.value))}
            style={{ width: 105 }}
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          {loading && <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>Computing Varshaphal &amp; 12 months...</span>}
        </div>
      )}

      {error && (
        <div className="notice notice-error" style={{ marginBottom: 12 }}>
          <AlertTriangle size={15} />
          <span>{error}</span>
        </div>
      )}

      {/* --- DAILY VIEW --- */}
      {mode === 'DAILY' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className={`panel-subtle ${daily.chandrabala.is_chandrashtama ? 'notice-warn' : ''}`} style={{ borderLeft: `3px solid ${scoreBarColor(daily.score)}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
              <strong>{daily.headline}</strong>
              <span className={`badge ${verdictBadge(daily.verdict)}`}>{daily.verdict_label} · {daily.score}/100</span>
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--ink-secondary)' }}>{daily.summary}</p>
          </div>

          {/* Panchang & Timing Ribbon */}
          <div className="three-col" style={{ gap: 8 }}>
            <div className="panel-subtle">
              <div className="stat-label">Panchang</div>
              <div style={{ fontSize: '0.82rem' }}><strong>{daily.panchang.tithi}</strong> · {daily.panchang.nakshatra}</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{daily.panchang.yoga} Yoga · {daily.panchang.karana}</div>
            </div>
            <div className="panel-subtle">
              <div className="stat-label">Moon Strength</div>
              <div style={{ fontSize: '0.82rem' }}>
                <strong>H{daily.chandrabala.house}</strong> ({daily.chandrabala.label}) · <strong>{daily.tarabala.name}</strong> Tara
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{daily.moon_kakshya.label}</div>
            </div>
            <div className="panel-subtle">
              <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Clock size={12} /> Key Daytime Windows
              </div>
              <div className="mono" style={{ fontSize: '0.78rem' }}>
                <strong>Abhijit:</strong> {daily.panchang.abhijit_muhurta}
              </div>
              <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--moderate)' }}>
                <strong>Rahu Kaal:</strong> {daily.panchang.rahu_kaal}
              </div>
            </div>
          </div>

          {/* 4 Daily Life Areas */}
          <div className="two-col" style={{ gap: 10 }}>
            {daily.areas.map((a) => (
              <div key={a.area} className="layer-box">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                  <strong>{a.area}</strong>
                  <span className="mono" style={{ fontWeight: 700, color: scoreBarColor(a.score) }}>{a.score}/100</span>
                </div>
                <div className="score-bar-track" style={{ marginBottom: 5 }}>
                  <div className="score-bar-fill" style={{ width: `${a.score}%`, backgroundColor: scoreBarColor(a.score) }} />
                </div>
                <p style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)' }}>{a.summary}</p>
              </div>
            ))}
          </div>

          {/* Focus / Avoid */}
          <div className="two-col" style={{ gap: 10 }}>
            <div className="panel-subtle">
              <div className="stat-label" style={{ marginBottom: 4 }}>Focus On Today</div>
              {daily.focus_on.map((f, i) => (
                <div key={i} style={{ fontSize: '0.8rem', color: 'var(--support)', marginBottom: 3 }}>• {f}</div>
              ))}
            </div>
            <div className="panel-subtle">
              <div className="stat-label" style={{ marginBottom: 4 }}>Be Mindful / Avoid</div>
              {daily.avoid.map((a, i) => (
                <div key={i} style={{ fontSize: '0.8rem', color: 'var(--moderate)', marginBottom: 3 }}>• {a}</div>
              ))}
            </div>
          </div>

          {/* Active Sky Snapshot */}
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Planet</th>
                  <th>Position Today</th>
                  <th>From Moon / Lagna</th>
                  <th>Gochara Tone</th>
                </tr>
              </thead>
              <tbody>
                {daily.active_sky.map((p) => (
                  <tr key={p.planet}>
                    <td><strong>{p.planet}{p.is_retrograde ? ' (R)' : ''}</strong></td>
                    <td className="mono">{p.sign} {p.dms}</td>
                    <td className="mono">H{p.house_from_moon} / H{p.house_from_lagna}</td>
                    <td>
                      <span className={`badge ${p.favorable_from_moon ? 'badge-support' : 'badge-neutral'}`}>
                        {p.favorable_from_moon ? 'Supportive' : 'Mixed / Watchful'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- WEEKLY VIEW --- */}
      {mode === 'WEEKLY' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="panel-subtle" style={{ borderLeft: `3px solid ${scoreBarColor(weekly.average_score)}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
              <strong>{weekly.start_date} → {weekly.end_date} ({weekly.trend} Trend)</strong>
              <span className={`badge ${verdictBadge(weekly.verdict)}`}>Avg {weekly.average_score}/100 · {weekly.verdict_label}</span>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>{weekly.summary}</p>
          </div>

          <div className="two-col" style={{ gap: 10 }}>
            <div className="panel-subtle">
              <div className="stat-label">Best Day of the Week</div>
              <div className="stat-value" style={{ color: '#1e6b48' }}>{weekly.best_day.weekday} · {weekly.best_day.score}/100</div>
              <div className="stat-sub mono">{weekly.best_day.date}</div>
            </div>
            <div className="panel-subtle">
              <div className="stat-label">Most Cautious Day</div>
              <div className="stat-value" style={{ color: '#b45309' }}>{weekly.cautious_day.weekday} · {weekly.cautious_day.score}/100</div>
              <div className="stat-sub mono">{weekly.cautious_day.date}</div>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Score</th>
                  <th>Moon Transit &amp; Tara</th>
                  <th>Guidance</th>
                </tr>
              </thead>
              <tbody>
                {weekly.days.map((d) => (
                  <tr key={d.date}>
                    <td>
                      <strong>{d.weekday}</strong>
                      <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>{d.date}</div>
                    </td>
                    <td style={{ minWidth: 110 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 2 }}>
                        <span className="mono" style={{ fontWeight: 700, color: scoreBarColor(d.score) }}>{d.score}</span>
                        {d.is_chandrashtama && <span className="badge badge-friction" style={{ fontSize: '0.64rem', padding: '1px 5px' }}>8th</span>}
                      </div>
                      <div className="score-bar-track">
                        <div className="score-bar-fill" style={{ width: `${d.score}%`, backgroundColor: scoreBarColor(d.score) }} />
                      </div>
                    </td>
                    <td style={{ fontSize: '0.8rem' }}>
                      {d.moon_sign} ({d.moon_nakshatra}) · {d.tarabala}
                    </td>
                    <td style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)' }}>{d.highlight}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {weekly.shifts.length > 0 && (
            <div className="panel-subtle">
              <div className="stat-label" style={{ marginBottom: 6 }}>Key Planetary &amp; Dasha Shifts This Week</div>
              {weekly.shifts.map((s, i) => (
                <div key={i} style={{ fontSize: '0.8rem', marginBottom: 4 }}>
                  <span className="mono" style={{ color: 'var(--accent-ink)', fontWeight: 600 }}>{s.date}</span> · <strong>{s.event}</strong> — {s.effect}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* --- YEARLY VIEW --- */}
      {mode === 'YEARLY' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="panel-subtle" style={{ borderLeft: `3px solid ${scoreBarColor(yearly.average_score)}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 4 }}>
              <strong>{yearly.headline}</strong>
              <span className={`badge ${verdictBadge(yearly.verdict)}`}>{yearly.verdict_label}</span>
            </div>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>{yearly.summary}</p>
          </div>

          {yearly.varshaphal && (
            <div className="three-col" style={{ gap: 8 }}>
              <div className="panel-subtle">
                <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Sparkles size={12} /> Solar Return (Varshaphal)
                </div>
                <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>Varsha Lagna: {yearly.varshaphal.varsha_lagna}</div>
                <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>{yearly.varshaphal.solar_return_local}</div>
              </div>
              <div className="panel-subtle">
                <div className="stat-label">Muntha Placement</div>
                <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{yearly.varshaphal.muntha.sign} (H{yearly.varshaphal.muntha.house_in_varsha})</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>{yearly.varshaphal.muntha.verdict}</div>
              </div>
              <div className="panel-subtle">
                <div className="stat-label">Lord of the Year (Varshesh)</div>
                <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>{yearly.varshaphal.varshesh}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                  Best months: {yearly.best_months.map((m) => m.month.slice(0, 3)).join(', ')}
                </div>
              </div>
            </div>
          )}

          {yearly.major_shifts.length > 0 && (
            <div className="panel-subtle">
              <div className="stat-label" style={{ marginBottom: 5 }}>Major Slow-Planet Shifts in {yearly.year}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {yearly.major_shifts.map((s, i) => (
                  <span key={i} className="badge badge-watch" style={{ fontSize: '0.74rem' }}>
                    {s.month.slice(0, 3)}: {s.event}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Score</th>
                  <th>Active Dasha</th>
                  <th>Jupiter / Saturn / Rahu</th>
                  <th>Double Transit</th>
                  <th>Theme &amp; Shifts</th>
                </tr>
              </thead>
              <tbody>
                {yearly.months.map((m) => (
                  <tr key={m.month}>
                    <td><strong>{m.month_name}</strong></td>
                    <td style={{ minWidth: 92 }}>
                      <div className="mono" style={{ fontSize: '0.75rem', fontWeight: 700, color: scoreBarColor(m.score) }}>{m.score}/100</div>
                      <div className="score-bar-track">
                        <div className="score-bar-fill" style={{ width: `${m.score}%`, backgroundColor: scoreBarColor(m.score) }} />
                      </div>
                    </td>
                    <td style={{ fontSize: '0.77rem' }}>{m.dasha}</td>
                    <td style={{ fontSize: '0.76rem' }}>
                      <div>Ju: {m.jupiter}</div>
                      <div>Sa: {m.saturn}</div>
                      <div style={{ color: 'var(--ink-muted)' }}>Ra: {m.rahu}</div>
                    </td>
                    <td className="mono" style={{ fontSize: '0.76rem' }}>{m.double_transit_houses}</td>
                    <td style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                      <div>{m.theme}</div>
                      {m.events.length > 0 && (
                        <div style={{ color: 'var(--accent-ink)', fontWeight: 600, marginTop: 2 }}>
                          {m.events.join(' · ')}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: 12 }}>{data.disclaimer}</p>
    </section>
  );
}
