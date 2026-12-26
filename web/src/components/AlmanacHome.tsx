import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Clock,
  Compass,
  FileText,
  Globe2,
  HeartHandshake,
  MapPin,
  Sparkles,
  Sun,
} from 'lucide-react';
import { fetchAnnualFestivals, fetchDailyRashifal, fetchFullPanchang, fetchLiveSky } from '../api';
import type { AnnualFestivalsData, DailyRashifalResult, FullPanchangData, LiveSkyResult } from '../types';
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
  { label: 'Rajouri, J&K', placeName: 'Rajouri, Jammu & Kashmir, India', lat: 33.3778, lon: 74.3152, tz: 'Asia/Kolkata' },
  { label: 'New Delhi', placeName: 'New Delhi, Delhi, India', lat: 28.6139, lon: 77.209, tz: 'Asia/Kolkata' },
  { label: 'Jammu', placeName: 'Jammu, Jammu & Kashmir, India', lat: 32.7266, lon: 74.857, tz: 'Asia/Kolkata' },
  { label: 'Hyderabad', placeName: 'Hyderabad, Telangana, India', lat: 17.385, lon: 78.4867, tz: 'Asia/Kolkata' },
  { label: 'Mumbai', placeName: 'Mumbai, Maharashtra, India', lat: 19.076, lon: 72.8777, tz: 'Asia/Kolkata' },
  { label: 'Chennai', placeName: 'Chennai, Tamil Nadu, India', lat: 13.0827, lon: 80.2707, tz: 'Asia/Kolkata' },
];

function daysUntil(isoDate: string, todayIso: string): string {
  const a = new Date(`${todayIso}T00:00:00Z`).getTime();
  const b = new Date(`${isoDate}T00:00:00Z`).getTime();
  const diff = Math.round((b - a) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  return `in ${diff} days`;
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
  const [panchang, setPanchang] = useState<FullPanchangData | null>(null);
  const [festivalsList, setFestivalsList] = useState<AnnualFestivalsData[]>([]);
  const [festLoading, setFestLoading] = useState(true);
  const [sky, setSky] = useState<LiveSkyResult | null>(null);
  const [rashifal, setRashifal] = useState<DailyRashifalResult | null>(null);
  const [method, setMethod] = useState<'SURYA_SIDDHANTA' | 'DRIK_GANITA'>('SURYA_SIDDHANTA');
  const [now, setNow] = useState(() => new Date());

  const todayIso = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }, [tz]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const year = Number(todayIso.slice(0, 4));
    setFestLoading(true);
    fetchFullPanchang({ date: todayIso, latitude: lat, longitude: lon, iana_timezone: tz, method })
      .then((res) => { if (!cancelled) setPanchang(res); })
      .catch(() => {});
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
      .then((res) => { if (!cancelled) setSky(res); })
      .catch(() => {});
    fetchDailyRashifal(todayIso, tz)
      .then((res) => { if (!cancelled) setRashifal(res); })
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
        if (item.date < todayIso) continue;
        const key = `${item.date}|${item.title}`;
        if (seen.has(key)) continue;
        seen.add(key);
        combined.push(item);
      }
    }
    return combined
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 10);
  }, [festivalsList, todayIso]);

  const localTimeStr = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }).format(now);
    } catch {
      return now.toLocaleTimeString();
    }
  }, [now, tz]);

  const rahu = panchang?.inauspicious_timings.find((x) => x.name === 'Rahu Kalam')?.range ?? '—';
  const abhijit = panchang?.auspicious_timings.find((x) => x.name === 'Abhijit Muhurta')?.range ?? '—';

  return (
    <div style={{ marginTop: 14 }}>
      {/* Classic Almanac Hero Banner */}
      <section className="dp-hero-banner">
        <div>
          <div style={{ fontSize: '0.74rem', letterSpacing: '0.07em', textTransform: 'uppercase', color: '#ffdf88', fontWeight: 600 }}>
            Online Hindu Almanac · Surya Siddhanta &amp; Drik Ganita · All 10 Traditions
          </div>
          <h2 style={{ marginTop: 4 }}>
            {panchang
              ? `${panchang.epoch.purnimanta_month} · ${panchang.pancha_anga.tithi.name}`
              : 'Today’s Panchang & Almanac'}
          </h2>
          <div style={{ fontSize: '0.84rem', color: '#fbe9cf', marginTop: 4 }}>
            {panchang
              ? `${panchang.weekday.name} (${panchang.weekday.sanskrit}), ${panchang.date} · Shaka ${panchang.epoch.shaka_samvat} (${panchang.epoch.samvatsara}) · Vikram ${panchang.epoch.vikram_samvat}`
              : `Loading Panchang for ${placeName}...`}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-sm"
              style={{
                background: method === 'SURYA_SIDDHANTA' ? '#f6b93b' : 'rgba(255,255,255,0.12)',
                color: method === 'SURYA_SIDDHANTA' ? '#440b09' : '#fff9ef',
                borderColor: '#f6b93b',
                fontWeight: 600,
              }}
              onClick={() => setMethod('SURYA_SIDDHANTA')}
            >
              Surya Siddhanta
            </button>
            <button
              type="button"
              className="btn btn-sm"
              style={{
                background: method === 'DRIK_GANITA' ? '#f6b93b' : 'rgba(255,255,255,0.12)',
                color: method === 'DRIK_GANITA' ? '#440b09' : '#fff9ef',
                borderColor: '#f6b93b',
                fontWeight: 600,
              }}
              onClick={() => setMethod('DRIK_GANITA')}
            >
              Drik Ganita
            </button>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-sm"
              style={{ background: '#fff9ef', color: '#68120e', borderColor: '#f6b93b', fontWeight: 600 }}
              onClick={onOpenBirthForm}
            >
              <Compass size={13} /> Open Janam Kundli
            </button>
            <button
              type="button"
              className="btn btn-sm"
              style={{ background: 'rgba(255,255,255,0.12)', color: '#fff9ef', borderColor: 'rgba(255,255,255,0.35)' }}
              onClick={() => onNavigate({ tab: 'matchmaking' })}
            >
              <HeartHandshake size={13} /> Kundli Matching
            </button>
          </div>
        </div>
      </section>

      {/* Quick Location Switcher Strip */}
      <div
        className="panel"
        style={{
          marginTop: 12,
          padding: '10px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.77rem', fontWeight: 600, color: 'var(--maroon)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <MapPin size={13} /> Location:
          </span>
          {QUICK_CITIES.map((c) => {
            const active = Math.abs(lat - c.lat) < 0.02 && Math.abs(lon - c.lon) < 0.02;
            return (
              <button
                key={c.label}
                type="button"
                className={`btn btn-sm ${active ? 'btn-primary' : ''}`}
                style={{ padding: '2px 9px', fontSize: '0.74rem' }}
                onClick={() => onSelectCity(c)}
              >
                {c.label}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          style={{ color: 'var(--maroon)', fontWeight: 600 }}
          onClick={() => onNavigate({ tab: 'panchang', panchangView: 'DAILY' })}
        >
          Search any city worldwide <ArrowRight size={13} />
        </button>
      </div>

      {/* Main Drik-Style 2x2 Almanac Grid */}
      <div className="dp-almanac-grid">
        {/* Card 1: Panchang for Today */}
        <article className="dp-card">
          <div className="dp-card-head">
            <h3><Sun size={17} /> Panchang for Today</h3>
            <span className="badge badge-accent">{method === 'SURYA_SIDDHANTA' ? 'Surya Siddhanta' : 'Drik Ganita'}</span>
          </div>
          <div className="dp-card-body">
            {!panchang ? (
              <p style={{ color: 'var(--ink-muted)' }}>Computing today&apos;s Panchang for {placeName}...</p>
            ) : (
              <div>
                <div className="dp-kv-row"><span className="dp-kv-key">City</span><span className="dp-kv-val">{placeName.split(',')[0]}</span></div>
                <div className="dp-kv-row"><span className="dp-kv-key">Sunrise / Sunset</span><span className="dp-kv-val mono">{panchang.astronomy.sunrise} / {panchang.astronomy.sunset}</span></div>
                <div className="dp-kv-row"><span className="dp-kv-key">Moonrise / Moonset</span><span className="dp-kv-val mono">{panchang.astronomy.moonrise} / {panchang.astronomy.moonset}</span></div>
                <div className="dp-kv-row"><span className="dp-kv-key">Tithi</span><span className="dp-kv-val"><strong>{panchang.pancha_anga.tithi.name}</strong> <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>upto {panchang.pancha_anga.tithi.end_time}</span></span></div>
                <div className="dp-kv-row"><span className="dp-kv-key">Nakshatra</span><span className="dp-kv-val"><strong>{panchang.pancha_anga.nakshatra.name}</strong> <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>upto {panchang.pancha_anga.nakshatra.end_time}</span></span></div>
                <div className="dp-kv-row"><span className="dp-kv-key">Yoga</span><span className="dp-kv-val">{panchang.pancha_anga.yoga.name}</span></div>
                <div className="dp-kv-row"><span className="dp-kv-key">Paksha &amp; Month</span><span className="dp-kv-val">{panchang.pancha_anga.tithi.paksha} · {panchang.epoch.purnimanta_month} (Amanta: {panchang.epoch.amanta_month})</span></div>
                <div className="dp-kv-row"><span className="dp-kv-key" style={{ color: '#1c6b3a' }}>Abhijit Muhurta</span><span className="dp-kv-val mono" style={{ color: '#1c6b3a', fontWeight: 600 }}>{abhijit}</span></div>
                <div className="dp-kv-row"><span className="dp-kv-key" style={{ color: '#a8241d' }}>Rahu Kalam</span><span className="dp-kv-val mono" style={{ color: '#a8241d', fontWeight: 600 }}>{rahu}</span></div>
                <div className="dp-kv-row"><span className="dp-kv-key">Disha Shool</span><span className="dp-kv-val">{panchang.yogas_and_shool.disha_shool}</span></div>
              </div>
            )}
          </div>
          <div className="dp-card-foot">
            <button type="button" className="btn btn-sm" onClick={() => onNavigate({ tab: 'panchang', panchangView: 'MONTHLY' })}>
              Month Calendar
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate({ tab: 'panchang', panchangView: 'DAILY' })}>
              Full Panchang <ArrowRight size={13} />
            </button>
          </div>
        </article>

        {/* Card 2: Upcoming Upavas & Festivals */}
        <article className="dp-card">
          <div className="dp-card-head">
            <h3><Calendar size={17} /> Upcoming Vrats &amp; Festivals</h3>
            <span className="badge badge-neutral">10 Traditions</span>
          </div>
          <div className="dp-card-body">
            {festLoading ? (
              <p style={{ color: 'var(--ink-muted)' }}>Loading upcoming observances...</p>
            ) : upcomingEvents.length === 0 ? (
              <p style={{ color: 'var(--ink-muted)' }}>No upcoming observances found.</p>
            ) : (
              <div>
                {upcomingEvents.map((ev, idx) => (
                  <div key={`${ev.date}-${ev.title}-${idx}`} className="dp-kv-row">
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ fontSize: '0.82rem', color: 'var(--maroon-dark)' }}>{ev.title}</strong>
                      <div style={{ fontSize: '0.71rem', color: 'var(--ink-muted)' }}>
                        {ev.cat} · {ev.purnimanta_month}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div className="mono" style={{ fontSize: '0.76rem', fontWeight: 600 }}>{ev.date}</div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--accent-ink)' }}>{daysUntil(ev.date, todayIso)}</div>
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

        {/* Card 3: Live Sky (9 Grahas Right Now) */}
        <article className="dp-card">
          <div className="dp-card-head">
            <h3><Globe2 size={17} /> Planetary Positions Now</h3>
            {sky && (
              <span className="badge badge-neutral">
                {sky.moon_phase.name} · {sky.moon_phase.illumination_pct}%
              </span>
            )}
          </div>
          <div className="dp-card-body">
            {!sky ? (
              <p style={{ color: 'var(--ink-muted)' }}>Calculating live ephemeris...</p>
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
                    <span className="dp-kv-val mono" style={{ fontSize: '0.78rem' }}>
                      {p.vedic_sign} {p.vedic_dms} <span style={{ color: 'var(--ink-muted)' }}>· {p.nakshatra}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="dp-card-foot">
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
              <Clock size={12} style={{ verticalAlign: 'middle' }} /> {localTimeStr} ({tz})
            </span>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate({ tab: 'calculators', calcSub: 'SKY' })}>
              Transits &amp; Eclipses <ArrowRight size={13} />
            </button>
          </div>
        </article>

        {/* Card 4: Daily Rashifal (All 12 Signs) */}
        <article className="dp-card">
          <div className="dp-card-head">
            <h3><Sparkles size={17} /> Rashifal for Today (12 Signs)</h3>
            {rashifal && <span className="badge badge-support">Moon in {rashifal.moon_sign_today}</span>}
          </div>
          <div className="dp-card-body" style={{ maxHeight: 330, overflowY: 'auto' }}>
            {!rashifal ? (
              <p style={{ color: 'var(--ink-muted)' }}>Loading today&apos;s Gochara Rashifal...</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {rashifal.rashis.map((r) => (
                  <div key={r.sign} className="panel-subtle" style={{ padding: '7px 10px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <strong style={{ fontSize: '0.82rem', color: 'var(--maroon-dark)' }}>
                        {r.sign} ({r.sanskrit})
                      </strong>
                      <span className={`badge ${r.verdict === 'FAVORABLE' ? 'badge-support' : r.verdict === 'CAUTIOUS' ? 'badge-friction' : 'badge-watch'} mono`} style={{ fontSize: '0.66rem' }}>
                        {r.score}/100
                      </span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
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
      </div>

      {/* Quick Feature Strip */}
      <div
        className="panel"
        style={{
          marginTop: 16,
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: 10,
        }}
      >
        {[
          { label: 'Bhrigu Nandi Nadi Report', sub: '11 life areas & remedies', icon: FileText, route: { tab: 'nadi_report' } as NavRoute },
          { label: 'Janam Kundli & Yogas', sub: 'D1–D60, Shadbala, KP', icon: Compass, route: { tab: 'charts' } as NavRoute },
          { label: 'Kundli Matching', sub: '36-point Ashta Koota', icon: HeartHandshake, route: { tab: 'matchmaking' } as NavRoute },
          { label: 'Muhurta & Choghadiya', sub: 'Gowri, Hora & Lagna', icon: Clock, route: { tab: 'panchang', panchangView: 'DAILY', panchangTable: 'GOWRI' } as NavRoute },
          { label: 'Baby Names & Ghati', sub: '108 Nakshatra Aksharas', icon: Sparkles, route: { tab: 'calculators', calcSub: 'BABY_GHATI' } as NavRoute },
        ].map((tile) => {
          const Icon = tile.icon;
          return (
            <button
              key={tile.label}
              type="button"
              onClick={() => onNavigate(tile.route)}
              className="panel-subtle"
              style={{
                textAlign: 'left',
                cursor: 'pointer',
                border: '1px solid var(--border-strong)',
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
              }}
            >
              <strong style={{ fontSize: '0.84rem', color: 'var(--maroon)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Icon size={14} /> {tile.label}
              </strong>
              <span style={{ fontSize: '0.73rem', color: 'var(--ink-secondary)' }}>{tile.sub}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
