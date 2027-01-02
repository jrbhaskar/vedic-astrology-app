import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  LogIn,
  Printer,
  Save,
  ShieldAlert,
  Sparkles,
  User,
} from 'lucide-react';
import {
  analyzeHoroscope,
  fetchSystemsMeta,
} from './api';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, signInWithGoogle } from './firebase';
import {
  createBirthProfileDoc,
  createRemedyPlanDoc,
  removeBirthProfileDoc,
  subscribeBirthProfiles,
  subscribeMatchmakingRecords,
  subscribeRemedyPlans,
  type SavedBirthProfile,
  type SavedMatchmaking,
  type TrackedRemedyPlan,
} from './firestoreService';
import { AccountModal } from './components/AccountModal';
import { AlmanacHome } from './components/AlmanacHome';
import { CalculatorsTab } from './components/CalculatorsTab';
import { ConcernAnswerPanel } from './components/ConcernAnswerPanel';
import { DikshaTab, type DikshaSubKey } from './components/DikshaTab';
import { DrikNavBar, type AppTabKey, type NavRoute } from './components/DrikNavBar';
import { EventsPanel } from './components/EventsPanel';
import { ForecastsPanel } from './components/ForecastsPanel';
import { HitCounterBadge } from './components/HitCounterBadge';
import { LegalPages, type LegalPageKey } from './components/LegalPages';
import { MatchmakingTab } from './components/MatchmakingTab';
import { MuhuratTab, type MuhuratSubKey } from './components/MuhuratTab';
import { NadiReportTab } from './components/NadiReportTab';
import { PanchangTab, type PanchangNavTarget } from './components/PanchangTab';
import { PlaceAutocomplete } from './components/PlaceAutocomplete';
import { SignInScreen } from './components/SignInScreen';
import { ToolsTab, type ToolsSubTab } from './components/ToolsTab';
import { VedicChartSvg } from './components/VedicChartSvg';
import { VratAndHeritageTab, type VratOrHeritageKey } from './components/VratAndHeritageTab';
import type { AnalysisResponse, BirthInput, PlaceItem, SystemsMeta } from './types';

const SamudrikaTab = lazy(() =>
  import('./components/SamudrikaTab').then((m) => ({ default: m.SamudrikaTab })),
);

type TabKey = AppTabKey;

const DEFAULT_FORM: BirthInput = {
  full_name: 'Aarav Sharma',
  birth_date: '1992-08-14',
  birth_time: '07:35',
  place_name: 'Mumbai, India',
  latitude: 19.0760,
  longitude: 72.8777,
  iana_timezone: 'Asia/Kolkata',
  ayanamsa: 'LAHIRI',
  node_type: 'TRUE_NODE',
  house_system: 'WHOLE_SIGN',
  user_concern: '',
};

const VARGA_OPTIONS = [
  { key: 'D9', label: 'D9 · Navamsa (Marriage / Dharma)' },
  { key: 'D10', label: 'D10 · Dasamsa (Career)' },
  { key: 'D2', label: 'D2 · Hora (Wealth)' },
  { key: 'D3', label: 'D3 · Drekkana (Siblings / Drive)' },
  { key: 'D4', label: 'D4 · Chaturthamsa (Property)' },
  { key: 'D7', label: 'D7 · Saptamsa (Children)' },
  { key: 'D12', label: 'D12 · Dwadasamsa (Parents)' },
  { key: 'D24', label: 'D24 · Chaturvimsamsa (Education)' },
  { key: 'D30', label: 'D30 · Trimsamsa (Misfortunes)' },
  { key: 'D60', label: 'D60 · Shashtiamsa (Fine Karma)' },
];

function scoreColor(score: number): string {
  if (score >= 68) return '#ab3728';
  if (score >= 52) return '#9c5b12';
  if (score >= 36) return '#2b5485';
  return '#1e6b48';
}

function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  const suffix = n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
  return `${n}${suffix}`;
}

function formatEnum(value: string): string {
  return value
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function statusBadgeClass(status: string): string {
  if (status === 'HIGH_PRESSURE') return 'badge-friction';
  if (status === 'MODERATE_FRICTION') return 'badge-moderate';
  if (status === 'MIXED_WATCHFUL') return 'badge-watch';
  return 'badge-support';
}

function inferMenuId(route: NavRoute): string {
  if (route.tab === 'home') return 'home';
  if (route.tab === 'muhurat') return 'muhurat';
  if (route.tab === 'diksha') return 'diksha';
  if (route.tab === 'vrats') return 'vrats';
  if (route.tab === 'panchang') {
    if (route.panchangView === 'FESTIVALS') return 'festivals';
    if (route.panchangView === 'MONTHLY') return 'calendars';
    if (route.panchangTable && route.panchangTable !== 'BALAM') return 'muhurat';
    return 'panchang';
  }
  if (route.tab === 'calculators') {
    if (route.calcSub === 'SKY' || route.calcSub === 'RASHIFAL' || route.calcSub === 'DUAL') {
      return 'planets';
    }
    return 'calculators';
  }
  if (route.tab === 'tools') {
    if (route.toolsSub === 'AYANAMSA') return 'calculators';
    return 'jyotish';
  }
  return 'jyotish';
}

const LEGAL_PATH_MAP: Record<string, LegalPageKey> = {
  '/about': 'about',
  '/guide': 'guide',
  '/privacy-policy': 'privacy',
  '/privacy': 'privacy',
  '/terms': 'terms',
  '/disclaimer': 'disclaimer',
  '/contact': 'contact',
};

const LEGAL_KEY_TO_PATH: Record<LegalPageKey, string> = {
  about: '/about',
  guide: '/guide',
  privacy: '/privacy-policy',
  terms: '/terms',
  disclaimer: '/disclaimer',
  contact: '/contact',
};

function isPublicNavRoute(route: NavRoute, menuId: string): boolean {
  if (
    route.tab === 'home' ||
    route.tab === 'panchang' ||
    route.tab === 'muhurat' ||
    route.tab === 'diksha' ||
    route.tab === 'vrats' ||
    route.tab === 'calculators'
  ) {
    return true;
  }
  if (menuId === 'calendars' || menuId === 'festivals' || menuId === 'muhurat' || menuId === 'diksha' || menuId === 'vrats' || menuId === 'planets') {
    return true;
  }
  return false;
}

function describeNavRoute(route: NavRoute, menuId: string): string {
  if (menuId === 'calendars') return 'Calendars';
  if (menuId === 'festivals') return 'Festivals & Heritage';
  if (menuId === 'vrats') return 'Vrat & Upavas';
  if (menuId === 'diksha') return 'Diksha Hub';
  if (menuId === 'muhurat') return 'Muhurat';
  if (menuId === 'planets') return 'Planets, Eclipses & Rashifal';
  if (menuId === 'calculators') return 'Calculators & Numerology';
  if (route.tab === 'nadi_report') return 'Bhrigu Nandi Nadi Report';
  if (route.tab === 'matchmaking') return 'Kundli Matching';
  if (route.tab === 'charts') return 'Janam Kundli & Charts';
  if (route.tab === 'dasha') return 'Dasha & Gochara Transits';
  if (route.tab === 'remedies') return 'Remedies & Safe Gem Audit';
  if (route.tab === 'paddhatis') return 'Multi-Paddhati Jyotish';
  if (route.tab === 'samudrika') return 'Hand & Face Analysis';
  if (route.tab === 'tools') return 'Jyotish Tools';
  return 'Jyotish & Astrology Workspace';
}

function routeToPath(route: NavRoute): string | null {
  if (route.tab === 'home') return '/';
  if (route.tab === 'muhurat') return '/muhurat';
  if (route.tab === 'diksha') return '/diksha';
  if (route.tab === 'vrats') return '/vrats';
  if (route.tab === 'panchang') {
    if (route.panchangView === 'FESTIVALS') return '/festivals';
    if (route.panchangView === 'MONTHLY') return '/calendars';
    return '/panchang';
  }
  if (route.tab === 'calculators') {
    if (route.calcSub === 'SKY') return '/sky';
    if (route.calcSub === 'RASHIFAL') return '/rashifal';
    return '/calculators';
  }
  return null;
}

export function App() {
  const [form, setForm] = useState<BirthInput>(DEFAULT_FORM);
  const [showCustomCoords, setShowCustomCoords] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [activeMenuId, setActiveMenuId] = useState<string>('home');
  const [legalPage, setLegalPage] = useState<LegalPageKey | null>(null);
  const [showSignIn, setShowSignIn] = useState(false);
  const [pendingNav, setPendingNav] = useState<{ route: NavRoute; menuId: string; label: string } | null>(null);
  const [homeCity, setHomeCity] = useState({
    placeName: 'New Delhi, Delhi, India',
    lat: 28.6139,
    lon: 77.209,
    tz: 'Asia/Kolkata',
  });
  const [navNonce, setNavNonce] = useState(0);
  const [panchangNavTarget, setPanchangNavTarget] = useState<PanchangNavTarget | null>(null);
  const [muhuratSub, setMuhuratSub] = useState<MuhuratSubKey>('CHOGHADIYA');
  const [dikshaSub, setDikshaSub] = useState<DikshaSubKey>('VRATA_PLANNER');
  const [vratSub, setVratSub] = useState<VratOrHeritageKey>('EKADASHI');
  const [calcSub, setCalcSub] = useState<'RASHIFAL' | 'SKY' | 'NUMEROLOGY' | 'BABY_GHATI' | 'DUAL'>('RASHIFAL');
  const [clockNow, setClockNow] = useState(() => new Date());
  const [chartStyle, setChartStyle] = useState<'NORTH' | 'SOUTH' | 'EAST'>('NORTH');
  const [compareVarga, setCompareVarga] = useState<string>('D9');
  const [remedyFilter, setRemedyFilter] = useState<string>('ALL');
  const [paddhatiSubTab, setPaddhatiSubTab] = useState<'KP' | 'JAIMINI' | 'LAL_KITAB' | 'BNN' | 'SBC' | 'ROADMAP'>('KP');
  const [toolsSubTab, setToolsSubTab] = useState<ToolsSubTab>('VARSHAPHAL');
  const [expandedDomain, setExpandedDomain] = useState<string | null>(null);
  const [selectedMdIndex, setSelectedMdIndex] = useState<number | null>(null);
  const [selectedAdIndex, setSelectedAdIndex] = useState<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setClockNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const navigateLegalPage = (page: LegalPageKey, push = true) => {
    setShowSignIn(false);
    setPendingNav(null);
    setLegalPage(page);
    if (push && window.location.pathname !== LEGAL_KEY_TO_PATH[page]) {
      window.history.pushState({}, '', LEGAL_KEY_TO_PATH[page]);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const applyNavRoute = (route: NavRoute, menuId: string, push = true) => {
    const nextNonce = navNonce + 1;
    setNavNonce(nextNonce);
    setLegalPage(null);
    setShowSignIn(false);
    setPendingNav(null);
    setActiveTab(route.tab);
    setActiveMenuId(menuId);
    if (route.tab === 'panchang') {
      if (route.panchangCity) {
        setHomeCity(route.panchangCity);
      }
      setPanchangNavTarget({
        nonce: nextNonce,
        viewMode: route.panchangView,
        tradition: route.panchangTradition,
        festFilter: route.panchangFestFilter,
        tableTab: route.panchangTable,
        method: route.panchangMethod,
        lang: route.panchangLang,
        city: route.panchangCity,
      });
    } else if (route.tab === 'muhurat' && route.muhuratSub) {
      setMuhuratSub(route.muhuratSub);
    } else if (route.tab === 'diksha' && route.dikshaSub) {
      setDikshaSub(route.dikshaSub);
    } else if (route.tab === 'vrats' && route.vratSub) {
      setVratSub(route.vratSub);
    } else if (route.tab === 'calculators' && route.calcSub) {
      setCalcSub(route.calcSub);
    } else if (route.tab === 'tools' && route.toolsSub) {
      setToolsSubTab(route.toolsSub);
    }
    const targetPath = routeToPath(route);
    if (push && targetPath && window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNavRoute = (route: NavRoute, menuId?: string) => {
    const resolvedMenu = menuId ?? inferMenuId(route);
    if (!auth.currentUser && !isPublicNavRoute(route, resolvedMenu)) {
      setLegalPage(null);
      setPendingNav({
        route,
        menuId: resolvedMenu,
        label: describeNavRoute(route, resolvedMenu),
      });
      setShowSignIn(true);
      setActiveMenuId(resolvedMenu);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    applyNavRoute(route, resolvedMenu);
  };

  // Sync direct URLs & browser back/forward for SEO & legal pages
  useEffect(() => {
    const syncFromPath = () => {
      const p = window.location.pathname.replace(/\/+$/, '') || '/';
      if (p in LEGAL_PATH_MAP) {
        navigateLegalPage(LEGAL_PATH_MAP[p], false);
      } else if (p === '/panchang') {
        applyNavRoute({ tab: 'panchang', panchangView: 'DAILY' }, 'panchang', false);
      } else if (p === '/calendars') {
        applyNavRoute({ tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'ALL' }, 'calendars', false);
      } else if (p === '/festivals') {
        applyNavRoute({ tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'ALL', panchangFestFilter: 'ALL' }, 'festivals', false);
      } else if (p === '/muhurat') {
        applyNavRoute({ tab: 'muhurat', muhuratSub: 'CHOGHADIYA' }, 'muhurat', false);
      } else if (p === '/diksha') {
        applyNavRoute({ tab: 'diksha', dikshaSub: 'VRATA_PLANNER' }, 'diksha', false);
      } else if (p === '/vrats') {
        applyNavRoute({ tab: 'vrats', vratSub: 'EKADASHI' }, 'vrats', false);
      } else if (p === '/sky') {
        applyNavRoute({ tab: 'calculators', calcSub: 'SKY' }, 'planets', false);
      } else if (p === '/rashifal') {
        applyNavRoute({ tab: 'calculators', calcSub: 'RASHIFAL' }, 'planets', false);
      } else if (p === '/calculators') {
        applyNavRoute({ tab: 'calculators', calcSub: 'NUMEROLOGY' }, 'calculators', false);
      } else if (p === '/') {
        setLegalPage(null);
        setShowSignIn(false);
        setActiveTab('home');
        setActiveMenuId('home');
      }
    };
    syncFromPath();
    window.addEventListener('popstate', syncFromPath);
    return () => window.removeEventListener('popstate', syncFromPath);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalysisResponse | null>(null);
  const [meta, setMeta] = useState<SystemsMeta | null>(null);

  // Firebase Auth & Firestore state (all listeners gated inside onAuthStateChanged)
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [savedProfiles, setSavedProfiles] = useState<SavedBirthProfile[]>([]);
  const [remedyPlans, setRemedyPlans] = useState<TrackedRemedyPlan[]>([]);
  const [matchHistory, setMatchHistory] = useState<SavedMatchmaking[]>([]);
  const [accountOpen, setAccountOpen] = useState(false);
  const [trackedMsg, setTrackedMsg] = useState<string | null>(null);

  useEffect(() => {
    let unsubProfiles: (() => void) | null = null;
    let unsubRemedies: (() => void) | null = null;
    let unsubMatches: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubProfiles?.();
      unsubRemedies?.();
      unsubMatches?.();
      unsubProfiles = null;
      unsubRemedies = null;
      unsubMatches = null;
      setFbUser(user);

      if (!user) {
        setSavedProfiles([]);
        setRemedyPlans([]);
        setMatchHistory([]);
        setActiveTab((prev) => (prev === 'home' || prev === 'panchang' || prev === 'muhurat' || prev === 'diksha' || prev === 'vrats' || prev === 'calculators' ? prev : 'home'));
        setActiveMenuId((prev) => (prev === 'home' || prev === 'panchang' || prev === 'calendars' || prev === 'muhurat' || prev === 'diksha' || prev === 'vrats' || prev === 'festivals' || prev === 'planets' || prev === 'calculators' ? prev : 'home'));
        return;
      }

      setShowSignIn(false);
      unsubProfiles = subscribeBirthProfiles(user.uid, setSavedProfiles);
      unsubRemedies = subscribeRemedyPlans(user.uid, setRemedyPlans);
      unsubMatches = subscribeMatchmakingRecords(user.uid, setMatchHistory);
    });

    return () => {
      unsubAuth();
      unsubProfiles?.();
      unsubRemedies?.();
      unsubMatches?.();
    };
  }, []);

  const handleExportPdf = () => {
    if (!data) return;
    window.print();
  };

  const handleTrackRemedy = async (rem: { planet: string; category: string; tradition: string; title: string; instructions: string; safety_note: string }) => {
    try {
      let current = auth.currentUser;
      if (!current) {
        current = await signInWithGoogle();
      }
      if (!current) return;
      await createRemedyPlanDoc(current.uid, rem);
      setTrackedMsg(`Added "${rem.title}" to your Remedy Tracker.`);
      window.setTimeout(() => setTrackedMsg(null), 3500);
    } catch (e) {
      setAccountOpen(true);
      setError(e instanceof Error ? e.message : 'Sign in with Google to track remedies.');
    }
  };

  useEffect(() => {
    fetchSystemsMeta().then(setMeta).catch(() => setMeta(null));
    handleAnalyze(DEFAULT_FORM);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAnalyze = async (payload: BirthInput = form) => {
    setLoading(true);
    setError(null);
    try {
      const result = await analyzeHoroscope(payload);
      setData(result);
      if (result.diagnosis.domains.length > 0) {
        setExpandedDomain(result.diagnosis.domains[0].domain);
      }
      const mdIdx = result.dashas.mahadashas.findIndex((m) => m.is_active);
      setSelectedMdIndex(mdIdx >= 0 ? mdIdx : 0);
      const adIdx = mdIdx >= 0
        ? (result.dashas.mahadashas[mdIdx].antardashas?.findIndex((a) => a.is_active) ?? 0)
        : 0;
      setSelectedAdIndex(adIdx >= 0 ? adIdx : 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to calculate chart right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    try {
      let current = auth.currentUser;
      if (!current) {
        current = await signInWithGoogle();
      }
      if (!current) return;
      await createBirthProfileDoc(current.uid, form);
      setTrackedMsg(`Saved "${form.full_name}" to your charts.`);
      window.setTimeout(() => setTrackedMsg(null), 3500);
    } catch (e) {
      setAccountOpen(true);
      setError(e instanceof Error ? e.message : 'Sign in with Google to save birth profiles.');
    }
  };

  const handleDeleteProfile = async (id: string) => {
    if (!auth.currentUser) return;
    await removeBirthProfileDoc(id);
  };

  const handlePlaceSelect = (place: PlaceItem) => {
    setForm((prev) => ({
      ...prev,
      place_name: `${place.name}, ${place.country}`,
      latitude: place.lat,
      longitude: place.lon,
      iana_timezone: place.tz,
    }));
  };

  const filteredRemedies = useMemo(() => {
    if (!data) return [];
    const list = data.diagnosis.master_remedies;
    if (remedyFilter === 'ALL') return list;
    if (remedyFilter === 'LIFESTYLE_GROUP') {
      return list.filter((r) => r.category === 'LIFESTYLE' || r.category === 'FASTING_LIFESTYLE');
    }
    return list.filter((r) => r.category === remedyFilter || r.tradition === remedyFilter);
  }, [data, remedyFilter]);

  const activeMdNode = data && selectedMdIndex !== null ? data.dashas.mahadashas[selectedMdIndex] : null;
  const activeAdNode = activeMdNode && selectedAdIndex !== null
    ? (activeMdNode.antardashas?.[selectedAdIndex] ?? null)
    : null;

  const showBirthIntake = !showSignIn && !legalPage && Boolean(fbUser) && ['overview', 'nadi_report', 'remedies', 'charts', 'dasha', 'paddhatis', 'tools'].includes(activeTab);
  const headerTime = (() => {
    try {
      return new Intl.DateTimeFormat('en-IN', { timeZone: homeCity.tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).format(clockNow);
    } catch {
      return clockNow.toLocaleTimeString();
    }
  })();
  const headerDate = (() => {
    try {
      return new Intl.DateTimeFormat('en-IN', { timeZone: homeCity.tz, weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(clockNow);
    } catch {
      return clockNow.toDateString();
    }
  })();

  return (
    <>
      {/* Saffron-Wall Masthead with Floating Pill Controls */}
      <header className="dp-masthead">
        <div className="dp-masthead-inner">
          <button
            type="button"
            className="dp-brand"
            onClick={() => handleNavRoute({ tab: 'home' }, 'home')}
            aria-label="Go to Almanac Home"
          >
            <div className="dp-emblem" aria-hidden="true">
              <img
                src="/logo.png"
                alt=""
                width={42}
                height={42}
                style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              />
            </div>
            <div>
              <div className="dp-brand-title">Spanchang</div>
              <div className="dp-brand-sub">spanchang.com · Daily Panchang &amp; Jyotish</div>
            </div>
          </button>

          <div className="header-actions no-print">
            <div className="dp-clock-box" title="Local live clock for selected city">
              <Clock size={14} color="#a3171d" />
              <div>
                <div className="dp-clock-time">{headerTime}</div>
                <div className="dp-clock-meta">{headerDate} · {homeCity.placeName.split(',')[0]}</div>
              </div>
            </div>

            <div className="pc-lang-pill" role="group" aria-label="Panchang language">
              <button
                type="button"
                className="pc-lang-btn active"
                onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'DAILY', panchangLang: 'EN' }, 'panchang')}
                title="English Panchang"
              >
                EN
              </button>
              <button
                type="button"
                className="pc-lang-btn"
                onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'DAILY', panchangLang: 'HI' }, 'panchang')}
                title="Hindi Panchang"
              >
                हिं
              </button>
              <button
                type="button"
                className="pc-lang-btn"
                onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'DAILY', panchangLang: 'TE' }, 'panchang')}
                title="Telugu Panchangam"
              >
                తె
              </button>
            </div>

            {fbUser && (
              <button
                type="button"
                className="pc-header-pill"
                onClick={handleExportPdf}
                disabled={!data && activeTab !== 'nadi_report'}
                title="Print or Save as PDF"
              >
                <Printer size={14} />
                PDF
              </button>
            )}

            <button
              type="button"
              id="top-login-btn"
              className="pc-header-pill"
              style={fbUser ? undefined : { background: 'var(--ink)', color: 'var(--paper)' }}
              onClick={() => {
                if (fbUser) {
                  setAccountOpen(true);
                } else {
                  setPendingNav(null);
                  setShowSignIn(true);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }
              }}
              title={fbUser ? 'Saved Charts, Remedy Tracker & Match History' : 'Login with Google'}
            >
              {fbUser ? <User size={14} /> : <LogIn size={14} />}
              {fbUser ? (fbUser.displayName || 'Account') : 'Login'}
            </button>
          </div>
        </div>
      </header>

      {/* Floating Pill Navigation Bar & Slide-Over Mobile Drawer */}
      <DrikNavBar
        activeTab={activeTab}
        activeMenuId={activeMenuId}
        isSignedIn={Boolean(fbUser)}
        cityName={homeCity.placeName}
        userLabel={fbUser?.displayName || null}
        onLoginClick={() => {
          if (fbUser) {
            setAccountOpen(true);
          } else {
            setPendingNav(null);
            setShowSignIn(true);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        onNavigate={handleNavRoute}
      />

      <div className="app-shell">
        {/* Birth Details Intake Panel (shown on Jyotish chart/analysis tabs) */}
        <section
          className="panel intake-panel no-print"
          aria-label="Birth details input"
          style={showBirthIntake ? undefined : { display: 'none' }}
        >
        <div className="intake-header">
          <div>
            <h3>Birth Chart &amp; Current Concern Input</h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
              Longitudes, dashas, and transits are computed sidereally using exact historical timezone and daylight-saving rules.
            </p>
          </div>
          {savedProfiles.length > 0 && (
            <div className="saved-profiles-bar">
              <span style={{ fontSize: '0.74rem', color: 'var(--ink-muted)', fontWeight: 600 }}>Saved:</span>
              {savedProfiles.map((sp) => (
                <span
                  key={sp.id}
                  className="profile-pill"
                  onClick={() => {
                    const loaded: BirthInput = {
                      full_name: sp.fullName,
                      birth_date: sp.birthDate,
                      birth_time: sp.birthTime,
                      place_name: sp.placeName,
                      latitude: sp.latitude,
                      longitude: sp.longitude,
                      iana_timezone: sp.ianaTimezone,
                      ayanamsa: sp.ayanamsa,
                      node_type: sp.nodeType,
                      house_system: 'WHOLE_SIGN',
                    };
                    setForm(loaded);
                    handleAnalyze(loaded);
                  }}
                >
                  {sp.fullName}
                  <button
                    type="button"
                    aria-label={`Remove ${sp.fullName}`}
                    onClick={(e) => { e.stopPropagation(); handleDeleteProfile(sp.id); }}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="birth-name">Full Name</label>
            <input
              id="birth-name"
              type="text"
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="birth-date">Date of Birth</label>
            <input
              id="birth-date"
              type="date"
              value={form.birth_date}
              onChange={(e) => setForm({ ...form, birth_date: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="birth-time">Time of Birth (24h local)</label>
            <input
              id="birth-time"
              type="time"
              value={form.birth_time}
              onChange={(e) => setForm({ ...form, birth_time: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="birth-place">Place of Birth</label>
            <PlaceAutocomplete
              id="birth-place"
              value={form.place_name}
              onTextChange={(txt) => setForm({ ...form, place_name: txt })}
              onSelect={handlePlaceSelect}
            />
            <span className="field-hint mono">
              {form.latitude.toFixed(2)}°, {form.longitude.toFixed(2)}° · {form.iana_timezone}
              {' '}
              <button
                type="button"
                style={{ background: 'none', border: 'none', color: 'var(--accent)', cursor: 'pointer', padding: 0, fontSize: '0.72rem', textDecoration: 'underline' }}
                onClick={() => setShowCustomCoords((v) => !v)}
              >
                {showCustomCoords ? 'hide coords' : 'edit coords'}
              </button>
            </span>
          </div>
        </div>

        {showCustomCoords && (
          <div className="form-grid" style={{ marginTop: 12 }}>
            <div className="field">
              <label htmlFor="custom-lat">Latitude</label>
              <input
                id="custom-lat"
                type="number"
                step="0.0001"
                value={form.latitude}
                onChange={(e) => setForm({ ...form, latitude: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label htmlFor="custom-lon">Longitude</label>
              <input
                id="custom-lon"
                type="number"
                step="0.0001"
                value={form.longitude}
                onChange={(e) => setForm({ ...form, longitude: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label htmlFor="custom-tz">IANA Timezone</label>
              <input
                id="custom-tz"
                type="text"
                value={form.iana_timezone}
                onChange={(e) => setForm({ ...form, iana_timezone: e.target.value })}
                placeholder="Asia/Kolkata"
              />
            </div>
            <div className="field">
              <label htmlFor="as-of-date">Analyze As-Of Date (optional)</label>
              <input
                id="as-of-date"
                type="date"
                value={form.as_of_date ?? ''}
                onChange={(e) => setForm({ ...form, as_of_date: e.target.value || undefined })}
              />
            </div>
          </div>
        )}

        <div className="intake-footer">
          <div className="field" style={{ flex: '1 1 320px' }}>
            <label htmlFor="user-concern">Current Problem / Focus Area (optional)</label>
            <input
              id="user-concern"
              type="text"
              placeholder="e.g. Why is there career delay? When will marriage or financial pressure improve?"
              value={form.user_concern ?? ''}
              onChange={(e) => setForm({ ...form, user_concern: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !loading) {
                  handleAnalyze(form);
                }
              }}
            />
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 6 }}>
              {[
                'Career delay & promotion timing',
                'Marriage timing & harmony',
                'Financial & debt pressure',
                'Mental stress & clarity',
                'Health & recovery focus',
                'Property, legal or visa',
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="btn btn-sm"
                  style={{ fontSize: '0.72rem', padding: '2px 8px' }}
                  onClick={() => setForm({ ...form, user_concern: preset })}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div className="field" style={{ minWidth: 165 }}>
              <label htmlFor="ayanamsa-select">Ayanamsa</label>
              <select
                id="ayanamsa-select"
                value={form.ayanamsa}
                onChange={(e) => setForm({ ...form, ayanamsa: e.target.value })}
              >
                <option value="LAHIRI">Lahiri (Chitrapaksha)</option>
                <option value="TRUE_CITRA">True Chitrapaksha</option>
                <option value="KP">KP (Krishnamurti Old)</option>
                <option value="KP_NEW">KP New (VP291)</option>
                <option value="RAMAN">B.V. Raman</option>
                <option value="YUKTESWAR">Sri Yukteswar</option>
                <option value="SURYA_SIDDHANTA">Surya Siddhanta</option>
                <option value="PUSHYA_PAKSHA">Pushya Paksha</option>
              </select>
            </div>

            <div className="field" style={{ minWidth: 125 }}>
              <label htmlFor="node-select">Rahu/Ketu Node</label>
              <select
                id="node-select"
                value={form.node_type}
                onChange={(e) => setForm({ ...form, node_type: e.target.value })}
              >
                <option value="TRUE_NODE">True Node</option>
                <option value="MEAN_NODE">Mean Node</option>
              </select>
            </div>

            <button type="button" className="btn" onClick={handleSaveProfile} title="Save profile locally in browser">
              <Save size={15} />
              Save
            </button>

            <button
              id="analyze-btn"
              type="button"
              className="btn btn-primary"
              onClick={() => handleAnalyze(form)}
              disabled={loading}
            >
              <Sparkles size={15} />
              {loading ? 'Analyzing...' : 'Analyze Horoscope'}
            </button>
          </div>
        </div>

        {error && (
          <div className="notice notice-error" style={{ marginTop: 14 }}>
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Active Timing Summary Ribbon */}
      {data && showBirthIntake && (
        <section className="timing-ribbon" aria-label="Chart summary metrics">
          <div className="stat-tile">
            <div className="stat-label">Lagna / Moon / Sun</div>
            <div className="stat-value">
              {data.natal.ascendant.sign} · {data.natal.planets.find((p) => p.name === 'Moon')?.sign} · {data.natal.planets.find((p) => p.name === 'Sun')?.sign}
            </div>
            <div className="stat-sub mono">
              {data.input.utc_offset_label}{data.input.is_dst ? ' (DST)' : ''} · Ayanamsa {data.natal.ayanamsa_dms}
            </div>
          </div>

          <div className="stat-tile">
            <div className="stat-label">Active Vimshottari Dasha</div>
            <div className="stat-value">
              {data.dashas.active.mahadasha.lord} › {data.dashas.active.antardasha.lord} › {data.dashas.active.pratyantardasha.lord}
            </div>
            <div className="stat-sub mono" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ whiteSpace: 'nowrap' }}>AD ends {data.dashas.active.antardasha.end}</span>
              <span style={{ whiteSpace: 'nowrap' }}>PD ends {data.dashas.active.pratyantardasha.end}</span>
            </div>
          </div>

          <div className="stat-tile">
            <div className="stat-label">Current Transit Status (Gochara)</div>
            <div className="stat-value" style={{ color: data.diagnosis.gochara.sade_sati.active ? 'var(--friction)' : data.diagnosis.gochara.dhaiya ? 'var(--moderate)' : 'var(--support)' }}>
              {data.diagnosis.gochara.sade_sati.active
                ? `Sade Sati · ${data.diagnosis.gochara.sade_sati.phase}`
                : data.diagnosis.gochara.dhaiya
                  ? data.diagnosis.gochara.dhaiya.name
                  : 'No Sade Sati / Dhaiya'}
            </div>
            <div className="stat-sub">
              Saturn {ordinal(data.diagnosis.gochara.saturn_house_from_moon)} · Jupiter {ordinal(data.diagnosis.gochara.jupiter_house_from_moon)} from Moon
            </div>
          </div>

          <div className="stat-tile">
            <div className="stat-label">Overall Current Pressure</div>
            <div className="stat-value mono" style={{ color: scoreColor(data.diagnosis.overall_pressure_score) }}>
              {data.diagnosis.overall_pressure_score} / 100
            </div>
            <div className="stat-sub">
              Focus planets: {data.diagnosis.priority_root_planets.join(', ')}
            </div>
          </div>
        </section>
      )}

      {/* Main Content Area */}
      {legalPage ? (
        <LegalPages
          page={legalPage}
          onBackHome={() => applyNavRoute({ tab: 'home' }, 'home')}
          onNavigatePage={(p) => navigateLegalPage(p)}
        />
      ) : showSignIn ? (
        <SignInScreen
          requestedFeature={pendingNav?.label}
          onBackToPanchang={() => {
            setShowSignIn(false);
            setPendingNav(null);
            setActiveTab('home');
            setActiveMenuId('home');
          }}
          onSignedIn={() => {
            if (pendingNav) {
              applyNavRoute(pendingNav.route, pendingNav.menuId);
            } else {
              setShowSignIn(false);
            }
          }}
        />
      ) : (
        <>
      {activeTab === 'home' && (
        <AlmanacHome
          placeName={homeCity.placeName}
          lat={homeCity.lat}
          lon={homeCity.lon}
          tz={homeCity.tz}
          onSelectCity={(c) => setHomeCity(c)}
          onNavigate={handleNavRoute}
          onOpenBirthForm={() => handleNavRoute({ tab: 'overview' })}
        />
      )}

      {!data && activeTab !== 'home' && activeTab !== 'matchmaking' && activeTab !== 'samudrika' && activeTab !== 'panchang' && activeTab !== 'muhurat' && activeTab !== 'diksha' && activeTab !== 'vrats' && activeTab !== 'calculators' && activeTab !== 'nadi_report' && (
        <div className="panel empty-state" style={{ marginTop: 20 }}>
          <h2>Enter birth details to generate analysis</h2>
          <p style={{ marginTop: 6 }}>
            If this is your first run, confirm the Python <span className="mono">astro-engine</span> service is running on port 8000.
          </p>
        </div>
      )}

      {activeTab === 'overview' && data && (
        <div className="section-stack">
          {/* Direct Answer to Entered Problem / Question */}
          {data.concern_answer && (
            <ConcernAnswerPanel
              answer={data.concern_answer}
              onJumpToRemedies={() => setActiveTab('remedies')}
            />
          )}

          {/* Grounded Executive Narrative */}
          {data.narrative && (
            <div className="panel" style={{ borderLeft: '3px solid var(--accent)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 8 }}>
                <h3>{data.narrative.headline}</h3>
                <span className="badge badge-neutral">Deterministic Summary</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
                {data.narrative.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
            </div>
          )}

          {/* Daily, Weekly & Yearly Predictions */}
          {data.forecasts && <ForecastsPanel initialData={data.forecasts} form={form} />}

          {/* Quick Context Alert */}
          {(data.diagnosis.gochara.sade_sati.active || data.diagnosis.gochara.dhaiya) && (
            <div className="notice notice-warn">
              <AlertTriangle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Active Saturn Transit Check: </strong>
                {data.diagnosis.gochara.sade_sati.active
                  ? data.diagnosis.gochara.sade_sati.description
                  : data.diagnosis.gochara.dhaiya?.description}
              </div>
            </div>
          )}

          {/* Detailed What & When Event Forecast */}
          {data.event_forecast && (
            <EventsPanel
              forecast={data.event_forecast}
              onOpenCalibration={(sub) => {
                setToolsSubTab(sub);
                setActiveTab('tools');
              }}
            />
          )}

          {/* Domain Diagnosis List */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <h2>Life Domain Diagnosis (As of {data.diagnosis.as_of_date})</h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                Formula: Natal Promise (35%) × Active Dasha Timing (40%) × Current Gochara (25%)
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {data.diagnosis.domains.map((dom) => {
                const isOpen = expandedDomain === dom.domain;
                return (
                  <article
                    key={dom.domain}
                    className={`domain-card ${dom.is_concern_match ? 'highlighted' : ''}`}
                  >
                    <button
                      type="button"
                      className="domain-head"
                      onClick={() => setExpandedDomain(isOpen ? null : dom.domain)}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <h3>{dom.label}</h3>
                          {dom.is_concern_match && <span className="badge badge-accent">Matches Concern</span>}
                          <span className={`badge ${statusBadgeClass(dom.status)}`}>{dom.status_label}</span>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 3 }}>
                          Primary House {dom.primary_house} (Lord: {dom.primary_lord}) · Root planets: {dom.root_planets.join(', ')}
                        </div>
                      </div>

                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', marginBottom: 4 }}>
                          <span style={{ color: 'var(--ink-muted)' }}>Pressure Index</span>
                          <span className="mono" style={{ fontWeight: 700, color: scoreColor(dom.pressure_score) }}>
                            {dom.pressure_score} / 100
                          </span>
                        </div>
                        <div className="score-bar-track">
                          <div
                            className="score-bar-fill"
                            style={{ width: `${dom.pressure_score}%`, backgroundColor: scoreColor(dom.pressure_score) }}
                          />
                        </div>
                      </div>

                      <div style={{ color: 'var(--ink-muted)', display: 'flex', alignItems: 'center' }}>
                        {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="domain-body">
                        <div className="layer-metrics">
                          <div className="layer-box">
                            <div className="stat-label">Natal Promise Friction</div>
                            <div className="mono" style={{ fontWeight: 700, color: scoreColor(dom.layer_scores.natal), marginTop: 2 }}>
                              {dom.layer_scores.natal} / 100
                            </div>
                          </div>
                          <div className="layer-box">
                            <div className="stat-label">Active Dasha Friction</div>
                            <div className="mono" style={{ fontWeight: 700, color: scoreColor(dom.layer_scores.dasha), marginTop: 2 }}>
                              {dom.layer_scores.dasha} / 100
                            </div>
                          </div>
                          <div className="layer-box">
                            <div className="stat-label">Current Gochara Trigger</div>
                            <div className="mono" style={{ fontWeight: 700, color: scoreColor(dom.layer_scores.transit), marginTop: 2 }}>
                              {dom.layer_scores.transit} / 100
                            </div>
                          </div>
                        </div>

                        <div style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                          <strong>Cross-Paddhati Consensus:</strong> {dom.consensus}
                        </div>

                        <div className="evidence-list">
                          {dom.evidence.map((ev, idx) => (
                            <div key={idx} className="evidence-row">
                              <span>{ev.factor}</span>
                              <span className="evidence-tags">
                                <span className="badge badge-neutral">{ev.layer}</span>
                                <span className="badge badge-neutral">{ev.system}</span>
                                <span className={`badge ${ev.polarity === 'FRICTION' ? 'badge-friction' : ev.polarity === 'SUPPORT' ? 'badge-support' : 'badge-watch'}`}>
                                  {ev.polarity}
                                </span>
                              </span>
                            </div>
                          ))}
                        </div>

                        {dom.disclaimer && (
                          <div className="notice">
                            <ShieldAlert size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                            <span>{dom.disclaimer}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          {/* 24-Month Relief & Shift Timeline */}
          <div className="panel">
            <h2 style={{ marginBottom: 4 }}>24-Month Transition &amp; Relief Windows</h2>
            <p style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)', marginBottom: 14 }}>
              Upcoming Vimshottari Antardasha/Pratyantardasha changes and slow-planet sign ingresses (Saturn, Jupiter, Rahu) computed ahead from today.
            </p>
            <div className="timeline-list">
              {data.diagnosis.relief_windows.map((ev, i) => (
                <div key={`${ev.date}-${i}`} className="timeline-item">
                  <div className="timeline-date">{ev.date}</div>
                  <div>
                    <strong style={{ fontSize: '0.88rem' }}>{ev.title}</strong>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>{ev.impact}</div>
                  </div>
                  <span className={`badge ${ev.type === 'TRANSIT_INGRESS' ? 'badge-accent' : ev.type === 'DASHA_CHANGE' ? 'badge-watch' : 'badge-neutral'}`}>
                    {ev.type.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'remedies' && data && (
        <div className="section-stack">
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h2>Recommended Upayas (Remedies)</h2>
                <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                  Prioritized for active root planets: <strong>{data.diagnosis.priority_root_planets.join(', ')}</strong>.
                  Dusthana, Maraka, Badhaka, and nodal triggers receive <em>pacification</em> rather than amplification.
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {[
                  { key: 'ALL', label: 'All' },
                  { key: 'MANTRA', label: 'Mantra' },
                  { key: 'DAAN', label: 'Daan' },
                  { key: 'LIFESTYLE_GROUP', label: 'Lifestyle & Vrat' },
                  { key: 'LAL_KITAB', label: 'Lal Kitab' },
                ].map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    className={`btn btn-sm ${remedyFilter === f.key ? 'btn-primary' : ''}`}
                    onClick={() => setRemedyFilter(f.key)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {trackedMsg && (
              <div className="notice" style={{ marginTop: 12, background: 'var(--support-soft)', color: 'var(--support)', borderColor: '#b7dfc9' }}>
                <CheckCircle2 size={15} />
                <span>{trackedMsg}</span>
              </div>
            )}

            <div className="two-col" style={{ marginTop: 16 }}>
              {filteredRemedies.map((rem, idx) => (
                <div key={idx} className="panel-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="badge badge-accent">{rem.planet}</span>
                    <div style={{ display: 'flex', gap: 5 }}>
                      <span className="badge badge-neutral">{formatEnum(rem.tradition)}</span>
                      <span className={`badge ${rem.priority === 'PRIMARY' ? 'badge-support' : rem.priority === 'OPTIONAL' ? 'badge-watch' : 'badge-neutral'}`}>
                        {formatEnum(rem.priority)}
                      </span>
                    </div>
                  </div>
                  <h3>{rem.title}</h3>
                  <p style={{ fontSize: '0.86rem', color: 'var(--ink-primary)' }}>{rem.instructions}</p>
                  {rem.support_stotra && (
                    <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                      <strong>Stotra / Chant:</strong> {rem.support_stotra}
                    </p>
                  )}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <p style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>{rem.safety_note}</p>
                    <button type="button" className="btn btn-sm" onClick={() => handleTrackRemedy(rem)}>
                      Track Remedy
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Strict Gemstone Safety Audit */}
          <div className="panel">
            <h2 style={{ marginBottom: 4 }}>Gemstone Safety Audit</h2>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)', marginBottom: 14 }}>
              Prevents common mistakes: gemstones amplify planetary energy, so they are strictly blocked for Functional Malefics, Maraka/Badhaka lords, Rahu/Ketu, and active Sade Sati Saturn.
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Planet</th>
                    <th>Gemstone</th>
                    <th>Safety Verdict</th>
                    <th>Parashari Reasoning</th>
                  </tr>
                </thead>
                <tbody>
                  {data.diagnosis.gemstone_safety_audit.map((g) => (
                    <tr key={g.planet}>
                      <td><strong>{g.planet}</strong></td>
                      <td>{g.gemstone}</td>
                      <td>
                        <span className={`badge ${g.verdict === 'ELIGIBLE_WITH_CONSULTATION' ? 'badge-support' : g.verdict === 'UNNECESSARY' ? 'badge-watch' : 'badge-friction'}`}>
                          {g.verdict.replaceAll('_', ' ')}
                        </span>
                      </td>
                      <td style={{ color: 'var(--ink-secondary)' }}>{g.reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="notice">
            <CheckCircle2 size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              <strong>Responsible Remedy Standard:</strong> Traditional Vedic Upayas support mindfulness, discipline, and charitable goodwill. They are never guaranteed "cures" and must never replace medical, psychological, financial, or legal advice.
            </span>
          </div>
        </div>
      )}

      {activeTab === 'charts' && data && (
        <div className="section-stack">
          <div className="panel">
            <div className="chart-toolbar">
              <div>
                <h2>Birth Charts &amp; Divisional Comparison</h2>
                <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                  Lagna {data.natal.ascendant.sign} {data.natal.ascendant.dms} ({data.natal.ascendant.nakshatra} Pada {data.natal.ascendant.pada}) · {formatEnum(data.natal.house_system)}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button type="button" className={`btn btn-sm ${chartStyle === 'NORTH' ? 'btn-primary' : ''}`} onClick={() => setChartStyle('NORTH')}>
                    North Indian
                  </button>
                  <button type="button" className={`btn btn-sm ${chartStyle === 'SOUTH' ? 'btn-primary' : ''}`} onClick={() => setChartStyle('SOUTH')}>
                    South Indian
                  </button>
                  <button type="button" className={`btn btn-sm ${chartStyle === 'EAST' ? 'btn-primary' : ''}`} onClick={() => setChartStyle('EAST')}>
                    East Indian
                  </button>
                </div>
                <select
                  aria-label="Select divisional chart"
                  value={compareVarga}
                  onChange={(e) => setCompareVarga(e.target.value)}
                  style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid var(--border-strong)', background: '#fff', fontSize: '0.82rem' }}
                >
                  {VARGA_OPTIONS.map((v) => (
                    <option key={v.key} value={v.key}>{v.label}</option>
                  ))}
                  <option value="GOCHARA">Current Transit (Gochara)</option>
                </select>
              </div>
            </div>

            <div className="two-col">
              <VedicChartSvg
                chart={data.natal}
                vargaKey="D1"
                title="D1 · Lagna (Rasi Chart)"
                subtitle={data.meta.full_name}
                styleMode={chartStyle}
                signs={data.signs}
              />
              {compareVarga === 'GOCHARA' ? (
                <VedicChartSvg
                  chart={data.transit}
                  vargaKey="D1"
                  title="Current Sky · Gochara Transits"
                  subtitle={`As of ${data.input.as_of_date}`}
                  styleMode={chartStyle}
                  signs={data.signs}
                />
              ) : (
                <VedicChartSvg
                  chart={data.natal}
                  vargaKey={compareVarga}
                  title={VARGA_OPTIONS.find((v) => v.key === compareVarga)?.label ?? compareVarga}
                  styleMode={chartStyle}
                  signs={data.signs}
                />
              )}
            </div>
          </div>

          {/* Planets Table */}
          <div className="panel">
            <h3 style={{ marginBottom: 10 }}>Sidereal Planetary Positions &amp; Strength</h3>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Planet</th>
                    <th>Sign (Rasi)</th>
                    <th>Degree</th>
                    <th>House</th>
                    <th>Nakshatra / Pada</th>
                    <th>Star / Sub Lord</th>
                    <th>Dignity</th>
                    <th>Role</th>
                    <th>Index</th>
                    <th>BAV</th>
                  </tr>
                </thead>
                <tbody>
                  {data.natal.planets.map((p) => {
                    const role = data.parashari.functional_roles[p.name];
                    const str = data.parashari.strength_index[p.name];
                    return (
                      <tr key={p.name}>
                        <td>
                          <strong style={{ color: p.color }}>{p.name}</strong>
                          <span style={{ color: 'var(--ink-muted)', fontSize: '0.76rem', marginLeft: 4 }}>
                            {p.is_retrograde && p.name !== 'Rahu' && p.name !== 'Ketu' ? '(R)' : ''}
                            {p.is_combust ? ' *' : ''}
                          </span>
                        </td>
                        <td>{p.sign} <span style={{ color: 'var(--ink-muted)', fontSize: '0.76rem' }}>({p.sign_sanskrit})</span></td>
                        <td className="mono">{p.dms}</td>
                        <td className="mono">{p.house_whole_sign}</td>
                        <td>{p.nakshatra} · P{p.pada}</td>
                        <td style={{ fontSize: '0.8rem' }}>{p.star_lord} / {p.sub_lord}</td>
                        <td>
                          <span className={`badge ${p.dignity_tier === 'HIGH' ? 'badge-support' : p.dignity_tier === 'LOW' ? 'badge-friction' : 'badge-neutral'}`}>
                            {p.dignity}
                          </span>
                        </td>
                        <td style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                          {role?.role === 'YOGAKARAKA' ? 'Yogakaraka' : role?.role}
                          {role?.is_maraka ? ' · Maraka' : ''}
                          {role?.is_badhaka ? ' · Badhaka' : ''}
                        </td>
                        <td className="mono">{str ? str.ratio.toFixed(2) : '—'}</td>
                        <td className="mono">{str ? str.bav_in_sign : '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Full 6-Fold Shadbala (Rupas) */}
          {data.shadbala && (
            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                <h3>Classical 6-Fold Shadbala (Shashtiamsas &amp; Rupas)</h3>
                <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                  Strongest: <strong>{data.shadbala.strongest_planet}</strong> · Weakest: <strong>{data.shadbala.weakest_planet}</strong>
                </span>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Planet</th>
                      <th>Sthana</th>
                      <th>Dig</th>
                      <th>Kala</th>
                      <th>Cheshta</th>
                      <th>Naisargika</th>
                      <th>Drik</th>
                      <th>Total (Rupas)</th>
                      <th>Min Req</th>
                      <th>Ratio</th>
                      <th>Ishta / Kashta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.shadbala.planets.map((s) => (
                      <tr key={s.planet}>
                        <td><strong>{s.planet}</strong></td>
                        <td className="mono">{s.sthana_bala}</td>
                        <td className="mono">{s.dig_bala}</td>
                        <td className="mono">{s.kala_bala}</td>
                        <td className="mono">{s.cheshta_bala}</td>
                        <td className="mono">{s.naisargika_bala}</td>
                        <td className="mono">{s.drik_bala}</td>
                        <td className="mono"><strong>{s.total_rupas.toFixed(2)}</strong></td>
                        <td className="mono" style={{ color: 'var(--ink-muted)' }}>{s.required_rupas.toFixed(1)}</td>
                        <td>
                          <span className={`badge ${s.tier === 'STRONG' ? 'badge-support' : s.tier === 'SUFFICIENT' ? 'badge-watch' : 'badge-moderate'}`}>
                            {s.ratio.toFixed(2)}×
                          </span>
                        </td>
                        <td className="mono" style={{ fontSize: '0.78rem' }}>{s.ishta_phala} / {s.kashta_phala}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 8 }}>{data.shadbala.note}</p>
            </div>
          )}

          {/* SAV Distribution + Yogas & Doshas */}
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
              <h3>Sarvashtakavarga (SAV) by House</h3>
              <span className="mono" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                Total = {data.parashari.ashtakavarga.sav_total} bindus (BPHS baseline = 28/house)
              </span>
            </div>
            <div className="sav-bars">
              {data.parashari.ashtakavarga.sav_by_house.map((pts, idx) => {
                const h = idx + 1;
                const pct = Math.min(100, Math.round((pts / 44) * 100));
                const color = pts >= 31 ? '#1e6b48' : pts >= 25 ? '#a65e1e' : '#ab3728';
                return (
                  <div key={h} className="sav-col" title={`House ${h}: ${pts} bindus`}>
                    <span className="mono" style={{ fontSize: '0.72rem', fontWeight: 600 }}>{pts}</span>
                    <div className="sav-fill" style={{ height: `${pct}%`, background: color }} />
                    <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-muted)' }}>H{h}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="two-col">
            <div className="panel">
              <h3 style={{ marginBottom: 12 }}>Detected Yogas ({data.parashari.yogas.length})</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {data.parashari.yogas.length === 0 && (
                  <p style={{ color: 'var(--ink-muted)', fontSize: '0.85rem' }}>No major listed classical yogas triggered for this chart.</p>
                )}
                {data.parashari.yogas.map((y, i) => (
                  <div key={i} className="panel-subtle">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong>{y.name}</strong>
                      <span className="badge badge-support">{y.strength}</span>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{y.rule}</p>
                    <p style={{ fontSize: '0.8rem', color: 'var(--ink-primary)', marginTop: 3 }}>{y.effect}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="panel">
              <h3 style={{ marginBottom: 12 }}>Dosha &amp; Cancellation (Bhanga) Audit</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {data.parashari.doshas.map((d, i) => (
                  <div key={i} className="panel-subtle">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong>{d.name}</strong>
                      <span className={`badge ${!d.present ? 'badge-support' : d.severity.includes('LOW') ? 'badge-watch' : 'badge-moderate'}`}>
                        {d.present ? d.severity : 'NOT PRESENT'}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{d.details}</p>
                    {d.cancellations.length > 0 && (
                      <p style={{ fontSize: '0.78rem', color: 'var(--support)', marginTop: 4 }}>
                        <strong>Cancellation:</strong> {d.cancellations.join(' ')}
                      </p>
                    )}
                    {d.note && <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 3 }}>{d.note}</p>}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'dasha' && data && (
        <div className="section-stack">
          <div className="panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <div>
                <h2>Vimshottari Dasha Explorer</h2>
                <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                  Birth Balance: <strong>{data.dashas.birth_balance.label}</strong> ({data.dashas.birth_balance.nakshatra})
                </p>
              </div>
              <span className="badge badge-support">Active border = green</span>
            </div>

            <h3 style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', marginBottom: 8 }}>1. Mahadasha</h3>
            <div className="dasha-grid">
              {data.dashas.mahadashas.map((md, idx) => (
                <button
                  key={`${md.lord}-${idx}`}
                  type="button"
                  className={`dasha-pill ${selectedMdIndex === idx ? 'selected' : ''} ${md.is_active ? 'active-now' : ''}`}
                  onClick={() => { setSelectedMdIndex(idx); setSelectedAdIndex(0); }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>{md.lord}</strong>
                    <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>{md.years}y</span>
                  </div>
                  <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                    {md.start} → {md.end}
                  </div>
                </button>
              ))}
            </div>

            {activeMdNode?.antardashas && (
              <>
                <h3 style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', margin: '18px 0 8px' }}>
                  2. Antardashas inside {activeMdNode.lord} Mahadasha
                </h3>
                <div className="dasha-grid">
                  {activeMdNode.antardashas.map((ad, idx) => (
                    <button
                      key={`${ad.lord}-${idx}`}
                      type="button"
                      className={`dasha-pill ${selectedAdIndex === idx ? 'selected' : ''} ${ad.is_active ? 'active-now' : ''}`}
                      onClick={() => setSelectedAdIndex(idx)}
                    >
                      <strong>{activeMdNode.lord} – {ad.lord}</strong>
                      <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                        {ad.start} → {ad.end}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            )}

            {activeAdNode?.pratyantardashas && (
              <>
                <h3 style={{ fontSize: '0.86rem', color: 'var(--ink-muted)', margin: '18px 0 8px' }}>
                  3. Pratyantardashas inside {activeMdNode?.lord} – {activeAdNode.lord}
                </h3>
                <div className="dasha-grid">
                  {activeAdNode.pratyantardashas.map((pd, idx) => (
                    <div
                      key={`${pd.lord}-${idx}`}
                      className={`dasha-pill ${pd.is_active ? 'active-now' : ''}`}
                      style={{ cursor: 'default' }}
                    >
                      <strong>{pd.lord}</strong>
                      <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-secondary)', marginTop: 3 }}>
                        {pd.start} → {pd.end}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="panel">
            <h2 style={{ marginBottom: 4 }}>Current Gochara (Transits vs. Natal Moon &amp; Lagna)</h2>
            <p style={{ fontSize: '0.83rem', color: 'var(--ink-secondary)', marginBottom: 14 }}>
              Double Transit (Saturn + Jupiter) currently activates houses:{' '}
              <strong className="mono">{data.diagnosis.gochara.double_transit_houses.map((h) => `H${h}`).join(', ') || 'None'}</strong>
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Planet</th>
                    <th>Transit Sign</th>
                    <th>Degree</th>
                    <th>From Moon</th>
                    <th>From Lagna</th>
                    <th>BAV Bindus</th>
                    <th>Vedha Obstruction</th>
                    <th>Transit Effect</th>
                  </tr>
                </thead>
                <tbody>
                  {data.diagnosis.gochara.planets.map((t) => (
                    <tr key={t.planet}>
                      <td><strong>{t.planet}</strong>{t.is_retrograde && t.planet !== 'Rahu' && t.planet !== 'Ketu' ? ' (R)' : ''}</td>
                      <td>{t.sign}</td>
                      <td className="mono">{t.dms}</td>
                      <td className="mono">H{t.house_from_moon}</td>
                      <td className="mono">H{t.house_from_lagna}</td>
                      <td className="mono">{t.bav_bindus ?? '—'}</td>
                      <td>{t.vedha_by.length > 0 ? t.vedha_by.join(', ') : 'None'}</td>
                      <td>
                        <span className={`badge ${t.effect === 'SUPPORTIVE' ? 'badge-support' : t.effect === 'FRICTION' ? 'badge-friction' : 'badge-moderate'}`}>
                          {t.effect}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Yogini & Ashtottari Dashas */}
          {data.extra_dashas && (
            <div className="two-col">
              <div className="panel">
                <h3 style={{ marginBottom: 4 }}>Yogini Dasha (36-Year Cycle)</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginBottom: 10 }}>
                  Birth Yogini: <strong>{data.extra_dashas.yogini.birth_yogini}</strong> · Active:{' '}
                  <strong>{data.extra_dashas.yogini.active.yogini} ({data.extra_dashas.yogini.active.lord})</strong>
                </p>
                <div className="table-wrap" style={{ maxHeight: 260, overflowY: 'auto' }}>
                  <table className="data-table">
                    <thead><tr><th>Yogini (Lord)</th><th>Years</th><th>Period</th></tr></thead>
                    <tbody>
                      {data.extra_dashas.yogini.periods.slice(0, 12).map((p, i) => (
                        <tr key={i} style={p.is_active ? { background: 'var(--support-soft)' } : undefined}>
                          <td><strong>{p.yogini}</strong> ({p.lord}) {p.is_active && <span className="badge badge-support">Active</span>}</td>
                          <td className="mono">{p.years}</td>
                          <td className="mono" style={{ fontSize: '0.78rem' }}>{p.start} → {p.end}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="panel">
                <h3 style={{ marginBottom: 4 }}>Ashtottari Dasha (108-Year Cycle)</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginBottom: 10 }}>
                  {data.extra_dashas.ashtottari.applicability_note}
                </p>
                <div className="table-wrap" style={{ maxHeight: 260, overflowY: 'auto' }}>
                  <table className="data-table">
                    <thead><tr><th>Lord</th><th>Years</th><th>Period</th></tr></thead>
                    <tbody>
                      {data.extra_dashas.ashtottari.periods.map((p, i) => (
                        <tr key={i} style={p.is_active ? { background: 'var(--support-soft)' } : undefined}>
                          <td><strong>{p.lord}</strong> {p.is_active && <span className="badge badge-support">Active</span>}</td>
                          <td className="mono">{p.years}</td>
                          <td className="mono" style={{ fontSize: '0.78rem' }}>{p.start} → {p.end}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Sudarshana Chakra (Lagna + Moon + Sun overlay) */}
          {data.sudarshana && (
            <div className="panel">
              <h3 style={{ marginBottom: 8 }}>Sudarshana Chakra (Synchronized Lagna · Moon · Sun Overlay)</h3>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr><th>House</th><th>From Lagna</th><th>From Moon</th><th>From Sun</th></tr>
                  </thead>
                  <tbody>
                    {data.sudarshana.rings.map((r) => (
                      <tr key={r.house}>
                        <td className="mono"><strong>H{r.house}</strong></td>
                        <td>{r.lagna_sign} <span className="mono" style={{ color: 'var(--accent-ink)', marginLeft: 6 }}>{r.lagna_planets.join(' ')}</span></td>
                        <td>{r.moon_sign} <span className="mono" style={{ color: 'var(--watch)', marginLeft: 6 }}>{r.moon_planets.join(' ')}</span></td>
                        <td>{r.sun_sign} <span className="mono" style={{ color: 'var(--moderate)', marginLeft: 6 }}>{r.sun_planets.join(' ')}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'paddhatis' && data && (
        <div className="section-stack">
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[
              { id: 'KP', label: 'KP (Krishnamurti Paddhati)' },
              { id: 'JAIMINI', label: 'Jaimini Upadesha Sutras' },
              { id: 'LAL_KITAB', label: 'Lal Kitab' },
              { id: 'BNN', label: 'Bhrigu Nandi Nadi (BNN)' },
              { id: 'SBC', label: 'Sarvatobhadra Chakra' },
              { id: 'ROADMAP', label: 'All Siddhantas & Roadmap' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                className={`btn btn-sm ${paddhatiSubTab === s.id ? 'btn-primary' : ''}`}
                onClick={() => setPaddhatiSubTab(s.id as typeof paddhatiSubTab)}
              >
                {s.label}
              </button>
            ))}
          </div>

          {paddhatiSubTab === 'KP' && (
            <div className="panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
                <div>
                  <h2>KP Placidus Cusps &amp; Sub-Lords</h2>
                  <p style={{ fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                    Note: Switch Ayanamsa above to <strong>KP (Krishnamurti)</strong> for strict Krishnamurti cuspal degrees.
                  </p>
                </div>
                <div className="panel-subtle" style={{ padding: '8px 14px' }}>
                  <div className="stat-label">Current Ruling Planets (RP)</div>
                  <div style={{ fontWeight: 600, fontSize: '0.88rem', marginTop: 2 }}>
                    {data.kp.ruling_planets.unique_list.join(' · ')}
                  </div>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Cusp</th>
                      <th>Sign</th>
                      <th>Degree</th>
                      <th>Sign Lord</th>
                      <th>Star Lord</th>
                      <th>Sub Lord</th>
                      <th>Sub-Sub Lord</th>
                      <th>Significators</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.kp.cusps.map((c) => (
                      <tr key={c.cusp}>
                        <td className="mono"><strong>H{c.cusp}</strong></td>
                        <td>{c.sign}</td>
                        <td className="mono">{c.dms}</td>
                        <td>{c.sign_lord}</td>
                        <td>{c.star_lord}</td>
                        <td><strong>{c.sub_lord}</strong></td>
                        <td>{c.sub_sub_lord}</td>
                        <td style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                          {(data.kp.house_significators[String(c.cusp)] ?? []).join(', ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {paddhatiSubTab === 'JAIMINI' && (
            <div className="section-stack" style={{ marginTop: 0 }}>
              <div className="three-col">
                <div className="stat-tile">
                  <div className="stat-label">Arudha Lagna (AL)</div>
                  <div className="stat-value">{data.jaimini.arudha_lagna}</div>
                  <div className="stat-sub">House {data.jaimini.arudha_lagna_house} from Lagna (worldly image)</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Upapada Lagna (UL)</div>
                  <div className="stat-value">{data.jaimini.upapada_lagna}</div>
                  <div className="stat-sub">House {data.jaimini.upapada_lagna_house} from Lagna (marriage anchor)</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Karakamsha &amp; Active Chara Dasha</div>
                  <div className="stat-value">{data.jaimini.karakamsha_sign} · {data.jaimini.chara_dasha.active.sign}</div>
                  <div className="stat-sub mono">{data.jaimini.chara_dasha.active.start} → {data.jaimini.chara_dasha.active.end}</div>
                </div>
              </div>

              <div className="panel">
                <h3 style={{ marginBottom: 10 }}>7 Chara Karakas (Soul &amp; Life Significators)</h3>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Role</th>
                        <th>Planet</th>
                        <th>Degree in Sign</th>
                        <th>D1 Sign</th>
                        <th>D9 Navamsa Sign</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.jaimini.chara_karakas.map((k) => (
                        <tr key={k.code}>
                          <td><span className="badge badge-accent">{k.code}</span></td>
                          <td>{k.title}</td>
                          <td><strong>{k.planet}</strong></td>
                          <td className="mono">{k.dms}</td>
                          <td>{k.sign}</td>
                          <td>{k.d9_sign}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {paddhatiSubTab === 'LAL_KITAB' && (
            <div className="section-stack" style={{ marginTop: 0 }}>
              <div className="notice">{data.lal_kitab.tradition_note}</div>
              {data.lal_kitab.karmic_rins.length > 0 && (
                <div className="panel">
                  <h3 style={{ marginBottom: 10 }}>Lal Kitab Karmic Debt (Rin) Indicators</h3>
                  <div className="two-col">
                    {data.lal_kitab.karmic_rins.map((r, i) => (
                      <div key={i} className="panel-subtle">
                        <strong>{r.name}</strong>
                        <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{r.trigger}</p>
                        <p style={{ fontSize: '0.82rem', color: 'var(--ink-primary)', marginTop: 4 }}><strong>Suggested Upaya:</strong> {r.remedy}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="panel">
                <h3 style={{ marginBottom: 10 }}>Fixed Kaal Purush House Placements &amp; Upayas</h3>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Planet</th>
                        <th>LK House</th>
                        <th>Pacca Ghar</th>
                        <th>Traditional Household Upaya</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.lal_kitab.house_placements.map((lk) => (
                        <tr key={lk.planet}>
                          <td><strong>{lk.planet}</strong></td>
                          <td className="mono">House {lk.lk_house}</td>
                          <td>
                            <span className={`badge ${lk.is_pacca_ghar ? 'badge-support' : 'badge-neutral'}`}>
                              {lk.is_pacca_ghar ? 'Yes' : 'No'}
                            </span>
                          </td>
                          <td style={{ color: 'var(--ink-secondary)' }}>{lk.upaya}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {paddhatiSubTab === 'BNN' && data.bnn && (
            <div className="section-stack" style={{ marginTop: 0 }}>
              <div className="notice">{data.bnn.note}</div>
              <div className="two-col">
                {data.bnn.chains.map((ch) => (
                  <div key={ch.karaka} className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <h3>{ch.karaka}</h3>
                      <span className="badge badge-accent">{ch.natal_sign} · {ch.element}</span>
                    </div>
                    <p style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>{ch.role}</p>
                    <p style={{ fontSize: '0.82rem' }}>
                      <strong>1-5-9 Trine Links:</strong>{' '}
                      {ch.trine_1_5_9.length > 0
                        ? ch.trine_1_5_9.map((t) => `${t.planet} (${t.sign})`).join(', ')
                        : 'None'}
                    </p>
                    {ch.insights.map((ins, i) => (
                      <p key={i} style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>• {ins}</p>
                    ))}
                    {ch.transit_triggers.map((tt, i) => (
                      <div key={i} className="badge badge-watch" style={{ whiteSpace: 'normal', alignSelf: 'flex-start' }}>
                        {tt}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          )}

          {paddhatiSubTab === 'SBC' && data.sbc && (
            <div className="section-stack" style={{ marginTop: 0 }}>
              <div className="three-col">
                <div className="stat-tile">
                  <div className="stat-label">Janma Nakshatra (28-ring)</div>
                  <div className="stat-value">{data.sbc.janma_nakshatra}</div>
                  <div className="stat-sub">Includes classical Abhijit Nakshatra</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">Current Vedha Balance</div>
                  <div className="stat-value">
                    <span style={{ color: 'var(--support)' }}>{data.sbc.benefic_vedha_count} Benefic</span>
                    {' · '}
                    <span style={{ color: 'var(--friction)' }}>{data.sbc.malefic_vedha_count} Malefic</span>
                  </div>
                  <div className="stat-sub">{data.sbc.summary}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">System Note</div>
                  <div className="stat-sub">{data.sbc.note}</div>
                </div>
              </div>
              <div className="panel">
                <h3 style={{ marginBottom: 10 }}>Sensitive Stars &amp; Active Vedha Piercings</h3>
                <div className="table-wrap">
                  <table className="data-table">
                    <thead><tr><th>Reference</th><th>Nakshatra</th><th>Theme</th><th>Active Vedha From</th></tr></thead>
                    <tbody>
                      {data.sbc.sensitive_stars.map((st) => (
                        <tr key={st.label}>
                          <td><strong>{st.label}</strong></td>
                          <td>{st.nakshatra}</td>
                          <td style={{ color: 'var(--ink-secondary)', fontSize: '0.82rem' }}>{st.meaning}</td>
                          <td>
                            {st.hits.length === 0 ? (
                              <span className="badge badge-neutral">Clear</span>
                            ) : (
                              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                                {st.hits.map((h, i) => (
                                  <span key={i} className={`badge ${h.polarity === 'BENEFIC' ? 'badge-support' : 'badge-friction'}`}>
                                    {h.transit_planet} ({h.from_nakshatra})
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {paddhatiSubTab === 'ROADMAP' && meta && (
            <div className="section-stack" style={{ marginTop: 0 }}>
              <div className="two-col">
                <div className="panel">
                  <h3 style={{ marginBottom: 10 }}>Astronomical Siddhantas</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {meta.siddhantas.map((s) => (
                      <div key={s.id} className="panel-subtle">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{s.name}</strong>
                          <span className={`badge ${s.status === 'ACTIVE' ? 'badge-support' : 'badge-neutral'}`}>{s.status}</span>
                        </div>
                        <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{s.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="panel">
                  <h3 style={{ marginBottom: 10 }}>Predictive Paddhatis</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {meta.paddhatis.map((p) => (
                      <div key={p.id} className="panel-subtle">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <strong>{p.name}</strong>
                          <span className={`badge ${p.status === 'ACTIVE' ? 'badge-support' : 'badge-neutral'}`}>{p.status}</span>
                        </div>
                        <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 4 }}>{p.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {data.vakya_comparison && (
                <div className="panel">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                    <h3>Vakya / Ahargana Mean-Longitude Comparison vs. Drik Siddhanta</h3>
                    <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                      Kaliyuga Ahargana: {data.vakya_comparison.kaliyuga_ahargana_days.toLocaleString()} days
                    </span>
                  </div>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr><th>Planet</th><th>Drik (Swiss Ephemeris)</th><th>Vakya Mean Reference</th><th>Delta</th><th>Observation</th></tr>
                      </thead>
                      <tbody>
                        {data.vakya_comparison.planets.map((vp) => (
                          <tr key={vp.planet}>
                            <td><strong>{vp.planet}</strong></td>
                            <td className="mono">{vp.drik_sign} {vp.drik_dms}</td>
                            <td className="mono">{vp.vakya_mean_sign} {vp.vakya_mean_dms}</td>
                            <td className="mono">{vp.delta_deg > 0 ? `+${vp.delta_deg}` : vp.delta_deg}°</td>
                            <td style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>{vp.note}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 8 }}>{data.vakya_comparison.honest_note}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'tools' && (
        <ToolsTab
          form={form}
          chartStyle={chartStyle}
          signs={data?.signs ?? []}
          initialSub={toolsSubTab}
          navNonce={navNonce}
        />
      )}

      {activeTab === 'panchang' && (
        <PanchangTab
          defaultPlace={homeCity.placeName}
          defaultLat={homeCity.lat}
          defaultLon={homeCity.lon}
          defaultTz={homeCity.tz}
          navTarget={panchangNavTarget}
        />
      )}

      {activeTab === 'muhurat' && (
        <MuhuratTab
          defaultPlace={homeCity.placeName}
          defaultLat={homeCity.lat}
          defaultLon={homeCity.lon}
          defaultTz={homeCity.tz}
          initialSub={muhuratSub}
          navNonce={navNonce}
        />
      )}

      {activeTab === 'diksha' && (
        <DikshaTab
          defaultPlace={homeCity.placeName}
          defaultLat={homeCity.lat}
          defaultLon={homeCity.lon}
          defaultTz={homeCity.tz}
          initialSub={dikshaSub}
          navNonce={navNonce}
        />
      )}

      {activeTab === 'vrats' && (
        <VratAndHeritageTab
          defaultPlace={homeCity.placeName}
          defaultLat={homeCity.lat}
          defaultLon={homeCity.lon}
          defaultTz={homeCity.tz}
          initialSub={vratSub}
          navNonce={navNonce}
        />
      )}

      {activeTab === 'calculators' && (
        <CalculatorsTab form={form} chart={data} initialSub={calcSub} navNonce={navNonce} />
      )}

      {activeTab === 'nadi_report' && (
        <NadiReportTab form={form} hasChart={Boolean(data)} />
      )}

      {activeTab === 'samudrika' && (
        <Suspense
          fallback={
            <div className="panel" style={{ marginTop: 20, textAlign: 'center', color: 'var(--ink-muted)' }}>
              Loading Hand &amp; Face analysis workspace...
            </div>
          }
        >
          <SamudrikaTab chart={data} />
        </Suspense>
      )}

      {activeTab === 'matchmaking' && <MatchmakingTab />}
        </>
      )}

      <AccountModal
        open={accountOpen}
        onClose={() => setAccountOpen(false)}
        user={fbUser}
        currentForm={form}
        profiles={savedProfiles}
        remedyPlans={remedyPlans}
        matchHistory={matchHistory}
        onLoadProfile={(loaded) => {
          setForm(loaded);
          handleAnalyze(loaded);
        }}
      />
      </div>

      {/* Classic 5-Column Almanac Footer */}
      <footer className="dp-footer no-print">
        <div className="dp-footer-inner">
          <div className="dp-footer-cols">
            <div className="dp-footer-col">
              <h4>Panchang</h4>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'DAILY' })}>Dainik Panchang</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'MONTHLY' })}>Month Panchang</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'DAILY', panchangMethod: 'SURYA_SIDDHANTA' })}>Surya Siddhanta</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'DAILY', panchangMethod: 'DRIK_GANITA' })}>Drik Ganita</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'DAILY', panchangLang: 'TE' })}>Telugu Panchangam</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'DAILY', panchangLang: 'HI' })}>Hindi Panchang</button>
            </div>
            <div className="dp-footer-col">
              <h4>Calendars</h4>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'NORTH_INDIA' })}>North Indian Calendar</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'JAMMU_KASHMIR' })}>J&amp;K / Rajouri Calendar</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'TELUGU_KANNADA' })}>Telugu &amp; Kannada</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'TAMIL' })}>Tamil Solar Calendar</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'MALAYALAM' })}>Malayalam Solar Calendar</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'BENGALI_ODIA_ASSAMESE' })}>Bengali / Odia / Assamese</button>
            </div>
            <div className="dp-footer-col">
              <h4>Muhurat &amp; Vrat</h4>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'DAILY', panchangTable: 'CHOGHADIYA' })}>Choghadiya</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'DAILY', panchangTable: 'GOWRI' })}>Gowri Panchangam</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'DAILY', panchangTable: 'HORA' })}>Shubha Hora (24)</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'FESTIVALS', panchangFestFilter: 'EKADASHI' })}>Ekadashi Dates</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'FESTIVALS', panchangFestFilter: 'PRADOSHAM' })}>Pradosham Dates</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'panchang', panchangView: 'FESTIVALS', panchangFestFilter: 'SANKRANTI' })}>Sankranti Calendar</button>
            </div>
            <div className="dp-footer-col">
              <h4>Jyotish &amp; Reports</h4>
              <button type="button" onClick={() => handleNavRoute({ tab: 'charts' })}>Janam Kundli (D1–D60)</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'nadi_report' })}>BNN Nadi Report (11 Areas)</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'matchmaking' })}>Kundli Matching (36-Point)</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'dasha' })}>Dasha &amp; Gochara</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'remedies' })}>Remedies &amp; Gem Audit</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'samudrika' })}>Hand &amp; Face Analysis</button>
            </div>
            <div className="dp-footer-col">
              <h4>Sky &amp; Calculators</h4>
              <button type="button" onClick={() => handleNavRoute({ tab: 'calculators', calcSub: 'RASHIFAL' })}>Daily Rashifal (12 Signs)</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'calculators', calcSub: 'SKY' })}>Live Sky (9 Grahas)</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'calculators', calcSub: 'SKY' })}>Solar &amp; Lunar Eclipses</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'calculators', calcSub: 'NUMEROLOGY' })}>Numerology &amp; Lo Shu Grid</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'calculators', calcSub: 'BABY_GHATI' })}>Baby Name Syllables (108)</button>
              <button type="button" onClick={() => handleNavRoute({ tab: 'calculators', calcSub: 'DUAL' })}>Vedic vs Western &amp; Returns</button>
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '8px 16px',
              paddingBottom: 10,
              borderTop: '1px solid rgba(36, 19, 16, 0.2)',
              paddingTop: 10,
              fontSize: '0.8rem',
              fontWeight: 700,
            }}
          >
            {(
              [
                ['about', 'About Us'],
                ['guide', 'Panchang Guide'],
                ['privacy', 'Privacy Policy'],
                ['terms', 'Terms of Service'],
                ['disclaimer', 'Disclaimer'],
                ['contact', 'Contact'],
              ] as Array<[LegalPageKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => navigateLegalPage(key)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--ink)',
                  fontWeight: 700,
                  fontSize: '0.79rem',
                  cursor: 'pointer',
                  padding: 0,
                  textDecoration: 'underline',
                  textUnderlineOffset: 3,
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="dp-footer-bottom">
            <span>© {new Date().getFullYear()} Spanchang (spanchang.com) · Vedic Panchang &amp; Multi-Paddhati Jyotish (Swiss Ephemeris &amp; Classical Surya Siddhanta)</span>
            <span>Informational &amp; cultural reference only — consult qualified professionals for medical, legal, or financial decisions.</span>
          </div>
        </div>
      </footer>
      <HitCounterBadge />
    </>
  );
}

export default App;
