import { useEffect, useState } from 'react';
import { AlertTriangle, Compass, Printer, Scale, ShieldCheck, Sparkles } from 'lucide-react';
import { fetchNadiReport } from '../api';
import type { BirthInput, NadiReportData } from '../types';

interface NadiReportTabProps {
  form: BirthInput;
  hasChart: boolean;
}

function statusBadge(status: 'SUPPORTIVE' | 'MIXED' | 'WATCHFUL'): string {
  if (status === 'SUPPORTIVE') return 'badge-support';
  if (status === 'WATCHFUL') return 'badge-friction';
  return 'badge-watch';
}

export function NadiReportTab({ form, hasChart }: NadiReportTabProps) {
  const [report, setReport] = useState<NadiReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchNadiReport(form);
      setReport(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not build Bhrigu Nandi Nadi report.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (hasChart) {
      load();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasChart, form.birth_date, form.birth_time, form.latitude, form.longitude, form.ayanamsa]);

  if (!hasChart) {
    return (
      <div className="panel empty-state" style={{ marginTop: 12 }}>
        <h2>Bhrigu Nandi Nadi (BNN) Complete Life Report</h2>
        <p style={{ color: 'var(--ink-secondary)', marginTop: 6 }}>
          Enter your birth details above and click <strong>Analyze</strong> to generate your 7-section, 11-life-area Nadi Report covering Foundation, Strengths, Live Transits, Destiny vs Free Will, Rahu–Ketu Karmic Axis, and safe non-gemstone remedies.
        </p>
      </div>
    );
  }

  return (
    <div className="section-stack">
      <div className="panel" style={{ borderLeft: '4px solid var(--accent)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2>Bhrigu Nandi Nadi (BNN) Complete Life Report</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
              {form.full_name} · {form.birth_date} {form.birth_time} · {form.place_name} · {form.ayanamsa}
            </p>
          </div>
          <div className="no-print" style={{ display: 'flex', gap: 6 }}>
            <button type="button" className="btn btn-sm" onClick={load} disabled={loading}>
              Refresh
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => window.print()}>
              <Printer size={14} /> Print / Save PDF
            </button>
          </div>
        </div>
        {error && (
          <div className="notice notice-error" style={{ marginTop: 10 }}>
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {loading && !report && (
        <div className="panel" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
          Computing 11-area Bhrigu Nandi Nadi Report...
        </div>
      )}

      {report && (
        <>
          {/* Quick Dosha & Sade Sati Snapshot */}
          <div className="timing-ribbon">
            <div className="stat-tile">
              <div className="stat-label">Lagna / Moon / Sun</div>
              <div className="stat-value">{report.foundation.lagna} · {report.foundation.moon_sign} · {report.foundation.sun_sign}</div>
              <div className="stat-sub">Dominant Element: {report.foundation.dominant_element}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">Mangal (Kuja) Dosha</div>
              <div className="stat-value">{report.dosha_snapshot.manglik ? report.dosha_snapshot.manglik_note : 'Not Present'}</div>
              <div className="stat-sub">From Lagna / Moon / Venus checks</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">Kaal Sarp Yoga</div>
              <div className="stat-value">{report.dosha_snapshot.kaal_sarp ? report.dosha_snapshot.kaal_sarp_note : 'Not Present'}</div>
              <div className="stat-sub">Nodal axis enclosure check</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label">Shani Sade Sati</div>
              <div className="stat-value">{report.dosha_snapshot.sade_sati ? 'Active' : 'Not Active'}</div>
              <div className="stat-sub">{report.dosha_snapshot.sade_sati_note}</div>
            </div>
          </div>

          {/* 01 Foundation */}
          <div className="panel">
            <h2>01 · Birth Chart Foundation &amp; Element Groups</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 4, marginBottom: 10 }}>
              Dominant element is <strong>{report.foundation.dominant_element}</strong> — {report.foundation.dominant_element_note}.
            </p>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              {Object.entries(report.foundation.element_groups).map(([el, pls]) => (
                <span key={el} className="badge badge-neutral">
                  <strong>{el}:</strong>&nbsp;{pls.length > 0 ? pls.join(', ') : '—'}
                </span>
              ))}
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Planet</th><th>Sign</th><th>Element</th><th>Degree</th><th>House</th><th>Nakshatra</th><th>Dignity</th></tr>
                </thead>
                <tbody>
                  {report.foundation.planets.map((p) => (
                    <tr key={p.planet}>
                      <td>
                        <strong>{p.planet}</strong>
                        {p.is_retrograde && <span className="badge badge-watch" style={{ marginLeft: 4, fontSize: '0.62rem' }}>R</span>}
                        {p.is_combust && <span className="badge badge-friction" style={{ marginLeft: 4, fontSize: '0.62rem' }}>C</span>}
                      </td>
                      <td>{p.sign}</td>
                      <td>{p.element}</td>
                      <td className="mono">{p.dms}</td>
                      <td className="mono">H{p.house}</td>
                      <td>{p.nakshatra} P{p.pada}</td>
                      <td>{p.dignity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 02 Strengths & 03 Live Phase */}
          <div className="two-col" style={{ gap: 12 }}>
            <div className="panel">
              <h2>02 · Strong &amp; Needs-Support Planets</h2>
              <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="stat-label" style={{ color: '#1e6b48' }}>Strongest Allies</div>
                {report.strengths.strong.map((s) => (
                  <div key={s.planet} className="panel-subtle" style={{ fontSize: '0.82rem' }}>
                    <strong>{s.planet}</strong> ({s.sign}) — <span className="mono">{s.rupas} Rupas ({s.ratio}×)</span>
                    <div style={{ color: 'var(--ink-secondary)', fontSize: '0.76rem' }}>{s.note}</div>
                  </div>
                ))}
                <div className="stat-label" style={{ color: '#b83c2b', marginTop: 4 }}>Needs Patience &amp; Support</div>
                {report.strengths.needs_support.map((w) => (
                  <div key={w.planet} className="panel-subtle" style={{ fontSize: '0.82rem' }}>
                    <strong>{w.planet}</strong> ({w.sign}) — <span className="mono">{w.rupas} Rupas ({w.ratio}×)</span>
                    <div style={{ color: 'var(--ink-secondary)', fontSize: '0.76rem' }}>{w.note}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Compass size={16} color="var(--accent-ink)" />
                <h2>03 · What&apos;s Happening Now (Live Transits)</h2>
              </div>
              <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
                {report.current_phase.length === 0 ? (
                  <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>No major slow-planet trine activations right now.</p>
                ) : (
                  report.current_phase.map((tr) => (
                    <div key={tr.transit_planet} className="panel-subtle" style={{ fontSize: '0.82rem' }}>
                      <strong>Transit {tr.transit_planet} in {tr.transit_sign}</strong>
                      <div style={{ fontSize: '0.76rem', color: 'var(--accent-ink)' }}>{tr.theme}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                        Activates: {tr.activates.join(', ')}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* 04 Destiny vs Free Will */}
          <div className="panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <Scale size={16} color="var(--accent-ink)" />
              <h2>04 · Destiny (Prarabdha) vs Free Will (Kriyamana)</h2>
            </div>
            <div style={{ display: 'flex', height: 14, borderRadius: 99, overflow: 'hidden', marginBottom: 10 }}>
              <div style={{ width: `${report.destiny_vs_free_will.prarabdha_pct}%`, background: '#94a3b8' }} title="Structural / Prarabdha patterns" />
              <div style={{ width: `${report.destiny_vs_free_will.kriyamana_pct}%`, background: 'var(--accent)' }} title="Free Will / Kriyamana leverage" />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 600, marginBottom: 10 }}>
              <span>Structural Patterns (Prarabdha): {report.destiny_vs_free_will.prarabdha_pct}%</span>
              <span style={{ color: 'var(--accent-ink)' }}>Action &amp; Choice Levers (Kriyamana): {report.destiny_vs_free_will.kriyamana_pct}%</span>
            </div>
            <div className="two-col" style={{ gap: 10 }}>
              <div className="panel-subtle">
                <div className="stat-label" style={{ marginBottom: 6 }}>Fixed Themes to Respect</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.8rem', color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {report.destiny_vs_free_will.fixed_patterns.map((x, i) => <li key={i}>{x}</li>)}
                </ul>
              </div>
              <div className="panel-subtle">
                <div className="stat-label" style={{ marginBottom: 6 }}>Areas Actively in Your Hands</div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.8rem', color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {report.destiny_vs_free_will.free_will_levers.map((x, i) => <li key={i}>{x}</li>)}
                </ul>
              </div>
            </div>
          </div>

          {/* 05 11 Life Areas */}
          <div className="panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
              <Sparkles size={16} color="var(--accent-ink)" />
              <h2>05 · Deep Readings Across 11 Life Areas</h2>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 10 }}>
              {report.life_areas.map((area) => (
                <div key={area.key} className="panel-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: '0.92rem' }}>{area.label}</strong>
                    <span className={`badge ${statusBadge(area.status)} mono`}>{area.score}/100 · {area.status}</span>
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                    Karaka: <strong>{area.karaka}</strong> ({area.karaka_sign}, {area.karaka_dignity})
                    {area.trine_planets.length > 0 && ` · Trine: ${area.trine_planets.join(', ')}`}
                  </div>
                  <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', margin: 0 }}>{area.summary}</p>
                  {area.supporting_links.length > 0 && (
                    <div style={{ fontSize: '0.75rem', color: '#1e6b48' }}>
                      {area.supporting_links.slice(0, 2).map((s, i) => <div key={i}>• {s}</div>)}
                    </div>
                  )}
                  {area.watchout_links.length > 0 && (
                    <div style={{ fontSize: '0.75rem', color: '#b45309' }}>
                      {area.watchout_links.slice(0, 2).map((w, i) => <div key={i}>△ {w}</div>)}
                    </div>
                  )}
                  {area.active_transits.length > 0 && (
                    <div style={{ fontSize: '0.73rem', color: 'var(--accent-ink)', fontWeight: 600 }}>
                      Now: {area.active_transits.join(' · ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 06 Rahu-Ketu Axis & 07 Safe Remedies */}
          <div className="two-col" style={{ gap: 12 }}>
            <div className="panel">
              <h2>06 · Rahu–Ketu Karmic Axis</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8, fontSize: '0.81rem' }}>
                <div className="panel-subtle">
                  <strong>Rahu in {report.nodal_axis.rahu.sign} (H{report.nodal_axis.rahu.house}, {report.nodal_axis.rahu.dms})</strong>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Nakshatra: {report.nodal_axis.rahu.nakshatra} · Dispositor: {report.nodal_axis.rahu.dispositor}</div>
                  <p style={{ margin: '4px 0 0', color: 'var(--ink-secondary)' }}>{report.nodal_axis.growth_direction}</p>
                </div>
                <div className="panel-subtle">
                  <strong>Ketu in {report.nodal_axis.ketu.sign} (H{report.nodal_axis.ketu.house}, {report.nodal_axis.ketu.dms})</strong>
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Nakshatra: {report.nodal_axis.ketu.nakshatra} · Dispositor: {report.nodal_axis.ketu.dispositor}</div>
                  <p style={{ margin: '4px 0 0', color: 'var(--ink-secondary)' }}>{report.nodal_axis.release_lesson}</p>
                </div>
                <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', margin: 0 }}>{report.nodal_axis.note}</p>
              </div>
            </div>

            <div className="panel">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={16} color="#1e6b48" />
                <h2>07 · Safe Practical Remedies</h2>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                {report.remedies.map((rem) => (
                  <div key={rem.planet} className="panel-subtle" style={{ fontSize: '0.81rem' }}>
                    <strong>{rem.planet} — {rem.title}</strong>
                    <div style={{ color: 'var(--ink-secondary)', fontSize: '0.77rem', marginTop: 2 }}>{rem.guidance}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="panel" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)' }}>
            {report.disclaimer}
          </div>
        </>
      )}
    </div>
  );
}
