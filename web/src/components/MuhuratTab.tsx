import { useEffect, useState } from 'react';
import { Calendar, Clock, MapPin, Plus, Sparkles, Users, X } from 'lucide-react';
import {
  fetchMuhuratDaily,
  fetchShubhaDates,
  type MuhuratDailyResult,
  type PersonBalaEval,
  type ShubhaDatesResult,
} from '../api';
import { PlaceAutocomplete } from './PlaceAutocomplete';
import type { PlaceItem } from '../types';

export type MuhuratSubKey =
  | 'CHOGHADIYA'
  | 'HORA'
  | 'VIVAH'
  | 'GRIHA_PRAVESH'
  | 'UPANAYAN'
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
  { key: 'UPANAYAN', label: 'Upanayanam' },
  { key: 'PROPERTY', label: 'Property Purchase' },
  { key: 'VEHICLE', label: 'Vehicle Purchase' },
  { key: 'SHUBHA_DATES', label: 'Shubha Dates' },
];

const SHUBHA_KEYS = new Set<MuhuratSubKey>(['VIVAH', 'GRIHA_PRAVESH', 'UPANAYAN', 'PROPERTY', 'VEHICLE', 'SHUBHA_DATES']);

const NAKSHATRA_LIST = [
  'Ashwini', 'Bharani', 'Krittika', 'Rohini', 'Mrigashira', 'Ardra',
  'Punarvasu', 'Pushya', 'Ashlesha', 'Magha', 'Purva Phalguni', 'Uttara Phalguni',
  'Hasta', 'Chitra', 'Swati', 'Vishakha', 'Anuradha', 'Jyeshtha',
  'Mula', 'Purva Ashadha', 'Uttara Ashadha', 'Shravana', 'Dhanishta', 'Shatabhisha',
  'Purva Bhadrapada', 'Uttara Bhadrapada', 'Revati',
];

const RASHI_LIST = [
  'Aries (Mesha)', 'Taurus (Vrishabha)', 'Gemini (Mithuna)', 'Cancer (Karka)',
  'Leo (Simha)', 'Virgo (Kanya)', 'Libra (Tula)', 'Scorpio (Vrishchika)',
  'Sagittarius (Dhanu)', 'Capricorn (Makara)', 'Aquarius (Kumbha)', 'Pisces (Meena)',
];

function qualityBadge(q: string): string {
  const s = q.toLowerCase();
  if (s.includes('best') || s.includes('supreme') || s.includes('highly') || s === 'good' || s.includes('strong') || s.includes('favorable') || (s.includes('auspicious') && !s.includes('inauspicious'))) {
    return 'badge-support';
  }
  if (s.includes('avoid') || s.includes('inauspicious') || s.includes('weak')) return 'badge-friction';
  if (s.includes('caution')) return 'badge-watch';
  return 'badge-neutral';
}

function renderPersonSummary(p: PersonBalaEval | null | undefined, showGuruRavi: boolean) {
  if (!p) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: '0.74rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
        <strong>{p.label}:</strong>
        <span className={`badge ${qualityBadge(p.verdict)}`} style={{ fontSize: '0.62rem', padding: '1px 5px' }}>
          {p.verdict}
        </span>
      </div>
      {p.tarabala && (
        <div>
          Tara: <strong>{p.tarabala.name}</strong> ({p.tarabala.quality})
        </div>
      )}
      {p.chandrabala && (
        <div>
          Chandra: <strong>H{p.chandrabala.house}</strong> ({p.chandrabala.quality})
        </div>
      )}
      {showGuruRavi && (p.guru_bala || p.ravi_bala) && (
        <div style={{ color: 'var(--muted)' }}>
          {p.guru_bala ? `Guru H${p.guru_bala.house} (${p.guru_bala.quality})` : ''}
          {p.guru_bala && p.ravi_bala ? ' · ' : ''}
          {p.ravi_bala ? `Ravi H${p.ravi_bala.house} (${p.ravi_bala.quality})` : ''}
        </div>
      )}
    </div>
  );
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

  // Specific Dates mode + Personal / Dampati Nakshatra & Rashi filters
  const [scanMode, setScanMode] = useState<'RANGE' | 'SPECIFIC'>('RANGE');
  const [specificDateInput, setSpecificDateInput] = useState(todayIso);
  const [specificDates, setSpecificDates] = useState<string[]>([]);
  const [p1Nak, setP1Nak] = useState<number | null>(null);
  const [p1Rashi, setP1Rashi] = useState<number | null>(null);
  const [checkDampati, setCheckDampati] = useState(false);
  const [p2Nak, setP2Nak] = useState<number | null>(null);
  const [p2Rashi, setP2Rashi] = useState<number | null>(null);

  const [daily, setDaily] = useState<MuhuratDailyResult | null>(null);
  const [shubha, setShubha] = useState<ShubhaDatesResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSub(initialSub);
  }, [initialSub, navNonce]);

  const isShubha = SHUBHA_KEYS.has(sub);
  const activeShubhaCat = sub === 'SHUBHA_DATES' ? shubhaFilter : sub;
  const isUpanayan = activeShubhaCat === 'UPANAYAN';
  const isVivah = activeShubhaCat === 'VIVAH';
  const showPerson2 = !isUpanayan && (isVivah || checkDampati);
  const p1Label = isUpanayan ? 'Boy (Vatu)' : isVivah ? 'Groom' : 'Karta / Owner';
  const p2Label = isVivah ? 'Bride' : 'Spouse / Co-owner';

  const addSpecificDate = (d: string) => {
    const clean = d.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return;
    setSpecificDates((prev) => {
      if (prev.includes(clean) || prev.length >= 20) return prev;
      return [...prev, clean].sort();
    });
  };

  useEffect(() => {
    if (isShubha && scanMode === 'SPECIFIC' && specificDates.length === 0) {
      setShubha(null);
      setLoading(false);
      return;
    }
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
        specific_dates: scanMode === 'SPECIFIC' ? specificDates : undefined,
        person1_nakshatra: p1Nak,
        person1_rashi: p1Rashi,
        person1_label: p1Label,
        person2_nakshatra: showPerson2 ? p2Nak : null,
        person2_rashi: showPerson2 ? p2Rashi : null,
        person2_label: showPerson2 ? p2Label : undefined,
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
  }, [
    sub, isShubha, activeShubhaCat, dateStr, scanDays, lat, lon, tz, method,
    scanMode, specificDates, p1Nak, p1Rashi, p1Label, showPerson2, p2Nak, p2Rashi, p2Label,
  ]);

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
              Choghadiya, Gowri, Hora, Lagna, Do Ghati, Panchaka Rahita, Auspicious Yogas, Jain Pachchakkhan, Rahu Kala, Abhijit, Griha Pravesh, Upanayanam &amp; Personal / Dampati Dates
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
          {(!isShubha || scanMode === 'RANGE') && (
            <div className="field" style={{ width: 165 }}>
              <label htmlFor="muhurat-date"><Calendar size={12} style={{ verticalAlign: 'middle' }} /> {isShubha ? 'Start Date' : 'Date'}</label>
              <input id="muhurat-date" type="date" value={dateStr} onChange={(e) => setDateStr(e.target.value)} />
            </div>
          )}
          {isShubha && scanMode === 'RANGE' && (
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
            <div className="field" style={{ width: 185 }}>
              <label htmlFor="shubha-cat">Occasion</label>
              <select id="shubha-cat" value={shubhaFilter} onChange={(e) => setShubhaFilter(e.target.value)}>
                <option value="ALL">All Shubha Dates</option>
                <option value="VIVAH">Vivah (Marriage)</option>
                <option value="GRIHA_PRAVESH">Griha Pravesh</option>
                <option value="UPANAYAN">Upanayanam</option>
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

        {/* Specific Dates & Personal / Dampati Nakshatra Controls (for Shubha calculators) */}
        {isShubha && (
          <div className="panel-subtle" style={{ marginTop: 14, padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--ink-secondary)' }}>
                  Check Mode:
                </span>
                <div className="pc-lang-pill" style={{ background: 'var(--paper)' }}>
                  <button
                    type="button"
                    className={`pc-lang-btn ${scanMode === 'RANGE' ? 'active' : ''}`}
                    onClick={() => setScanMode('RANGE')}
                  >
                    Scan Date Range
                  </button>
                  <button
                    type="button"
                    className={`pc-lang-btn ${scanMode === 'SPECIFIC' ? 'active' : ''}`}
                    onClick={() => setScanMode('SPECIFIC')}
                  >
                    Check Specific Dates
                  </button>
                </div>
              </div>

              {!isUpanayan && !isVivah && (
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={checkDampati}
                    onChange={(e) => setCheckDampati(e.target.checked)}
                  />
                  <Users size={14} /> Married / Check Dampati (Both Partners)
                </label>
              )}
            </div>

            {scanMode === 'SPECIFIC' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <div className="field" style={{ width: 175 }}>
                    <label htmlFor="specific-date-input">Pick a candidate date</label>
                    <input
                      id="specific-date-input"
                      type="date"
                      value={specificDateInput}
                      onChange={(e) => setSpecificDateInput(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ height: 38 }}
                    onClick={() => addSpecificDate(specificDateInput)}
                  >
                    <Plus size={14} /> Add Date
                  </button>
                  {specificDates.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ height: 38 }}
                      onClick={() => setSpecificDates([])}
                    >
                      Clear All
                    </button>
                  )}
                </div>
                {specificDates.length === 0 ? (
                  <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                    Add 1 to 20 candidate dates above to compare their exact Tithi, Nakshatra, Ayana/Kharmas, Guru/Shukra Asta, Rahu Kalam, and personal/Dampati Bala side by side.
                  </div>
                ) : (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {specificDates.map((d) => (
                      <span
                        key={d}
                        className="badge badge-accent mono"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '4px 8px', fontSize: '0.78rem' }}
                      >
                        {d}
                        <button
                          type="button"
                          aria-label={`Remove ${d}`}
                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', display: 'inline-flex', color: 'inherit' }}
                          onClick={() => setSpecificDates((prev) => prev.filter((x) => x !== d))}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div style={{ borderTop: '1px solid var(--hair)', paddingTop: 10 }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 6, color: 'var(--ink)' }}>
                Personal Tarabala &amp; Chandrabala Filter <span style={{ fontWeight: 500, color: 'var(--muted)' }}>(Optional — no login required)</span>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <div className="field" style={{ flex: '1 1 175px' }}>
                  <label htmlFor="p1-nak">{p1Label} Birth Nakshatra</label>
                  <select
                    id="p1-nak"
                    value={p1Nak ?? ''}
                    onChange={(e) => setP1Nak(e.target.value === '' ? null : Number(e.target.value))}
                  >
                    <option value="">Any (General Panchang)</option>
                    {NAKSHATRA_LIST.map((n, i) => (
                      <option key={n} value={i}>{i + 1}. {n}</option>
                    ))}
                  </select>
                </div>
                <div className="field" style={{ flex: '1 1 175px' }}>
                  <label htmlFor="p1-rashi">{p1Label} Moon Sign (Rashi)</label>
                  <select
                    id="p1-rashi"
                    value={p1Rashi ?? ''}
                    onChange={(e) => setP1Rashi(e.target.value === '' ? null : Number(e.target.value))}
                  >
                    <option value="">Optional (for Chandrabala)</option>
                    {RASHI_LIST.map((r, i) => (
                      <option key={r} value={i}>{i + 1}. {r}</option>
                    ))}
                  </select>
                </div>
                {showPerson2 && (
                  <>
                    <div className="field" style={{ flex: '1 1 175px' }}>
                      <label htmlFor="p2-nak">{p2Label} Birth Nakshatra</label>
                      <select
                        id="p2-nak"
                        value={p2Nak ?? ''}
                        onChange={(e) => setP2Nak(e.target.value === '' ? null : Number(e.target.value))}
                      >
                        <option value="">Optional (Dampati)</option>
                        {NAKSHATRA_LIST.map((n, i) => (
                          <option key={n} value={i}>{i + 1}. {n}</option>
                        ))}
                      </select>
                    </div>
                    <div className="field" style={{ flex: '1 1 175px' }}>
                      <label htmlFor="p2-rashi">{p2Label} Moon Sign (Rashi)</label>
                      <select
                        id="p2-rashi"
                        value={p2Rashi ?? ''}
                        onChange={(e) => setP2Rashi(e.target.value === '' ? null : Number(e.target.value))}
                      >
                        <option value="">Optional (for Chandrabala)</option>
                        {RASHI_LIST.map((r, i) => (
                          <option key={r} value={i}>{i + 1}. {r}</option>
                        ))}
                      </select>
                    </div>
                  </>
                )}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--muted)', marginTop: 6 }}>
                {isUpanayan
                  ? 'Traditional rule: Upanayanam is checked using the boy’s (Vatu’s) Nakshatra & Rashi — NOT Dampati — along with Uttarayana, Guru Bala, Ravi Bala, and daytime Lagna Shuddhi.'
                  : isVivah
                    ? 'Traditional rule: Vivah is checked for BOTH Groom & Bride (Tarabala, Chandrabala, Guru Bala & Ravi Bala), avoiding Kharmas and Guru/Shukra Asta.'
                    : 'Traditional rule: Griha Pravesh & household samskaras are checked for the Karta (owner), or BOTH Dampati (husband & wife / co-owners) if married. Some families also verify the house/plot’s Nam Rashi with a local priest.'}
              </div>
            </div>
          </div>
        )}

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

      {/* Public & Personal Shubha Dates Scanners (Vivah, Griha Pravesh, Upanayan, Property, Vehicle, All) */}
      {!loading && isShubha && shubha && (() => {
        const displayRows = shubha.mode === 'SPECIFIC_DATES'
          ? shubha.all_dates
          : (shubha.top_dates.length > 0 ? shubha.top_dates : shubha.all_dates.slice(0, 15));
        const showPersonalCol = Boolean(shubha.personal_active);
        const showGuruRavi = shubha.category === 'VIVAH' || shubha.category === 'UPANAYAN';

        return (
          <div className="pc-leaf">
            <div className="pc-leaf-head">
              <div>
                <h2>{shubha.category_label}</h2>
                <div className="pc-leaf-sub">
                  {shubha.mode === 'SPECIFIC_DATES'
                    ? `${shubha.days_scanned} specific date${shubha.days_scanned === 1 ? '' : 's'} checked · ${shubha.recommended_count} auspicious/suitable`
                    : `${shubha.days_scanned} days scanned from ${shubha.start_date} · ${shubha.recommended_count} auspicious/suitable dates found`}
                  {shubha.personal_active ? ' · Personalized by Nakshatra / Rashi' : ''}
                </div>
              </div>
              <span className="badge badge-accent">{shubha.method_label}</span>
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: 12 }}>{shubha.note}</p>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Score &amp; Verdict</th>
                    <th>Tithi / Nakshatra</th>
                    <th>Season / Solar</th>
                    {showPersonalCol && <th>Personal / Dampati Bala</th>}
                    <th>Abhijit / Rahu</th>
                    <th>Yogas &amp; Cautions</th>
                  </tr>
                </thead>
                <tbody>
                  {displayRows.map((r) => (
                    <tr key={r.date}>
                      <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                        <strong>{r.date}</strong>
                        <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>{r.weekday}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span className={`badge ${r.verdict === 'HIGHLY_AUSPICIOUS' ? 'badge-support' : r.verdict === 'SUITABLE' ? 'badge-watch' : r.verdict === 'AVOID' ? 'badge-friction' : 'badge-neutral'}`}>
                          {r.score}/100
                        </span>
                        <div style={{ fontSize: '0.68rem', marginTop: 2, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                          {r.verdict.replaceAll('_', ' ')}
                        </div>
                      </td>
                      <td style={{ fontSize: '0.8rem' }}>
                        <div>{r.tithi} ({r.paksha})</div>
                        <div><strong>{r.nakshatra}</strong>{r.moon_rashi ? ` · ${r.moon_rashi}` : ''}</div>
                      </td>
                      <td style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>
                        <div><strong>{r.ayana || '—'}</strong>{r.sun_rashi ? ` · Sun ${r.sun_rashi}` : ''}</div>
                        <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap', marginTop: 2 }}>
                          {r.kharmas && <span className="badge badge-friction" style={{ fontSize: '0.6rem', padding: '1px 4px' }}>Kharmas</span>}
                          {r.guru_asta && <span className="badge badge-friction" style={{ fontSize: '0.6rem', padding: '1px 4px' }}>Guru Asta</span>}
                          {r.shukra_asta && <span className="badge badge-friction" style={{ fontSize: '0.6rem', padding: '1px 4px' }}>Shukra Asta</span>}
                          {!r.kharmas && !r.guru_asta && !r.shukra_asta && (
                            <span className="badge badge-support" style={{ fontSize: '0.6rem', padding: '1px 4px' }}>Clear</span>
                          )}
                        </div>
                      </td>
                      {showPersonalCol && (
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {renderPersonSummary(r.person1, showGuruRavi)}
                            {renderPersonSummary(r.person2, showGuruRavi)}
                          </div>
                        </td>
                      )}
                      <td className="mono" style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>
                        <div style={{ color: 'var(--tulsi)', fontWeight: 600 }}>Abhijit: {r.abhijit}</div>
                        <div style={{ color: 'var(--kumkum)' }}>Rahu: {r.rahu}</div>
                      </td>
                      <td style={{ fontSize: '0.74rem' }}>
                        {r.special_yogas.map((y) => (
                          <span key={y} className="badge badge-support" style={{ marginRight: 4, marginBottom: 3, fontSize: '0.62rem' }}>{y}</span>
                        ))}
                        {r.flags.map((f) => (
                          <span
                            key={f}
                            className={`badge ${f.includes('avoid') || f.includes('Avoid') || f.includes('Amavasya') || f.includes('Ashtama') || f.includes('Asta') || f.includes('Kharmas') ? 'badge-friction' : 'badge-neutral'}`}
                            style={{ marginRight: 4, marginBottom: 3, fontSize: '0.62rem' }}
                          >
                            {f}
                          </span>
                        ))}
                        {r.special_yogas.length === 0 && r.flags.length === 0 && (
                          <span style={{ color: 'var(--muted)' }}>Clear</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
