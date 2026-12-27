import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  FileText,
  Globe2,
  HeartHandshake,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { fetchAnnualFestivals, fetchDailyRashifal, fetchFullPanchang, fetchLiveSky } from '../api';
import type { AnnualFestivalsData, DailyRashifalResult, FullPanchangData, LiveSkyResult, PanchangSlot } from '../types';
import { AdSlot } from './AdSlot';
import type { NavRoute } from './DrikNavBar';

interface AlmanacHomeProps {
  placeName: string;
  lat: number;
  lon: number;
  tz: string;
  onSelectCity: (city: { placeName: string; lat: number; lon: number; tz: string }) => void;
  onNavigate: (route: NavRoute) => void;
  onOpenBirthForm: () => void;
}

const QUICK_CITIES = [
  { label: 'Rajouri', placeName: 'Rajouri, Jammu & Kashmir, India', lat: 33.3778, lon: 74.3152, tz: 'Asia/Kolkata' },
  { label: 'New Delhi', placeName: 'New Delhi, Delhi, India', lat: 28.6139, lon: 77.209, tz: 'Asia/Kolkata' },
  { label: 'Jammu', placeName: 'Jammu, Jammu & Kashmir, India', lat: 32.7266, lon: 74.857, tz: 'Asia/Kolkata' },
  { label: 'Hyderabad', placeName: 'Hyderabad, Telangana, India', lat: 17.385, lon: 78.4867, tz: 'Asia/Kolkata' },
  { label: 'Mumbai', placeName: 'Mumbai, Maharashtra, India', lat: 19.076, lon: 72.8777, tz: 'Asia/Kolkata' },
  { label: 'Chennai', placeName: 'Chennai, Tamil Nadu, India', lat: 13.0827, lon: 80.2707, tz: 'Asia/Kolkata' },
];

function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const dt = new Date(`${isoDate}T12:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function formatShortDate(isoDate: string): string {
  const dt = new Date(`${isoDate}T12:00:00Z`);
  return dt.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function formatMonthYear(isoDate: string): string {
  const dt = new Date(`${isoDate}T12:00:00Z`);
  return dt.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).toUpperCase();
}

function formatFriendlyDate(isoDate: string): string {
  const dt = new Date(`${isoDate}T12:00:00Z`);
  return dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

function daysUntil(isoDate: string, todayIso: string): string {
  const a = new Date(`${todayIso}T00:00:00Z`).getTime();
  const b = new Date(`${isoDate}T00:00:00Z`).getTime();
  const diff = Math.round((b - a) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return `in ${diff} days`;
}

function parseClockMinutes(raw: string): number | null {
  const m = raw.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return null;
  let hh = Number(m[1]) % 12;
  if (m[3].toUpperCase() === 'PM') hh += 12;
  return hh * 60 + Number(m[2]);
}

function isNowInRange(range: string, nowMin: number, isToday: boolean): boolean {
  if (!isToday) return false;
  const parts = range.split('–').map((s) => s.trim());
  if (parts.length !== 2) return false;
  const start = parseClockMinutes(parts[0].split(',')[0]);
  const end = parseClockMinutes(parts[1].split(',')[0]);
  if (start === null || end === null) return false;
  const hasNextDay = /,/.test(parts[1]) && !/,/.test(parts[0]);
  if (end <= start || hasNextDay) {
    return nowMin >= start || nowMin < end;
  }
  return nowMin >= start && nowMin < end;
}

function classifySlot(quality?: string): { tone: 'good' | 'caution' | 'avoid' | 'neutral'; label: string } {
  const q = (quality || '').toLowerCase();
  if (q.includes('neutral/inauspicious')) {
    return { tone: 'neutral', label: 'Neutral' };
  }
  if (q.includes('avoid') || q.includes('inauspicious')) {
    return { tone: 'avoid', label: 'Avoid' };
  }
  if (q.includes('best') || q.includes('highly') || q === 'good' || q.includes('favorable') || q.includes('auspicious')) {
    return { tone: 'good', label: 'Good' };
  }
  if (q.includes('neutral')) {
    return { tone: 'neutral', label: 'Neutral' };
  }
  return { tone: 'caution', label: 'Not ideal' };
}

export function AlmanacHome({
  placeName,
  lat,
  lon,
  tz,
  onSelectCity,
  onNavigate,
  onOpenBirthForm,
}: AlmanacHomeProps) {
  const todayIso = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }, [tz]);

  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [panchang, setPanchang] = useState<FullPanchangData | null>(null);
  const [festivalsList, setFestivalsList] = useState<AnnualFestivalsData[]>([]);
  const [festLoading, setFestLoading] = useState(true);
  const [sky, setSky] = useState<LiveSkyResult | null>(null);
  const [rashifal, setRashifal] = useState<DailyRashifalResult | null>(null);
  const [method, setMethod] = useState<'SURYA_SIDDHANTA' | 'DRIK_GANITA'>('SURYA_SIDDHANTA');
  const [slotMode, setSlotMode] = useState<'CHOGHADIYA' | 'GOWRI'>('CHOGHADIYA');
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    setSelectedDate(todayIso);
  }, [todayIso]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchFullPanchang({ date: selectedDate, latitude: lat, longitude: lon, iana_timezone: tz, method })
      .then((res) => {
        if (!cancelled) setPanchang(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedDate, lat, lon, tz, method]);

  useEffect(() => {
    let cancelled = false;
    const year = Number(todayIso.slice(0, 4));
    setFestLoading(true);
    Promise.all([
      fetchAnnualFestivals({ year, latitude: lat, longitude: lon, iana_timezone: tz, method, tradition: 'ALL' }).catch(() => null),
      fetchAnnualFestivals({ year: year + 1, latitude: lat, longitude: lon, iana_timezone: tz, method, tradition: 'ALL' }).catch(() => null),
    ])
      .then(([curr, next]) => {
        if (cancelled) return;
        setFestivalsList([curr, next].filter((x): x is AnnualFestivalsData => x !== null));
      })
      .finally(() => {
        if (!cancelled) setFestLoading(false);
      });
    fetchLiveSky(lat, lon, tz)
      .then((res) => {
        if (!cancelled) setSky(res);
      })
      .catch(() => {});
    fetchDailyRashifal(todayIso, tz)
      .then((res) => {
        if (!cancelled) setRashifal(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [todayIso, lat, lon, tz, method]);

  const upcomingEvents = useMemo(() => {
    if (festivalsList.length === 0) return [];
    const seen = new Set<string>();
    const combined: Array<AnnualFestivalsData['major_festivals'][number] & { cat: string }> = [];
    for (const f of festivalsList) {
      const tagged = [
        ...f.major_festivals.map((x) => ({ ...x, cat: 'Festival' })),
        ...f.ekadashi.map((x) => ({ ...x, cat: 'Ekadashi' })),
        ...f.pradosham.map((x) => ({ ...x, cat: 'Pradosham' })),
        ...f.sankranti.map((x) => ({ ...x, cat: 'Sankranti' })),
      ];
      for (const item of tagged) {
        if (item.date < selectedDate) continue;
        const key = `${item.date}|${item.title}`;
        if (seen.has(key)) continue;
        seen.add(key);
        combined.push(item);
      }
    }
    return combined.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 10);
  }, [festivalsList, selectedDate]);

  const localNowMin = useMemo(() => {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(now);
      const hh = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
      const mm = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
      return hh * 60 + mm;
    } catch {
      return now.getHours() * 60 + now.getMinutes();
    }
  }, [now, tz]);

  const isToday = selectedDate === todayIso;
  const rahu = panchang?.inauspicious_timings.find((x) => x.name.startsWith('Rahu'))?.range ?? '—';
  const yama = panchang?.inauspicious_timings.find((x) => x.name.startsWith('Yama'))?.range ?? '—';
  const gulika = panchang?.inauspicious_timings.find((x) => x.name.startsWith('Gulik'))?.range ?? '—';
  const abhijit = panchang?.auspicious_timings.find((x) => x.name === 'Abhijit Muhurta')?.range ?? '—';
  const durMuhurtams = panchang?.inauspicious_timings.filter((x) => x.name === 'Dur Muhurtam').map((x) => x.range) ?? [];
  const varjyams = panchang?.inauspicious_timings.filter((x) => x.name.startsWith('Varjyam')).map((x) => x.range) ?? [];

  const rahuNow = isNowInRange(rahu, localNowMin, isToday);
  const yamaNow = isNowInRange(yama, localNowMin, isToday);
  const gulikaNow = isNowInRange(gulika, localNowMin, isToday);

  const daySlots: PanchangSlot[] = panchang
    ? slotMode === 'CHOGHADIYA'
      ? panchang.choghadiya.day
      : panchang.gowri_panchangam.day
    : [];
  const nightSlots: PanchangSlot[] = panchang
    ? slotMode === 'CHOGHADIYA'
      ? panchang.choghadiya.night
      : panchang.gowri_panchangam.night
    : [];

  const activeSlot = useMemo(() => {
    if (!isToday) return null;
    const all = [...daySlots, ...nightSlots];
    return all.find((s) => isNowInRange(s.range, localNowMin, true)) ?? null;
  }, [daySlots, nightSlots, localNowMin, isToday]);

  const activeSlotMeta = activeSlot ? classifySlot(activeSlot.quality) : null;
  const dayNum = selectedDate.slice(8, 10).replace(/^0/, '');
  const todayFest = upcomingEvents.find((e) => e.date === selectedDate);
  const nextFest = upcomingEvents.find((e) => e.date > selectedDate);
  const cd = panchang?.countdowns;

  return (
    <div>
      {/* Floating Pill Controls Row (Date + Cities + Method) */}
      <div className="pc-top-controls">
        <div className="pc-datebar">
          <button
            type="button"
            className="pc-pill"
            aria-label="Previous day"
            onClick={() => setSelectedDate(shiftIsoDate(selectedDate, -1))}
            style={{ padding: '0 12px' }}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="pc-pill"
            onClick={() => onNavigate({ tab: 'panchang', panchangView: 'MONTHLY' })}
            title="Open full monthly calendar"
          >
            <Calendar size={15} />
            {formatShortDate(selectedDate)}
          </button>
          <button
            type="button"
            className="pc-pill"
            aria-label="Next day"
            onClick={() => setSelectedDate(shiftIsoDate(selectedDate, 1))}
            style={{ padding: '0 12px' }}
          >
            <ChevronRight size={16} />
          </button>
          <button
            type="button"
            className={`pc-pill ${isToday ? 'pc-pill-outline' : 'active'}`}
            onClick={() => setSelectedDate(todayIso)}
          >
            Today
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--on-wall)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <MapPin size={13} />
          </span>
          {QUICK_CITIES.map((c) => {
            const active = Math.abs(lat - c.lat) < 0.02 && Math.abs(lon - c.lon) < 0.02;
            return (
              <button
                key={c.label}
                type="button"
                className={`pc-pill ${active ? 'active' : ''}`}
                style={{ height: 32, padding: '0 12px', fontSize: '0.76rem' }}
                onClick={() => onSelectCity(c)}
              >
                {c.label}
              </button>
            );
          })}
          <button
            type="button"
            className={`pc-pill ${method === 'SURYA_SIDDHANTA' ? 'active' : ''}`}
            style={{ height: 32, padding: '0 11px', fontSize: '0.74rem' }}
            onClick={() => setMethod('SURYA_SIDDHANTA')}
          >
            Surya Siddhanta
          </button>
          <button
            type="button"
            className={`pc-pill ${method === 'DRIK_GANITA' ? 'active' : ''}`}
            style={{ height: 32, padding: '0 11px', fontSize: '0.74rem' }}
            onClick={() => setMethod('DRIK_GANITA')}
          >
            Drik Ganita
          </button>
        </div>
      </div>

      {/* Exact Astronomical Countdowns: Next Hindu Month & Next Hindu Year */}
      <section className="pc-countdown-strip" aria-label="Days left for next Hindu month and next Hindu year">
        <div className="pc-counter-card">
          <div className="pc-counter-eyebrow">Next Hindu Month (Purnimanta)</div>
          <div className="pc-counter-num-row">
            <span className="pc-counter-num">{cd ? cd.next_purnimanta_month.days_left : '—'}</span>
            <span className="pc-counter-unit">days left</span>
          </div>
          <div className="pc-counter-target">
            {cd ? `${cd.next_purnimanta_month.next_name} begins` : 'Calculating...'}
          </div>
          <div className="pc-counter-meta">
            {cd
              ? `${formatFriendlyDate(cd.next_purnimanta_month.date)} · after Purnima (${cd.next_purnimanta_month.boundary_time})`
              : 'North India / Jammu & Kashmir'}
          </div>
        </div>

        <div className="pc-counter-card">
          <div className="pc-counter-eyebrow">Next Hindu Month (Amanta)</div>
          <div className="pc-counter-num-row">
            <span className="pc-counter-num">{cd ? cd.next_amanta_month.days_left : '—'}</span>
            <span className="pc-counter-unit">days left</span>
          </div>
          <div className="pc-counter-target">
            {cd ? `${cd.next_amanta_month.next_name} begins` : 'Calculating...'}
          </div>
          <div className="pc-counter-meta">
            {cd
              ? `${formatFriendlyDate(cd.next_amanta_month.date)} · after Amavasya (${cd.next_amanta_month.boundary_time})`
              : 'Telugu / Kannada / Marathi'}
          </div>
        </div>

        <div className="pc-counter-card">
          <div className="pc-counter-eyebrow">Next Solar Month (Sankranti)</div>
          <div className="pc-counter-num-row">
            <span className="pc-counter-num">{cd ? cd.next_solar_month.days_left : '—'}</span>
            <span className="pc-counter-unit">days left</span>
          </div>
          <div className="pc-counter-target">
            {cd ? `${cd.next_solar_month.next_name}` : 'Calculating...'}
          </div>
          <div className="pc-counter-meta">
            {cd
              ? `${formatFriendlyDate(cd.next_solar_month.date)} · ${cd.next_solar_month.boundary_time}`
              : 'Tamil / Malayalam / Bengali'}
          </div>
        </div>

        <div className="pc-counter-card year-card">
          <div className="pc-counter-eyebrow">Next Hindu Year (Samvat)</div>
          <div className="pc-counter-num-row">
            <span className="pc-counter-num">{cd ? cd.next_lunar_new_year.days_left : '—'}</span>
            <span className="pc-counter-unit">days left</span>
          </div>
          <div className="pc-counter-target">
            {cd
              ? `Vikram ${cd.next_lunar_new_year.next_vikram} · ${cd.next_lunar_new_year.next_samvatsara}`
              : 'Calculating...'}
          </div>
          <div className="pc-counter-meta">
            {cd
              ? `${formatFriendlyDate(cd.next_lunar_new_year.date)} (Shaka ${cd.next_lunar_new_year.next_shaka}) · Solar NY in ${cd.next_solar_new_year.days_left}d (${formatFriendlyDate(cd.next_solar_new_year.date)})`
              : 'Chaitra Shukla Pratipada & Mesha Sankranti'}
          </div>
        </div>
      </section>

      {/* Main 2-Column Tear-Off Wall Calendar Grid */}
      <div className="pc-main-grid">
        {/* Left Column: Tear-Off Daily Sheet */}
        <article className="pc-sheet">
          <div className="pc-bind">
            <span>{formatMonthYear(selectedDate)}</span>
            <span>
              {panchang
                ? `${panchang.epoch.purnimanta_month} · Vikram ${panchang.epoch.vikram_samvat}`
                : placeName.split(',')[0]}
            </span>
          </div>
          <div className="pc-perf" aria-hidden="true" />

          <div className="pc-sheet-hero">
            <div className="pc-daynum">{dayNum}</div>
            <div style={{ minWidth: 0 }}>
              <div className="pc-weekday">{panchang ? panchang.weekday.name : '—'}</div>
              <div className="pc-lunar-meta">
                {panchang ? (
                  <>
                    <div>{panchang.epoch.purnimanta_month} · {panchang.epoch.samvatsara} (Shaka {panchang.epoch.shaka_samvat})</div>
                    <div>{panchang.pancha_anga.tithi.paksha} paksha · Amanta: {panchang.epoch.amanta_month}</div>
                    <div>{placeName.split(',')[0]} · {method === 'SURYA_SIDDHANTA' ? 'Surya Siddhanta' : 'Drik Ganita'}</div>
                  </>
                ) : (
                  <div>Computing Panchang for {placeName}...</div>
                )}
              </div>
            </div>
          </div>

          <div className="pc-fest-line">
            {todayFest ? (
              <span>{todayFest.title}</span>
            ) : nextFest ? (
              <span className="pc-fest-next">
                Next, {formatShortDate(nextFest.date)}: {nextFest.title}
              </span>
            ) : null}
          </div>

          {panchang && (
            <>
              {/* 2x3 Five Limbs + Sun/Moon Grid */}
              <div className="pc-limbs">
                <div className="pc-limb-cell">
                  <div className="pc-limb-label">Tithi</div>
                  <div className="pc-limb-val">{panchang.pancha_anga.tithi.name}</div>
                  <div className="pc-limb-sub">
                    until {panchang.pancha_anga.tithi.end_time}, then {panchang.pancha_anga.tithi.next_name}
                  </div>
                </div>
                <div className="pc-limb-cell">
                  <div className="pc-limb-label">Nakshatra</div>
                  <div className="pc-limb-val">{panchang.pancha_anga.nakshatra.name}</div>
                  <div className="pc-limb-sub">
                    until {panchang.pancha_anga.nakshatra.end_time}, then {panchang.pancha_anga.nakshatra.next_name}
                  </div>
                </div>
                <div className="pc-limb-cell">
                  <div className="pc-limb-label">Yoga</div>
                  <div className="pc-limb-val">{panchang.pancha_anga.yoga.name}</div>
                  <div className="pc-limb-sub">
                    until {panchang.pancha_anga.yoga.end_time}, then {panchang.pancha_anga.yoga.next_name}
                  </div>
                </div>
                <div className="pc-limb-cell">
                  <div className="pc-limb-label">Karana</div>
                  <div className="pc-limb-val">{panchang.pancha_anga.karanas[0]?.name ?? '—'}</div>
                  <div className="pc-limb-sub">
                    {panchang.pancha_anga.karanas[0]
                      ? `until ${panchang.pancha_anga.karanas[0].end_time}${panchang.pancha_anga.karanas[1] ? `, then ${panchang.pancha_anga.karanas[1].name}` : ''}`
                      : '—'}
                  </div>
                </div>
                <div className="pc-limb-cell">
                  <div className="pc-limb-label">Sun</div>
                  <div className="pc-limb-val">Rise {panchang.astronomy.sunrise}</div>
                  <div className="pc-limb-sub">Set {panchang.astronomy.sunset}</div>
                </div>
                <div className="pc-limb-cell">
                  <div className="pc-limb-label">Moon</div>
                  <div className="pc-limb-val">Rise {panchang.astronomy.moonrise}</div>
                  <div className="pc-limb-sub">Set {panchang.astronomy.moonset}</div>
                </div>
              </div>

              {/* 3-Column Inauspicious Box */}
              <div className="pc-inausp-boxes">
                <div className={`pc-inausp-box ${rahuNow ? 'active-now' : ''}`}>
                  <div className="pc-inausp-head">Rahu {rahuNow && <span className="pc-now-tag">Now</span>}</div>
                  <div className="pc-inausp-time">{rahu}</div>
                </div>
                <div className={`pc-inausp-box ${yamaNow ? 'active-now' : ''}`}>
                  <div className="pc-inausp-head">Yama {yamaNow && <span className="pc-now-tag">Now</span>}</div>
                  <div className="pc-inausp-time">{yama}</div>
                </div>
                <div className={`pc-inausp-box ${gulikaNow ? 'active-now' : ''}`}>
                  <div className="pc-inausp-head">Gulika {gulikaNow && <span className="pc-now-tag">Now</span>}</div>
                  <div className="pc-inausp-time">{gulika}</div>
                </div>
              </div>

              {/* Live Active Slot Banner */}
              {isToday && activeSlot && activeSlotMeta && (
                <div className={`pc-now-banner ${activeSlotMeta.tone}`}>
                  <span>
                    {activeSlotMeta.label} · {activeSlot.name}
                    {rahuNow ? ' (Rahu Kaal active)' : yamaNow ? ' (Yamagandam active)' : gulikaNow ? ' (Gulika active)' : ''}
                  </span>
                  <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: '0.78rem' }}>{activeSlot.range}</span>
                </div>
              )}

              {/* Concise Summary Notes */}
              <div className="pc-sheet-notes">
                <div><strong>Abhijit Muhurta:</strong> {abhijit}</div>
                {durMuhurtams.length > 0 && (
                  <div><span className="warn-lbl">Dur Muhurtam:</span> {durMuhurtams.join(' · ')}</div>
                )}
                {varjyams.length > 0 && (
                  <div><span className="warn-lbl">Varjyam:</span> {varjyams.join(' · ')}</div>
                )}
                <div><strong>Anandadi Yoga:</strong> {panchang.yogas_and_shool.anandadi_yoga}</div>
                <div><strong>Disha Shool:</strong> {panchang.yogas_and_shool.disha_shool}</div>
                <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => onNavigate({ tab: 'panchang', panchangView: 'DAILY' })}
                  >
                    Full Panchang <ArrowRight size={13} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => onNavigate({ tab: 'panchang', panchangView: 'MONTHLY' })}
                  >
                    Month Grid
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={onOpenBirthForm}
                  >
                    Janam Kundli
                  </button>
                </div>
              </div>
            </>
          )}
        </article>

        {/* Right Column: Slot-by-Slot Timeline */}
        <section className="pc-leaf">
          <div className="pc-leaf-head">
            <div>
              <h2>Good and bad times, slot by slot</h2>
              <div className="pc-leaf-sub">
                From sunrise to next sunrise · {slotMode === 'CHOGHADIYA' ? 'Choghadiya' : 'Gowri Panchangam'} ({placeName.split(',')[0]})
              </div>
            </div>
            <div className="pc-lang-pill" style={{ background: 'var(--bg-subtle)' }}>
              <button
                type="button"
                className={`pc-lang-btn ${slotMode === 'CHOGHADIYA' ? 'active' : ''}`}
                onClick={() => setSlotMode('CHOGHADIYA')}
              >
                Choghadiya
              </button>
              <button
                type="button"
                className={`pc-lang-btn ${slotMode === 'GOWRI' ? 'active' : ''}`}
                onClick={() => setSlotMode('GOWRI')}
              >
                Gowri
              </button>
            </div>
          </div>

          {!panchang ? (
            <p style={{ color: 'var(--muted)' }}>Loading today&apos;s Choghadiya and Gowri slots...</p>
          ) : (
            <div>
              <div className="pc-slot-group-title">Daytime ({panchang.astronomy.sunrise} – {panchang.astronomy.sunset})</div>
              {daySlots.map((slot, i) => {
                const meta = classifySlot(slot.quality);
                const active = isNowInRange(slot.range, localNowMin, isToday);
                return (
                  <div key={`d-${i}`} className={`pc-slot-row ${active ? 'now' : ''}`}>
                    <div className="pc-slot-time">{slot.range}</div>
                    <div>
                      <span className={`pc-status-${meta.tone}`}>{meta.label}</span>
                      {' · '}
                      <span>{slot.name}</span>
                      {slot.quality && <span style={{ color: 'var(--muted)', fontSize: '0.78rem' }}> — {slot.quality}</span>}
                      {active && <span className="pc-now-tag">Now</span>}
                    </div>
                  </div>
                );
              })}

              <div className="pc-slot-group-title">Nighttime (After {panchang.astronomy.sunset})</div>
              {nightSlots.map((slot, i) => {
                const meta = classifySlot(slot.quality);
                const active = isNowInRange(slot.range, localNowMin, isToday);
                return (
                  <div key={`n-${i}`} className={`pc-slot-row ${active ? 'now' : ''}`}>
                    <div className="pc-slot-time">{slot.range}</div>
                    <div>
                      <span className={`pc-status-${meta.tone}`}>{meta.label}</span>
                      {' · '}
                      <span>{slot.name}</span>
                      {slot.quality && <span style={{ color: 'var(--muted)', fontSize: '0.78rem' }}> — {slot.quality}</span>}
                      {active && <span className="pc-now-tag">Now</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Lower Almanac Grid: Upcoming Festivals, Live Sky, Daily Rashifal */}
      <div className="dp-almanac-grid">
        {/* Upcoming Vrats & Festivals */}
        <article className="dp-card">
          <div className="dp-card-head">
            <h3><Calendar size={16} /> Upcoming Vrats &amp; Festivals</h3>
            <span className="badge badge-neutral">10 Traditions</span>
          </div>
          <div className="dp-card-body">
            {festLoading ? (
              <p style={{ color: 'var(--muted)' }}>Loading upcoming observances...</p>
            ) : upcomingEvents.length === 0 ? (
              <p style={{ color: 'var(--muted)' }}>No upcoming observances found.</p>
            ) : (
              <div>
                {upcomingEvents.map((ev, idx) => (
                  <div key={`${ev.date}-${ev.title}-${idx}`} className="dp-kv-row">
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: '0.84rem', color: 'var(--kumkum)' }}>{ev.title}</strong>
                      <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                        {ev.cat} · {ev.purnimanta_month}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: '0.79rem', fontWeight: 700 }}>{ev.date}</div>
                      <div style={{ fontSize: '0.69rem', color: 'var(--muted)' }}>{daysUntil(ev.date, selectedDate)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="dp-card-foot">
            <button type="button" className="btn btn-sm" onClick={() => onNavigate({ tab: 'panchang', panchangView: 'FESTIVALS', panchangFestFilter: 'EKADASHI' })}>
              Ekadashi Dates
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate({ tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'ALL' })}>
              All Festivals <ArrowRight size={13} />
            </button>
          </div>
        </article>

        {/* Live Sky (9 Grahas Now) */}
        <article className="dp-card">
          <div className="dp-card-head">
            <h3><Globe2 size={16} /> Planetary Positions Now</h3>
            {sky && (
              <span className="badge badge-neutral">
                {sky.moon_phase.name} · {sky.moon_phase.illumination_pct}%
              </span>
            )}
          </div>
          <div className="dp-card-body">
            {!sky ? (
              <p style={{ color: 'var(--muted)' }}>Calculating live ephemeris...</p>
            ) : (
              <div>
                {sky.planets.map((p) => (
                  <div key={p.planet} className="dp-kv-row">
                    <span className="dp-kv-key">
                      {p.planet}{' '}
                      {p.is_retrograde && (
                        <span className="badge badge-watch" style={{ fontSize: '0.6rem', padding: '0 4px' }}>Vakri</span>
                      )}
                    </span>
                    <span className="dp-kv-val" style={{ fontSize: '0.81rem' }}>
                      {p.vedic_sign} {p.vedic_dms} <span style={{ color: 'var(--muted)', fontWeight: 500 }}>· {p.nakshatra}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="dp-card-foot">
            <button type="button" className="btn btn-sm" onClick={() => onNavigate({ tab: 'calculators', calcSub: 'DUAL' })}>
              Vedic vs Western
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate({ tab: 'calculators', calcSub: 'SKY' })}>
              Transits &amp; Eclipses <ArrowRight size={13} />
            </button>
          </div>
        </article>
      </div>

      {/* Daily Rashifal Leaf */}
      <article className="dp-card" style={{ marginTop: 20 }}>
        <div className="dp-card-head">
          <h3><Sparkles size={16} /> Rashifal for Today (12 Signs)</h3>
          {rashifal && <span className="badge badge-support">Moon in {rashifal.moon_sign_today}</span>}
        </div>
        <div className="dp-card-body">
          {!rashifal ? (
            <p style={{ color: 'var(--muted)' }}>Loading today&apos;s Gochara Rashifal...</p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 10 }}>
              {rashifal.rashis.map((r) => (
                <div key={r.sign} style={{ borderTop: '1px solid var(--hair)', paddingTop: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <strong style={{ fontSize: '0.85rem', color: 'var(--ink)' }}>
                      {r.sign} ({r.sanskrit})
                    </strong>
                    <span className={`badge ${r.verdict === 'FAVORABLE' ? 'badge-support' : r.verdict === 'CAUTIOUS' ? 'badge-friction' : 'badge-watch'}`} style={{ fontSize: '0.66rem' }}>
                      {r.score}/100
                    </span>
                  </div>
                  <div style={{ fontSize: '0.77rem', color: 'var(--muted)', marginTop: 2 }}>
                    {r.theme} — {r.focus}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="dp-card-foot">
          <button type="button" className="btn btn-sm" onClick={() => onNavigate({ tab: 'calculators', calcSub: 'NUMEROLOGY' })}>
            Numerology &amp; Lo Shu
          </button>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate({ tab: 'calculators', calcSub: 'RASHIFAL' })}>
            Full Rashifal <ArrowRight size={13} />
          </button>
        </div>
      </article>

      {/* Quick Feature Strip */}
      <div
        className="pc-leaf"
        style={{
          marginTop: 20,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
          gap: 12,
        }}
      >
        {[
          { label: 'Bhrigu Nandi Nadi Report', sub: '11 life areas & remedies', icon: FileText, route: { tab: 'nadi_report' } as NavRoute },
          { label: 'Janam Kundli & Yogas', sub: 'D1–D60, Shadbala, KP', icon: Compass, route: { tab: 'charts' } as NavRoute },
          { label: 'Kundli Matching', sub: '36-point Ashta Koota', icon: HeartHandshake, route: { tab: 'matchmaking' } as NavRoute },
          { label: 'Month Calendar & Festivals', sub: '10 Indian traditions', icon: Clock, route: { tab: 'panchang', panchangView: 'MONTHLY' } as NavRoute },
          { label: 'Baby Names & Ghati', sub: '108 Nakshatra Aksharas', icon: Sparkles, route: { tab: 'calculators', calcSub: 'BABY_GHATI' } as NavRoute },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.label}
              type="button"
              onClick={() => onNavigate(tile.route)}
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                background: 'transparent',
                border: '1.5px solid var(--ink)',
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
            >
              <strong style={{ fontSize: '0.84rem', color: 'var(--kumkum)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Icon size={14} /> {tile.label}
              </strong>
              <span style={{ fontSize: '0.74rem', color: 'var(--muted)' }}>{tile.sub}</span>
            </button>
          );
        })}
      </div>

      <AdSlot slotId={(import.meta.env.VITE_ADSENSE_HOME_SLOT as string | undefined) ?? ''} format="horizontal" />
    </div>
  );
}
