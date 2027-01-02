import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Compass,
  Flame,
  Flower2,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import {
  fetchAnnualDiksha,
  fetchDikshaMuhurat,
  fetchReverseDiksha,
  type AnnualDikshaResult,
  type DikshaMuhuratResult,
  type PersonBalaEval,
  type ReverseDikshaResult,
} from '../api';
import { PlaceAutocomplete } from './PlaceAutocomplete';
import type { PlaceItem } from '../types';

export type DikshaSubKey = 'VRATA_PLANNER' | 'MANTRA_CALC' | 'ANNUAL_TITHIS' | 'REVERSE_CALC' | string;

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

const DIKSHA_IDS = new Set([
  'AYYAPPA', 'BHAVANI', 'HANUMAN', 'SHIVA', 'MURUGAN', 'DATTA',
  'VENKATESWARA', 'NAVRATRI', 'CHATURMASYA', 'GANESH', 'SAI',
  'NARASIMHA', 'RAGHAVENDRA',
]);

function badgeCls(q: string): string {
  const s = q.toLowerCase();
  if (s.includes('best') || s.includes('highly') || s === 'good' || s.includes('strong') || s.includes('supreme')) return 'badge-support';
  if (s.includes('avoid') || s.includes('weak')) return 'badge-friction';
  if (s.includes('caution')) return 'badge-watch';
  return 'badge-neutral';
}

function fmtShort(iso: string): string {
  try {
    const [y, m, d] = iso.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12));
    return new Intl.DateTimeFormat('en-IN', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(dt);
  } catch {
    return iso;
  }
}

function renderBala(p: PersonBalaEval | null | undefined) {
  if (!p) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: '0.74rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
        <strong>{p.label}:</strong>
        <span className={`badge ${badgeCls(p.verdict)}`} style={{ fontSize: '0.62rem', padding: '1px 5px' }}>
          {p.verdict}
        </span>
      </div>
      {p.tarabala && <div>Tara: <strong>{p.tarabala.name}</strong> ({p.tarabala.quality})</div>}
      {p.chandrabala && <div>Chandra: <strong>H{p.chandrabala.house}</strong> ({p.chandrabala.quality})</div>}
      {(p.guru_bala || p.ravi_bala) && (
        <div style={{ color: 'var(--muted)' }}>
          {p.guru_bala ? `Guru H${p.guru_bala.house} (${p.guru_bala.quality})` : ''}
          {p.guru_bala && p.ravi_bala ? ' · ' : ''}
          {p.ravi_bala ? `Ravi H${p.ravi_bala.house} (${p.ravi_bala.quality})` : ''}
        </div>
      )}
    </div>
  );
}

interface DikshaTabProps {
  defaultPlace: string;
  defaultLat: number;
  defaultLon: number;
  defaultTz: string;
  initialSub?: DikshaSubKey;
  navNonce?: number;
}

export function DikshaTab({
  defaultPlace,
  defaultLat,
  defaultLon,
  defaultTz,
  initialSub = 'VRATA_PLANNER',
  navNonce = 0,
}: DikshaTabProps) {
  const todayIso = (() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: defaultTz }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  })();
  const initYear = new Date().getFullYear() + (new Date().getMonth() === 11 && new Date().getDate() >= 25 ? 1 : 0);

  const [mainTab, setMainTab] = useState<'VRATA' | 'MANTRA'>(
    initialSub === 'MANTRA_CALC' || initialSub === 'ANNUAL_TITHIS' ? 'MANTRA' : 'VRATA',
  );
  const [mantraSub, setMantraSub] = useState<'CALC' | 'TITHIS'>(
    initialSub === 'ANNUAL_TITHIS' ? 'TITHIS' : 'CALC',
  );
  const [highlightId, setHighlightId] = useState<string | null>(
    DIKSHA_IDS.has(initialSub) ? initialSub : null,
  );
  const [searchQ, setSearchQ] = useState('');

  const [placeName, setPlaceName] = useState(defaultPlace);
  const [lat, setLat] = useState(defaultLat);
  const [lon, setLon] = useState(defaultLon);
  const [tz, setTz] = useState(defaultTz);
  const [year, setYear] = useState(initYear);
  const [method, setMethod] = useState<'SURYA_SIDDHANTA' | 'DRIK_GANITA'>('SURYA_SIDDHANTA');

  // Mantra Diksha Calculator state
  const [lineage, setLineage] = useState('GENERAL_VEDIC');
  const [startDate, setStartDate] = useState(todayIso);
  const [scanDays, setScanDays] = useState(45);
  const [scanMode, setScanMode] = useState<'RANGE' | 'SPECIFIC'>('RANGE');
  const [specificInput, setSpecificInput] = useState(todayIso);
  const [specificDates, setSpecificDates] = useState<string[]>([]);
  const [p1Nak, setP1Nak] = useState<number | null>(null);
  const [p1Rashi, setP1Rashi] = useState<number | null>(null);
  const [checkCoInit, setCheckCoInit] = useState(false);
  const [p2Nak, setP2Nak] = useState<number | null>(null);
  const [p2Rashi, setP2Rashi] = useState<number | null>(null);

  // Reverse calculator state
  const [revTarget, setRevTarget] = useState(`${initYear}-03-06`);
  const [revDuration, setRevDuration] = useState(41);
  const [revResult, setRevResult] = useState<ReverseDikshaResult | null>(null);

  // Data state
  const [annual, setAnnual] = useState<AnnualDikshaResult | null>(null);
  const [muhurat, setMuhurat] = useState<DikshaMuhuratResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialSub === 'MANTRA_CALC') {
      setMainTab('MANTRA');
      setMantraSub('CALC');
      setHighlightId(null);
    } else if (initialSub === 'ANNUAL_TITHIS') {
      setMainTab('MANTRA');
      setMantraSub('TITHIS');
      setHighlightId(null);
    } else if (initialSub === 'REVERSE_CALC') {
      setMainTab('VRATA');
      setHighlightId(null);
      window.setTimeout(() => {
        document.getElementById('reverse-diksha-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    } else if (DIKSHA_IDS.has(initialSub)) {
      setMainTab('VRATA');
      setHighlightId(initialSub);
      window.setTimeout(() => {
        document.getElementById(`diksha-card-${initialSub}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 180);
    } else {
      setMainTab('VRATA');
      setHighlightId(null);
    }
  }, [initialSub, navNonce]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchAnnualDiksha({ year, latitude: lat, longitude: lon, iana_timezone: tz, method })
      .then((res) => { if (!cancelled) setAnnual(res); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to load Diksha calendar.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [year, lat, lon, tz, method]);

  useEffect(() => {
    if (mainTab !== 'MANTRA' || mantraSub !== 'CALC') return;
    if (scanMode === 'SPECIFIC' && specificDates.length === 0) {
      setMuhurat(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchDikshaMuhurat({
      lineage,
      start_date: startDate,
      days: scanDays,
      latitude: lat,
      longitude: lon,
      iana_timezone: tz,
      method,
      specific_dates: scanMode === 'SPECIFIC' ? specificDates : undefined,
      person1_nakshatra: p1Nak,
      person1_rashi: p1Rashi,
      person2_nakshatra: checkCoInit ? p2Nak : null,
      person2_rashi: checkCoInit ? p2Rashi : null,
    })
      .then((res) => { if (!cancelled) setMuhurat(res); })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to calculate Diksha muhurat.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [
    mainTab, mantraSub, lineage, startDate, scanDays, lat, lon, tz, method,
    scanMode, specificDates, p1Nak, p1Rashi, checkCoInit, p2Nak, p2Rashi,
  ]);

  useEffect(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(revTarget)) return;
    let cancelled = false;
    fetchReverseDiksha({
      target_date: revTarget,
      duration_days: revDuration,
      latitude: lat,
      longitude: lon,
      iana_timezone: tz,
      method,
    })
      .then((res) => { if (!cancelled) setRevResult(res); })
      .catch(() => { if (!cancelled) setRevResult(null); });
    return () => { cancelled = true; };
  }, [revTarget, revDuration, lat, lon, tz, method]);

  const handlePlaceSelect = (p: PlaceItem) => {
    setPlaceName([p.name, p.admin1, p.country].filter(Boolean).join(', '));
    setLat(p.lat);
    setLon(p.lon);
    setTz(p.tz);
  };

  const filteredVratas = useMemo(() => {
    const list = annual?.vrata_dikshas ?? [];
    const q = searchQ.trim().toLowerCase();
    if (!q) return list;
    return list.filter((it) =>
      it.name.toLowerCase().includes(q)
      || it.tradition.toLowerCase().includes(q)
      || it.summary.toLowerCase().includes(q),
    );
  }, [annual, searchQ]);

  const addSpecificDate = (d: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
    setSpecificDates((prev) => (prev.includes(d) || prev.length >= 20 ? prev : [...prev, d].sort()));
  };

  const displayRows = muhurat
    ? (muhurat.mode === 'SPECIFIC_DATES' ? muhurat.all_dates : (muhurat.top_dates.length > 0 ? muhurat.top_dates : muhurat.all_dates.slice(0, 15)))
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, marginTop: 8 }}>
      <section className="sp-card">
        <div className="sp-page-head">
          <div>
            <div className="sp-eyebrow">Home / Diksha Hub</div>
            <h1 className="sp-page-title">
              <Flower2 size={24} color="#a3171d" style={{ verticalAlign: '-4px', marginRight: 8 }} />
              Diksha Planner &amp; Muhurat
            </h1>
            <p className="sp-page-sub">
              Plan lifelong Mantra / Guru Diksha muhurtas, annual sacred Diksha tithis &amp; 13 traditional Vrata / Mala Diksha cycles.
            </p>
          </div>
          <div className="pc-lang-pill" style={{ background: 'var(--sand-soft)' }}>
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

        {/* Large Segmented Main Tabs (matching mockup) */}
        <div className="sp-seg-tabs" role="tablist" aria-label="Diksha sections">
          <button
            type="button"
            role="tab"
            aria-selected={mainTab === 'MANTRA'}
            className={`sp-seg-btn ${mainTab === 'MANTRA' ? 'active' : ''}`}
            onClick={() => setMainTab('MANTRA')}
          >
            <Sparkles size={16} />
            Mantra / Guru Diksha
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mainTab === 'VRATA'}
            className={`sp-seg-btn ${mainTab === 'VRATA' ? 'active' : ''}`}
            onClick={() => setMainTab('VRATA')}
          >
            <Flame size={16} />
            Vrata / Mala Diksha Planner
          </button>
        </div>

        {/* Shared City / Year / Search Control Strip */}
        <div className="sp-control-strip">
          <div className="field" style={{ flex: '1 1 240px', minWidth: 0 }}>
            <label htmlFor="diksha-place"><MapPin size={12} style={{ verticalAlign: 'middle' }} /> City</label>
            <PlaceAutocomplete
              id="diksha-place"
              value={placeName}
              onTextChange={setPlaceName}
              onSelect={handlePlaceSelect}
            />
          </div>
          <div className="field" style={{ width: 110 }}>
            <label htmlFor="diksha-year"><Calendar size={12} style={{ verticalAlign: 'middle' }} /> Year</label>
            <input
              id="diksha-year"
              type="number"
              min={1950}
              max={2099}
              value={year}
              onChange={(e) => {
                const y = Number(e.target.value);
                if (y >= 1950 && y <= 2099) setYear(y);
              }}
            />
          </div>
          {mainTab === 'VRATA' && (
            <div className="field" style={{ flex: '1 1 220px', minWidth: 0 }}>
              <label htmlFor="diksha-search"><Search size={12} style={{ verticalAlign: 'middle' }} /> Filter Diksha or Deity</label>
              <input
                id="diksha-search"
                type="text"
                placeholder="Search Ayyappa, Bhavani, Shiva, Sai..."
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
              />
            </div>
          )}
        </div>

        {error && <div className="notice notice-error" style={{ marginTop: 12 }}>{error}</div>}
      </section>

      {/* TAB 1: VRATA / MALA DIKSHA PLANNER (13 TRADITIONS) */}
      {mainTab === 'VRATA' && (
        <>
          <div className="sp-diksha-grid">
            {filteredVratas.map((it) => {
              const isHighlighted = highlightId === it.id;
              return (
                <article
                  key={it.id}
                  id={`diksha-card-${it.id}`}
                  className={`sp-diksha-card ${isHighlighted ? 'highlighted' : ''}`}
                >
                  <div className="sp-diksha-card-head">
                    <div className="sp-icon-tile">
                      <Flame size={17} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <h3 className="sp-diksha-title">{it.name}</h3>
                      <div className="sp-diksha-tradition">{it.tradition}</div>
                    </div>
                    <span className="sp-duration-pill">{it.durations.split('·')[0].trim()}</span>
                  </div>

                  <div className="sp-diksha-dates mono">
                    {fmtShort(it.start_date)} → {fmtShort(it.end_date)}
                  </div>
                  <div className="sp-diksha-anchor">{it.anchor_label}</div>
                  {it.secondary_window && (
                    <div className="sp-diksha-alt">{it.secondary_window}</div>
                  )}

                  <p className="sp-diksha-desc">{it.summary}</p>
                  <div className="sp-diksha-attire"><strong>Observance:</strong> {it.attire}</div>

                  <div className="sp-diksha-foot">
                    <span className="badge badge-neutral" style={{ fontSize: '0.66rem' }}>
                      {annual?.method_label.split(' (')[0] || 'Computed'}
                    </span>
                    <button
                      type="button"
                      className="sp-link-btn"
                      onClick={() => {
                        setRevTarget(it.end_date);
                        setRevDuration(it.id === 'MURUGAN' ? 48 : it.id === 'NAVRATRI' ? 9 : it.id === 'GANESH' ? 11 : it.id === 'RAGHAVENDRA' ? 7 : 41);
                        document.getElementById('reverse-diksha-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }}
                    >
                      Calculate start date →
                    </button>
                  </div>
                  <div className="sp-confirm-note">{it.confirm_note}</div>
                </article>
              );
            })}
          </div>

          {filteredVratas.length === 0 && !loading && (
            <div className="sp-card" style={{ textAlign: 'center', color: 'var(--muted)' }}>
              No Diksha traditions matched "{searchQ}". Try searching Ayyappa, Bhavani, Hanuman, Shiva, Murugan, Datta, or Sai.
            </div>
          )}

          {/* Custom Reverse Diksha Calculator */}
          <section id="reverse-diksha-card" className="sp-card sp-reverse-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
              <div className="sp-icon-tile"><Compass size={17} /></div>
              <div>
                <h2 style={{ fontSize: '1.08rem', margin: 0 }}>Custom Reverse Diksha Calculator</h2>
                <p style={{ fontSize: '0.82rem', color: 'var(--muted)', margin: 0 }}>
                  Pick your target Darshan or Viramana date to compute the exact Mala Dharana start date and Panchang.
                </p>
              </div>
            </div>

            <div className="sp-reverse-row">
              <div className="field" style={{ width: 175 }}>
                <label htmlFor="rev-target">Target Darshan / End Date</label>
                <input id="rev-target" type="date" value={revTarget} onChange={(e) => setRevTarget(e.target.value)} />
              </div>
              <div className="field" style={{ width: 155 }}>
                <label htmlFor="rev-dur">Vow Duration</label>
                <select id="rev-dur" value={revDuration} onChange={(e) => setRevDuration(Number(e.target.value))}>
                  <option value={6}>6 days (Sashti)</option>
                  <option value={7}>7 days (Sapta)</option>
                  <option value={9}>9 days (Navratri)</option>
                  <option value={11}>11 days (Ekadasha)</option>
                  <option value={21}>21 days (Ardha-Mandala)</option>
                  <option value={41}>41 days (Mandalam)</option>
                  <option value={48}>48 days (Tamil Mandalam)</option>
                </select>
              </div>

              {revResult && (
                <div className="sp-reverse-result">
                  <div>
                    <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em', color: 'var(--muted)', fontWeight: 700 }}>
                      Start Mala Dharana (Day 1 of {revResult.duration_days})
                    </div>
                    <div className="mono" style={{ fontSize: '1.15rem', fontWeight: 900, color: 'var(--ink)' }}>
                      {fmtShort(revResult.start_date_inclusive)} ({revResult.start_weekday})
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                      {revResult.tithi} ({revResult.paksha}) · <strong>{revResult.nakshatra}</strong> ({revResult.moon_rashi}) · {revResult.ayana}
                    </div>
                    <div className="mono" style={{ fontSize: '0.74rem', marginTop: 3 }}>
                      <span style={{ color: 'var(--tulsi)', fontWeight: 700 }}>Abhijit: {revResult.abhijit}</span>
                      {' · '}
                      <span style={{ color: 'var(--kumkum)', fontWeight: 700 }}>Avoid Rahu: {revResult.rahu}</span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                    {revResult.special_yogas.map((y) => (
                      <span key={y} className="badge badge-support">{y}</span>
                    ))}
                    {revResult.cautions.length > 0
                      ? revResult.cautions.map((c) => <span key={c} className="badge badge-watch">{c}</span>)
                      : <span className="badge badge-support">No Major Dosha at Sunrise</span>}
                    <span style={{ fontSize: '0.68rem', color: 'var(--muted)' }}>
                      Exclusive (-{revResult.duration_days}d): {revResult.start_date_exclusive}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </section>
        </>
      )}

      {/* TAB 2: MANTRA / GURU DIKSHA */}
      {mainTab === 'MANTRA' && (
        <>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`pc-pill ${mantraSub === 'CALC' ? 'active' : ''}`}
              onClick={() => setMantraSub('CALC')}
            >
              <Sun size={14} /> Diksha Muhurat Calculator
            </button>
            <button
              type="button"
              className={`pc-pill ${mantraSub === 'TITHIS' ? 'active' : ''}`}
              onClick={() => setMantraSub('TITHIS')}
            >
              <Calendar size={14} /> Annual Diksha Tithis &amp; Parvas ({year})
            </button>
          </div>

          {mantraSub === 'CALC' && (
            <>
              <section className="sp-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                  <div className="field" style={{ flex: '1 1 220px' }}>
                    <label htmlFor="diksha-lineage">Sampradaya / Lineage</label>
                    <select id="diksha-lineage" value={lineage} onChange={(e) => setLineage(e.target.value)}>
                      <option value="GENERAL_VEDIC">General / Vedic (Smarta)</option>
                      <option value="VAISHNAVA">Vaishnava / Narayana</option>
                      <option value="SHAIVA">Shaiva / Shiva Lineage</option>
                      <option value="SHAKTA_TANTRIC">Shakta / Tantric (incl. exceptions)</option>
                    </select>
                  </div>
                  <div className="field" style={{ width: 170 }}>
                    <label>Check Mode</label>
                    <div className="pc-lang-pill" style={{ background: 'var(--sand-soft)', width: '100%', justifyContent: 'space-between' }}>
                      <button type="button" className={`pc-lang-btn ${scanMode === 'RANGE' ? 'active' : ''}`} onClick={() => setScanMode('RANGE')}>Range</button>
                      <button type="button" className={`pc-lang-btn ${scanMode === 'SPECIFIC' ? 'active' : ''}`} onClick={() => setScanMode('SPECIFIC')}>Specific</button>
                    </div>
                  </div>
                  {scanMode === 'RANGE' && (
                    <>
                      <div className="field" style={{ width: 165 }}>
                        <label htmlFor="diksha-start">Start Date</label>
                        <input id="diksha-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
                      </div>
                      <div className="field" style={{ width: 120 }}>
                        <label htmlFor="diksha-days">Window</label>
                        <select id="diksha-days" value={scanDays} onChange={(e) => setScanDays(Number(e.target.value))}>
                          <option value={30}>30 days</option>
                          <option value={45}>45 days</option>
                          <option value={60}>60 days</option>
                          <option value={90}>90 days</option>
                        </select>
                      </div>
                    </>
                  )}
                </div>

                {scanMode === 'SPECIFIC' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                      <div className="field" style={{ width: 175 }}>
                        <label htmlFor="diksha-spec-in">Candidate Date</label>
                        <input id="diksha-spec-in" type="date" value={specificInput} onChange={(e) => setSpecificInput(e.target.value)} />
                      </div>
                      <button type="button" className="btn btn-primary btn-sm" style={{ height: 38 }} onClick={() => addSpecificDate(specificInput)}>
                        <Plus size={14} /> Add Date
                      </button>
                      {specificDates.length > 0 && (
                        <button type="button" className="btn btn-sm" style={{ height: 38 }} onClick={() => setSpecificDates([])}>Clear</button>
                      )}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {specificDates.map((d) => (
                        <span key={d} className="badge badge-accent mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          {d}
                          <button type="button" aria-label={`Remove ${d}`} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit' }} onClick={() => setSpecificDates((prev) => prev.filter((x) => x !== d))}>
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ borderTop: '1px solid var(--hair)', paddingTop: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>Shishya (Initiate) Tarabala, Chandrabala, Guru &amp; Ravi Bala <span style={{ fontWeight: 400, color: 'var(--muted)' }}>(Optional)</span></span>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.79rem', fontWeight: 600, cursor: 'pointer' }}>
                      <input type="checkbox" checked={checkCoInit} onChange={(e) => setCheckCoInit(e.target.checked)} />
                      <Users size={14} /> Couple / Co-Initiate taking Diksha together
                    </label>
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <div className="field" style={{ flex: '1 1 175px' }}>
                      <label htmlFor="d-p1-nak">Shishya Birth Nakshatra</label>
                      <select id="d-p1-nak" value={p1Nak ?? ''} onChange={(e) => setP1Nak(e.target.value === '' ? null : Number(e.target.value))}>
                        <option value="">Any (General)</option>
                        {NAKSHATRA_LIST.map((n, i) => <option key={n} value={i}>{i + 1}. {n}</option>)}
                      </select>
                    </div>
                    <div className="field" style={{ flex: '1 1 175px' }}>
                      <label htmlFor="d-p1-rashi">Shishya Moon Sign (Rashi)</label>
                      <select id="d-p1-rashi" value={p1Rashi ?? ''} onChange={(e) => setP1Rashi(e.target.value === '' ? null : Number(e.target.value))}>
                        <option value="">Optional (for Chandrabala)</option>
                        {RASHI_LIST.map((r, i) => <option key={r} value={i}>{i + 1}. {r}</option>)}
                      </select>
                    </div>
                    {checkCoInit && (
                      <>
                        <div className="field" style={{ flex: '1 1 175px' }}>
                          <label htmlFor="d-p2-nak">Co-Initiate Nakshatra</label>
                          <select id="d-p2-nak" value={p2Nak ?? ''} onChange={(e) => setP2Nak(e.target.value === '' ? null : Number(e.target.value))}>
                            <option value="">Optional</option>
                            {NAKSHATRA_LIST.map((n, i) => <option key={n} value={i}>{i + 1}. {n}</option>)}
                          </select>
                        </div>
                        <div className="field" style={{ flex: '1 1 175px' }}>
                          <label htmlFor="d-p2-rashi">Co-Initiate Moon Sign</label>
                          <select id="d-p2-rashi" value={p2Rashi ?? ''} onChange={(e) => setP2Rashi(e.target.value === '' ? null : Number(e.target.value))}>
                            <option value="">Optional</option>
                            {RASHI_LIST.map((r, i) => <option key={r} value={i}>{i + 1}. {r}</option>)}
                          </select>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </section>

              {loading && <div className="sp-card" style={{ textAlign: 'center', color: 'var(--muted)' }}>Calculating Diksha Muhurat dates…</div>}

              {!loading && muhurat && (
                <section className="sp-card">
                  <div className="pc-leaf-head">
                    <div>
                      <h2 style={{ margin: 0 }}>{muhurat.lineage_label} — Diksha Dates</h2>
                      <div className="pc-leaf-sub">{muhurat.days_scanned} days checked · {muhurat.recommended_count} auspicious/suitable</div>
                    </div>
                    <span className="badge badge-accent">{muhurat.method_label}</span>
                  </div>
                  <p style={{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: 12 }}>{muhurat.note}</p>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Score &amp; Verdict</th>
                          <th>Tithi / Nakshatra</th>
                          <th>Season / Solar</th>
                          {muhurat.personal_active && <th>Shishya Bala</th>}
                          <th>Abhijit / Rahu</th>
                          <th>Yogas &amp; Notes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {displayRows.map((r) => (
                          <tr key={r.date}>
                            <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                              <strong>{r.date}</strong>
                              <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>{r.weekday}</div>
                            </td>
                            <td>
                              <span className={`badge ${r.verdict === 'HIGHLY_AUSPICIOUS' ? 'badge-support' : r.verdict === 'SUITABLE' ? 'badge-watch' : r.verdict === 'AVOID' ? 'badge-friction' : 'badge-neutral'}`}>{r.score}/100</span>
                              <div style={{ fontSize: '0.67rem', marginTop: 2, fontWeight: 600 }}>{r.verdict.replaceAll('_', ' ')}</div>
                            </td>
                            <td style={{ fontSize: '0.8rem' }}>
                              <div>{r.tithi} ({r.paksha})</div>
                              <div><strong>{r.nakshatra}</strong>{r.moon_rashi ? ` · ${r.moon_rashi}` : ''}</div>
                            </td>
                            <td style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>
                              <div><strong>{r.ayana}</strong> · Sun {r.sun_rashi}</div>
                              <div style={{ display: 'flex', gap: 3, marginTop: 2 }}>
                                {r.kharmas && <span className="badge badge-friction" style={{ fontSize: '0.6rem', padding: '1px 4px' }}>Kharmas</span>}
                                {r.guru_asta && <span className="badge badge-friction" style={{ fontSize: '0.6rem', padding: '1px 4px' }}>Guru Asta</span>}
                                {r.shukra_asta && <span className="badge badge-friction" style={{ fontSize: '0.6rem', padding: '1px 4px' }}>Shukra Asta</span>}
                                {!r.kharmas && !r.guru_asta && !r.shukra_asta && <span className="badge badge-support" style={{ fontSize: '0.6rem', padding: '1px 4px' }}>Clear</span>}
                              </div>
                            </td>
                            {muhurat.personal_active && (
                              <td>
                                {renderBala(r.person1)}
                                {renderBala(r.person2)}
                              </td>
                            )}
                            <td className="mono" style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>
                              <div style={{ color: 'var(--tulsi)', fontWeight: 600 }}>Abhijit: {r.abhijit}</div>
                              <div style={{ color: 'var(--kumkum)' }}>Rahu: {r.rahu}</div>
                            </td>
                            <td style={{ fontSize: '0.73rem' }}>
                              {r.special_yogas.map((y) => <span key={y} className="badge badge-support" style={{ marginRight: 4, marginBottom: 3, fontSize: '0.62rem' }}>{y}</span>)}
                              {r.flags.map((f) => <span key={f} className={`badge ${f.includes('avoid') || f.includes('Avoid') || f.includes('Amavasya') || f.includes('Asta') || f.includes('Kharmas') ? 'badge-friction' : 'badge-neutral'}`} style={{ marginRight: 4, marginBottom: 3, fontSize: '0.62rem' }}>{f}</span>)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}

          {mantraSub === 'TITHIS' && annual && (
            <section className="sp-card">
              <div className="pc-leaf-head">
                <div>
                  <h2 style={{ margin: 0 }}>Annual Sacred Diksha Parvas &amp; Premier Yogas ({annual.year})</h2>
                  <div className="pc-leaf-sub">{placeName.split(',')[0]} · {annual.method_label}</div>
                </div>
                <span className="badge badge-accent">{annual.special_parvas.length} Key Dates</span>
              </div>

              <div className="sp-diksha-grid" style={{ marginTop: 12 }}>
                {annual.special_parvas.map((p, idx) => (
                  <article key={`${p.date}-${p.title}-${idx}`} className="sp-diksha-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span className="mono" style={{ fontWeight: 800, color: 'var(--kumkum)', fontSize: '0.84rem' }}>{fmtShort(p.date)}</span>
                      <span className="sp-duration-pill">{p.lineage}</span>
                    </div>
                    <h3 className="sp-diksha-title" style={{ marginTop: 4 }}>{p.title}</h3>
                    <p className="sp-diksha-desc" style={{ marginTop: 4 }}>{p.note}</p>
                  </article>
                ))}
              </div>

              <div className="panel-subtle" style={{ marginTop: 14, fontSize: '0.8rem', color: 'var(--ink-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div><strong>Grahan (Eclipse) Note:</strong> {annual.grahan_note}</div>
                <div><strong>Mantra-Akshara Chakra Note:</strong> {annual.mantra_chakra_note}</div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
