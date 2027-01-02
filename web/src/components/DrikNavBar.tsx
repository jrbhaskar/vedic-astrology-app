import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calculator,
  Calendar,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  Flame,
  Flower2,
  Home,
  Lock,
  LogIn,
  MapPin,
  Menu,
  Moon,
  Orbit,
  ScrollText,
  Search,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import type { PanchangLang } from '../panchangLabels';
import type { ToolsSubTab } from './ToolsTab';
import type { MuhuratSubKey } from './MuhuratTab';
import type { VratOrHeritageKey } from './VratAndHeritageTab';
import type { DikshaSubKey } from './DikshaTab';

export type AppTabKey =
  | 'home'
  | 'panchang'
  | 'muhurat'
  | 'diksha'
  | 'vrats'
  | 'calculators'
  | 'nadi_report'
  | 'overview'
  | 'remedies'
  | 'charts'
  | 'dasha'
  | 'paddhatis'
  | 'tools'
  | 'samudrika'
  | 'matchmaking';

export interface NavRoute {
  tab: AppTabKey;
  panchangView?: 'DAILY' | 'MONTHLY' | 'FESTIVALS';
  panchangTradition?: string;
  panchangFestFilter?: 'ALL' | 'MAJOR' | 'EKADASHI' | 'PRADOSHAM' | 'CHATURTHI' | 'PURNIMA_AMAVASYA' | 'SANKRANTI';
  panchangTable?: 'GOWRI' | 'CHOGHADIYA' | 'HORA' | 'LAGNA' | 'BALAM';
  panchangMethod?: 'SURYA_SIDDHANTA' | 'DRIK_GANITA';
  panchangLang?: PanchangLang;
  panchangCity?: { placeName: string; lat: number; lon: number; tz: string };
  muhuratSub?: MuhuratSubKey;
  dikshaSub?: DikshaSubKey;
  vratSub?: VratOrHeritageKey;
  calcSub?: 'RASHIFAL' | 'SKY' | 'NUMEROLOGY' | 'BABY_GHATI' | 'DUAL';
  toolsSub?: ToolsSubTab;
}

interface MenuItem {
  label: string;
  badge?: string;
  route: NavRoute;
}

interface MenuColumn {
  heading: string;
  items: MenuItem[];
}

interface MenuGroup {
  id: string;
  label: string;
  drawerSection: 'DAILY ALMANAC' | 'TIMINGS & OBSERVANCES' | 'ASTROLOGY & TOOLS';
  activeTabs: AppTabKey[];
  directRoute?: NavRoute;
  columns?: MenuColumn[];
}

const RAJOURI_CITY = {
  placeName: 'Rajouri, Jammu & Kashmir, India',
  lat: 33.3778,
  lon: 74.3152,
  tz: 'Asia/Kolkata',
};

const HYD_CITY = {
  placeName: 'Hyderabad, Telangana, India',
  lat: 17.385,
  lon: 78.4867,
  tz: 'Asia/Kolkata',
};

export const DRIK_MENUS: MenuGroup[] = [
  {
    id: 'home',
    label: 'Home',
    drawerSection: 'DAILY ALMANAC',
    activeTabs: ['home'],
    directRoute: { tab: 'home' },
  },
  {
    id: 'panchang',
    label: 'Panchang',
    drawerSection: 'DAILY ALMANAC',
    activeTabs: ['panchang'],
    columns: [
      {
        heading: 'Core Panchang',
        items: [
          { label: 'Dainik Panchang (Daily)', route: { tab: 'panchang', panchangView: 'DAILY' } },
          { label: 'Month Panchang', route: { tab: 'panchang', panchangView: 'MONTHLY' } },
          { label: 'Surya Siddhanta Panchang', badge: 'SS', route: { tab: 'panchang', panchangView: 'DAILY', panchangMethod: 'SURYA_SIDDHANTA' } },
          { label: 'Drik Ganita Panchang', badge: 'DG', route: { tab: 'panchang', panchangView: 'DAILY', panchangMethod: 'DRIK_GANITA' } },
          { label: 'Chandrabalam & Tarabalam', route: { tab: 'panchang', panchangView: 'DAILY', panchangTable: 'BALAM' } },
        ],
      },
      {
        heading: 'Regional Editions',
        items: [
          { label: 'Rajouri (J&K) Panchang', badge: 'J&K', route: { tab: 'panchang', panchangView: 'DAILY', panchangCity: RAJOURI_CITY } },
          { label: 'Telugu Panchangam', badge: 'తె', route: { tab: 'panchang', panchangView: 'DAILY', panchangLang: 'TE', panchangCity: HYD_CITY } },
          { label: 'Hindi Panchang', badge: 'हिं', route: { tab: 'panchang', panchangView: 'DAILY', panchangLang: 'HI' } },
          { label: 'Tamil Panchangam', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'TAMIL' } },
          { label: 'Malayalam Panchangam', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'MALAYALAM' } },
        ],
      },
      {
        heading: 'More Regional',
        items: [
          { label: 'Kannada Panchang', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'TELUGU_KANNADA' } },
          { label: 'Marathi & Gujarati', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'MARATHI_GUJARATI' } },
          { label: 'Bengali / Odia / Assamese', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'BENGALI_ODIA_ASSAMESE' } },
          { label: 'ISKCON Panchang', route: { tab: 'vrats', vratSub: 'ISKCON_EKADASHI' } },
        ],
      },
    ],
  },
  {
    id: 'calendars',
    label: 'Calendars',
    drawerSection: 'DAILY ALMANAC',
    activeTabs: [],
    columns: [
      {
        heading: 'Indian Calendars',
        items: [
          { label: 'Hindu Calendar (All)', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'ALL' } },
          { label: 'North Indian (Purnimanta)', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'NORTH_INDIA' } },
          { label: 'J&K / Rajouri Calendar', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'JAMMU_KASHMIR', panchangCity: RAJOURI_CITY } },
          { label: 'Telugu & Kannada', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'TELUGU_KANNADA' } },
        ],
      },
      {
        heading: 'Solar & Regional',
        items: [
          { label: 'Tamil Solar Calendar', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'TAMIL' } },
          { label: 'Malayalam Solar Calendar', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'MALAYALAM' } },
          { label: 'Marathi & Gujarati', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'MARATHI_GUJARATI' } },
          { label: 'Bengali / Odia / Assamese', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'BENGALI_ODIA_ASSAMESE' } },
        ],
      },
      {
        heading: 'Festival Calendars',
        items: [
          { label: 'Sankranti Calendar (12)', route: { tab: 'vrats', vratSub: 'SANKRANTI' } },
          { label: 'Navratri & Durga Guide', route: { tab: 'vrats', vratSub: 'NAVDURGA' } },
          { label: 'Top 10 Annual Festivals', route: { tab: 'vrats', vratSub: 'TOP_10' } },
        ],
      },
    ],
  },
  {
    id: 'muhurat',
    label: 'Muhurat',
    drawerSection: 'TIMINGS & OBSERVANCES',
    activeTabs: ['muhurat'],
    columns: [
      {
        heading: 'Daily Timings',
        items: [
          { label: 'Choghadiya', route: { tab: 'muhurat', muhuratSub: 'CHOGHADIYA' } },
          { label: 'Gowri Panchangam', route: { tab: 'muhurat', muhuratSub: 'GOWRI' } },
          { label: 'Shubha Hora', route: { tab: 'muhurat', muhuratSub: 'HORA' } },
          { label: 'Lagna Table', route: { tab: 'muhurat', muhuratSub: 'LAGNA' } },
          { label: 'Do Ghati Muhurat', route: { tab: 'muhurat', muhuratSub: 'DO_GHATI' } },
          { label: 'Abhijit Muhurat', route: { tab: 'muhurat', muhuratSub: 'ABHIJIT' } },
        ],
      },
      {
        heading: 'Life Samskaras',
        items: [
          { label: 'Vivah Muhurat', route: { tab: 'muhurat', muhuratSub: 'VIVAH' } },
          { label: 'Griha Pravesh', route: { tab: 'muhurat', muhuratSub: 'GRIHA_PRAVESH' } },
          { label: 'Upanayanam', badge: 'New', route: { tab: 'muhurat', muhuratSub: 'UPANAYAN' } },
          { label: 'Property Purchase', route: { tab: 'muhurat', muhuratSub: 'PROPERTY' } },
          { label: 'Vehicle Purchase', route: { tab: 'muhurat', muhuratSub: 'VEHICLE' } },
          { label: 'Shubha Dates', route: { tab: 'muhurat', muhuratSub: 'SHUBHA_DATES' } },
        ],
      },
      {
        heading: 'Yogas & Doshas',
        items: [
          { label: 'Rahu Kala', route: { tab: 'muhurat', muhuratSub: 'RAHU_KALA' } },
          { label: 'Auspicious Yoga', route: { tab: 'muhurat', muhuratSub: 'AUSPICIOUS_YOGA' } },
          { label: 'Panchaka Rahita', route: { tab: 'muhurat', muhuratSub: 'PANCHAKA_RAHITA' } },
          { label: 'Jain Pachchakkhan', route: { tab: 'muhurat', muhuratSub: 'JAIN_PACHCHAKKHAN' } },
        ],
      },
    ],
  },
  {
    id: 'diksha',
    label: 'Diksha',
    drawerSection: 'TIMINGS & OBSERVANCES',
    activeTabs: ['diksha'],
    columns: [
      {
        heading: 'Mantra & Guru Diksha',
        items: [
          { label: 'Diksha Muhurat Calculator', badge: 'New', route: { tab: 'diksha', dikshaSub: 'MANTRA_CALC' } },
          { label: 'Annual Diksha Tithis', route: { tab: 'diksha', dikshaSub: 'ANNUAL_TITHIS' } },
          { label: 'Guru Purnima & Parvas', route: { tab: 'diksha', dikshaSub: 'ANNUAL_TITHIS' } },
          { label: 'Reverse Start Calculator', route: { tab: 'diksha', dikshaSub: 'REVERSE_CALC' } },
        ],
      },
      {
        heading: 'Vrata / Mala Dikshas',
        items: [
          { label: 'Ayyappa Diksha (41d)', route: { tab: 'diksha', dikshaSub: 'AYYAPPA' } },
          { label: 'Bhavani Diksha (41/21d)', route: { tab: 'diksha', dikshaSub: 'BHAVANI' } },
          { label: 'Hanuman Diksha (41/21d)', route: { tab: 'diksha', dikshaSub: 'HANUMAN' } },
          { label: 'Shiva Diksha (41/21/11d)', route: { tab: 'diksha', dikshaSub: 'SHIVA' } },
          { label: 'Murugan Diksha (48d)', route: { tab: 'diksha', dikshaSub: 'MURUGAN' } },
        ],
      },
      {
        heading: 'More Observances',
        items: [
          { label: 'Datta Mala Diksha (41d)', route: { tab: 'diksha', dikshaSub: 'DATTA' } },
          { label: 'Venkateswara (Govinda)', route: { tab: 'diksha', dikshaSub: 'VENKATESWARA' } },
          { label: 'Durga / Navratri (9d)', route: { tab: 'diksha', dikshaSub: 'NAVRATRI' } },
          { label: 'Chaturmasya Vrata', route: { tab: 'diksha', dikshaSub: 'CHATURMASYA' } },
          { label: 'Ganesh · Sai · Narasimha', route: { tab: 'diksha', dikshaSub: 'GANESH' } },
          { label: 'Raghavendra Swamy', route: { tab: 'diksha', dikshaSub: 'RAGHAVENDRA' } },
        ],
      },
    ],
  },
  {
    id: 'vrats',
    label: 'Vrat & Upavas',
    drawerSection: 'TIMINGS & OBSERVANCES',
    activeTabs: ['vrats'],
    columns: [
      {
        heading: 'Major Fasting Days',
        items: [
          { label: 'Ekadashi Dates', route: { tab: 'vrats', vratSub: 'EKADASHI' } },
          { label: 'ISKCON Ekadashi', route: { tab: 'vrats', vratSub: 'ISKCON_EKADASHI' } },
          { label: 'Sankashti Chaturthi', route: { tab: 'vrats', vratSub: 'SANKASHTI' } },
          { label: 'Pradosham Dates', route: { tab: 'vrats', vratSub: 'PRADOSHAM' } },
          { label: 'Purnima Dates', route: { tab: 'vrats', vratSub: 'PURNIMA' } },
          { label: 'Amavasya Dates', route: { tab: 'vrats', vratSub: 'AMAVASYA' } },
          { label: 'Dwadashi Dates', route: { tab: 'vrats', vratSub: 'DWADASHI' } },
        ],
      },
      {
        heading: 'Monthly Vrats',
        items: [
          { label: 'Ganesha Chaturthi', route: { tab: 'vrats', vratSub: 'GANESHA_CHATURTHI' } },
          { label: 'Chandra Darshan', route: { tab: 'vrats', vratSub: 'CHANDRA_DARSHAN' } },
          { label: 'Satyanarayana Puja', route: { tab: 'vrats', vratSub: 'SATYANARAYANA' } },
          { label: 'Masik Shivaratri', route: { tab: 'vrats', vratSub: 'MASIK_SHIVARATRI' } },
          { label: 'Masik Durgashtami', route: { tab: 'vrats', vratSub: 'DURGASHTAMI' } },
          { label: 'Masik Kalashtami', route: { tab: 'vrats', vratSub: 'KALASHTAMI' } },
        ],
      },
      {
        heading: 'Special & Katha',
        items: [
          { label: 'Skanda Sashti', route: { tab: 'vrats', vratSub: 'SKANDA_SASHTI' } },
          { label: 'Karthigai Dates', route: { tab: 'vrats', vratSub: 'KARTHIGAI' } },
          { label: 'Shraddha Dates', route: { tab: 'vrats', vratSub: 'SHRADDHA' } },
          { label: 'Janmashtami Dates', route: { tab: 'vrats', vratSub: 'JANMASHTAMI' } },
          { label: 'Sankranti Dates', route: { tab: 'vrats', vratSub: 'SANKRANTI' } },
          { label: 'Vrat Katha', route: { tab: 'vrats', vratSub: 'VRAT_KATHA' } },
        ],
      },
    ],
  },
  {
    id: 'festivals',
    label: 'Festivals',
    drawerSection: 'TIMINGS & OBSERVANCES',
    activeTabs: [],
    columns: [
      {
        heading: 'Festival Lists',
        items: [
          { label: 'Top 10 Festivals', route: { tab: 'vrats', vratSub: 'TOP_10' } },
          { label: 'Hindu Festivals (All)', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'ALL', panchangFestFilter: 'ALL' } },
          { label: 'Tamil Festivals', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'TAMIL', panchangFestFilter: 'ALL' } },
          { label: 'Malayalam Festivals', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'MALAYALAM', panchangFestFilter: 'ALL' } },
          { label: 'Sankranti Festivals', route: { tab: 'vrats', vratSub: 'SANKRANTI' } },
        ],
      },
      {
        heading: 'Sacred Lore',
        items: [
          { label: 'Dashavatara', route: { tab: 'vrats', vratSub: 'DASHAVATARA' } },
          { label: 'Navdurga', route: { tab: 'vrats', vratSub: 'NAVDURGA' } },
          { label: 'Puja Vidhi', route: { tab: 'vrats', vratSub: 'PUJA_VIDHI' } },
          { label: 'Hindu Deities', route: { tab: 'vrats', vratSub: 'HINDU_DEITIES' } },
        ],
      },
      {
        heading: 'Culture & Pilgrimage',
        items: [
          { label: 'Regional Deities', route: { tab: 'vrats', vratSub: 'REGIONAL_DEITIES' } },
          { label: 'Gurus and Saints', route: { tab: 'vrats', vratSub: 'GURUS_SAINTS' } },
          { label: 'Hindu Pilgrim Places', route: { tab: 'vrats', vratSub: 'PILGRIM_PLACES' } },
        ],
      },
    ],
  },
  {
    id: 'jyotish',
    label: 'Jyotish',
    drawerSection: 'ASTROLOGY & TOOLS',
    activeTabs: ['overview', 'nadi_report', 'remedies', 'charts', 'dasha', 'paddhatis', 'samudrika', 'matchmaking', 'tools'],
    columns: [
      {
        heading: 'Charts & Analysis',
        items: [
          { label: 'Problems & Relief Timeline', route: { tab: 'overview' } },
          { label: 'Janma Kundli (D1–D60)', route: { tab: 'charts' } },
          { label: 'Nadi Report (11 Areas)', badge: 'Full', route: { tab: 'nadi_report' } },
          { label: 'Kundli Matching (36-Pt)', route: { tab: 'matchmaking' } },
        ],
      },
      {
        heading: 'Dashas & Systems',
        items: [
          { label: 'Dasha & Gochara Transits', route: { tab: 'dasha' } },
          { label: 'Remedies & Safe Gem Audit', route: { tab: 'remedies' } },
          { label: 'KP · Jaimini · Lal Kitab', route: { tab: 'paddhatis' } },
          { label: 'Varshaphal (Solar Return)', route: { tab: 'tools', toolsSub: 'VARSHAPHAL' } },
        ],
      },
      {
        heading: 'Specialized Tools',
        items: [
          { label: 'Personal Muhurta Finder', route: { tab: 'tools', toolsSub: 'MUHURTA' } },
          { label: 'KP 249 Prashnavali', route: { tab: 'tools', toolsSub: 'PRASHNA' } },
          { label: 'Birth-Time Rectification', route: { tab: 'tools', toolsSub: 'BTR' } },
          { label: 'Hand & Face (Samudrika)', badge: 'AI', route: { tab: 'samudrika' } },
        ],
      },
    ],
  },
  {
    id: 'planets',
    label: 'Planets',
    drawerSection: 'ASTROLOGY & TOOLS',
    activeTabs: ['calculators'],
    columns: [
      {
        heading: 'Sky & Transits',
        items: [
          { label: 'Live Sky (9 Grahas Now)', route: { tab: 'calculators', calcSub: 'SKY' } },
          { label: 'Solar & Lunar Eclipses', route: { tab: 'calculators', calcSub: 'SKY' } },
          { label: 'Daily Rashifal (12 Signs)', route: { tab: 'calculators', calcSub: 'RASHIFAL' } },
          { label: 'Vedic vs Western', route: { tab: 'calculators', calcSub: 'DUAL' } },
        ],
      },
    ],
  },
  {
    id: 'calculators',
    label: 'Calculators',
    drawerSection: 'ASTROLOGY & TOOLS',
    activeTabs: [],
    columns: [
      {
        heading: 'Everyday Utilities',
        items: [
          { label: 'Numerology & Lo Shu Grid', route: { tab: 'calculators', calcSub: 'NUMEROLOGY' } },
          { label: 'Mobile / Vehicle / House #', route: { tab: 'calculators', calcSub: 'NUMEROLOGY' } },
          { label: 'Baby Name Syllables (108)', route: { tab: 'calculators', calcSub: 'BABY_GHATI' } },
          { label: 'Ghati / Pal Time Converter', route: { tab: 'calculators', calcSub: 'BABY_GHATI' } },
          { label: 'Ayanamsa Diff (6 Systems)', route: { tab: 'tools', toolsSub: 'AYANAMSA' } },
        ],
      },
    ],
  },
];

function groupIcon(id: string) {
  switch (id) {
    case 'home': return <Home size={16} />;
    case 'panchang': return <ScrollText size={16} />;
    case 'calendars': return <CalendarDays size={16} />;
    case 'muhurat': return <Bell size={16} />;
    case 'diksha': return <Flower2 size={16} />;
    case 'vrats': return <Moon size={16} />;
    case 'festivals': return <Sparkles size={16} />;
    case 'jyotish': return <Compass size={16} />;
    case 'planets': return <Orbit size={16} />;
    case 'calculators': return <Calculator size={16} />;
    default: return <Sun size={16} />;
  }
}

function itemIcon(colHeading: string) {
  const h = colHeading.toLowerCase();
  if (h.includes('diksha') || h.includes('vrata')) return <Flame size={14} />;
  if (h.includes('time') || h.includes('daily')) return <Clock size={14} />;
  if (h.includes('calendar') || h.includes('festival') || h.includes('fasting')) return <Calendar size={14} />;
  return <Sparkles size={14} />;
}

interface DrikNavBarProps {
  activeTab: AppTabKey;
  activeMenuId?: string;
  isSignedIn?: boolean;
  cityName?: string;
  userLabel?: string | null;
  onLoginClick?: () => void;
  onNavigate: (route: NavRoute, menuId?: string) => void;
}

const DRAWER_SECTIONS: MenuGroup['drawerSection'][] = [
  'DAILY ALMANAC',
  'TIMINGS & OBSERVANCES',
  'ASTROLOGY & TOOLS',
];

export function DrikNavBar({
  activeTab,
  activeMenuId,
  isSignedIn = false,
  cityName = 'New Delhi',
  userLabel,
  onLoginClick,
  onNavigate,
}: DrikNavBarProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expandedDrawerId, setExpandedDrawerId] = useState<string>('diksha');
  const [drawerQuery, setDrawerQuery] = useState('');
  const navRef = useRef<HTMLElement>(null);
  const hoverOpenedRef = useRef<{ id: string; at: number } | null>(null);

  useEffect(() => {
    const closeOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileOpen]);

  const handleSelect = (route: NavRoute, menuId?: string) => {
    onNavigate(route, menuId);
    hoverOpenedRef.current = null;
    setOpenMenuId(null);
    setMobileOpen(false);
    setDrawerQuery('');
  };

  const openGroup = DRIK_MENUS.find((g) => g.id === openMenuId && g.columns);

  const flatSearchMatches = useMemo(() => {
    const q = drawerQuery.trim().toLowerCase();
    if (!q) return [];
    const out: { label: string; groupLabel: string; groupId: string; badge?: string; route: NavRoute }[] = [];
    for (const g of DRIK_MENUS) {
      if (g.directRoute && g.label.toLowerCase().includes(q)) {
        out.push({ label: g.label, groupLabel: g.drawerSection, groupId: g.id, route: g.directRoute });
      }
      for (const col of g.columns ?? []) {
        for (const it of col.items) {
          if (it.label.toLowerCase().includes(q) || col.heading.toLowerCase().includes(q)) {
            out.push({ label: it.label, groupLabel: g.label, groupId: g.id, badge: it.badge, route: it.route });
          }
        }
      }
    }
    return out.slice(0, 20);
  }, [drawerQuery]);

  return (
    <>
      <nav
        className="dp-menubar no-print"
        ref={navRef}
        aria-label="Main Almanac Navigation"
        onMouseLeave={() => {
          hoverOpenedRef.current = null;
          setOpenMenuId(null);
        }}
      >
        <div className="dp-menubar-inner sp-navbar-wrap">
          <button
            type="button"
            className="dp-mobile-toggle"
            onClick={() => setMobileOpen(true)}
            aria-expanded={mobileOpen}
            aria-label="Open navigation menu"
          >
            <Menu size={17} />
            Menu
          </button>

          <ul className="dp-nav-list sp-nav-list">
            {DRIK_MENUS.map((group) => {
              const isActive = activeMenuId
                ? activeMenuId === group.id
                : group.activeTabs.includes(activeTab);
              const isOpen = openMenuId === group.id;
              const locked = !isSignedIn && group.id === 'jyotish';
              return (
                <li
                  key={group.id}
                  className="dp-nav-item"
                  onMouseEnter={() => {
                    if (!group.columns) {
                      setOpenMenuId(null);
                      return;
                    }
                    hoverOpenedRef.current = { id: group.id, at: Date.now() };
                    setOpenMenuId(group.id);
                  }}
                >
                  <button
                    type="button"
                    className={`dp-nav-trigger sp-nav-trigger ${isActive ? 'active' : ''} ${isOpen ? 'open' : ''}`}
                    aria-haspopup={group.columns ? 'menu' : undefined}
                    aria-expanded={group.columns ? isOpen : undefined}
                    onClick={() => {
                      if (group.directRoute) {
                        handleSelect(group.directRoute, group.id);
                      } else if (
                        isOpen &&
                        hoverOpenedRef.current?.id === group.id &&
                        Date.now() - hoverOpenedRef.current.at < 350
                      ) {
                        hoverOpenedRef.current = null;
                        setOpenMenuId(group.id);
                      } else {
                        hoverOpenedRef.current = null;
                        setOpenMenuId(isOpen ? null : group.id);
                      }
                    }}
                  >
                    {locked && <Lock size={11} style={{ opacity: 0.65 }} />}
                    {group.label}
                    {group.columns && <ChevronDown size={12} style={{ opacity: 0.65 }} />}
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Spacious Centered Desktop Mega-Menu */}
          {openGroup && openGroup.columns && (
            <div className="sp-megamenu" role="menu">
              <div
                className="sp-megamenu-grid"
                style={{
                  gridTemplateColumns:
                    openGroup.columns.length === 1
                      ? 'minmax(260px, 1fr)'
                      : `repeat(${openGroup.columns.length}, minmax(0, 1fr))`,
                }}
              >
                {openGroup.columns.map((col) => (
                  <div key={col.heading} className="sp-mega-col">
                    <div className="sp-mega-heading">
                      {col.heading}
                      {!isSignedIn && openGroup.id === 'jyotish' && col === openGroup.columns![0] && ' · Sign in'}
                    </div>
                    <div className="sp-mega-items">
                      {col.items.map((item) => (
                        <button
                          key={`${col.heading}-${item.label}`}
                          type="button"
                          role="menuitem"
                          className="sp-mega-tile"
                          onClick={() => handleSelect(item.route, openGroup.id)}
                        >
                          <span className="sp-icon-tile sm">{itemIcon(col.heading)}</span>
                          <span className="sp-mega-tile-label">{item.label}</span>
                          {item.badge && (
                            <span className="badge badge-accent" style={{ fontSize: '0.6rem', padding: '1px 5px', marginLeft: 'auto' }}>
                              {item.badge}
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Modern Slide-Over Mobile Drawer (matching approved mockup) */}
      {mobileOpen && (
        <div
          className="sp-drawer-backdrop no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Spanchang navigation menu"
          onClick={() => setMobileOpen(false)}
        >
          <aside className="sp-drawer" onClick={(e) => e.stopPropagation()}>
            {/* Drawer Header */}
            <div className="sp-drawer-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                <img src="/logo.png" alt="Spanchang" width={28} height={28} style={{ borderRadius: 7, flexShrink: 0 }} />
                <span className="sp-drawer-brand">Spanchang</span>
                <span className="sp-drawer-city">
                  <MapPin size={10} /> {cityName.split(',')[0]}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {onLoginClick && (
                  <button
                    type="button"
                    className="sp-drawer-login"
                    onClick={() => {
                      setMobileOpen(false);
                      onLoginClick();
                    }}
                  >
                    {isSignedIn ? <User size={12} /> : <LogIn size={12} />}
                    {isSignedIn ? (userLabel?.split(' ')[0] || 'Account') : 'Login'}
                  </button>
                )}
                <button
                  type="button"
                  className="sp-drawer-close"
                  aria-label="Close menu"
                  onClick={() => setMobileOpen(false)}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Instant Search */}
            <div className="sp-drawer-search-wrap">
              <Search size={15} className="sp-drawer-search-icon" />
              <input
                type="search"
                className="sp-drawer-search"
                placeholder="Search Panchang, Ayyappa, Ekadashi…"
                value={drawerQuery}
                onChange={(e) => setDrawerQuery(e.target.value)}
                aria-label="Search navigation items"
              />
            </div>

            {/* Scrollable Body */}
            <div className="sp-drawer-body">
              {drawerQuery.trim() ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div className="sp-drawer-eyebrow">Search Results ({flatSearchMatches.length})</div>
                  {flatSearchMatches.length === 0 ? (
                    <div style={{ padding: '18px 12px', textAlign: 'center', color: 'var(--muted)', fontSize: '0.84rem' }}>
                      No items match "{drawerQuery}".
                    </div>
                  ) : (
                    flatSearchMatches.map((m, i) => (
                      <button
                        key={`${m.label}-${i}`}
                        type="button"
                        className="sp-drawer-result"
                        onClick={() => handleSelect(m.route, m.groupId)}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.86rem', color: 'var(--ink)' }}>{m.label}</div>
                          <div style={{ fontSize: '0.7rem', color: 'var(--muted)' }}>{m.groupLabel}</div>
                        </div>
                        <ChevronRight size={14} color="var(--muted)" />
                      </button>
                    ))
                  )}
                </div>
              ) : (
                DRAWER_SECTIONS.map((sec) => (
                  <div key={sec} className="sp-drawer-section">
                    <div className="sp-drawer-eyebrow">{sec}</div>
                    <div className="sp-drawer-group-list">
                      {DRIK_MENUS.filter((g) => g.drawerSection === sec).map((group) => {
                        const isExp = expandedDrawerId === group.id;
                        const locked = !isSignedIn && group.id === 'jyotish';
                        if (group.directRoute) {
                          return (
                            <button
                              key={group.id}
                              type="button"
                              className="sp-drawer-row"
                              onClick={() => handleSelect(group.directRoute!, group.id)}
                            >
                              <span className="sp-icon-tile">{groupIcon(group.id)}</span>
                              <span className="sp-drawer-row-label">{group.label}</span>
                            </button>
                          );
                        }
                        return (
                          <div key={group.id} className={`sp-drawer-acc ${isExp ? 'expanded' : ''}`}>
                            <button
                              type="button"
                              className="sp-drawer-row"
                              aria-expanded={isExp}
                              onClick={() => setExpandedDrawerId(isExp ? '' : group.id)}
                            >
                              <span className="sp-icon-tile">{groupIcon(group.id)}</span>
                              <span className="sp-drawer-row-label">{group.label}</span>
                              {locked && <Lock size={13} style={{ color: 'var(--muted)', marginRight: 4 }} />}
                              {isExp ? <ChevronDown size={16} color="var(--muted)" /> : <ChevronRight size={16} color="var(--muted)" />}
                            </button>
                            {isExp && group.columns && (
                              <div className="sp-drawer-sub">
                                {group.columns.flatMap((c) => c.items).map((it, idx) => (
                                  <button
                                    key={`${it.label}-${idx}`}
                                    type="button"
                                    className="sp-drawer-sub-link"
                                    onClick={() => handleSelect(it.route, group.id)}
                                  >
                                    <span>{it.label}</span>
                                    {it.badge && (
                                      <span className="badge badge-accent" style={{ fontSize: '0.58rem', padding: '1px 5px' }}>
                                        {it.badge}
                                      </span>
                                    )}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Sticky Drawer Footer */}
            <div className="sp-drawer-footer">
              <div className="pc-lang-pill" style={{ background: 'var(--sand-soft)' }}>
                <button type="button" className="pc-lang-btn active" onClick={() => handleSelect({ tab: 'panchang', panchangView: 'DAILY', panchangLang: 'EN' }, 'panchang')}>EN</button>
                <button type="button" className="pc-lang-btn" onClick={() => handleSelect({ tab: 'panchang', panchangView: 'DAILY', panchangLang: 'HI' }, 'panchang')}>हिं</button>
                <button type="button" className="pc-lang-btn" onClick={() => handleSelect({ tab: 'panchang', panchangView: 'DAILY', panchangLang: 'TE' }, 'panchang')}>తె</button>
              </div>
              <div className="pc-lang-pill" style={{ background: 'var(--sand-soft)' }}>
                <button type="button" className="pc-lang-btn active" onClick={() => handleSelect({ tab: 'panchang', panchangView: 'DAILY', panchangMethod: 'SURYA_SIDDHANTA' }, 'panchang')}>SS</button>
                <button type="button" className="pc-lang-btn" onClick={() => handleSelect({ tab: 'panchang', panchangView: 'DAILY', panchangMethod: 'DRIK_GANITA' }, 'panchang')}>DG</button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
