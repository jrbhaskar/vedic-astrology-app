import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Globe,
  MapPin,
  Moon,
  Scale,
  Sparkles,
  Sun,
} from 'lucide-react';
import { fetchAnnualFestivals, fetchFullPanchang, fetchMonthlyPanchang } from '../api';
import {
  type PanchangLang,
  trMonth,
  trNakshatra,
  trPaksha,
  trSign,
  trTithi,
  trTithiShort,
  trUi,
  trWeekday,
  trYoga,
} from '../panchangLabels';
import type {
  AnnualFestivalsData,
  FestivalEntry,
  FullPanchangData,
  MonthlyPanchangData,
  PanchangTag,
  PlaceItem,
} from '../types';
import { PlaceAutocomplete } from './PlaceAutocomplete';

export interface PanchangNavTarget {
  nonce: number;
  viewMode?: 'DAILY' | 'MONTHLY' | 'FESTIVALS';
  tradition?: string;
  festFilter?: 'ALL' | 'MAJOR' | 'EKADASHI' | 'PRADOSHAM' | 'CHATURTHI' | 'PURNIMA_AMAVASYA' | 'SANKRANTI';
  tableTab?: 'GOWRI' | 'CHOGHADIYA' | 'HORA' | 'LAGNA' | 'BALAM';
  method?: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
  lang?: PanchangLang;
  city?: { placeName: string; lat: number; lon: number; tz: string };
}

interface PanchangTabProps {
  defaultPlace?: string;
  defaultLat?: number;
  defaultLon?: number;
  defaultTz?: string;
  navTarget?: PanchangNavTarget | null;
}

type ViewMode = 'DAILY' | 'MONTHLY' | 'FESTIVALS';
type FestivalFilter = 'ALL' | 'MAJOR' | 'EKADASHI' | 'PRADOSHAM' | 'CHATURTHI' | 'PURNIMA_AMAVASYA' | 'SANKRANTI';

interface CityPreset {
  label: string;
  placeName: string;
  lat: number;
  lon: number;
  tz: string;
}

const CITY_PRESETS: CityPreset[] = [
  { label: 'Rajouri, J&K', placeName: 'Rajouri, Jammu & Kashmir, India', lat: 33.3778, lon: 74.3152, tz: 'Asia/Kolkata' },
  { label: 'Jammu', placeName: 'Jammu, Jammu & Kashmir, India', lat: 32.7266, lon: 74.8570, tz: 'Asia/Kolkata' },
  { label: 'Katra', placeName: 'Katra, Jammu & Kashmir, India', lat: 32.9915, lon: 74.9318, tz: 'Asia/Kolkata' },
  { label: 'New Delhi', placeName: 'New Delhi, Delhi, India', lat: 28.6139, lon: 77.2090, tz: 'Asia/Kolkata' },
  { label: 'Hyderabad', placeName: 'Hyderabad, Telangana, India', lat: 17.3850, lon: 78.4867, tz: 'Asia/Kolkata' },
  { label: 'Mumbai', placeName: 'Mumbai, Maharashtra, India', lat: 19.0760, lon: 72.8777, tz: 'Asia/Kolkata' },
  { label: 'Chennai', placeName: 'Chennai, Tamil Nadu, India', lat: 13.0827, lon: 80.2707, tz: 'Asia/Kolkata' },
];

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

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
  if (q.includes('best') || q.includes('highly') || (q.includes('auspicious') && !q.includes('inauspicious'))) return 'badge-support';
  if (q.includes('good') || q.includes('favorable')) return 'badge-support';
  if (q.includes('avoid') || q.includes('inauspicious')) return 'badge-friction';
  return 'badge-watch';
}

function tagBadgeStyle(category: PanchangTag['category']): React.CSSProperties {
  switch (category) {
    case 'MAJOR':
      return { background: '#fef3c7', color: '#92400e', border: '1px solid #f59e0b' };
    case 'EKADASHI':
      return { background: '#e0f2fe', color: '#075985', border: '1px solid #38bdf8' };
    case 'PRADOSHAM':
      return { background: '#ede9fe', color: '#5b21b6', border: '1px solid #a78bfa' };
    case 'CHATURTHI':
      return { background: '#fce7f3', color: '#9d174d', border: '1px solid #f472b6' };
    case 'PURNIMA_AMAVASYA':
      return { background: '#dcfce7', color: '#166534', border: '1px solid #4ade80' };
    case 'SANKRANTI':
      return { background: '#ffedd5', color: '#9a3412', border: '1px solid #fb923c' };
    default:
      return { background: 'var(--bg-subtle)', color: 'var(--ink-secondary)', border: '1px solid var(--border)' };
  }
}

export function PanchangTab({
  defaultPlace = 'Rajouri, Jammu & Kashmir, India',
  defaultLat = 33.3778,
  defaultLon = 74.3152,
  defaultTz = 'Asia/Kolkata',
  navTarget,
}: PanchangTabProps) {
  const todayIso = (() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: defaultTz }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  })();
  const initYear = Number(todayIso.slice(0, 4));
  const initMonth = Number(todayIso.slice(5, 7));

  const [viewMode, setViewMode] = useState<ViewMode>('DAILY');
  const [lang, setLang] = useState<PanchangLang>('EN');
  const [dateStr, setDateStr] = useState(todayIso);
  const [calYear, setCalYear] = useState(initYear);
  const [calMonth, setCalMonth] = useState(initMonth);
  const [festYear, setFestYear] = useState(initYear);
  const [festFilter, setFestFilter] = useState<FestivalFilter>('ALL');
  const [tradition, setTradition] = useState<string>('ALL');

  const [method, setMethod] = useState<'SURYA_SIDDHANTA' | 'DRIK_GANITA'>('SURYA_SIDDHANTA');
  const [placeName, setPlaceName] = useState(defaultPlace);
  const [lat, setLat] = useState(defaultLat);
  const [lon, setLon] = useState(defaultLon);
  const [tz, setTz] = useState(defaultTz);

  const [dailyData, setDailyData] = useState<FullPanchangData | null>(null);
  const [monthlyData, setMonthlyData] = useState<MonthlyPanchangData | null>(null);
  const [festData, setFestData] = useState<AnnualFestivalsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tableTab, setTableTab] = useState<'GOWRI' | 'CHOGHADIYA' | 'HORA' | 'LAGNA' | 'BALAM'>('GOWRI');

  const isJammuRegion = /rajouri|jammu|katra|poonch/i.test(placeName);

  const loadDaily = async (
    nextDate = dateStr,
    nextMethod = method,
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
      setDailyData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not compute Panchang.');
    } finally {
      setLoading(false);
    }
  };

  const loadMonthly = async (
    nextYear = calYear,
    nextMonth = calMonth,
    nextMethod = method,
    nextLat = lat,
    nextLon = lon,
    nextTz = tz,
    nextTradition = tradition,
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMonthlyPanchang({
        year: nextYear,
        month: nextMonth,
        latitude: nextLat,
        longitude: nextLon,
        iana_timezone: nextTz,
        method: nextMethod,
        tradition: nextTradition,
      });
      setMonthlyData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not compute monthly Panchang.');
    } finally {
      setLoading(false);
    }
  };

  const loadFestivals = async (
    nextYear = festYear,
    nextMethod = method,
    nextLat = lat,
    nextLon = lon,
    nextTz = tz,
    nextTradition = tradition,
  ) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAnnualFestivals({
        year: nextYear,
        latitude: nextLat,
        longitude: nextLon,
        iana_timezone: nextTz,
        method: nextMethod,
        tradition: nextTradition,
      });
      setFestData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not compute annual festivals.');
    } finally {
      setLoading(false);
    }
  };

  const refreshActiveView = (
    targetMode = viewMode,
    nextMethod = method,
    nextLat = lat,
    nextLon = lon,
    nextTz = tz,
    nextTradition = tradition,
  ) => {
    if (targetMode === 'DAILY') {
      loadDaily(dateStr, nextMethod, nextLat, nextLon, nextTz);
    } else if (targetMode === 'MONTHLY') {
      loadMonthly(calYear, calMonth, nextMethod, nextLat, nextLon, nextTz, nextTradition);
    } else {
      loadFestivals(festYear, nextMethod, nextLat, nextLon, nextTz, nextTradition);
    }
  };

  const handleTraditionChange = (nextTrad: string) => {
    setTradition(nextTrad);
    if (viewMode === 'MONTHLY') {
      loadMonthly(calYear, calMonth, method, lat, lon, tz, nextTrad);
    } else if (viewMode === 'FESTIVALS') {
      loadFestivals(festYear, method, lat, lon, tz, nextTrad);
    }
  };

  useEffect(() => {
    if (!navTarget) {
      loadDaily(dateStr, method, lat, lon, tz);
      return;
    }
    const nextView = navTarget.viewMode ?? viewMode;
    const nextTrad = navTarget.tradition ?? tradition;
    const nextMethod = navTarget.method ?? method;
    const nextLat = navTarget.city?.lat ?? lat;
    const nextLon = navTarget.city?.lon ?? lon;
    const nextTz = navTarget.city?.tz ?? tz;
    if (navTarget.viewMode) setViewMode(navTarget.viewMode);
    if (navTarget.tradition) setTradition(navTarget.tradition);
    if (navTarget.festFilter) setFestFilter(navTarget.festFilter);
    if (navTarget.tableTab) setTableTab(navTarget.tableTab);
    if (navTarget.method) setMethod(navTarget.method);
    if (navTarget.lang) setLang(navTarget.lang);
    if (navTarget.city) {
      setPlaceName(navTarget.city.placeName);
      setLat(navTarget.city.lat);
      setLon(navTarget.city.lon);
      setTz(navTarget.city.tz);
    }
    refreshActiveView(nextView, nextMethod, nextLat, nextLon, nextTz, nextTrad);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navTarget?.nonce]);

  const handlePlaceSelect = (p: PlaceItem) => {
    const parts = [
      p.name,
      p.admin2 && p.admin2.toLowerCase() !== p.name.toLowerCase() ? p.admin2 : '',
      p.admin1 && p.admin1.toLowerCase() !== (p.admin2 || '').toLowerCase() ? p.admin1 : '',
      p.country,
    ].filter(Boolean);
    const label = parts.join(', ');
    setPlaceName(label);
    setLat(p.lat);
    setLon(p.lon);
    setTz(p.tz);
    setDailyData(null);
    setMonthlyData(null);
    setFestData(null);
    refreshActiveView(viewMode, method, p.lat, p.lon, p.tz);
  };

  const handlePresetClick = (preset: CityPreset) => {
    setPlaceName(preset.placeName);
    setLat(preset.lat);
    setLon(preset.lon);
    setTz(preset.tz);
    setDailyData(null);
    setMonthlyData(null);
    setFestData(null);
    refreshActiveView(viewMode, method, preset.lat, preset.lon, preset.tz);
  };

  const openDateInDaily = (isoDate: string) => {
    setDateStr(isoDate);
    setViewMode('DAILY');
    loadDaily(isoDate, method, lat, lon, tz);
  };

  const filteredFestivals = useMemo(() => {
    if (!festData) return [];
    const tagList: { entry: FestivalEntry; category: PanchangTag['category']; label: string }[] = [];
    const pushAll = (list: FestivalEntry[], category: PanchangTag['category'], label: string) => {
      for (const entry of list) tagList.push({ entry, category, label });
    };
    if (festFilter === 'ALL' || festFilter === 'MAJOR') pushAll(festData.major_festivals, 'MAJOR', 'Major');
    if (festFilter === 'ALL' || festFilter === 'EKADASHI') pushAll(festData.ekadashi, 'EKADASHI', 'Ekadashi');
    if (festFilter === 'ALL' || festFilter === 'PRADOSHAM') pushAll(festData.pradosham, 'PRADOSHAM', 'Pradosham');
    if (festFilter === 'ALL' || festFilter === 'CHATURTHI') pushAll(festData.chaturthi, 'CHATURTHI', 'Chaturthi');
    if (festFilter === 'ALL' || festFilter === 'PURNIMA_AMAVASYA') pushAll(festData.purnima_amavasya, 'PURNIMA_AMAVASYA', 'Purnima/Amavasya');
    if (festFilter === 'ALL' || festFilter === 'SANKRANTI') pushAll(festData.sankranti, 'SANKRANTI', 'Sankranti');
    return tagList.sort((a, b) => a.entry.date.localeCompare(b.entry.date));
  }, [festData, festFilter]);

  return (
    <div className="section-stack">
      {/* Unified Control Panel */}
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
          <div>
            <h2>
              Panchangam ({method === 'SURYA_SIDDHANTA' ? 'Surya Siddhanta' : 'Drik Ganita'})
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
              Daily Panchang, Monthly Calendar &amp; Annual Festivals/Vrats in Surya Siddhanta (Ardharatrika Paksha) or Drik Ganita.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Siddhanta Toggle */}
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className={`btn btn-sm ${method === 'SURYA_SIDDHANTA' ? 'btn-primary' : ''}`}
                onClick={() => {
                  setMethod('SURYA_SIDDHANTA');
                  setDailyData(null);
                  setMonthlyData(null);
                  setFestData(null);
                  refreshActiveView(viewMode, 'SURYA_SIDDHANTA');
                }}
              >
                Surya Siddhanta
              </button>
              <button
                type="button"
                className={`btn btn-sm ${method === 'DRIK_GANITA' ? 'btn-primary' : ''}`}
                onClick={() => {
                  setMethod('DRIK_GANITA');
                  setDailyData(null);
                  setMonthlyData(null);
                  setFestData(null);
                  refreshActiveView(viewMode, 'DRIK_GANITA');
                }}
              >
                Drik Ganita
              </button>
            </div>

            {/* Language Switcher */}
            <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              <Globe size={14} color="var(--ink-muted)" />
              {(['EN', 'TE', 'HI'] as PanchangLang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  className={`btn btn-sm ${lang === code ? 'btn-primary' : ''}`}
                  onClick={() => setLang(code)}
                >
                  {code === 'EN' ? 'EN' : code === 'TE' ? 'EN + తెలుగు' : 'EN + हिन्दी'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'DAILY' ? 'btn-primary' : ''}`}
            onClick={() => {
              setViewMode('DAILY');
              if (!dailyData || dailyData.date !== dateStr || dailyData.method !== method) {
                loadDaily(dateStr, method);
              }
            }}
          >
            <Sun size={13} /> {trUi('daily', 'Daily Panchang', lang)}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'MONTHLY' ? 'btn-primary' : ''}`}
            onClick={() => {
              setViewMode('MONTHLY');
              if (!monthlyData || monthlyData.year !== calYear || monthlyData.month !== calMonth || monthlyData.method !== method) {
                loadMonthly(calYear, calMonth, method);
              }
            }}
          >
            <Calendar size={13} /> {trUi('monthly', 'Monthly Calendar', lang)}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${viewMode === 'FESTIVALS' ? 'btn-primary' : ''}`}
            onClick={() => {
              setViewMode('FESTIVALS');
              if (!festData || festData.year !== festYear || festData.method !== method) {
                loadFestivals(festYear, method);
              }
            }}
          >
            <Sparkles size={13} /> {trUi('festivals', 'Annual Festivals & Vrats', lang)}
          </button>
        </div>

        {/* Quick City Presets */}
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
          <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <MapPin size={12} /> Quick cities:
          </span>
          {CITY_PRESETS.map((preset) => {
            const active = Math.abs(lat - preset.lat) < 0.02 && Math.abs(lon - preset.lon) < 0.02;
            return (
              <button
                key={preset.label}
                type="button"
                className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                style={{ padding: '2px 8px', fontSize: '0.74rem' }}
                onClick={() => handlePresetClick(preset)}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Location + Date/Month/Year Controls */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(240px, 1.3fr) auto', gap: 10, alignItems: 'end' }}>
          <div className="field">
            <label htmlFor="panchang-place">
              Location ({placeName} · {lat.toFixed(4)}°N, {lon.toFixed(4)}°E · {tz})
            </label>
            <PlaceAutocomplete
              id="panchang-place"
              value={placeName}
              onTextChange={setPlaceName}
              onSelect={handlePlaceSelect}
            />
          </div>

          {viewMode === 'DAILY' && (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={loading}
                onClick={() => {
                  const nd = shiftIsoDate(dateStr, -1);
                  setDateStr(nd);
                  loadDaily(nd, method);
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
                    loadDaily(e.target.value, method);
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
                  loadDaily(todayIso, method);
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
                  loadDaily(nd, method);
                }}
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          )}

          {viewMode === 'MONTHLY' && (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={loading}
                onClick={() => {
                  let nm = calMonth - 1;
                  let ny = calYear;
                  if (nm < 1) { nm = 12; ny -= 1; }
                  setCalMonth(nm);
                  setCalYear(ny);
                  loadMonthly(ny, nm, method);
                }}
              >
                <ChevronLeft size={14} />
              </button>
              <select
                value={calMonth}
                onChange={(e) => {
                  const nm = Number(e.target.value);
                  setCalMonth(nm);
                  loadMonthly(calYear, nm, method);
                }}
                aria-label="Month"
              >
                {MONTH_NAMES.map((m, idx) => (
                  <option key={m} value={idx + 1}>{m}</option>
                ))}
              </select>
              <input
                type="number"
                value={calYear}
                min={1900}
                max={2100}
                onChange={(e) => {
                  const ny = Number(e.target.value);
                  if (ny >= 1900 && ny <= 2100) {
                    setCalYear(ny);
                    loadMonthly(ny, calMonth, method);
                  }
                }}
                style={{ width: 82 }}
                aria-label="Year"
              />
              <button
                type="button"
                className="btn btn-sm"
                disabled={loading}
                onClick={() => {
                  let nm = calMonth + 1;
                  let ny = calYear;
                  if (nm > 12) { nm = 1; ny += 1; }
                  setCalMonth(nm);
                  setCalYear(ny);
                  loadMonthly(ny, nm, method);
                }}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}

          {viewMode === 'FESTIVALS' && (
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={loading}
                onClick={() => {
                  const ny = festYear - 1;
                  setFestYear(ny);
                  loadFestivals(ny, method);
                }}
              >
                <ChevronLeft size={14} /> {festYear - 1}
              </button>
              <input
                type="number"
                value={festYear}
                min={1900}
                max={2100}
                onChange={(e) => {
                  const ny = Number(e.target.value);
                  if (ny >= 1900 && ny <= 2100) {
                    setFestYear(ny);
                    loadFestivals(ny, method);
                  }
                }}
                style={{ width: 86 }}
                aria-label="Festival year"
              />
              <button
                type="button"
                className="btn btn-sm"
                disabled={loading}
                onClick={() => {
                  const ny = festYear + 1;
                  setFestYear(ny);
                  loadFestivals(ny, method);
                }}
              >
                {festYear + 1} <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>

        {isJammuRegion && (
          <div style={{ marginTop: 10, padding: '7px 10px', borderRadius: 8, background: 'var(--accent-soft)', fontSize: '0.79rem', color: 'var(--ink-primary)' }}>
            <strong>Jammu &amp; Kashmir / Rajouri Almanac Mode:</strong> Displays exact local sunrise/sunset &amp; Rahu Kalam with{' '}
            <strong>Purnimanta</strong> months (North India / Dogri / J&amp;K tradition) alongside Amanta months, plus Lohri, Baisakhi, Maha Shivaratri, Navratri, Karwa Chauth &amp; Diwali.
          </div>
        )}

        {error && (
          <div className="notice notice-error" style={{ marginTop: 12 }}>
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {loading && (
        <div className="panel" style={{ textAlign: 'center', color: 'var(--ink-muted)' }}>
          Computing {viewMode === 'DAILY' ? 'Daily' : viewMode === 'MONTHLY' ? 'Monthly Calendar' : 'Annual Festivals'} Panchang ({method === 'SURYA_SIDDHANTA' ? 'Surya Siddhanta' : 'Drik Ganita'})...
        </div>
      )}

      {/* ---------------- DAILY VIEW ---------------- */}
      {viewMode === 'DAILY' && dailyData && (
        <>
          <div className="panel" style={{ borderLeft: '4px solid var(--accent)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', marginBottom: 4 }}>
                  <span className="badge badge-accent">{dailyData.method_label}</span>
                  <span className="badge badge-neutral">{dailyData.epoch.samvatsara} Nama Samvatsara</span>
                  <span className="badge badge-support">{trPaksha(dailyData.pancha_anga.tithi.paksha, lang)} {trUi('paksha', 'Paksha', lang)}</span>
                </div>
                <h2 style={{ fontSize: '1.12rem' }}>
                  {trWeekday(dailyData.weekday.name, lang)} ({dailyData.weekday.sanskrit}), {dailyData.date} — {trTithi(dailyData.pancha_anga.tithi.name, lang)}
                </h2>
                <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                  <strong>{trUi('purnimanta', 'Purnimanta', lang)}:</strong> {trMonth(dailyData.epoch.purnimanta_month, lang)} ·{' '}
                  <strong>{trUi('amanta', 'Amanta', lang)}:</strong> {trMonth(dailyData.epoch.amanta_month, lang)} ·{' '}
                  <strong>Shaka:</strong> {dailyData.epoch.shaka_samvat} · <strong>Vikram:</strong> {dailyData.epoch.vikram_samvat} ·{' '}
                  <strong>Kaliyuga:</strong> {dailyData.epoch.kaliyuga_year} (Ahargana {dailyData.epoch.kali_ahargana_days.toLocaleString()})
                </div>
              </div>
              <div style={{ textAlign: 'right', fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                <div><strong>Raja / Mantri:</strong> {dailyData.epoch.raja_of_year} / {dailyData.epoch.mantri_of_year}</div>
                <div><strong>Ritu (Vedic / Drik):</strong> {dailyData.epoch.vedic_ritu.split(' (')[0]} / {dailyData.epoch.drik_ritu.split(' (')[0]}</div>
                <div><strong>Ayana:</strong> {dailyData.epoch.vedic_ayana} (Drik: {dailyData.epoch.drik_ayana})</div>
              </div>
            </div>
          </div>

          {dailyData.countdowns && (
            <div className="pc-countdown-strip" style={{ marginBottom: 0 }}>
              <div className="pc-counter-card">
                <div className="pc-counter-eyebrow">Next Month (Purnimanta)</div>
                <div className="pc-counter-num-row">
                  <span className="pc-counter-num">{dailyData.countdowns.next_purnimanta_month.days_left}</span>
                  <span className="pc-counter-unit">days left</span>
                </div>
                <div className="pc-counter-target">{dailyData.countdowns.next_purnimanta_month.next_name}</div>
                <div className="pc-counter-meta">{dailyData.countdowns.next_purnimanta_month.date} · {dailyData.countdowns.next_purnimanta_month.boundary_time}</div>
              </div>
              <div className="pc-counter-card">
                <div className="pc-counter-eyebrow">Next Month (Amanta)</div>
                <div className="pc-counter-num-row">
                  <span className="pc-counter-num">{dailyData.countdowns.next_amanta_month.days_left}</span>
                  <span className="pc-counter-unit">days left</span>
                </div>
                <div className="pc-counter-target">{dailyData.countdowns.next_amanta_month.next_name}</div>
                <div className="pc-counter-meta">{dailyData.countdowns.next_amanta_month.date} · {dailyData.countdowns.next_amanta_month.boundary_time}</div>
              </div>
              <div className="pc-counter-card">
                <div className="pc-counter-eyebrow">Next Solar Month</div>
                <div className="pc-counter-num-row">
                  <span className="pc-counter-num">{dailyData.countdowns.next_solar_month.days_left}</span>
                  <span className="pc-counter-unit">days left</span>
                </div>
                <div className="pc-counter-target">{dailyData.countdowns.next_solar_month.next_name}</div>
                <div className="pc-counter-meta">{dailyData.countdowns.next_solar_month.date} · {dailyData.countdowns.next_solar_month.boundary_time}</div>
              </div>
              <div className="pc-counter-card year-card">
                <div className="pc-counter-eyebrow">Next Hindu Year</div>
                <div className="pc-counter-num-row">
                  <span className="pc-counter-num">{dailyData.countdowns.next_lunar_new_year.days_left}</span>
                  <span className="pc-counter-unit">days left</span>
                </div>
                <div className="pc-counter-target">Vikram {dailyData.countdowns.next_lunar_new_year.next_vikram} · {dailyData.countdowns.next_lunar_new_year.next_samvatsara}</div>
                <div className="pc-counter-meta">{dailyData.countdowns.next_lunar_new_year.date} · Solar NY {dailyData.countdowns.next_solar_new_year.days_left}d ({dailyData.countdowns.next_solar_new_year.date})</div>
              </div>
            </div>
          )}

          <div className="timing-ribbon">
            <div className="stat-tile">
              <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Sun size={13} /> {trUi('sunrise', 'Sunrise', lang)} &amp; {trUi('sunset', 'Sunset', lang)}
              </div>
              <div className="stat-value mono">{dailyData.astronomy.sunrise} / {dailyData.astronomy.sunset}</div>
              <div className="stat-sub">Dinamana {dailyData.astronomy.dinamana} · Madhyahna {dailyData.astronomy.madhyahna}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Moon size={13} /> {trUi('moonrise', 'Moonrise', lang)} &amp; {trUi('moonset', 'Moonset', lang)}
              </div>
              <div className="stat-value mono">{dailyData.astronomy.moonrise} / {dailyData.astronomy.moonset}</div>
              <div className="stat-sub">Ratrimana {dailyData.astronomy.ratrimana}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Compass size={13} /> Sun &amp; Moon Rashi</div>
              <div className="stat-value">{trSign(dailyData.pancha_anga.sun_sign, lang)} · {trSign(dailyData.pancha_anga.moon_sign, lang)}</div>
              <div className="stat-sub">Surya Nak: {dailyData.pancha_anga.sun_nakshatra}</div>
            </div>
            <div className="stat-tile">
              <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Calendar size={13} /> Anandadi &amp; Disha Shool</div>
              <div className="stat-value">{dailyData.yogas_and_shool.anandadi_yoga}</div>
              <div className="stat-sub">Avoid travel: {dailyData.yogas_and_shool.disha_shool}</div>
            </div>
          </div>

          <div className="panel">
            <h2>Core Panchang (Pancha Anga)</h2>
            <div className="two-col" style={{ gap: 10, marginTop: 10 }}>
              <div className="panel-subtle">
                <div className="stat-label">{trUi('tithi', 'Tithi', lang)}</div>
                <div style={{ fontSize: '0.94rem', fontWeight: 700 }}>{trTithi(dailyData.pancha_anga.tithi.name, lang)}</div>
                <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--accent-ink)' }}>upto {dailyData.pancha_anga.tithi.end_time}</div>
                <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>Next: {trTithi(dailyData.pancha_anga.tithi.next_name, lang)}</div>
              </div>

              <div className="panel-subtle">
                <div className="stat-label">{trUi('nakshatra', 'Nakshatra', lang)} (Lord: {dailyData.pancha_anga.nakshatra.lord})</div>
                <div style={{ fontSize: '0.94rem', fontWeight: 700 }}>{trNakshatra(dailyData.pancha_anga.nakshatra.name, lang)}</div>
                <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--accent-ink)' }}>upto {dailyData.pancha_anga.nakshatra.end_time}</div>
                <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>Next: {trNakshatra(dailyData.pancha_anga.nakshatra.next_name, lang)}</div>
              </div>

              <div className="panel-subtle">
                <div className="stat-label">{trUi('yoga', 'Yoga', lang)}</div>
                <div style={{ fontSize: '0.94rem', fontWeight: 700 }}>{trYoga(dailyData.pancha_anga.yoga.name, lang)}</div>
                <div className="mono" style={{ fontSize: '0.78rem', color: 'var(--accent-ink)' }}>upto {dailyData.pancha_anga.yoga.end_time}</div>
                <div style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>Next: {trYoga(dailyData.pancha_anga.yoga.next_name, lang)}</div>
              </div>

              <div className="panel-subtle">
                <div className="stat-label">{trUi('karana', 'Karanas', lang)} &amp; Bhadra</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, marginTop: 2 }}>
                  {dailyData.pancha_anga.karanas.map((k, i) => (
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

            <div style={{ marginTop: 12 }}>
              <div className="stat-label" style={{ marginBottom: 6 }}>Nakshatra Pada Timings</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {dailyData.pancha_anga.nakshatra.padas.map((pd, i) => (
                  <span key={i} className="badge badge-neutral mono" style={{ fontSize: '0.75rem' }}>
                    {trNakshatra(pd.nakshatra, lang)} P{pd.pada} → {pd.end_time}
                  </span>
                ))}
              </div>
            </div>
          </div>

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
                    <td><strong>{trUi('tithi', 'Tithi', lang)}</strong></td>
                    <td>{trTithi(dailyData.comparison.surya_tithi, lang)} <span className="mono" style={{ color: 'var(--ink-muted)' }}>(upto {dailyData.comparison.surya_tithi_end})</span></td>
                    <td>{trTithi(dailyData.comparison.drik_tithi, lang)} <span className="mono" style={{ color: 'var(--ink-muted)' }}>(upto {dailyData.comparison.drik_tithi_end})</span></td>
                    <td className="mono">{formatDiffMin(dailyData.comparison.tithi_diff_min)}</td>
                  </tr>
                  <tr>
                    <td><strong>{trUi('nakshatra', 'Nakshatra', lang)}</strong></td>
                    <td>{trNakshatra(dailyData.comparison.surya_nakshatra, lang)} <span className="mono" style={{ color: 'var(--ink-muted)' }}>(upto {dailyData.comparison.surya_nak_end})</span></td>
                    <td>{trNakshatra(dailyData.comparison.drik_nakshatra, lang)} <span className="mono" style={{ color: 'var(--ink-muted)' }}>(upto {dailyData.comparison.drik_nak_end})</span></td>
                    <td className="mono">{formatDiffMin(dailyData.comparison.nak_diff_min)}</td>
                  </tr>
                  <tr>
                    <td><strong>{trUi('yoga', 'Yoga', lang)}</strong></td>
                    <td>{trYoga(dailyData.comparison.surya_yoga, lang)} <span className="mono" style={{ color: 'var(--ink-muted)' }}>(upto {dailyData.comparison.surya_yoga_end})</span></td>
                    <td>{trYoga(dailyData.comparison.drik_yoga, lang)} <span className="mono" style={{ color: 'var(--ink-muted)' }}>(upto {dailyData.comparison.drik_yoga_end})</span></td>
                    <td className="mono">{formatDiffMin(dailyData.comparison.yoga_diff_min)}</td>
                  </tr>
                  <tr>
                    <td><strong>Sun / Moon Long. Delta</strong></td>
                    <td colSpan={2} className="mono" style={{ color: 'var(--ink-secondary)' }}>
                      Δ Sun = {dailyData.comparison.sun_diff_deg > 0 ? '+' : ''}{dailyData.comparison.sun_diff_deg}° · Δ Moon = {dailyData.comparison.moon_diff_deg > 0 ? '+' : ''}{dailyData.comparison.moon_diff_deg}°
                    </td>
                    <td style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>Normal mid-paksha</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 8 }}>{dailyData.comparison.note}</p>
          </div>

          <div className="two-col" style={{ gap: 12 }}>
            <div className="panel">
              <h2 style={{ color: '#1e6b48', marginBottom: 8 }}>{trUi('auspicious', 'Auspicious Timings', lang)}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {dailyData.auspicious_timings.map((t, i) => (
                  <div key={i} className="panel-subtle" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: '0.82rem' }}>
                    <strong>{t.name}</strong>
                    <span className="mono" style={{ color: '#1e6b48', fontWeight: 600 }}>{t.range}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <h2 style={{ color: '#b83c2b', marginBottom: 8 }}>{trUi('inauspicious', 'Inauspicious Timings', lang)}</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {dailyData.inauspicious_timings.map((t, i) => (
                  <div key={i} className="panel-subtle" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, fontSize: '0.82rem' }}>
                    <strong>{t.name}</strong>
                    <span className="mono" style={{ color: '#b83c2b', fontWeight: 600 }}>{t.range}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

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
                      {dailyData.gowri_panchangam.day.map((s, i) => (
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
                      {dailyData.gowri_panchangam.night.map((s, i) => (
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
                      {dailyData.choghadiya.day.map((s, i) => (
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
                      {dailyData.choghadiya.night.map((s, i) => (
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
                      {dailyData.horas.day.map((h) => (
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
                      {dailyData.horas.night.map((h) => (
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
                    {dailyData.udaya_lagna.map((lg, i) => (
                      <tr key={i}>
                        <td><strong>{trSign(lg.sign, lang)}</strong></td>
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
                    {dailyData.chandrabalam.good_moon_signs.map((s) => (
                      <span key={s} className="badge badge-support">{trSign(s, lang)}</span>
                    ))}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--friction)' }}>
                    <strong>Ashtama Chandra (Caution):</strong> {trSign(dailyData.chandrabalam.ashtama_chandra_sign, lang)} Rashi
                  </div>
                </div>

                <div className="panel-subtle">
                  <div className="stat-label" style={{ marginBottom: 6 }}>Good Tarabalam (Birth Nakshatras)</div>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {dailyData.tarabalam.good_birth_nakshatras.map((n) => (
                      <span key={n} className="badge badge-support" style={{ fontSize: '0.73rem' }}>{trNakshatra(n, lang)}</span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 10 }}>{dailyData.reference_note}</p>
          </div>
        </>
      )}

      {/* ---------------- MONTHLY CALENDAR VIEW ---------------- */}
      {viewMode === 'MONTHLY' && monthlyData && (
        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <div>
              <h2>
                {monthlyData.month_name} {monthlyData.year} — {placeName.split(',')[0]} ({monthlyData.method_label})
              </h2>
              <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                <strong>{trUi('purnimanta', 'Purnimanta', lang)}:</strong> {monthlyData.purnimanta_months.map((m) => trMonth(m, lang)).join(' / ')} ·{' '}
                <strong>{trUi('amanta', 'Amanta', lang)}:</strong> {monthlyData.amanta_months.map((m) => trMonth(m, lang)).join(' / ')} ·{' '}
                <strong>Shaka:</strong> {monthlyData.samvat.shaka_samvat} ({monthlyData.samvat.samvatsara}) ·{' '}
                <strong>Vikram:</strong> {monthlyData.samvat.vikram_samvat}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', fontSize: '0.7rem' }}>
              <span style={{ ...tagBadgeStyle('MAJOR'), borderRadius: 99, padding: '2px 7px' }}>Major Festival</span>
              <span style={{ ...tagBadgeStyle('EKADASHI'), borderRadius: 99, padding: '2px 7px' }}>Ekadashi</span>
              <span style={{ ...tagBadgeStyle('PRADOSHAM'), borderRadius: 99, padding: '2px 7px' }}>Pradosham</span>
              <span style={{ ...tagBadgeStyle('PURNIMA_AMAVASYA'), borderRadius: 99, padding: '2px 7px' }}>Purnima / Amavasya</span>
              <span style={{ ...tagBadgeStyle('SANKRANTI'), borderRadius: 99, padding: '2px 7px' }}>Sankranti</span>
            </div>
          </div>

          {monthlyData.traditions?.length > 0 && (
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', fontWeight: 600 }}>Tradition:</span>
              <button
                type="button"
                className={`btn btn-sm ${tradition === 'ALL' ? 'btn-primary' : ''}`}
                style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                disabled={loading}
                onClick={() => handleTraditionChange('ALL')}
              >
                All Traditions
              </button>
              {monthlyData.traditions.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  className={`btn btn-sm ${tradition === tr.id ? 'btn-primary' : ''}`}
                  style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                  disabled={loading}
                  title={`${tr.label} — ${tr.region} (${tr.calendar_system})`}
                  onClick={() => handleTraditionChange(tr.id)}
                >
                  {tr.short_label}
                </button>
              ))}
            </div>
          )}

          <div style={{ overflowX: 'auto' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(126px, 1fr))', gap: 6, minWidth: 890 }}>
              {WEEKDAY_HEADERS.map((wd) => (
                <div
                  key={wd}
                  style={{
                    textAlign: 'center',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: wd === 'Sun' ? '#b83c2b' : 'var(--ink-secondary)',
                    padding: '4px 0',
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  {wd}
                </div>
              ))}

              {Array.from({ length: monthlyData.first_weekday_sun0 }).map((_, idx) => (
                <div key={`pad-${idx}`} style={{ minHeight: 112, borderRadius: 8, background: 'var(--bg-subtle)', opacity: 0.35 }} />
              ))}

              {monthlyData.days.map((d) => {
                const isToday = d.date === todayIso;
                const isPurnima = d.tithi_index === 14;
                const isAmavasya = d.tithi_index === 29;
                return (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => openDateInDaily(d.date)}
                    style={{
                      textAlign: 'left',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                      padding: 7,
                      minHeight: 112,
                      borderRadius: 8,
                      cursor: 'pointer',
                      border: isToday ? '2px solid var(--accent)' : '1px solid var(--border)',
                      background: isPurnima ? '#f0fdf4' : isAmavasya ? '#f8fafc' : 'var(--surface)',
                      color: 'var(--ink-primary)',
                    }}
                    title="Click to open full Daily Panchang for this date"
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%' }}>
                      <strong style={{ fontSize: '0.96rem', color: d.weekday === 'Sunday' ? '#b83c2b' : 'var(--ink-primary)' }}>
                        {d.day}
                      </strong>
                      <span style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>
                        {d.paksha === 'Shukla' ? 'S' : 'K'} · {d.purnimanta_month.slice(0, 3)}
                      </span>
                    </div>

                    <div style={{ fontSize: '0.73rem', fontWeight: 600, lineHeight: 1.2 }}>
                      {trTithiShort(d.tithi_short, lang)}
                    </div>
                    <div style={{ fontSize: '0.67rem', color: 'var(--ink-secondary)', lineHeight: 1.2 }}>
                      {trNakshatra(d.nakshatra, lang)}
                    </div>
                    <div className="mono" style={{ fontSize: '0.62rem', color: 'var(--ink-muted)' }}>
                      ☀ {d.sunrise} – {d.sunset}
                    </div>
                    <div className="mono" style={{ fontSize: '0.61rem', color: '#b83c2b' }}>
                      RK {d.rahu_kalam}
                    </div>

                    {d.tags.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, marginTop: 2 }}>
                        {d.tags.slice(0, 3).map((tag, i) => (
                          <span
                            key={`${tag.category}-${tag.title}-${i}`}
                            style={{
                              ...tagBadgeStyle(tag.category),
                              fontSize: '0.59rem',
                              borderRadius: 4,
                              padding: '1px 4px',
                              lineHeight: 1.25,
                              fontWeight: 600,
                            }}
                          >
                            {tag.title.length > 20 ? `${tag.title.slice(0, 19)}…` : tag.title}
                          </span>
                        ))}
                        {d.tags.length > 3 && (
                          <span style={{ fontSize: '0.58rem', color: 'var(--ink-muted)' }}>+{d.tags.length - 3}</span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 10 }}>
            Click any day cell to view its full Daily Panchang (Gowri, Choghadiya, 24 Horas, Udaya Lagna &amp; Surya vs Drik comparison). {monthlyData.note}
          </p>
        </div>
      )}

      {/* ---------------- ANNUAL FESTIVALS & VRATS VIEW ---------------- */}
      {viewMode === 'FESTIVALS' && festData && (
        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <div>
              <h2>
                {festData.year} Festivals, Vrats &amp; Sankrantis — {placeName.split(',')[0]} ({festData.method_label})
              </h2>
              <p style={{ fontSize: '0.79rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                Localized to {lat.toFixed(4)}°N, {lon.toFixed(4)}°E ({tz}). Click any row to open its full Daily Panchang.
              </p>
            </div>
          </div>

          {festData.traditions?.length > 0 && (
            <div style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', fontWeight: 600 }}>Tradition:</span>
                <button
                  type="button"
                  className={`btn btn-sm ${tradition === 'ALL' ? 'btn-primary' : ''}`}
                  style={{ padding: '2px 8px', fontSize: '0.73rem' }}
                  disabled={loading}
                  onClick={() => handleTraditionChange('ALL')}
                >
                  All Traditions ({festData.total_major_all_traditions})
                </button>
                {festData.traditions.map((tr) => {
                  const cnt = festData.counts_by_tradition?.[tr.id];
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      className={`btn btn-sm ${tradition === tr.id ? 'btn-primary' : ''}`}
                      style={{ padding: '2px 8px', fontSize: '0.73rem' }}
                      disabled={loading}
                      title={`${tr.label} — ${tr.region} (${tr.calendar_system})`}
                      onClick={() => handleTraditionChange(tr.id)}
                    >
                      {tr.short_label}{typeof cnt === 'number' ? ` (${cnt})` : ''}
                    </button>
                  );
                })}
              </div>
              {tradition !== 'ALL' && (() => {
                const info = festData.traditions.find((x) => x.id === tradition);
                return info ? (
                  <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginTop: 5 }}>
                    <strong>{info.label}</strong> — {info.region} · <em>{info.calendar_system}</em>
                  </div>
                ) : null;
              })()}
            </div>
          )}

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            {([
              { id: 'ALL', label: `All (${Object.values(festData.counts).reduce((a, b) => a + b, 0)})` },
              { id: 'MAJOR', label: `Major Festivals (${festData.counts.major_festivals})` },
              { id: 'EKADASHI', label: `Ekadashi (${festData.counts.ekadashi})` },
              { id: 'PRADOSHAM', label: `Pradosham (${festData.counts.pradosham})` },
              { id: 'CHATURTHI', label: `Chaturthi (${festData.counts.chaturthi})` },
              { id: 'PURNIMA_AMAVASYA', label: `Purnima / Amavasya (${festData.counts.purnima_amavasya})` },
              { id: 'SANKRANTI', label: `Sankranti (${festData.counts.sankranti})` },
            ] as { id: FestivalFilter; label: string }[]).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`btn btn-sm ${festFilter === item.id ? 'btn-primary' : ''}`}
                onClick={() => setFestFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Festival / Vrat &amp; Traditions</th>
                  <th>{trUi('purnimanta', 'Purnimanta', lang)} / {trUi('amanta', 'Amanta', lang)}</th>
                  <th>{trUi('tithi', 'Tithi', lang)} &amp; {trUi('nakshatra', 'Nakshatra', lang)}</th>
                  <th>{trUi('sunrise', 'Sunrise', lang)}</th>
                </tr>
              </thead>
              <tbody>
                {filteredFestivals.map(({ entry, category, label }, idx) => (
                  <tr
                    key={`${entry.date}-${category}-${entry.title}-${idx}`}
                    onClick={() => openDateInDaily(entry.date)}
                    style={{ cursor: 'pointer' }}
                    title="Click to inspect full Daily Panchang"
                  >
                    <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                      <strong>{entry.date}</strong>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{trWeekday(entry.weekday, lang)}</div>
                    </td>
                    <td>
                      <span
                        style={{
                          ...tagBadgeStyle(category),
                          borderRadius: 99,
                          padding: '2px 8px',
                          fontSize: '0.7rem',
                          fontWeight: 600,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {label}
                      </span>
                    </td>
                    <td>
                      <strong>{entry.title}</strong>
                      {entry.is_vaishnava_shifted && entry.vaishnava_date && (
                        <span
                          className="badge badge-watch"
                          style={{ marginLeft: 6, fontSize: '0.64rem', verticalAlign: 'middle' }}
                        >
                          Vaishnava / ISKCON: {entry.vaishnava_date}
                        </span>
                      )}
                      {entry.detail && <div style={{ fontSize: '0.74rem', color: 'var(--ink-secondary)' }}>{entry.detail}</div>}
                      {entry.tradition_labels?.length > 0 && (
                        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                          {entry.tradition_labels.length >= 8 ? (
                            <span className="badge badge-neutral" style={{ fontSize: '0.62rem' }}>Pan-India ({entry.tradition_labels.length} traditions)</span>
                          ) : (
                            entry.tradition_labels.map((tl) => (
                              <span key={tl} className="badge badge-neutral" style={{ fontSize: '0.62rem' }}>{tl}</span>
                            ))
                          )}
                        </div>
                      )}
                    </td>
                    <td style={{ fontSize: '0.78rem' }}>
                      <div>{trMonth(entry.purnimanta_month, lang)}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>Amanta: {trMonth(entry.amanta_month, lang)}</div>
                    </td>
                    <td style={{ fontSize: '0.78rem' }}>
                      <div>{trTithi(entry.tithi, lang)}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{trNakshatra(entry.nakshatra, lang)}</div>
                    </td>
                    <td className="mono" style={{ fontSize: '0.78rem', whiteSpace: 'nowrap' }}>{entry.sunrise}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 10 }}>{festData.note}</p>
        </div>
      )}
    </div>
  );
}
