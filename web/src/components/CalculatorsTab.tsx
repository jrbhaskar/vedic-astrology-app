import { useEffect, useState } from 'react';
import { Baby, Calculator, Clock, Globe2, Moon, Sparkles, Sun } from 'lucide-react';
import {
  fetchBabyNames,
  fetchDailyRashifal,
  fetchDualZodiac,
  fetchEclipses,
  fetchLiveSky,
  fetchNumerology,
} from '../api';
import type {
  AnalysisResponse,
  BabyNamesResult,
  BirthInput,
  DailyRashifalResult,
  DualZodiacResult,
  EclipsesResult,
  LiveSkyResult,
  NumerologyResult,
} from '../types';

interface CalculatorsTabProps {
  form: BirthInput;
  chart: AnalysisResponse | null;
  initialSub?: CalcSubTab;
  navNonce?: number;
}

type CalcSubTab = 'RASHIFAL' | 'SKY' | 'NUMEROLOGY' | 'BABY_GHATI' | 'DUAL';

export function CalculatorsTab({ form, chart, initialSub, navNonce }: CalculatorsTabProps) {
  const [sub, setSub] = useState<CalcSubTab>(initialSub ?? 'RASHIFAL');

  useEffect(() => {
    if (initialSub) setSub(initialSub);
  }, [initialSub, navNonce]);

  // Rashifal
  const [rashifal, setRashifal] = useState<DailyRashifalResult | null>(null);
  const [rashiDate, setRashiDate] = useState(new Date().toISOString().slice(0, 10));

  // Live Sky & Eclipses
  const [sky, setSky] = useState<LiveSkyResult | null>(null);
  const [eclipses, setEclipses] = useState<EclipsesResult | null>(null);
  const [ecYear, setEcYear] = useState(new Date().getFullYear());

  // Numerology & Lo Shu Grid
  const [numName, setNumName] = useState(form.full_name || 'Native');
  const [numDob, setNumDob] = useState(form.birth_date || '1992-08-14');
  const [luckyInput, setLuckyInput] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [partnerDob, setPartnerDob] = useState('');
  const [numRes, setNumRes] = useState<NumerologyResult | null>(null);

  // Baby names & Ghati converter
  const [babyQuery, setBabyQuery] = useState('');
  const [babyData, setBabyData] = useState<BabyNamesResult | null>(null);
  const [hoursInput, setHoursInput] = useState('1.5');

  // Dual Zodiac
  const [dual, setDual] = useState<DualZodiacResult | null>(null);

  const [loading, setLoading] = useState(false);

  const loadRashifal = (d = rashiDate) => {
    setLoading(true);
    fetchDailyRashifal(d, form.iana_timezone || 'Asia/Kolkata')
      .then(setRashifal)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const loadSkyAndEclipses = (yr = ecYear) => {
    setLoading(true);
    Promise.all([
      fetchLiveSky(form.latitude, form.longitude, form.iana_timezone || 'Asia/Kolkata'),
      fetchEclipses(yr, form.iana_timezone || 'Asia/Kolkata'),
    ])
      .then(([s, e]) => {
        setSky(s);
        setEclipses(e);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const runNumerology = () => {
    if (!numName.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(numDob)) return;
    setLoading(true);
    fetchNumerology({
      full_name: numName.trim(),
      birth_date: numDob,
      lucky_input: luckyInput.trim(),
      partner_name: partnerName.trim(),
      partner_dob: partnerDob.trim(),
    })
      .then(setNumRes)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const loadBabyNames = (q = babyQuery) => {
    fetchBabyNames(q).then(setBabyData).catch(() => {});
  };

  const loadDual = () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(form.birth_date)) return;
    setLoading(true);
    fetchDualZodiac(form)
      .then(setDual)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadRashifal(rashiDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (sub === 'SKY' && !sky) loadSkyAndEclipses(ecYear);
    if (sub === 'NUMEROLOGY' && !numRes) runNumerology();
    if (sub === 'BABY_GHATI' && !babyData) loadBabyNames('');
    if (sub === 'DUAL' && !dual && chart) loadDual();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub, chart]);

  // Ghati conversion (1 Ghati = 24 min; 1 Pal = 24 sec; 1 Vighati = 24 sec)
  const hrsVal = Number.parseFloat(hoursInput);
  const totalMin = Number.isFinite(hrsVal) ? hrsVal * 60 : 0;
  const ghatis = Math.floor(totalMin / 24);
  const remMin = totalMin - ghatis * 24;
  const pals = Math.floor((remMin * 60) / 24);

  return (
    <div className="section-stack">
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2>Calculators, Daily Rashifal &amp; Live Sky</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
              12-Rashi Gochara Rashifal, Live Grahas &amp; Eclipses, Numerology &amp; Lo Shu Grid, Baby Name Aksharas, Ghati converter, and Vedic vs Western comparison.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {([
              { id: 'RASHIFAL', label: 'Daily Rashifal (12)', icon: Sun },
              { id: 'SKY', label: 'Live Sky & Eclipses', icon: Globe2 },
              { id: 'NUMEROLOGY', label: 'Numerology & Lo Shu', icon: Calculator },
              { id: 'BABY_GHATI', label: 'Baby Names & Ghati', icon: Baby },
              { id: 'DUAL', label: 'Vedic vs Western & Returns', icon: Sparkles },
            ] as { id: CalcSubTab; label: string; icon: typeof Sun }[]).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`btn btn-sm ${sub === t.id ? 'btn-primary' : ''}`}
                  onClick={() => setSub(t.id)}
                >
                  <Icon size={13} /> {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ---------------- DAILY 12-RASHI RASHIFAL ---------------- */}
      {sub === 'RASHIFAL' && (
        <div className="panel">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <div>
              <h2>Daily Rashifal — All 12 Moon Signs (Gochara)</h2>
              {rashifal && (
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                  Sky on <strong>{rashifal.date}</strong>: Moon in <strong>{rashifal.moon_sign_today}</strong> · Jupiter in <strong>{rashifal.jupiter_sign_today}</strong> · Saturn in <strong>{rashifal.saturn_sign_today}</strong>
                </p>
              )}
            </div>
            <input
              type="date"
              value={rashiDate}
              onChange={(e) => {
                if (/^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) {
                  setRashiDate(e.target.value);
                  loadRashifal(e.target.value);
                }
              }}
              style={{ width: 155 }}
              aria-label="Rashifal date"
            />
          </div>

          {loading && !rashifal && <p style={{ color: 'var(--ink-muted)' }}>Computing live Gochara Rashifal...</p>}
          {rashifal && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                {rashifal.rashis.map((r) => (
                  <div key={r.sign} className="panel-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong>{r.sign} ({r.sanskrit})</strong>
                      <span className={`badge ${r.verdict === 'FAVORABLE' ? 'badge-support' : r.verdict === 'CAUTIOUS' ? 'badge-friction' : 'badge-watch'} mono`}>
                        {r.score}/100 · {r.verdict}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent-ink)' }}>
                      Moon in H{r.moon_house}: {r.theme}
                    </div>
                    <div style={{ fontSize: '0.77rem', color: 'var(--ink-secondary)' }}>• {r.focus}</div>
                    <div style={{ fontSize: '0.77rem', color: r.is_chandrashtama ? '#b83c2b' : 'var(--ink-muted)' }}>△ {r.caution}</div>
                    <div style={{ fontSize: '0.71rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                      Lucky color: <strong>{r.lucky_color}</strong> · Number: <strong className="mono">{r.lucky_number}</strong>
                    </div>
                  </div>
                ))}
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 10 }}>{rashifal.note}</p>
            </>
          )}
        </div>
      )}

      {/* ---------------- LIVE SKY & ECLIPSES ---------------- */}
      {sub === 'SKY' && (
        <>
          {sky && (
            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                <div>
                  <h2>The Sky Right Now (9 Grahas)</h2>
                  <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>
                    As of <strong>{sky.as_of_local}</strong> ({sky.timezone}) · Lahiri Ayanamsa <span className="mono">{sky.ayanamsa_deg}°</span>
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className="badge badge-neutral">
                    <Moon size={12} /> {sky.moon_phase.name} ({sky.moon_phase.illumination_pct}%)
                  </span>
                  <span className={`badge ${sky.mercury_retrograde ? 'badge-friction' : 'badge-support'}`}>
                    Mercury: {sky.mercury_retrograde ? 'Retrograde' : 'Direct'}
                  </span>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>Graha</th><th>Vedic (Sidereal)</th><th>Western (Tropical)</th><th>Nakshatra</th><th>Speed / Day</th><th>Motion</th></tr>
                  </thead>
                  <tbody>
                    {sky.planets.map((p) => (
                      <tr key={p.planet}>
                        <td><strong>{p.planet}</strong></td>
                        <td>{p.vedic_sign} <span className="mono" style={{ color: 'var(--ink-muted)' }}>{p.vedic_dms}</span></td>
                        <td>{p.western_sign}</td>
                        <td>{p.nakshatra} P{p.pada}</td>
                        <td className="mono">{p.speed_deg_day}°</td>
                        <td>
                          <span className={`badge ${p.is_retrograde ? 'badge-watch' : 'badge-support'}`}>
                            {p.is_retrograde ? 'Retrograde' : 'Direct'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h3 style={{ marginTop: 14, marginBottom: 6 }}>Upcoming Planetary Sign Ingresses (Next 12 Months)</h3>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {sky.upcoming_ingresses.map((ing, i) => (
                  <span key={i} className="badge badge-neutral mono" style={{ fontSize: '0.73rem' }}>
                    {ing.date}: <strong>{ing.planet}</strong> {ing.from_sign} → {ing.to_sign}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <h2>Solar &amp; Lunar Eclipses (Grahan) — {ecYear}</h2>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <button type="button" className="btn btn-sm" onClick={() => { const y = ecYear - 1; setEcYear(y); loadSkyAndEclipses(y); }}>
                  {ecYear - 1}
                </button>
                <span className="mono"><strong>{ecYear}</strong></span>
                <button type="button" className="btn btn-sm" onClick={() => { const y = ecYear + 1; setEcYear(y); loadSkyAndEclipses(y); }}>
                  {ecYear + 1}
                </button>
              </div>
            </div>
            {eclipses && (
              <>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Date</th><th>Local Peak</th><th>Eclipse</th><th>Sidereal Sign</th><th>Nakshatra</th></tr></thead>
                    <tbody>
                      {eclipses.eclipses.map((ec, i) => (
                        <tr key={i}>
                          <td className="mono"><strong>{ec.date}</strong></td>
                          <td className="mono">{ec.local_peak}</td>
                          <td>
                            <span className={`badge ${ec.kind === 'SOLAR' ? 'badge-watch' : 'badge-accent'}`}>{ec.sanskrit}</span>{' '}
                            {ec.type}
                          </td>
                          <td>{ec.sign}</td>
                          <td>{ec.nakshatra}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 8 }}>{eclipses.note}</p>
              </>
            )}
          </div>
        </>
      )}

      {/* ---------------- NUMEROLOGY & LO SHU GRID ---------------- */}
      {sub === 'NUMEROLOGY' && (
        <>
          <div className="panel">
            <h2>Numerology, Lo Shu Grid, Lucky Number &amp; Compatibility</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, marginTop: 10 }}>
              <div className="field">
                <label htmlFor="num-name">Full Name</label>
                <input id="num-name" type="text" value={numName} onChange={(e) => setNumName(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="num-dob">Date of Birth</label>
                <input id="num-dob" type="date" value={numDob} onChange={(e) => setNumDob(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="num-lucky">Mobile / Vehicle / House #</label>
                <input id="num-lucky" type="text" placeholder="e.g. JK11AB1234" value={luckyInput} onChange={(e) => setLuckyInput(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="num-pname">Partner Name (Optional)</label>
                <input id="num-pname" type="text" placeholder="Partner name" value={partnerName} onChange={(e) => setPartnerName(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="num-pdob">Partner DOB (Optional)</label>
                <input id="num-pdob" type="date" value={partnerDob} onChange={(e) => setPartnerDob(e.target.value)} />
              </div>
            </div>
            <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 10 }} onClick={runNumerology} disabled={loading}>
              <Calculator size={14} /> Calculate Numerology
            </button>
          </div>

          {numRes && (
            <>
              <div className="timing-ribbon">
                <div className="stat-tile">
                  <div className="stat-label">Mulank (Psychic / Driver)</div>
                  <div className="stat-value mono">{numRes.mulank.number} — {numRes.mulank.planet}</div>
                  <div className="stat-sub">{numRes.mulank.meaning}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Bhagyank (Life Path / Destiny)</div>
                  <div className="stat-value mono">{numRes.bhagyank.display} — {numRes.bhagyank.planet}</div>
                  <div className="stat-sub">Compound: {numRes.bhagyank.compound}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Chaldean Name Number</div>
                  <div className="stat-value mono">{numRes.name_numerology.chaldean_root} ({numRes.name_numerology.chaldean_compound})</div>
                  <div className="stat-sub">Ruler: {numRes.name_numerology.chaldean_planet}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Personal Year / Month / Day</div>
                  <div className="stat-value mono">
                    Y{numRes.personal_cycle.personal_year.number} · M{numRes.personal_cycle.personal_month.number} · D{numRes.personal_cycle.personal_day.number}
                  </div>
                  <div className="stat-sub">{numRes.personal_cycle.personal_year.meaning}</div>
                </div>
              </div>

              <div className="two-col" style={{ gap: 12 }}>
                <div className="panel">
                  <h2>Lo Shu Grid (3×3 DOB Square)</h2>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, maxWidth: 260, margin: '10px 0' }}>
                    {numRes.lo_shu_grid.layout.flat().map((cell) => (
                      <div
                        key={cell.number}
                        style={{
                          padding: 12,
                          textAlign: 'center',
                          borderRadius: 8,
                          border: cell.count > 0 ? '2px solid var(--accent)' : '1px dashed var(--border)',
                          background: cell.count > 0 ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                        }}
                      >
                        <div className="mono" style={{ fontSize: '1.1rem', fontWeight: 700 }}>
                          {cell.count > 0 ? String(cell.number).repeat(cell.count) : '—'}
                        </div>
                        <div style={{ fontSize: '0.66rem', color: 'var(--ink-muted)' }}>#{cell.number} · {cell.planet}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                    <strong>Missing:</strong> {numRes.lo_shu_grid.missing.length ? numRes.lo_shu_grid.missing.join(', ') : 'None (complete grid!)'} ·{' '}
                    <strong>Friendly:</strong> {numRes.friendly_numbers.join(', ')}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 10 }}>
                    {numRes.lo_shu_grid.planes.map((pl) => (
                      <div key={pl.name} style={{ fontSize: '0.78rem', display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                        <span><strong>{pl.name}</strong> ({pl.numbers.join('-')})</span>
                        <span className={`badge ${pl.completed ? 'badge-support' : 'badge-neutral'}`}>
                          {pl.completed ? 'Active' : 'Partial'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="panel">
                  <h2>Pythagorean, Lucky # &amp; Compatibility</h2>
                  <div style={{ fontSize: '0.82rem', display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                    <div className="panel-subtle">
                      <strong>Expression:</strong> {numRes.name_numerology.pythagorean_expression} ·{' '}
                      <strong>Soul Urge:</strong> {numRes.name_numerology.soul_urge} ·{' '}
                      <strong>Personality:</strong> {numRes.name_numerology.personality}
                    </div>
                    {numRes.karmic_debts.length > 0 && (
                      <div className="panel-subtle" style={{ color: '#b45309' }}>
                        {numRes.karmic_debts.map((kd, i) => <div key={i}>• {kd}</div>)}
                      </div>
                    )}
                    {numRes.lucky_number_check && (
                      <div className="panel-subtle">
                        <strong>{numRes.lucky_number_check.input}</strong> → Root <strong className="mono">{numRes.lucky_number_check.root}</strong> ({numRes.lucky_number_check.planet}) ·{' '}
                        <span className={`badge ${numRes.lucky_number_check.verdict === 'FAVORABLE' ? 'badge-support' : 'badge-watch'}`}>
                          {numRes.lucky_number_check.verdict}
                        </span>
                        <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                          vs Mulank: {numRes.lucky_number_check.vs_mulank.score}/100 · vs Bhagyank: {numRes.lucky_number_check.vs_bhagyank.score}/100
                        </div>
                      </div>
                    )}
                    {numRes.compatibility && (
                      <div className="panel-subtle">
                        <strong>Compatibility with {numRes.compatibility.partner_name}:</strong>{' '}
                        <span className="mono">{numRes.compatibility.overall_score}/100</span>
                        <div style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                          Partner Mulank {numRes.compatibility.partner_mulank}, Bhagyank {numRes.compatibility.partner_bhagyank} · {numRes.compatibility.bhagyank_match.note}
                        </div>
                      </div>
                    )}
                  </div>
                  <p style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', marginTop: 10 }}>{numRes.note}</p>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* ---------------- BABY NAMES & GHATI CONVERTER ---------------- */}
      {sub === 'BABY_GHATI' && (
        <div className="two-col" style={{ gap: 12 }}>
          <div className="panel">
            <h2>Nakshatra Baby Name Syllables (108 Aksharas)</h2>
            <div className="field" style={{ marginTop: 8, marginBottom: 10 }}>
              <label htmlFor="baby-q">Search Nakshatra or syllable (e.g. Rohini, Ashwini, Ka)</label>
              <input
                id="baby-q"
                type="text"
                value={babyQuery}
                onChange={(e) => {
                  setBabyQuery(e.target.value);
                  loadBabyNames(e.target.value);
                }}
              />
            </div>
            {babyData && (
              <div className="table-wrap" style={{ maxHeight: 420, overflowY: 'auto' }}>
                <table className="data-table">
                  <thead><tr><th>#</th><th>Nakshatra</th><th>Lord</th><th>P1</th><th>P2</th><th>P3</th><th>P4</th></tr></thead>
                  <tbody>
                    {babyData.items.map((item) => (
                      <tr key={item.index}>
                        <td className="mono">{item.index}</td>
                        <td><strong>{item.nakshatra}</strong></td>
                        <td>{item.lord}</td>
                        {item.padas.map((pd) => <td key={pd.pada} className="mono">{pd.syllable}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="panel">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Clock size={16} color="var(--accent-ink)" />
              <h2>Ghati / Pal Time Converter</h2>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>
              Classical Panchang units: 1 Ghati = 24 minutes · 1 Pal (Vighati) = 24 seconds · 60 Ghatis = 24 hours.
            </p>
            <div className="field" style={{ marginTop: 10 }}>
              <label htmlFor="ghati-hours">Duration in Hours (from Sunrise or Interval)</label>
              <input id="ghati-hours" type="number" step="0.1" value={hoursInput} onChange={(e) => setHoursInput(e.target.value)} />
            </div>
            <div className="panel-subtle" style={{ marginTop: 12, textAlign: 'center' }}>
              <div className="stat-label">Converted Vedic Time</div>
              <div className="stat-value mono" style={{ fontSize: '1.2rem' }}>
                {ghatis} Ghati : {pals} Pal
              </div>
              <div className="stat-sub">({totalMin.toFixed(1)} minutes total)</div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- DUAL ZODIAC & RETURNS ---------------- */}
      {sub === 'DUAL' && (
        <div className="panel">
          <h2>Vedic (Sidereal) vs Western (Tropical) &amp; Planetary Returns</h2>
          {!chart ? (
            <p style={{ color: 'var(--ink-secondary)', marginTop: 6 }}>
              Enter your birth details above and click <strong>Analyze</strong> to compare your Sidereal vs Tropical chart and view Saturn, Jupiter &amp; Nodal Return dates.
            </p>
          ) : !dual ? (
            <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: 8 }} onClick={loadDual} disabled={loading}>
              Compute Dual-Zodiac &amp; Returns
            </button>
          ) : (
            <>
              <div className="timing-ribbon" style={{ marginTop: 10 }}>
                <div className="stat-tile">
                  <div className="stat-label">Birth Moon Phase</div>
                  <div className="stat-value">{dual.birth_moon_phase.name}</div>
                  <div className="stat-sub">{dual.birth_moon_phase.illumination_pct}% illuminated</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Annual Profection (Age {dual.annual_profection.age})</div>
                  <div className="stat-value">House {dual.annual_profection.profected_house} ({dual.annual_profection.sign})</div>
                  <div className="stat-sub">Time Lord: {dual.annual_profection.time_lord}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Part of Fortune</div>
                  <div className="stat-value">{dual.part_of_fortune.sign} {dual.part_of_fortune.deg}°</div>
                  <div className="stat-sub">{dual.part_of_fortune.is_day_chart ? 'Day chart formula' : 'Night chart formula'}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Signs Shifted</div>
                  <div className="stat-value mono">{dual.shifted_count} / {dual.comparison.length}</div>
                  <div className="stat-sub">Lahiri gap: {dual.ayanamsa_deg}°</div>
                </div>
              </div>

              <div className="two-col" style={{ gap: 12, marginTop: 12 }}>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Point</th><th>Vedic (Lahiri)</th><th>Western (Tropical)</th><th>Shift</th></tr></thead>
                    <tbody>
                      {dual.comparison.map((row) => (
                        <tr key={row.planet}>
                          <td><strong>{row.planet}</strong></td>
                          <td>{row.vedic_sign} <span className="mono">{row.vedic_deg}°</span></td>
                          <td>{row.western_sign} <span className="mono">{row.western_deg}°</span></td>
                          <td>
                            <span className={`badge ${row.shifted ? 'badge-watch' : 'badge-neutral'}`}>
                              {row.shifted ? 'Shifted' : 'Same'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="panel-subtle">
                    <div className="stat-label">Saturn Returns (~29.5 yrs)</div>
                    {dual.returns.saturn.map((r) => (
                      <div key={r.cycle} className="mono" style={{ fontSize: '0.8rem' }}>
                        #{r.cycle} · {r.date} (age {r.approx_age}) {r.is_future ? '· Upcoming' : ''}
                      </div>
                    ))}
                  </div>
                  <div className="panel-subtle">
                    <div className="stat-label">Jupiter Returns (~11.9 yrs)</div>
                    {dual.returns.jupiter.map((r) => (
                      <div key={r.cycle} className="mono" style={{ fontSize: '0.8rem' }}>
                        #{r.cycle} · {r.date} (age {r.approx_age}) {r.is_future ? '· Upcoming' : ''}
                      </div>
                    ))}
                  </div>
                  <div className="panel-subtle">
                    <div className="stat-label">Nodal (Rahu–Ketu) Returns (~18.6 yrs)</div>
                    {dual.returns.nodal.map((r) => (
                      <div key={r.cycle} className="mono" style={{ fontSize: '0.8rem' }}>
                        #{r.cycle} · {r.date} (age {r.approx_age}) {r.is_future ? '· Upcoming' : ''}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)', marginTop: 8 }}>{dual.note}</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
