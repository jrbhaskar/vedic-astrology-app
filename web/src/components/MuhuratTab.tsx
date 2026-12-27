import { useEffect, useState } from 'react';
import { Calendar, Clock, MapPin, Sparkles } from 'lucide-react';
import {
  fetchMuhuratDaily,
  fetchShubhaDates,
  type MuhuratDailyResult,
  type ShubhaDatesResult,
} from '../api';
import { PlaceAutocomplete } from './PlaceAutocomplete';
import type { PlaceItem } from '../types';

export type MuhuratSubKey =
  | 'CHOGHADIYA'
  | 'HORA'
  | 'VIVAH'
  | 'GRIHA_PRAVESH'
  | 'PROPERTY'
  | 'VEHICLE'
  | 'LAGNA'
  | 'GOWRI'
  | 'JAIN_PACHCHAKKHAN'
  | 'RAHU_KALA'
  | 'AUSPICIOUS_YOGA'
  | 'PANCHAKA_RAHITA'
  | 'ABHIJIT'
  | 'DO_GHATI'
  | 'SHUBHA_DATES';

const MUHURAT_TABS: { key: MuhuratSubKey; label: string }[] = [
  { key: 'CHOGHADIYA', label: 'Choghadiya' },
  { key: 'GOWRI', label: 'Gowri Panchangam' },
  { key: 'HORA', label: 'Shubha Hora' },
  { key: 'LAGNA', label: 'Lagna Table' },
  { key: 'DO_GHATI', label: 'Do Ghati Muhurat' },
  { key: 'PANCHAKA_RAHITA', label: 'Panchaka Rahita' },
  { key: 'AUSPICIOUS_YOGA', label: 'Auspicious Yoga' },
  { key: 'JAIN_PACHCHAKKHAN', label: 'Jain Pachchakkhan' },
  { key: 'RAHU_KALA', label: 'Rahu Kala' },
  { key: 'ABHIJIT', label: 'Abhijit Muhurat' },
  { key: 'VIVAH', label: 'Vivah Muhurat' },
  { key: 'GRIHA_PRAVESH', label: 'Griha Pravesh' },
  { key: 'PROPERTY', label: 'Property Purchase' },
  { key: 'VEHICLE', label: 'Vehicle Purchase' },
  { key: 'SHUBHA_DATES', label: 'Shubha Dates' },
];

const SHUBHA_KEYS = new Set<MuhuratSubKey>(['VIVAH', 'GRIHA_PRAVESH', 'PROPERTY', 'VEHICLE', 'SHUBHA_DATES']);

function qualityBadge(q: string): string {
  const s = q.toLowerCase();
  if (s.includes('best') || s.includes('supreme') || s.includes('highly') || s === 'good' || s.includes('favorable') || (s.includes('auspicious') && !s.includes('inauspicious'))) {
    return 'badge-support';
  }
  if (s.includes('avoid') || s.includes('inauspicious')) return 'badge-friction';
  if (s.includes('caution')) return 'badge-watch';
  return 'badge-neutral';
}

interface MuhuratTabProps {
  defaultPlace: string;
  defaultLat: number;
  defaultLon: number;
  defaultTz: string;
  initialSub?: MuhuratSubKey;
  navNonce?: number;
}

export function MuhuratTab({
  defaultPlace,
  defaultLat,
  defaultLon,
  defaultTz,
  initialSub = 'CHOGHADIYA',
  navNonce = 0,
}: MuhuratTabProps) {
  const todayIso = (() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: defaultTz }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  })();

  const [sub, setSub] = useState<MuhuratSubKey>(initialSub);
  const [dateStr, setDateStr] = useState(todayIso);
  const [method, setMethod] = useState<'SURYA_SIDDHANTA' | 'DRIK_GANITA'>('SURYA_SIDDHANTA');
  const [placeName, setPlaceName] = useState(defaultPlace);
  const [lat, setLat] = useState(defaultLat);
  const [lon, setLon] = useState(defaultLon);
  const [tz, setTz] = useState(defaultTz);
  const [scanDays, setScanDays] = useState(45);
  const [shubhaFilter, setShubhaFilter] = useState('ALL');

  const [daily, setDaily] = useState<MuhuratDailyResult | null>(null);
  const [shubha, setShubha] = useState<ShubhaDatesResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSub(initialSub);
  }, [initialSub, navNonce]);

  const isShubha = SHUBHA_KEYS.has(sub);
  const activeShubhaCat = sub === 'SHUBHA_DATES' ? shubhaFilter : sub;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    if (isShubha) {
      fetchShubhaDates({
        category: activeShubhaCat,
        start_date: dateStr,
        days: scanDays,
        latitude: lat,
        longitude: lon,
        iana_timezone: tz,
        method,
      })
        .then((res) => {
          if (!cancelled) setShubha(res);
        })
        .catch((e) => {
          if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to compute Shubha dates.');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else {
      fetchMuhuratDaily({
        date: dateStr,
        latitude: lat,
        longitude: lon,
        iana_timezone: tz,
        method,
      })
        .then((res) => {
          if (!cancelled) setDaily(res);
        })
        .catch((e) => {
          if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to compute Muhurat timings.');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [sub, isShubha, activeShubhaCat, dateStr, scanDays, lat, lon, tz, method]);

  const handlePlaceSelect = (p: PlaceItem) => {
    setPlaceName([p.name, p.admin1, p.country].filter(Boolean).join(', '));
    setLat(p.lat);
    setLon(p.lon);
    setTz(p.tz);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
      <section className="pc-leaf">
        <div className="pc-leaf-head">
          <div>
            <h2>Muhurat &amp; Auspicious Timings</h2>
            <div className="pc-leaf-sub">
              Choghadiya, Gowri, Hora, Lagna, Do Ghati, Panchaka Rahita, Auspicious Yogas, Jain Pachchakkhan, Rahu Kala, Abhijit &amp; Shubha Dates
            </div>
          </div>
          <div className="pc-lang-pill" style={{ background: 'var(--bg-subtle)' }}>
            <button
              type="button"
              className={`pc-lang-btn ${method === 'SURYA_SIDDHANTA' ? 'active' : ''}`}
              onClick={() => setMethod('SURYA_SIDDHANTA')}
            >
              Surya Siddhanta
            </button>
            <button
              type="button"
              className={`pc-lang-btn ${method === 'DRIK_GANITA' ? 'active' : ''}`}
              onClick={() => setMethod('DRIK_GANITA')}
            >
              Drik Ganita
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 12 }}>
          <div className="field" style={{ flex: '1 1 240px' }}>
            <label htmlFor="muhurat-place"><MapPin size={12} style={{ verticalAlign: 'middle' }} /> City</label>
            <PlaceAutocomplete
              id="muhurat-place"
              value={placeName}
              onTextChange={setPlaceName}
              onSelect={handlePlaceSelect}
            />
          </div>
          <div className="field" style={{ width: 165 }}>
            <label htmlFor="muhurat-date"><Calendar size={12} style={{ verticalAlign: 'middle' }} /> {isShubha ? 'Start Date' : 'Date'}</label>
            <input id="muhurat-date" type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} />
          </div>
          {isShubha && (
            <div className="field" style={{ width: 130 }}>
              <label htmlFor="muhurat-days">Scan Window</label>
              <select id="muhurat-days" value={scanDays} onChange={(e) => setScanDays(Number(e.target.value))}>
                <option value={30}>30 days</option>
                <option value={45}>45 days</option>
                <option value={60}>60 days</option>
                <option value={90}>90 days</option>
              </select>
            </div>
          )}
          {sub === 'SHUBHA_DATES' && (
            <div className="field" style={{ width: 175 }}>
              <label htmlFor="shubha-cat">Occasion</label>
              <select id="shubha-cat" value={shubhaFilter} onChange={(e) => setShubhaFilter(e.target.value)}>
                <option value="ALL">All Shubha Dates</option>
                <option value="VIVAH">Vivah (Marriage)</option>
                <option value="GRIHA_PRAVESH">Griha Pravesh</option>
                <option value="PROPERTY">Property Purchase</option>
                <option value="VEHICLE">Vehicle Purchase</option>
                <option value="BUSINESS">Business Opening</option>
                <option value="TRAVEL">Travel &amp; Yatra</option>
              </select>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {MUHURAT_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`pc-pill ${sub === t.key ? 'active' : ''}`}
              style={{ height: 32, padding: '0 12px', fontSize: '0.78rem', border: '1px solid var(--hair)' }}
              onClick={() => setSub(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {error && <div className="notice notice-error" style={{ marginTop: 12 }}>{error}</div>}
      </section>

      {loading && (
        <div className="pc-leaf" style={{ textAlign: 'center', color: 'var(--muted)' }}>
          Calculating {MUHURAT_TABS.find((t) => t.key === sub)?.label} for {placeName.split(',')[0]}...
        </div>
      )}

      {/* Daily Muhurat Tables */}
      {!loading && !isShubha && daily && (
        <>
          {sub === 'CHOGHADIYA' && (
            <div className="dp-almanac-grid" style={{ marginTop: 0 }}>
              <div className="pc-leaf">
                <div className="pc-leaf-head"><h2>Daytime Choghadiya</h2><span className="badge badge-neutral">{daily.panchang.astronomy.sunrise} – {daily.panchang.astronomy.sunset}</span></div>
                <table className="data-table"><thead><tr><th>Choghadiya</th><th>Time</th><th>Quality</th></tr></thead><tbody>
                  {daily.panchang.choghadiya.day.map((r, i) => (
                    <tr key={i}><td><strong>{r.name}</strong></td><td className="mono">{r.range}</td><td><span className={`badge ${qualityBadge(r.quality || '')}`}>{r.quality}</span></td></tr>
                  ))}
                </tbody></table>
              </div>
              <div className="pc-leaf">
                <div className="pc-leaf-head"><h2>Nighttime Choghadiya</h2><span className="badge badge-neutral">After {daily.panchang.astronomy.sunset}</span></div>
                <table className="data-table"><thead><tr><th>Choghadiya</th><th>Time</th><th>Quality</th></tr></thead><tbody>
                  {daily.panchang.choghadiya.night.map((r, i) => (
                    <tr key={i}><td><strong>{r.name}</strong></td><td className="mono">{r.range}</td><td><span className={`badge ${qualityBadge(r.quality || '')}`}>{r.quality}</span></td></tr>
                  ))}
                </tbody></table>
              </div>
            </div>
          )}

          {sub === 'GOWRI' && (
            <div className="dp-almanac-grid" style={{ marginTop: 0 }}>
              <div className="pc-leaf">
                <div className="pc-leaf-head"><h2>Daytime Gowri Panchangam</h2><span className="badge badge-neutral">{daily.panchang.astronomy.sunrise} – {daily.panchang.astronomy.sunset}</span></div>
                <table className="data-table"><thead><tr><th>Period</th><th>Time</th><th>Quality</th></tr></thead><tbody>
                  {daily.panchang.gowri_panchangam.day.map((r, i) => (
                    <tr key={i}><td><strong>{r.name}</strong></td><td className="mono">{r.range}</td><td><span className={`badge ${qualityBadge(r.quality || '')}`}>{r.quality}</span></td></tr>
                  ))}
                </tbody></table>
              </div>
              <div className="pc-leaf">
                <div className="pc-leaf-head"><h2>Nighttime Gowri Panchangam</h2><span className="badge badge-neutral">After {daily.panchang.astronomy.sunset}</span></div>
                <table className="data-table"><thead><tr><th>Period</th><th>Time</th><th>Quality</th></tr></thead><tbody>
                  {daily.panchang.gowri_panchangam.night.map((r, i) => (
                    <tr key={i}><td><strong>{r.name}</strong></td><td className="mono">{r.range}</td><td><span className={`badge ${qualityBadge(r.quality || '')}`}>{r.quality}</span></td></tr>
                  ))}
                </tbody></table>
              </div>
            </div>
          )}

          {sub === 'HORA' && (
            <div className="dp-almanac-grid" style={{ marginTop: 0 }}>
              <div className="pc-leaf">
                <div className="pc-leaf-head"><h2>Day Horas (1–12)</h2></div>
                <table className="data-table"><thead><tr><th>#</th><th>Planetary Lord</th><th>Time Range</th></tr></thead><tbody>
                  {daily.panchang.horas.day.map((h) => (
                    <tr key={h.index}><td>{h.index}</td><td><strong>{h.lord}</strong></td><td className="mono">{h.range}</td></tr>
                  ))}
                </tbody></table>
              </div>
              <div className="pc-leaf">
                <div className="pc-leaf-head"><h2>Night Horas (13–24)</h2></div>
                <table className="data-table"><thead><tr><th>#</th><th>Planetary Lord</th><th>Time Range</th></tr></thead><tbody>
                  {daily.panchang.horas.night.map((h) => (
                    <tr key={h.index}><td>{h.index}</td><td><strong>{h.lord}</strong></td><td className="mono">{h.range}</td></tr>
                  ))}
                </tbody></table>
              </div>
            </div>
          )}

          {sub === 'LAGNA' && (
            <div className="pc-leaf">
              <div className="pc-leaf-head"><h2>Udaya Lagna Table ({daily.date})</h2><span className="badge badge-accent">{daily.method_label}</span></div>
              <div className="table-wrap"><table className="data-table"><thead><tr><th>Rising Sign (Lagna)</th><th>Sanskrit</th><th>Local Time Window</th></tr></thead><tbody>
                {daily.panchang.udaya_lagna.map((l, i) => (
                  <tr key={i}><td><strong>{l.sign}</strong></td><td>{l.sanskrit}</td><td className="mono">{l.range}</td></tr>
                ))}
              </tbody></table></div>
            </div>
          )}

          {sub === 'DO_GHATI' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="pc-leaf">
                <div className="pc-leaf-head"><h2>15 Daytime Muhurtas (~2 Ghati each)</h2><span className="badge badge-neutral">Dinamana {daily.panchang.astronomy.dinamana}</span></div>
                <div className="table-wrap"><table className="data-table"><thead><tr><th>#</th><th>Muhurta</th><th>Time</th><th>Status</th><th>Notes</th></tr></thead><tbody>
                  {daily.do_ghati.day.map((m) => (
                    <tr key={m.index}><td>{m.index}</td><td><strong>{m.name}</strong></td><td className="mono" style={{ whiteSpace: 'nowrap' }}>{m.range}</td><td><span className={`badge ${qualityBadge(m.quality)}`}>{m.quality}</span></td><td style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{m.note}</td></tr>
                  ))}
                </tbody></table></div>
              </div>
              <div className="pc-leaf">
                <div className="pc-leaf-head"><h2>15 Nighttime Muhurtas (~2 Ghati each)</h2><span className="badge badge-neutral">Ratrimana {daily.panchang.astronomy.ratrimana}</span></div>
                <div className="table-wrap"><table className="data-table"><thead><tr><th>#</th><th>Muhurta</th><th>Time</th><th>Status</th><th>Notes</th></tr></thead><tbody>
                  {daily.do_ghati.night.map((m) => (
                    <tr key={m.index}><td>{m.index}</td><td><strong>{m.name}</strong></td><td className="mono" style={{ whiteSpace: 'nowrap' }}>{m.range}</td><td><span className={`badge ${qualityBadge(m.quality)}`}>{m.quality}</span></td><td style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{m.note}</td></tr>
                  ))}
                </tbody></table></div>
              </div>
            </div>
          )}

          {sub === 'PANCHAKA_RAHITA' && (
            <div className="pc-leaf">
              <div className="pc-leaf-head">
                <div>
                  <h2>Panchaka Rahita Muhurta ({daily.date})</h2>
                  <div className="pc-leaf-sub">{daily.panchaka_rahita.formula}</div>
                </div>
                <span className={`badge ${daily.panchaka_rahita.monthly_panchak_active ? 'badge-friction' : 'badge-support'}`}>
                  {daily.panchaka_rahita.monthly_panchak_active ? 'Monthly Panchak Active' : 'No Monthly Panchak'}
                </span>
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--muted)', marginBottom: 10 }}>{daily.panchaka_rahita.monthly_panchak_note}</p>
              <div className="table-wrap"><table className="data-table"><thead><tr><th>Rising Lagna</th><th>Time Window</th><th>Rem (mod 9)</th><th>Classification</th><th>Meaning</th></tr></thead><tbody>
                {daily.panchaka_rahita.slots.map((s, i) => (
                  <tr key={i}>
                    <td><strong>{s.lagna}</strong></td>
                    <td className="mono">{s.range}</td>
                    <td>{s.remainder}</td>
                    <td><span className={`badge ${qualityBadge(s.quality)}`}>{s.status}</span></td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{s.note}</td>
                  </tr>
                ))}
              </tbody></table></div>
            </div>
          )}

          {sub === 'JAIN_PACHCHAKKHAN' && (
            <div className="pc-leaf">
              <div className="pc-leaf-head">
                <div>
                  <h2>Jain Pachchakkhan Timings ({daily.date})</h2>
                  <div className="pc-leaf-sub">Sunrise {daily.jain_pachchakkhan.sunrise} · Sunset {daily.jain_pachchakkhan.sunset} ({placeName.split(',')[0]})</div>
                </div>
                <span className="badge badge-accent">Jain Tradition</span>
              </div>
              <div className="table-wrap"><table className="data-table"><thead><tr><th>Pachchakkhan</th><th>Hindi</th><th>Local Time</th><th>Observance Rule</th></tr></thead><tbody>
                {daily.jain_pachchakkhan.timings.map((t) => (
                  <tr key={t.name}>
                    <td><strong>{t.name}</strong></td>
                    <td>{t.hindi}</td>
                    <td className="mono" style={{ fontWeight: 800, color: 'var(--kumkum)' }}>{t.time}</td>
                    <td style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{t.rule}</td>
                  </tr>
                ))}
              </tbody></table></div>
              <p style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: 10 }}>{daily.jain_pachchakkhan.note}</p>
            </div>
          )}

          {sub === 'AUSPICIOUS_YOGA' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="pc-leaf">
                <div className="pc-leaf-head"><h2><Sparkles size={16} style={{ verticalAlign: 'middle' }} /> Auspicious Yogas Today ({daily.date})</h2></div>
                {daily.auspicious_yogas_today.length === 0 ? (
                  <p style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>
                    No special Sarvartha Siddhi, Amrit Siddhi, Ravi/Guru Pushya, or Dwi/Tripushkar yoga at sunrise on {daily.date}. Check the next 30 days below.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {daily.auspicious_yogas_today.map((y) => (
                      <div key={y.name} className="panel-subtle" style={{ borderLeft: '4px solid var(--tulsi)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{y.name}</strong>
                          <span className="badge badge-support">{y.nature}</span>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: 3 }}>{y.rule}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pc-leaf">
                <div className="pc-leaf-head"><h2>Upcoming Auspicious Yogas (Next 30 Days)</h2></div>
                <div className="table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Weekday</th><th>Yoga</th><th>Nakshatra</th><th>Tithi</th><th>Rule</th></tr></thead><tbody>
                  {daily.auspicious_yogas_next_30d.map((y, i) => (
                    <tr key={`${y.date}-${y.name}-${i}`}>
                      <td className="mono" style={{ fontWeight: 700 }}>{y.date}</td>
                      <td>{y.weekday}</td>
                      <td><strong>{y.name}</strong> <span className="badge badge-support">{y.nature}</span></td>
                      <td>{y.nakshatra}</td>
                      <td>{y.tithi}</td>
                      <td style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{y.rule}</td>
                    </tr>
                  ))}
                </tbody></table></div>
              </div>
            </div>
          )}

          {(sub === 'RAHU_KALA' || sub === 'ABHIJIT') && (
            <div className="pc-leaf">
              <div className="pc-leaf-head">
                <div>
                  <h2><Clock size={16} style={{ verticalAlign: 'middle' }} /> {sub === 'RAHU_KALA' ? 'Rahu Kalam, Yamaganda & Gulikai (7 Days)' : 'Abhijit Muhurat (7 Days)'}</h2>
                  <div className="pc-leaf-sub">{placeName.split(',')[0]} · {daily.method_label}</div>
                </div>
              </div>
              <div className="table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Weekday</th><th>Sunrise / Sunset</th><th>Abhijit Muhurat</th><th>Rahu Kalam</th><th>Yamaganda</th><th>Gulikai</th></tr></thead><tbody>
                {daily.week_timings.map((w) => (
                  <tr key={w.date}>
                    <td className="mono" style={{ fontWeight: 700 }}>{w.date}</td>
                    <td>{w.weekday}</td>
                    <td className="mono">{w.sunrise} / {w.sunset}</td>
                    <td className="mono" style={{ color: w.abhijit_caution ? 'var(--turmeric)' : 'var(--tulsi)', fontWeight: 700 }}>
                      {w.abhijit}{w.abhijit_caution ? ' (Wed caution)' : ''}
                    </td>
                    <td className="mono" style={{ color: 'var(--kumkum)', fontWeight: 700 }}>{w.rahu}</td>
                    <td className="mono">{w.yama}</td>
                    <td className="mono">{w.gulika}</td>
                  </tr>
                ))}
              </tbody></table></div>
            </div>
          )}
        </>
      )}

      {/* Public Shubha Dates Scanners (Vivah, Griha Pravesh, Property, Vehicle, All) */}
      {!loading && isShubha && shubha && (
        <div className="pc-leaf">
          <div className="pc-leaf-head">
            <div>
              <h2>{shubha.category_label}</h2>
              <div className="pc-leaf-sub">{shubha.days_scanned} days scanned from {shubha.start_date} · {shubha.recommended_count} auspicious/suitable dates found</div>
            </div>
            <span className="badge badge-accent">{shubha.method_label}</span>
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: 12 }}>{shubha.note}</p>

          <div className="table-wrap"><table className="data-table"><thead><tr><th>Date</th><th>Day</th><th>Score</th><th>Tithi (Paksha)</th><th>Nakshatra</th><th>Abhijit</th><th>Rahu Kalam</th><th>Yogas / Notes</th></tr></thead><tbody>
            {(shubha.top_dates.length > 0 ? shubha.top_dates : shubha.all_dates.slice(0, 15)).map((r) => (
              <tr key={r.date}>
                <td className="mono" style={{ fontWeight: 700 }}>{r.date}</td>
                <td>{r.weekday}</td>
                <td><span className={`badge ${r.verdict === 'HIGHLY_AUSPICIOUS' ? 'badge-support' : r.verdict === 'SUITABLE' ? 'badge-watch' : 'badge-neutral'}`}>{r.score}/100</span></td>
                <td>{r.tithi} ({r.paksha})</td>
                <td><strong>{r.nakshatra}</strong></td>
                <td className="mono" style={{ color: 'var(--tulsi)', fontWeight: 600 }}>{r.abhijit}</td>
                <td className="mono" style={{ color: 'var(--kumkum)' }}>{r.rahu}</td>
                <td style={{ fontSize: '0.76rem' }}>
                  {r.special_yogas.map((y) => (
                    <span key={y} className="badge badge-support" style={{ marginRight: 4, fontSize: '0.64rem' }}>{y}</span>
                  ))}
                  {r.flags.map((f) => (
                    <span key={f} className="badge badge-neutral" style={{ marginRight: 4, fontSize: '0.64rem' }}>{f}</span>
                  ))}
                </td>
              </tr>
            ))}
          </tbody></table></div>
        </div>
      )}
    </div>
  );
}
