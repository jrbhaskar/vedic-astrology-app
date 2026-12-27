import { useEffect, useState } from 'react';
import { Calendar, MapPin } from 'lucide-react';
import { fetchAnnualVrats, type AnnualVratsResult } from '../api';
import { fetchAnnualFestivals } from '../api';
import type { AnnualFestivalsData, PlaceItem } from '../types';
import {
  DASHAVATARA,
  GURUS_AND_SAINTS,
  HINDU_DEITIES,
  NAVDURGA,
  PILGRIM_PLACES,
  PUJA_VIDHIS,
  REGIONAL_DEITIES,
  VRAT_KATHAS,
  type HeritageEntry,
} from '../data/heritageData';
import { PlaceAutocomplete } from './PlaceAutocomplete';

export type VratOrHeritageKey =
  | 'SANKASHTI'
  | 'EKADASHI'
  | 'ISKCON_EKADASHI'
  | 'DWADASHI'
  | 'PURNIMA'
  | 'AMAVASYA'
  | 'GANESHA_CHATURTHI'
  | 'CHANDRA_DARSHAN'
  | 'PRADOSHAM'
  | 'SANKRANTI'
  | 'SATYANARAYANA'
  | 'MASIK_SHIVARATRI'
  | 'DURGASHTAMI'
  | 'KALASHTAMI'
  | 'SKANDA_SASHTI'
  | 'KARTHIGAI'
  | 'SHRADDHA'
  | 'JANMASHTAMI'
  | 'VRAT_KATHA'
  | 'TOP_10'
  | 'DASHAVATARA'
  | 'NAVDURGA'
  | 'PUJA_VIDHI'
  | 'HINDU_DEITIES'
  | 'REGIONAL_DEITIES'
  | 'GURUS_SAINTS'
  | 'PILGRIM_PLACES';

const VRAT_KEYS = new Set<string>([
  'SANKASHTI', 'EKADASHI', 'ISKCON_EKADASHI', 'DWADASHI', 'PURNIMA', 'AMAVASYA',
  'GANESHA_CHATURTHI', 'CHANDRA_DARSHAN', 'PRADOSHAM', 'SANKRANTI', 'SATYANARAYANA',
  'MASIK_SHIVARATRI', 'DURGASHTAMI', 'KALASHTAMI', 'SKANDA_SASHTI', 'KARTHIGAI',
  'SHRADDHA', 'JANMASHTAMI',
]);

const HERITAGE_MAP: Record<string, { title: string; subtitle: string; items: HeritageEntry[] }> = {
  VRAT_KATHA: { title: 'Vrat Katha Summaries', subtitle: 'Concise original summaries of major Hindu fasting observances and traditions.', items: VRAT_KATHAS },
  DASHAVATARA: { title: 'Dashavatara (10 Incarnations of Vishnu)', subtitle: 'Overview of the ten classical avatars across the four Yugas.', items: DASHAVATARA },
  NAVDURGA: { title: 'Navdurga (9 Forms of Maa Durga)', subtitle: 'Day-by-day reference for Chaitra and Sharad Navratri.', items: NAVDURGA },
  PUJA_VIDHI: { title: 'Puja Vidhi Guides', subtitle: 'Simple, traditional home worship frameworks for major observances.', items: PUJA_VIDHIS },
  HINDU_DEITIES: { title: 'Hindu Deities', subtitle: 'Foundational deities worshipped across Panchang and festival traditions.', items: HINDU_DEITIES },
  REGIONAL_DEITIES: { title: 'Regional Deities of India', subtitle: 'Major presiding deities celebrated across North, South, East, and West India.', items: REGIONAL_DEITIES },
  GURUS_SAINTS: { title: 'Gurus & Saints', subtitle: 'Spiritual teachers and Bhakti luminaries who shaped Indian cultural heritage.', items: GURUS_AND_SAINTS },
  PILGRIM_PLACES: { title: 'Hindu Pilgrim Places', subtitle: 'Major sacred geography including Char Dham, 12 Jyotirlingas, Sapta Puri & J&K shrines.', items: PILGRIM_PLACES },
};

const QUICK_TABS: { key: VratOrHeritageKey; label: string }[] = [
  { key: 'EKADASHI', label: 'Ekadashi' },
  { key: 'ISKCON_EKADASHI', label: 'ISKCON Ekadashi' },
  { key: 'SANKASHTI', label: 'Sankashti' },
  { key: 'PRADOSHAM', label: 'Pradosham' },
  { key: 'PURNIMA', label: 'Purnima' },
  { key: 'AMAVASYA', label: 'Amavasya' },
  { key: 'DWADASHI', label: 'Dwadashi' },
  { key: 'GANESHA_CHATURTHI', label: 'Ganesha Chaturthi' },
  { key: 'CHANDRA_DARSHAN', label: 'Chandra Darshan' },
  { key: 'SANKRANTI', label: 'Sankranti' },
  { key: 'SATYANARAYANA', label: 'Satyanarayana' },
  { key: 'MASIK_SHIVARATRI', label: 'Masik Shivaratri' },
  { key: 'DURGASHTAMI', label: 'Durgashtami' },
  { key: 'KALASHTAMI', label: 'Kalashtami' },
  { key: 'SKANDA_SASHTI', label: 'Skanda Sashti' },
  { key: 'KARTHIGAI', label: 'Karthigai' },
  { key: 'SHRADDHA', label: 'Shraddha' },
  { key: 'JANMASHTAMI', label: 'Janmashtami' },
  { key: 'TOP_10', label: 'Top 10 Festivals' },
  { key: 'VRAT_KATHA', label: 'Vrat Katha' },
  { key: 'DASHAVATARA', label: 'Dashavatara' },
  { key: 'NAVDURGA', label: 'Navdurga' },
  { key: 'PUJA_VIDHI', label: 'Puja Vidhi' },
  { key: 'HINDU_DEITIES', label: 'Hindu Deities' },
  { key: 'REGIONAL_DEITIES', label: 'Regional Deities' },
  { key: 'GURUS_SAINTS', label: 'Gurus & Saints' },
  { key: 'PILGRIM_PLACES', label: 'Pilgrim Places' },
];

const TOP10_MATCHERS = [
  'makara sankranti',
  'maha shivaratri',
  'holika dahan',
  'ugadi',
  'rama navami',
  'raksha bandhan',
  'janmashtami',
  'ganesh chaturthi',
  'vijayadashami',
  'diwali (lakshmi puja)',
];

interface Props {
  defaultPlace: string;
  defaultLat: number;
  defaultLon: number;
  defaultTz: string;
  initialSub?: VratOrHeritageKey;
  navNonce?: number;
}

export function VratAndHeritageTab({
  defaultPlace,
  defaultLat,
  defaultLon,
  defaultTz,
  initialSub = 'EKADASHI',
  navNonce = 0,
}: Props) {
  const initYear = new Date().getFullYear() + (new Date().getMonth() === 11 && new Date().getDate() >= 25 ? 1 : 0);
  const [sub, setSub] = useState<VratOrHeritageKey>(initialSub);
  const [year, setYear] = useState(initYear);
  const [method, setMethod] = useState<'SURYA_SIDDHANTA' | 'DRIK_GANITA'>('SURYA_SIDDHANTA');
  const [placeName, setPlaceName] = useState(defaultPlace);
  const [lat, setLat] = useState(defaultLat);
  const [lon, setLon] = useState(defaultLon);
  const [tz, setTz] = useState(defaultTz);

  const [vrats, setVrats] = useState<AnnualVratsResult | null>(null);
  const [topFest, setTopFest] = useState<AnnualFestivalsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSub(initialSub);
  }, [initialSub, navNonce]);

  const isVratDate = VRAT_KEYS.has(sub);
  const isTop10 = sub === 'TOP_10';
  const heritage = HERITAGE_MAP[sub];

  useEffect(() => {
    if (!isVratDate && !isTop10) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    if (isTop10) {
      fetchAnnualFestivals({ year, latitude: lat, longitude: lon, iana_timezone: tz, method, tradition: 'ALL' })
        .then((res) => { if (!cancelled) setTopFest(res); })
        .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to load Top 10 festivals.'); })
        .finally(() => { if (!cancelled) setLoading(false); });
    } else {
      fetchAnnualVrats({ year, latitude: lat, longitude: lon, iana_timezone: tz, method })
        .then((res) => { if (!cancelled) setVrats(res); })
        .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to load Vrat dates.'); })
        .finally(() => { if (!cancelled) setLoading(false); });
    }
    return () => {
      cancelled = true;
    };
  }, [isVratDate, isTop10, year, lat, lon, tz, method]);

  const handlePlaceSelect = (p: PlaceItem) => {
    setPlaceName([p.name, p.admin1, p.country].filter(Boolean).join(', '));
    setLat(p.lat);
    setLon(p.lon);
    setTz(p.tz);
  };

  const top10List = topFest
    ? TOP10_MATCHERS.map((kw) =>
        topFest.major_festivals.find((f) => f.title.toLowerCase().includes(kw)) ??
        topFest.sankranti.find((f) => f.title.toLowerCase().includes(kw)),
      ).filter((x): x is AnnualFestivalsData['major_festivals'][number] => Boolean(x))
    : [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
      <section className="pc-leaf">
        <div className="pc-leaf-head">
          <div>
            <h2>Vrat &amp; Upavas Calendars · Festivals &amp; Heritage</h2>
            <div className="pc-leaf-sub">
              All 18 astronomical fasting calendars, Top 10 Festivals, Vrat Katha, Dashavatara, Navdurga, Puja Vidhi, Deities, Saints &amp; Pilgrim Places
            </div>
          </div>
          {(isVratDate || isTop10) && (
            <div className="pc-lang-pill" style={{ background: 'var(--bg-subtle)' }}>
              <button type="button" className={`pc-lang-btn ${method === 'SURYA_SIDDHANTA' ? 'active' : ''}`} onClick={() => setMethod('SURYA_SIDDHANTA')}>
                Surya Siddhanta
              </button>
              <button type="button" className={`pc-lang-btn ${method === 'DRIK_GANITA' ? 'active' : ''}`} onClick={() => setMethod('DRIK_GANITA')}>
                Drik Ganita
              </button>
            </div>
          )}
        </div>

        {(isVratDate || isTop10) && (
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end', marginBottom: 12 }}>
            <div className="field" style={{ flex: '1 1 240px' }}>
              <label htmlFor="vrat-place"><MapPin size={12} style={{ verticalAlign: 'middle' }} /> City</label>
              <PlaceAutocomplete id="vrat-place" value={placeName} onTextChange={setPlaceName} onSelect={handlePlaceSelect} />
            </div>
            <div className="field" style={{ width: 110 }}>
              <label htmlFor="vrat-year"><Calendar size={12} style={{ verticalAlign: 'middle' }} /> Year</label>
              <input
                id="vrat-year"
                type="number"
                min={1950}
                max={2090}
                value={year}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (v >= 1950 && v <= 2090) setYear(v);
                }}
              />
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {QUICK_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`pc-pill ${sub === t.key ? 'active' : ''}`}
              style={{ height: 30, padding: '0 11px', fontSize: '0.75rem', border: '1px solid var(--hair)' }}
              onClick={() => setSub(t.key)}
            >
              {t.label}
              {vrats && vrats.counts[t.key] !== undefined ? ` (${vrats.counts[t.key]})` : ''}
            </button>
          ))}
        </div>

        {error && <div className="notice notice-error" style={{ marginTop: 12 }}>{error}</div>}
      </section>

      {loading && (
        <div className="pc-leaf" style={{ textAlign: 'center', color: 'var(--muted)' }}>
          Computing {year} calendar for {placeName.split(',')[0]}...
        </div>
      )}

      {/* Vrat Dates Table */}
      {!loading && isVratDate && vrats && (
        <div className="pc-leaf">
          <div className="pc-leaf-head">
            <h2>
              {vrats.categories.find((c) => c.id === sub)?.label} — {vrats.year}
            </h2>
            <span className="badge badge-accent">{vrats.counts[sub] ?? 0} dates · {vrats.method_label}</span>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr><th>Date</th><th>Day</th><th>Observance</th><th>Month (Purnimanta / Amanta)</th><th>Tithi &amp; Nakshatra</th><th>Sunrise / Time</th></tr>
              </thead>
              <tbody>
                {(vrats.items[sub] ?? []).map((ev, i) => (
                  <tr key={`${ev.date}-${ev.title}-${i}`}>
                    <td className="mono" style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{ev.date}</td>
                    <td>{ev.weekday}</td>
                    <td>
                      <strong style={{ color: 'var(--kumkum)' }}>{ev.title}</strong>
                      {ev.badge && <span className="badge badge-support" style={{ marginLeft: 6, fontSize: '0.62rem' }}>{ev.badge}</span>}
                      <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>{ev.detail}</div>
                    </td>
                    <td>{ev.purnimanta_month} / {ev.amanta_month}</td>
                    <td style={{ fontSize: '0.8rem' }}>{ev.tithi}{ev.nakshatra !== '—' ? ` · ${ev.nakshatra}` : ''}</td>
                    <td className="mono">{ev.sunrise}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Top 10 Festivals */}
      {!loading && isTop10 && topFest && (
        <div className="pc-leaf">
          <div className="pc-leaf-head">
            <h2>Top 10 Festivals — {topFest.year}</h2>
            <span className="badge badge-accent">{topFest.method_label}</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 12 }}>
            {top10List.map((f, idx) => (
              <div key={`${f.date}-${f.title}`} className="panel-subtle" style={{ borderLeft: '4px solid var(--kumkum)' }}>
                <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--muted)', textTransform: 'uppercase' }}>#{idx + 1} · {f.purnimanta_month}</div>
                <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--kumkum)', marginTop: 2 }}>{f.title}</div>
                <div className="mono" style={{ fontSize: '0.84rem', fontWeight: 700, marginTop: 3 }}>{f.date} ({f.weekday})</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: 2 }}>{f.detail}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Public Heritage & Reference Guide Cards */}
      {heritage && (
        <div className="pc-leaf">
          <div className="pc-leaf-head">
            <div>
              <h2>{heritage.title}</h2>
              <div className="pc-leaf-sub">{heritage.subtitle}</div>
            </div>
            <span className="badge badge-neutral">Reference Guide</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
            {heritage.items.map((item) => (
              <div key={item.title} className="panel-subtle" style={{ borderTop: '3px solid var(--kumkum)' }}>
                <strong style={{ fontSize: '0.94rem', color: 'var(--ink)' }}>{item.title}</strong>
                {(item.subtitle || item.region) && (
                  <div style={{ fontSize: '0.74rem', color: 'var(--kumkum)', fontWeight: 700, marginTop: 2 }}>
                    {item.subtitle || item.region}
                  </div>
                )}
                <p style={{ fontSize: '0.84rem', color: 'var(--muted)', marginTop: 6, lineHeight: 1.55 }}>{item.summary}</p>
                {item.highlights && (
                  <ul style={{ margin: '6px 0 0 18px', fontSize: '0.76rem', color: 'var(--ink)' }}>
                    {item.highlights.map((h) => <li key={h}>{h}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
