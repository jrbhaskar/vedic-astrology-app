import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Moon,
  Scale,
  Sun,
} from 'lucide-react';
import { fetchFullPanchang } from '../api';
import type { FullPanchangData, PlaceItem } from '../types';
import { PlaceAutocomplete } from './PlaceAutocomplete';

interface PanchangTabProps {
  defaultPlace?: string;
  defaultLat?: number;
  defaultLon?: number;
  defaultTz?: string;
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const dt = new Date(`${iso}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function formatDiffMin(val: number | null): string {
  if (val === null) return 'different limb';
  const sign = val > 0 ? '+' : '';
  if (Math.abs(val) >= 60) {
    const hrs = (val / 60).toFixed(1);
    return `${sign}${val}m (${sign}${hrs}h)`;
  }
  return `${sign}${val}m`;
}

function slotBadgeClass(quality?: string): string {
  if (!quality) return 'badge-neutral';
  const q = quality.toLowerCase();
  if (q.includes('best') || q.includes('highly') || q.includes('auspicious') && !q.includes('inauspicious')) return 'badge-support';
  if (q.includes('good') || q.includes('favorable')) return 'badge-support';
  if (q.includes('avoid') || q.includes('inauspicious')) return 'badge-friction';
  return 'badge-watch';
}

export function PanchangTab({
  defaultPlace = 'New Delhi, India',
  defaultLat = 28.6139,
  defaultLon = 77.2090,
  defaultTz = 'Asia/Kolkata',
}: PanchangTabProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [dateStr, setDateStr] = useState(todayIso);
  const [method, setMethod] = useState<'SURYA_SIDDHANTA' | 'DRIK_GANITA'>('SURYA_SIDDHANTA');
  const [placeName, setPlaceName] = useState(defaultPlace);
  const [lat, setLat] = useState(defaultLat);
  const [lon, setLon] = useState(defaultLon);
  const [tz, setTz] = useState(defaultTz);

  const [data, setData] = useState<FullPanchangData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tableTab, setTableTab] = useState<'GOWRI' | 'CHOGHADIYA' | 'HORA' | 'LAGNA' | 'BALAM'>('GOWRI');

  const loadPanchang = async (
    nextDate: string,
    nextMethod: 'SURYA_SIDDHANTA' | 'DRIK_GANITA',
    nextLat = lat,
    nextLon = lon,
    nextTz = tz,
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchFullPanchang({
        date: nextDate,
        latitude: nextLat,
        longitude: nextLon,
        iana_timezone: nextTz,
        method: nextMethod,
      });
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not compute Panchang.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPanchang(dateStr, method, lat, lon, tz);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePlaceSelect = (p: PlaceItem) => {
    const label = [p.name, p.admin1, p.country].filter(Boolean).join(', ');
    setPlaceName(label);
    setLat(p.lat);
    setLon(p.lon);
    setTz(p.tz);
    loadPanchang(dateStr, method, p.lat, p.lon, p.tz);
  };

  return (
    <div className="section-stack">
      {/* Control Bar */}
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
          <div>
            <h2>Daily Panchangam ({method === 'SURYA_SIDDHANTA' ? 'Surya Siddhanta' : 'Drik Ganita'})</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
              Surya Siddhanta (Ardharatrika Paksha — Kanchi Peetha / traditional Telugu almanac method) with side-by-side Drik Ganita comparison.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${method === 'SURYA_SIDDHANTA' ? 'btn-primary' : ''}`}
              onClick={() => {
                setMethod('SURYA_SIDDHANTA');
                loadPanchang(dateStr, 'SURYA_SIDDHANTA');
              }}
            >
              Surya Siddhanta
            </button>
            <button
              type="button"
              className={`btn btn-sm ${method === 'DRIK_GANITA' ? 'btn-primary' : ''}`}
              onClick={() => {
                setMethod('DRIK_GANITA');
                loadPanchang(dateStr, 'DRIK_GANITA');
              }}
            >
              Drik Ganita
            </button>
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 1.3fr) auto', gap: 10, alignItems: 'end', flexWrap: 'wrap' }}>
          <div className="field">
            <label htmlFor="panchang-place">City / Location ({placeName} · {tz})</label>
            <PlaceAutocomplete
              id="panchang-place"
              value={placeName}
              onTextChange={setPlaceName}
              onSelect={handlePlaceSelect}
            />
          </div>

          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={loading}
              onClick={() => {
                const nd = shiftIsoDate(dateStr, -1);
                setDateStr(nd);
                loadPanchang(nd, method);
              }}
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <input
              type="date"
              value={dateStr}
              disabled={loading}
              onChange={(e) => {
                if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) {
                  setDateStr(e.target.value);
                  loadPanchang(e.target.value, method);
                }
              }}
              style={{ width: 148 }}
              aria-label="Panchang date"
            />
            <button
              type="button"
              className="btn btn-sm"
              disabled={loading}
              onClick={() => {
                setDateStr(todayIso);
                loadPanchang(todayIso, method);
              }}
            >
              Today
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={loading}
              onClick={() => {
                const nd = shiftIsoDate(dateStr, 1);
                setDateStr(nd);
                loadPanchang(nd, method);
              }}
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>

        {error && (
          <div className="notice notice-error" style={{ marginTop: 12 }}>
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {loading && !data && (
        <div className="panel" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
          Computing Surya Siddhanta &amp; Drik Panchang...
        </div>
      )}

      {data && (
        <>
          {/* Hero Epoch Banner */}
          <div className="panel" style={{ borderLeft: '4px solid var(--accent)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 4 }}>
                  <span className="badge badge-accent">{data.method_label}</span>
                  <span className="badge badge-neutral">{data.epoch.samvatsara} Nama Samvatsara</span>
                  <span className="badge badge-support">{data.pancha_anga.tithi.paksha} Paksha</span>
                </div>
                <h2 style={{ fontSize: '1.15rem' }}>
                  {data.weekday.name} ({data.weekday.sanskrit}), {data.date} — {data.pancha_anga.tithi.name}
                </h2>
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                  <strong>Amanta:</strong> {data.epoch.amanta_month} · <strong>Purnimanta:</strong> {data.epoch.purnimanta_month} ·{' '}
                  <strong>Shaka:</strong> {data.epoch.shaka_samvat} · <strong>Vikram:</strong> {data.epoch.vikram_samvat} ·{' '}
                  <strong>Kaliyuga:</strong> {data.epoch.kaliyuga_year} (Ahargana {data.epoch.kali_ahargana_days.toLocaleString()})
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                <div><strong>Raja / Mantri:</strong> {data.epoch.raja_of_year} / {data.epoch.mantri_of_year}</div>
                <div><strong>Ritu (Vedic / Drik):</strong> {data.epoch.vedic_ritu.split(' (')[0]} / {data.epoch.drik_ritu.split(' (')[0]}</div>
                <div><strong>Ayana:</strong> {data.epoch.vedic_ayana} (Drik: {data.epoch.drik_ayana})</div>
              </div>
            </div>
          </div>

          {/* Sunrise / Moonrise Ribbon */}
          <div className="timing-ribbon">
            <div className="stat-tile">
              <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Sun size={13} /> Sunrise &amp; Sunset</div>
              <div className="stat-value mono">{data.astronomy.sunrise} / {data.astronomy.sunset}</div>
              <div className="stat-sub">Dinamana {data.astronomy.dinamana} · Madhyahna {data.astronomy.madhyahna}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Moon size={13} /> Moonrise &amp; Moonset</div>
              <div className="stat-value mono">{data.astronomy.moonrise} / {data.astronomy.moonset}</div>
              <div className="stat-sub">Ratrimana {data.astronomy.ratrimana}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Compass size={13} /> Sun &amp; Moon Rashi</div>
              <div className="stat-value">{data.pancha_anga.sun_sign} · {data.pancha_anga.moon_sign}</div>
              <div className="stat-sub">Surya Nak: {data.pancha_anga.sun_nakshatra}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Calendar size={13} /> Anandadi &amp; Disha Shool</div>
              <div className="stat-value">{data.yogas_and_shool.anandadi_yoga}</div>
              <div className="stat-sub">Avoid travel: {data.yogas_and_shool.disha_shool}</div>
            </div>
          </div>

          {/* 5 Core Limbs (Pancha Anga) */}
          <div className="panel">
            <h2>Core Panchang (Pancha Anga)</h2>
            <div className="two-col" style={{ gap: 10, marginTop: 10 }}>
              <div className="panel-subtle">
                <div className="stat-label">Tithi</div>
                <div style={{ fontSize: '0.94rem', fontWeight: 700 }}>{data.pancha_anga.tithi.name}</div>
                <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--accent-ink)' }}>upto {data.pancha_anga.tithi.end_time}</div>
                <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>Next: {data.pancha_anga.tithi.next_name}</div>
              </div>

              <div className="panel-subtle">
                <div className="stat-label">Nakshatra (Lord: {data.pancha_anga.nakshatra.lord})</div>
                <div style={{ fontSize: '0.94rem', fontWeight: 700 }}>{data.pancha_anga.nakshatra.name}</div>
                <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--accent-ink)' }}>upto {data.pancha_anga.nakshatra.end_time}</div>
                <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>Next: {data.pancha_anga.nakshatra.next_name}</div>
              </div>

              <div className="panel-subtle">
                <div className="stat-label">Yoga</div>
                <div style={{ fontSize: '0.94rem', fontWeight: 700 }}>{data.pancha_anga.yoga.name}</div>
                <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--accent-ink)' }}>upto {data.pancha_anga.yoga.end_time}</div>
                <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>Next: {data.pancha_anga.yoga.next_name}</div>
              </div>

              <div className="panel-subtle">
                <div className="stat-label">Karanas &amp; Bhadra</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 2 }}>
                  {data.pancha_anga.karanas.map((k, i) => (
                    <div key={i} style={{ fontSize: '0.82rem', display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                      <span>
                        <strong>{k.name}</strong>
                        {k.is_bhadra && <span className="badge badge-friction" style={{ marginLeft: 6, fontSize: '0.65rem' }}>Bhadra</span>}
                      </span>
                      <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>upto {k.end_time}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Nakshatra Pada Timings */}
            <div style={{ marginTop: 12 }}>
              <div className="stat-label" style={{ marginBottom: 6 }}>Nakshatra Pada Timings</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {data.pancha_anga.nakshatra.padas.map((pd, i) => (
                  <span key={i} className="badge badge-neutral mono" style={{ fontSize: '0.75rem' }}>
                    {pd.nakshatra} P{pd.pada} → {pd.end_time}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Surya Siddhanta vs Drik Ganita Side-by-Side Comparison */}
          <div className="panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <Scale size={16} color="var(--accent-ink)" />
              <h2>Surya Siddhanta vs Drik Ganita Comparison</h2>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Element</th>
                    <th>Surya Siddhanta (Classical)</th>
                    <th>Drik Ganita (Swiss Ephemeris)</th>
                    <th>Difference</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Tithi</strong></td>
                    <td>{data.comparison.surya_tithi} <span className="mono" style={{ color: 'var(--ink-muted)' }}>(upto {data.comparison.surya_tithi_end})</span></td>
                    <td>{data.comparison.drik_tithi} <span className="mono" style={{ color: 'var(--ink-muted)' }}>(upto {data.comparison.drik_tithi_end})</span></td>
                    <td className="mono">{formatDiffMin(data.comparison.tithi_diff_min)}</td>
                  </tr>
                  <tr>
                    <td><strong>Nakshatra</strong></td>
                    <td>{data.comparison.surya_nakshatra} <span className="mono" style={{ color: 'var(--ink-muted)' }}>(upto {data.comparison.surya_nak_end})</span></td>
                    <td>{data.comparison.drik_nakshatra} <span className="mono" style={{ color: 'var(--ink-muted)' }}>(upto {data.comparison.drik_nak_end})</span></td>
                    <td className="mono">{formatDiffMin(data.comparison.nak_diff_min)}</td>
                  </tr>
                  <tr>
                    <td><strong>Yoga</strong></td>
                    <td>{data.comparison.surya_yoga} <span className="mono" style={{ color: 'var(--ink-muted)' }}>(upto {data.comparison.surya_yoga_end})</span></td>
                    <td>{data.comparison.drik_yoga} <span className="mono" style={{ color: 'var(--ink-muted)' }}>(upto {data.comparison.drik_yoga_end})</span></td>
                    <td className="mono">{formatDiffMin(data.comparison.yoga_diff_min)}</td>
                  </tr>
                  <tr>
                    <td><strong>Sun / Moon Long. Delta</strong></td>
                    <td colSpan={2} className="mono" style={{ color: 'var(--ink-secondary)' }}>
                      Δ Sun = {data.comparison.sun_diff_deg > 0 ? '+' : ''}{data.comparison.sun_diff_deg}° · Δ Moon = {data.comparison.moon_diff_deg > 0 ? '+' : ''}{data.comparison.moon_diff_deg}°
                    </td>
                    <td style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Normal mid-paksha</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 8 }}>{data.comparison.note}</p>
          </div>

          {/* Auspicious vs Inauspicious Timings */}
          <div className="two-col" style={{ gap: 12 }}>
            <div className="panel">
              <h2 style={{ color: '#1e6b48', marginBottom: 8 }}>Auspicious Timings (Shubha Muhurta)</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {data.auspicious_timings.map((t, i) => (
                  <div key={i} className="panel-subtle" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: '0.82rem' }}>
                    <strong>{t.name}</strong>
                    <span className="mono" style={{ color: '#1e6b48', fontWeight: 600 }}>{t.range}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <h2 style={{ color: '#b83c2b', marginBottom: 8 }}>Inauspicious Timings (Ashubha Muhurta)</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {data.inauspicious_timings.map((t, i) => (
                  <div key={i} className="panel-subtle" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: '0.82rem' }}>
                    <strong>{t.name}</strong>
                    <span className="mono" style={{ color: '#b83c2b', fontWeight: 600 }}>{t.range}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Deep Muhurta Tables (Gowri, Choghadiya, 24 Horas, Udaya Lagna, Chandrabalam/Tarabalam) */}
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Clock size={16} color="var(--accent-ink)" />
                <h2>Muhurta Tables &amp; Daily Chakras</h2>
              </div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {[
                  { id: 'GOWRI', label: 'Gowri Panchangam' },
                  { id: 'CHOGHADIYA', label: 'Choghadiya' },
                  { id: 'HORA', label: '24 Horas' },
                  { id: 'LAGNA', label: 'Udaya Lagna' },
                  { id: 'BALAM', label: 'Chandrabalam & Tarabalam' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`btn btn-sm ${tableTab === t.id ? 'btn-primary' : ''}`}
                    onClick={() => setTableTab(t.id as typeof tableTab)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {tableTab === 'GOWRI' && (
              <div className="two-col" style={{ gap: 12 }}>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th colSpan={3}>Day Gowri Panchangam</th></tr></thead>
                    <tbody>
                      {data.gowri_panchangam.day.map((s, i) => (
                        <tr key={i}>
                          <td><strong>{s.name}</strong></td>
                          <td className="mono">{s.range}</td>
                          <td><span className={`badge ${slotBadgeClass(s.quality)}`}>{s.quality}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th colSpan={3}>Night Gowri Panchangam</th></tr></thead>
                    <tbody>
                      {data.gowri_panchangam.night.map((s, i) => (
                        <tr key={i}>
                          <td><strong>{s.name}</strong></td>
                          <td className="mono">{s.range}</td>
                          <td><span className={`badge ${slotBadgeClass(s.quality)}`}>{s.quality}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tableTab === 'CHOGHADIYA' && (
              <div className="two-col" style={{ gap: 12 }}>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th colSpan={3}>Day Choghadiya</th></tr></thead>
                    <tbody>
                      {data.choghadiya.day.map((s, i) => (
                        <tr key={i}>
                          <td><strong>{s.name}</strong></td>
                          <td className="mono">{s.range}</td>
                          <td><span className={`badge ${slotBadgeClass(s.quality)}`}>{s.quality}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th colSpan={3}>Night Choghadiya</th></tr></thead>
                    <tbody>
                      {data.choghadiya.night.map((s, i) => (
                        <tr key={i}>
                          <td><strong>{s.name}</strong></td>
                          <td className="mono">{s.range}</td>
                          <td><span className={`badge ${slotBadgeClass(s.quality)}`}>{s.quality}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tableTab === 'HORA' && (
              <div className="two-col" style={{ gap: 12 }}>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>#</th><th>Day Hora Lord</th><th>Time</th></tr></thead>
                    <tbody>
                      {data.horas.day.map((h) => (
                        <tr key={h.index}>
                          <td className="mono">{h.index}</td>
                          <td><strong>{h.lord}</strong></td>
                          <td className="mono">{h.range}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>#</th><th>Night Hora Lord</th><th>Time</th></tr></thead>
                    <tbody>
                      {data.horas.night.map((h) => (
                        <tr key={h.index}>
                          <td className="mono">{h.index}</td>
                          <td><strong>{h.lord}</strong></td>
                          <td className="mono">{h.range}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tableTab === 'LAGNA' && (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Rising Sign (Udaya Lagna)</th><th>Sanskrit</th><th>Time Window</th></tr></thead>
                  <tbody>
                    {data.udaya_lagna.map((lg, i) => (
                      <tr key={i}>
                        <td><strong>{lg.sign}</strong></td>
                        <td>{lg.sanskrit}</td>
                        <td className="mono">{lg.range}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {tableTab === 'BALAM' && (
              <div className="two-col" style={{ gap: 12 }}>
                <div className="panel-subtle">
                  <div className="stat-label" style={{ marginBottom: 6 }}>Good Chandrabalam (Birth Moon Signs)</div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 8 }}>
                    {data.chandrabalam.good_moon_signs.map((s) => (
                      <span key={s} className="badge badge-support">{s}</span>
                    ))}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--friction)' }}>
                    <strong>Ashtama Chandra (Caution):</strong> {data.chandrabalam.ashtama_chandra_sign} Rashi
                  </div>
                </div>

                <div className="panel-subtle">
                  <div className="stat-label" style={{ marginBottom: 6 }}>Good Tarabalam (Birth Nakshatras)</div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {data.tarabalam.good_birth_nakshatras.map((n) => (
                      <span key={n} className="badge badge-support" style={{ fontSize: '0.73rem' }}>{n}</span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 10 }}>{data.reference_note}</p>
          </div>
        </>
      )}
    </div>
  );
}
