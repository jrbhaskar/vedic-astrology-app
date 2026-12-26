import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Compass,
  MessageSquareQuote,
  ShieldAlert,
} from 'lucide-react';
import type { ConcernAnswerData } from '../types';

interface ConcernAnswerPanelProps {
  answer: ConcernAnswerData;
  onJumpToRemedies?: () => void;
}

function intentLabel(intent: string): string {
  if (intent === 'TIMING') return 'Timing & Relief';
  if (intent === 'CAUSE') return 'Root Cause';
  if (intent === 'REMEDY') return 'Remedies & Actions';
  if (intent === 'OUTCOME') return 'Outlook';
  return intent;
}

function statusClass(status: string): string {
  if (status === 'HIGH_FRICTION') return 'badge-friction';
  if (status === 'SUPPORTIVE') return 'badge-support';
  return 'badge-watch';
}

export function ConcernAnswerPanel({ answer, onJumpToRemedies }: ConcernAnswerPanelProps) {
  const primary = answer.matched_domains[0];

  return (
    <section
      className="panel"
      aria-label="Direct answer to current problem"
      style={{
        borderLeft: '4px solid var(--accent)',
        background: 'linear-gradient(180deg, rgba(166, 94, 30, 0.04) 0%, rgba(255, 255, 255, 0) 100%)',
      }}
    >
      {/* Header & Question Echo */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
            <MessageSquareQuote size={17} color="var(--accent-ink)" />
            <span className="stat-label" style={{ margin: 0 }}>Direct Answer to Your Current Problem</span>
            {primary && <span className={`badge ${statusClass(primary.status)}`}>{primary.status_label}</span>}
            {!answer.matched_explicitly && <span className="badge badge-neutral">Highest Active Area</span>}
          </div>
          <h2 style={{ fontSize: '1.08rem' }}>{answer.headline}</h2>
          <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: 2 }}>
            Your question: “{answer.question}”
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {answer.detected_intents.map((intent) => (
            <span key={intent} className="badge badge-accent">{intentLabel(intent)}</span>
          ))}
        </div>
      </div>

      {/* Primary Direct Answer Callout */}
      <div className="panel-subtle" style={{ fontSize: '0.92rem', lineHeight: 1.55, color: 'var(--ink-primary)', marginBottom: 12 }}>
        {answer.direct_answer}
      </div>

      {!answer.matched_explicitly && (
        <div className="notice" style={{ marginBottom: 12, fontSize: '0.8rem' }}>
          <Compass size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            No specific domain keyword (career, marriage, finance, health, stress, property/legal) was detected in your text — answering using your chart’s highest-pressure active areas right now.
          </span>
        </div>
      )}

      {answer.timing_caution && (
        <div className="notice notice-warn" style={{ marginBottom: 12, fontSize: '0.8rem' }}>
          <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{answer.timing_caution}</span>
        </div>
      )}

      {/* 3-Part Structured Answer: Why, When, What To Do */}
      <div className="two-col" style={{ gap: 10, marginBottom: 12 }}>
        {/* WHY */}
        <div className="layer-box">
          <div className="stat-label" style={{ marginBottom: 6 }}>1. Why This Is Happening (Chart Factors)</div>
          {answer.why_happening.friction.length === 0 ? (
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>No severe friction factors found — mainly supportive or balanced triggers.</p>
          ) : (
            answer.why_happening.friction.map((item, i) => (
              <div key={i} style={{ fontSize: '0.8rem', color: 'var(--friction)', display: 'flex', gap: 6, marginBottom: 4 }}>
                <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 3 }} />
                <span><strong>{item.system}:</strong> {item.factor}</span>
              </div>
            ))
          )}
          {answer.why_happening.support.length > 0 && (
            <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--ink-muted)', marginBottom: 4 }}>SUPPORTING BUFFERS</div>
              {answer.why_happening.support.map((item, i) => (
                <div key={i} style={{ fontSize: '0.79rem', color: 'var(--support)', display: 'flex', gap: 6, marginBottom: 3 }}>
                  <CheckCircle2 size={13} style={{ flexShrink: 0, marginTop: 3 }} />
                  <span><strong>{item.system}:</strong> {item.factor}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* WHEN */}
        <div className="layer-box">
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 6 }}>
            <CalendarClock size={14} color="var(--accent-ink)" />
            <div className="stat-label" style={{ margin: 0 }}>2. When Things Shift &amp; Relief Windows</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {answer.timing_shifts.map((t, i) => (
              <div key={i} style={{ fontSize: '0.8rem' }}>
                <strong className="mono" style={{ color: 'var(--accent-ink)' }}>{t.date}</strong> · <strong>{t.title}</strong>
                <div style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>{t.impact}</div>
              </div>
            ))}
          </div>

          {answer.related_events.length > 0 && (
            <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid var(--border-subtle)' }}>
              <div style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--ink-muted)', marginBottom: 4 }}>EXACT-ORB EVENTS TOUCHING THIS AREA</div>
              {answer.related_events.map((ev, i) => (
                <div key={i} style={{ fontSize: '0.78rem', marginBottom: 4 }}>
                  <span className={`badge ${ev.polarity === 'CONSTRUCTIVE' ? 'badge-support' : ev.polarity === 'CHALLENGING' ? 'badge-friction' : 'badge-watch'}`} style={{ marginRight: 5 }}>
                    {ev.confidence_score}%
                  </span>
                  <strong>{ev.nature_tag}</strong> — <span className="mono">{ev.window_label}</span>
                  <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>{ev.headline}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* WHAT TO DO */}
      <div className="layer-box" style={{ marginBottom: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <ShieldAlert size={14} color="var(--accent-ink)" />
            <div className="stat-label" style={{ margin: 0 }}>3. What To Do Right Now (Safe Remedies &amp; Practical Steps)</div>
          </div>
          {onJumpToRemedies && (
            <button type="button" className="btn btn-sm" onClick={onJumpToRemedies}>
              View All Remedies
            </button>
          )}
        </div>

        <div className="two-col" style={{ gap: 10 }}>
          <div>
            <div style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--ink-muted)', marginBottom: 4 }}>PRACTICAL ACTION STEPS</div>
            {answer.practical_steps.map((step, i) => (
              <div key={i} style={{ fontSize: '0.8rem', color: 'var(--ink-primary)', marginBottom: 4 }}>
                • {step}
              </div>
            ))}
          </div>

          <div>
            <div style={{ fontSize: '0.73rem', fontWeight: 600, color: 'var(--ink-muted)', marginBottom: 4 }}>TARGETED SAFE UPAYAS (NON-GEMSTONE)</div>
            {answer.remedies.length === 0 ? (
              <p style={{ fontSize: '0.79rem', color: 'var(--ink-muted)' }}>Check the Remedies tab for full mantra, charity, and routine guidance.</p>
            ) : (
              answer.remedies.map((rem, i) => (
                <div key={i} style={{ fontSize: '0.79rem', marginBottom: 5 }}>
                  <strong>{rem.planet} — {rem.title}</strong>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)' }}>{rem.instructions}</div>
                </div>
              ))
            )}
          </div>
        </div>

        {answer.gemstone_warnings.length > 0 && (
          <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid var(--border-subtle)', fontSize: '0.77rem', color: 'var(--moderate)' }}>
            <strong>Gemstone Safety Check:</strong> {answer.gemstone_warnings.join(' · ')}
          </div>
        )}
      </div>

      <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{answer.disclaimer}</p>
    </section>
  );
}
