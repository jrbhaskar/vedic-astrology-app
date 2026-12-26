import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Clock, ShieldCheck, Target } from 'lucide-react';
import type { EventForecastData } from '../types';

interface EventsPanelProps {
  forecast: EventForecastData;
  onOpenCalibration?: (sub: 'BTR' | 'AYANAMSA') => void;
}

function polarityBadge(polarity: string): string {
  if (polarity === 'CONSTRUCTIVE') return 'badge-support';
  if (polarity === 'CHALLENGING') return 'badge-friction';
  return 'badge-moderate';
}

function impactBadge(level: string): string {
  if (level === 'TRANSFORMATIVE') return 'badge-accent';
  if (level === 'HIGH') return 'badge-friction';
  if (level === 'MODERATE') return 'badge-watch';
  return 'badge-neutral';
}

export function EventsPanel({ forecast, onOpenCalibration }: EventsPanelProps) {
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'UPCOMING' | 'HIGH_CONF'>('ALL');
  const [openEventId, setOpenEventId] = useState<string | null>(forecast.events[0]?.id ?? null);
  const [showAccuracy, setShowAccuracy] = useState(false);

  const visibleEvents = useMemo(() => {
    if (filter === 'ACTIVE') return forecast.events.filter((e) => e.timing.is_active_now);
    if (filter === 'UPCOMING') return forecast.events.filter((e) => !e.timing.is_active_now);
    if (filter === 'HIGH_CONF') return forecast.events.filter((e) => e.confidence_score >= 60);
    return forecast.events;
  }, [forecast.events, filter]);

  const sens = forecast.birth_time_sensitivity;

  return (
    <div className="section-stack" style={{ marginTop: 0 }}>
      {/* Birth-Time Sensitivity Alert */}
      <div className={`notice ${sens.stability === 'SENSITIVE_CUSPAL' ? 'notice-warn' : ''}`} style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', flex: '1 1 320px' }}>
          {sens.stability === 'SENSITIVE_CUSPAL' ? (
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          ) : (
            <ShieldCheck size={16} color="#1e6b48" style={{ flexShrink: 0, marginTop: 2 }} />
          )}
          <div>
            <strong>Birth-Time Sensitivity ({sens.stability.replaceAll('_', ' ')}): </strong>
            {sens.note}
            {sens.flips_4min.length > 0 && (
              <div style={{ fontSize: '0.78rem', marginTop: 3 }}>
                <strong>±4 min shifts:</strong> {sens.flips_4min.join(' · ')}
              </div>
            )}
          </div>
        </div>
        {onOpenCalibration && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn btn-sm" onClick={() => onOpenCalibration('BTR')}>
              Calibrate (BTR)
            </button>
            <button type="button" className="btn btn-sm" onClick={() => onOpenCalibration('AYANAMSA')}>
              Ayanamsa Diff
            </button>
          </div>
        )}
      </div>

      {/* Main Event Analysis Panel */}
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <div>
            <h2>What &amp; When: Detailed Event Assessment (Next {forecast.horizon_months} Months)</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
              Evaluates event nature, practical meaning, impact magnitude, and exact orb peak windows using Kakshya bindus, multi-dasha convergence, and Double Transit confirmation.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className={`btn btn-sm ${filter === 'ALL' ? 'btn-primary' : ''}`} onClick={() => setFilter('ALL')}>
              All ({forecast.events.length})
            </button>
            <button type="button" className={`btn btn-sm ${filter === 'ACTIVE' ? 'btn-primary' : ''}`} onClick={() => setFilter('ACTIVE')}>
              Active Now ({forecast.active_events_count})
            </button>
            <button type="button" className={`btn btn-sm ${filter === 'UPCOMING' ? 'btn-primary' : ''}`} onClick={() => setFilter('UPCOMING')}>
              Upcoming ({forecast.upcoming_events_count})
            </button>
            <button type="button" className={`btn btn-sm ${filter === 'HIGH_CONF' ? 'btn-primary' : ''}`} onClick={() => setFilter('HIGH_CONF')}>
              High Confidence
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {visibleEvents.length === 0 && (
            <p style={{ color: 'var(--ink-muted)', fontSize: '0.86rem' }}>No events match the selected filter.</p>
          )}
          {visibleEvents.map((ev) => {
            const isOpen = openEventId === ev.id;
            return (
              <article
                key={ev.id}
                className={`domain-card ${ev.timing.is_active_now ? 'highlighted' : ''}`}
              >
                <button
                  type="button"
                  className="domain-head"
                  style={{ gridTemplateColumns: '2fr 1.1fr auto' }}
                  onClick={() => setOpenEventId(isOpen ? null : ev.id)}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                      {ev.timing.is_active_now && <span className="badge badge-support">Active Now</span>}
                      <span className={`badge ${polarityBadge(ev.polarity)}`}>{ev.nature_tag}</span>
                      <span className={`badge ${impactBadge(ev.impact_level)}`}>Impact: {ev.impact_label}</span>
                    </div>
                    <h3 style={{ fontSize: '0.95rem' }}>{ev.headline}</h3>
                    <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--accent-ink)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Clock size={12} />
                      <span>{ev.timing.window_label} (min orb {ev.timing.min_orb_deg}°)</span>
                    </div>
                  </div>

                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: 4 }}>
                      <span style={{ color: 'var(--ink-muted)' }}>Convergence Confidence</span>
                      <span className="mono" style={{ fontWeight: 700 }}>{ev.confidence_score}%</span>
                    </div>
                    <div className="score-bar-track">
                      <div
                        className="score-bar-fill"
                        style={{
                          width: `${ev.confidence_score}%`,
                          backgroundColor: ev.confidence_score >= 70 ? '#1e6b48' : ev.confidence_score >= 50 ? '#a65e1e' : '#64748b',
                        }}
                      />
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: 3 }}>
                      {ev.confidence_label} · {ev.trigger.kakshya.has_bindu === true ? 'Kakshya Active' : ev.trigger.kakshya.has_bindu === false ? 'Kakshya Muted' : 'Nodal Axis'}
                    </div>
                  </div>

                  <div style={{ color: 'var(--ink-muted)' }}>
                    {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </div>
                </button>

                {isOpen && (
                  <div className="domain-body">
                    <div className="panel-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div style={{ fontSize: '0.84rem' }}>
                        <strong>Core Meaning:</strong> {ev.meaning}
                      </div>
                      <div style={{ fontSize: '0.86rem', color: 'var(--ink-primary)' }}>
                        <strong>Detailed Assessment &amp; Impact:</strong> {ev.assessment}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                        <strong>Exact Trigger:</strong> {ev.trigger.transit_planet}
                        {ev.trigger.is_retrograde && ev.trigger.transit_planet !== 'Rahu' && ev.trigger.transit_planet !== 'Ketu' ? ' (R)' : ''} in{' '}
                        {ev.trigger.transit_sign} · {ev.trigger.kakshya.label}
                      </div>
                    </div>

                    <div className="two-col" style={{ gap: 10 }}>
                      <div className="layer-box">
                        <div className="stat-label" style={{ marginBottom: 5 }}>Confirming Signals ({ev.confirmations.length})</div>
                        {ev.confirmations.length === 0 ? (
                          <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>No additional multi-layer confirmations.</p>
                        ) : (
                          ev.confirmations.map((c, i) => (
                            <div key={i} style={{ fontSize: '0.79rem', color: 'var(--support)', display: 'flex', gap: 6, marginBottom: 3 }}>
                              <CheckCircle2 size={13} style={{ flexShrink: 0, marginTop: 3 }} />
                              <span>{c}</span>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="layer-box">
                        <div className="stat-label" style={{ marginBottom: 5 }}>Moderating / Caution Factors ({ev.cautions.length})</div>
                        {ev.cautions.length === 0 ? (
                          <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>Clear alignment across checked techniques.</p>
                        ) : (
                          ev.cautions.map((c, i) => (
                            <div key={i} style={{ fontSize: '0.79rem', color: 'var(--moderate)', display: 'flex', gap: 6, marginBottom: 3 }}>
                              <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 3 }} />
                              <span>{c}</span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {/* Toggleable Accuracy & Kakshya Calibration Details */}
        <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-subtle)' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowAccuracy((v) => !v)}
          >
            <Target size={14} />
            {showAccuracy ? 'Hide Accuracy Techniques & Kakshya Table' : 'Show Accuracy Techniques & Live Kakshya 3°45′ Table'}
          </button>

          {showAccuracy && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 14 }}>
              <div>
                <h3 style={{ marginBottom: 8 }}>Live Prastarashtakavarga Kakshya Status (Today)</h3>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Transit Planet</th>
                        <th>Sign &amp; Degree</th>
                        <th>Kakshya (3°45′)</th>
                        <th>Kakshya Lord</th>
                        <th>Bindu Delivery</th>
                      </tr>
                    </thead>
                    <tbody>
                      {forecast.current_kakshyas.map((k) => (
                        <tr key={k.planet}>
                          <td><strong>{k.planet}</strong></td>
                          <td className="mono">{k.sign} {k.dms}</td>
                          <td className="mono">{k.kakshya_index}/8 ({k.deg_range})</td>
                          <td>{k.kakshya_lord}</td>
                          <td>
                            {k.has_bindu === true ? (
                              <span className="badge badge-support">Bindu = 1 · Active</span>
                            ) : k.has_bindu === false ? (
                              <span className="badge badge-neutral">Bindu = 0 · Muted</span>
                            ) : (
                              <span className="badge badge-neutral">N/A (Node)</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 style={{ marginBottom: 8 }}>Techniques Applied to Improve Prediction Accuracy</h3>
                <div className="two-col">
                  {forecast.accuracy_techniques.map((t, i) => (
                    <div key={i} className="panel-subtle">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ fontSize: '0.86rem' }}>{t.name}</strong>
                        <span className={`badge ${t.status === 'ACTIVE' ? 'badge-support' : 'badge-watch'}`}>{t.status}</span>
                      </div>
                      <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{t.why_it_improves_accuracy}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 12 }}>{forecast.disclaimer}</p>
      </div>
    </div>
  );
}
