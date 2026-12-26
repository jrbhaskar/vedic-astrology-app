import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Lock, Menu, X } from 'lucide-react';
import type { PanchangLang } from '../panchangLabels';
import type { ToolsSubTab } from './ToolsTab';

export type AppTabKey =
  | 'home'
  | 'panchang'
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
  calcSub?: 'RASHIFAL' | 'SKY' | 'NUMEROLOGY' | 'BABY_GHATI' | 'DUAL';
  toolsSub?: ToolsSubTab;
}

interface MenuItem {
  label: string;
  badge?: string;
  route: NavRoute;
}

interface MenuGroup {
  id: string;
  label: string;
  activeTabs: AppTabKey[];
  wide?: boolean;
  directRoute?: NavRoute;
  items?: MenuItem[];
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
    activeTabs: ['home'],
    directRoute: { tab: 'home' },
  },
  {
    id: 'panchang',
    label: 'Panchang',
    activeTabs: ['panchang'],
    wide: true,
    items: [
      { label: 'Dainik Panchang (Daily)', route: { tab: 'panchang', panchangView: 'DAILY' } },
      { label: 'Month Panchang', route: { tab: 'panchang', panchangView: 'MONTHLY' } },
      { label: 'Surya Siddhanta Panchang', badge: 'SS', route: { tab: 'panchang', panchangView: 'DAILY', panchangMethod: 'SURYA_SIDDHANTA' } },
      { label: 'Drik Ganita Panchang', badge: 'DG', route: { tab: 'panchang', panchangView: 'DAILY', panchangMethod: 'DRIK_GANITA' } },
      { label: 'Rajouri (J&K) Panchang', badge: 'J&K', route: { tab: 'panchang', panchangView: 'DAILY', panchangCity: RAJOURI_CITY } },
      { label: 'Telugu Panchangam', badge: 'తె', route: { tab: 'panchang', panchangView: 'DAILY', panchangLang: 'TE', panchangCity: HYD_CITY } },
      { label: 'Hindi Panchang', badge: 'हिं', route: { tab: 'panchang', panchangView: 'DAILY', panchangLang: 'HI' } },
      { label: 'Chandrabalam & Tarabalam', route: { tab: 'panchang', panchangView: 'DAILY', panchangTable: 'BALAM' } },
    ],
  },
  {
    id: 'calendars',
    label: 'Calendars',
    activeTabs: [],
    wide: true,
    items: [
      { label: 'Hindu Calendar (All Traditions)', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'ALL' } },
      { label: 'North Indian (Purnimanta)', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'NORTH_INDIA' } },
      { label: 'J&K / Rajouri Calendar', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'JAMMU_KASHMIR', panchangCity: RAJOURI_CITY } },
      { label: 'Telugu & Kannada Calendar', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'TELUGU_KANNADA' } },
      { label: 'Tamil Solar Calendar', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'TAMIL' } },
      { label: 'Malayalam Solar Calendar', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'MALAYALAM' } },
      { label: 'Marathi & Gujarati Calendar', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'MARATHI_GUJARATI' } },
      { label: 'Bengali / Odia / Assamese', route: { tab: 'panchang', panchangView: 'MONTHLY', panchangTradition: 'BENGALI_ODIA_ASSAMESE' } },
    ],
  },
  {
    id: 'muhurat',
    label: 'Muhurat',
    activeTabs: ['tools'],
    items: [
      { label: 'Choghadiya (Day & Night)', route: { tab: 'panchang', panchangView: 'DAILY', panchangTable: 'CHOGHADIYA' } },
      { label: 'Gowri Panchangam', route: { tab: 'panchang', panchangView: 'DAILY', panchangTable: 'GOWRI' } },
      { label: '24 Shubha Horas', route: { tab: 'panchang', panchangView: 'DAILY', panchangTable: 'HORA' } },
      { label: 'Udaya Lagna Table', route: { tab: 'panchang', panchangView: 'DAILY', panchangTable: 'LAGNA' } },
      { label: 'Muhurta Finder (Dates)', badge: 'Tool', route: { tab: 'tools', toolsSub: 'MUHURTA' } },
      { label: 'Varshaphal (Solar Return)', route: { tab: 'tools', toolsSub: 'VARSHAPHAL' } },
    ],
  },
  {
    id: 'festivals',
    label: 'Vrat & Festivals',
    activeTabs: [],
    wide: true,
    items: [
      { label: 'All Festivals (10 Traditions)', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'ALL', panchangFestFilter: 'ALL' } },
      { label: 'Major Festivals', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'ALL', panchangFestFilter: 'MAJOR' } },
      { label: 'Ekadashi (Smarta & Vaishnava)', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'ALL', panchangFestFilter: 'EKADASHI' } },
      { label: 'Pradosham Dates', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'ALL', panchangFestFilter: 'PRADOSHAM' } },
      { label: 'Sankashti & Vinayaka Chaturthi', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'ALL', panchangFestFilter: 'CHATURTHI' } },
      { label: 'Purnima & Amavasya Dates', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'ALL', panchangFestFilter: 'PURNIMA_AMAVASYA' } },
      { label: 'Sankranti Calendar (12)', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'ALL', panchangFestFilter: 'SANKRANTI' } },
      { label: 'Sikh & Jain Observances', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'SIKH', panchangFestFilter: 'MAJOR' } },
    ],
  },
  {
    id: 'jyotish',
    label: 'Jyotish',
    activeTabs: ['overview', 'nadi_report', 'remedies', 'charts', 'dasha', 'paddhatis', 'samudrika', 'matchmaking'],
    wide: true,
    items: [
      { label: 'Problems & Relief Timeline', route: { tab: 'overview' } },
      { label: 'Janma Kundli & Charts (D1–D60)', route: { tab: 'charts' } },
      { label: 'Nadi Report (11 Life Areas)', badge: 'Full', route: { tab: 'nadi_report' } },
      { label: 'Kundli Matching (36-Point)', route: { tab: 'matchmaking' } },
      { label: 'Dasha & Gochara Transits', route: { tab: 'dasha' } },
      { label: 'Remedies & Safe Gem Audit', route: { tab: 'remedies' } },
      { label: 'KP · Jaimini · Lal Kitab · Nadi', route: { tab: 'paddhatis' } },
      { label: 'KP 249 Prashnavali', route: { tab: 'tools', toolsSub: 'PRASHNA' } },
      { label: 'Birth-Time Rectification (BTR)', route: { tab: 'tools', toolsSub: 'BTR' } },
      { label: 'Hand & Face (Samudrika)', badge: 'AI', route: { tab: 'samudrika' } },
    ],
  },
  {
    id: 'planets',
    label: 'Planets & Sky',
    activeTabs: ['calculators'],
    items: [
      { label: 'Live Sky (9 Grahas Now)', route: { tab: 'calculators', calcSub: 'SKY' } },
      { label: 'Solar & Lunar Eclipses (Grahan)', route: { tab: 'calculators', calcSub: 'SKY' } },
      { label: 'Daily Rashifal (All 12 Signs)', route: { tab: 'calculators', calcSub: 'RASHIFAL' } },
      { label: 'Vedic vs Western & Returns', route: { tab: 'calculators', calcSub: 'DUAL' } },
    ],
  },
  {
    id: 'calculators',
    label: 'Calculators',
    activeTabs: [],
    items: [
      { label: 'Numerology & Lo Shu Grid', route: { tab: 'calculators', calcSub: 'NUMEROLOGY' } },
      { label: 'Mobile / Vehicle / House #', route: { tab: 'calculators', calcSub: 'NUMEROLOGY' } },
      { label: 'Baby Name Syllables (108)', route: { tab: 'calculators', calcSub: 'BABY_GHATI' } },
      { label: 'Ghati / Pal Time Converter', route: { tab: 'calculators', calcSub: 'BABY_GHATI' } },
      { label: 'Ayanamsa Diff (6 Systems)', route: { tab: 'tools', toolsSub: 'AYANAMSA' } },
    ],
  },
];

interface DrikNavBarProps {
  activeTab: AppTabKey;
  activeMenuId?: string;
  isSignedIn?: boolean;
  onNavigate: (route: NavRoute, menuId?: string) => void;
}

export function DrikNavBar({ activeTab, activeMenuId, isSignedIn = false, onNavigate }: DrikNavBarProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const closeOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', closeOutside);
    return () => document.removeEventListener('mousedown', closeOutside);
  }, []);

  const handleSelect = (route: NavRoute, menuId?: string) => {
    onNavigate(route, menuId);
    setOpenMenuId(null);
    setMobileOpen(false);
  };

  return (
    <nav className="dp-menubar no-print" ref={navRef} aria-label="Main Almanac Navigation">
      <div className="dp-menubar-inner">
        <button
          type="button"
          className="dp-mobile-toggle"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          Menu
        </button>

        <ul className="dp-nav-list">
          {DRIK_MENUS.map((group) => {
            const isActive = activeMenuId
              ? activeMenuId === group.id
              : group.activeTabs.includes(activeTab);
            const isOpen = openMenuId === group.id;
            const locked = !isSignedIn && group.id !== 'home' && group.id !== 'panchang';
            return (
              <li
                key={group.id}
                className="dp-nav-item"
                onMouseEnter={() => group.items && setOpenMenuId(group.id)}
                onMouseLeave={() => setOpenMenuId(null)}
              >
                <button
                  type="button"
                  className={`dp-nav-trigger ${isActive ? 'active' : ''} ${isOpen ? 'open' : ''}`}
                  aria-haspopup={group.items ? 'menu' : undefined}
                  aria-expanded={group.items ? isOpen : undefined}
                  onClick={() => {
                    if (group.directRoute) {
                      handleSelect(group.directRoute, group.id);
                    } else {
                      setOpenMenuId(isOpen ? null : group.id);
                    }
                  }}
                >
                  {group.label}
                  {locked && <Lock size={11} style={{ opacity: 0.65 }} />}
                  {group.items && <ChevronDown size={13} />}
                </button>

                {group.items && isOpen && (
                  <div className={`dp-dropdown ${group.wide ? 'dp-dropdown-wide' : ''}`} role="menu">
                    <div className="dp-dropdown-group-label">
                      {group.label}{locked ? ' · Sign in required' : ''}
                    </div>
                    {group.items.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        role="menuitem"
                        className="dp-dropdown-link"
                        onClick={() => handleSelect(item.route, group.id)}
                      >
                        <span>{item.label}</span>
                        {item.badge && (
                          <span className="badge badge-accent" style={{ fontSize: '0.62rem', padding: '1px 5px' }}>
                            {item.badge}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {/* Mobile Collapsible Drawer */}
      <div className={`dp-mobile-drawer ${mobileOpen ? 'open' : ''}`}>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          style={{ width: '100%', marginBottom: 10 }}
          onClick={() => handleSelect({ tab: 'home' }, 'home')}
        >
          Almanac Home
        </button>
        {DRIK_MENUS.filter((g) => g.items).map((group) => (
          <div key={group.id} className="dp-mobile-group">
            <div className="dp-mobile-group-title">{group.label}</div>
            <div className="dp-mobile-links">
              {group.items!.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className="dp-dropdown-link"
                  style={{ fontSize: '0.78rem', padding: '5px 8px' }}
                  onClick={() => handleSelect(item.route, group.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}
