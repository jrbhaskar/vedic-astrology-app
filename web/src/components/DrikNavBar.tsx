import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Lock, Menu, X } from 'lucide-react';
import type { PanchangLang } from '../panchangLabels';
import type { ToolsSubTab } from './ToolsTab';
import type { MuhuratSubKey } from './MuhuratTab';
import type { VratOrHeritageKey } from './VratAndHeritageTab';

export type AppTabKey =
  | 'home'
  | 'panchang'
  | 'muhurat'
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
  vratSub?: VratOrHeritageKey;
  calcSub?: 'RASHIFAL' | 'SKY' | 'NUMEROLOGY' | 'BABY_GHATI' | 'DUAL';
  toolsSub?: ToolsSubTab;
}

interface MenuItem {
  label: string;
  badge?: string;
  section?: string;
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
    activeTabs: ['muhurat'],
    wide: true,
    items: [
      { label: 'Choghadiya', route: { tab: 'muhurat', muhuratSub: 'CHOGHADIYA' } },
      { label: 'Shubha Hora', route: { tab: 'muhurat', muhuratSub: 'HORA' } },
      { label: 'Vivah Muhurat', route: { tab: 'muhurat', muhuratSub: 'VIVAH' } },
      { label: 'Griha Pravesh', route: { tab: 'muhurat', muhuratSub: 'GRIHA_PRAVESH' } },
      { label: 'Upanayanam', route: { tab: 'muhurat', muhuratSub: 'UPANAYAN' } },
      { label: 'Property Purchase', route: { tab: 'muhurat', muhuratSub: 'PROPERTY' } },
      { label: 'Vehicle Purchase', route: { tab: 'muhurat', muhuratSub: 'VEHICLE' } },
      { label: 'Lagna Table', route: { tab: 'muhurat', muhuratSub: 'LAGNA' } },
      { label: 'Gowri Panchangam', route: { tab: 'muhurat', muhuratSub: 'GOWRI' } },
      { label: 'Jain Pachchakkhan', route: { tab: 'muhurat', muhuratSub: 'JAIN_PACHCHAKKHAN' } },
      { label: 'Rahu Kala', route: { tab: 'muhurat', muhuratSub: 'RAHU_KALA' } },
      { label: 'Auspicious Yoga', route: { tab: 'muhurat', muhuratSub: 'AUSPICIOUS_YOGA' } },
      { label: 'Panchaka Rahita', route: { tab: 'muhurat', muhuratSub: 'PANCHAKA_RAHITA' } },
      { label: 'Abhijit Muhurat', route: { tab: 'muhurat', muhuratSub: 'ABHIJIT' } },
      { label: 'Do Ghati Muhurat', route: { tab: 'muhurat', muhuratSub: 'DO_GHATI' } },
      { label: 'Shubha Dates', route: { tab: 'muhurat', muhuratSub: 'SHUBHA_DATES' } },
    ],
  },
  {
    id: 'festivals',
    label: 'Vrat & Festivals',
    activeTabs: ['vrats'],
    wide: true,
    items: [
      { label: 'Sankashti Chaturthi', section: 'Vrat & Upavas', route: { tab: 'vrats', vratSub: 'SANKASHTI' } },
      { label: 'Ekadashi Dates', route: { tab: 'vrats', vratSub: 'EKADASHI' } },
      { label: 'Dwadashi Dates', route: { tab: 'vrats', vratSub: 'DWADASHI' } },
      { label: 'Purnima Dates', route: { tab: 'vrats', vratSub: 'PURNIMA' } },
      { label: 'Amavasya Dates', route: { tab: 'vrats', vratSub: 'AMAVASYA' } },
      { label: 'Ganesha Chaturthi', route: { tab: 'vrats', vratSub: 'GANESHA_CHATURTHI' } },
      { label: 'Chandra Darshan', route: { tab: 'vrats', vratSub: 'CHANDRA_DARSHAN' } },
      { label: 'Pradosham Dates', route: { tab: 'vrats', vratSub: 'PRADOSHAM' } },
      { label: 'Sankranti Dates', route: { tab: 'vrats', vratSub: 'SANKRANTI' } },
      { label: 'Satyanarayana Puja', route: { tab: 'vrats', vratSub: 'SATYANARAYANA' } },
      { label: 'Masik Shivaratri', route: { tab: 'vrats', vratSub: 'MASIK_SHIVARATRI' } },
      { label: 'Masik Durgashtami', route: { tab: 'vrats', vratSub: 'DURGASHTAMI' } },
      { label: 'Masik Kalashtami', route: { tab: 'vrats', vratSub: 'KALASHTAMI' } },
      { label: 'Skanda Sashti', route: { tab: 'vrats', vratSub: 'SKANDA_SASHTI' } },
      { label: 'Karthigai Dates', route: { tab: 'vrats', vratSub: 'KARTHIGAI' } },
      { label: 'Shraddha Dates', route: { tab: 'vrats', vratSub: 'SHRADDHA' } },
      { label: 'Janmashtami Dates', route: { tab: 'vrats', vratSub: 'JANMASHTAMI' } },
      { label: 'ISKCON Ekadashi', route: { tab: 'vrats', vratSub: 'ISKCON_EKADASHI' } },
      { label: 'Vrat Katha', route: { tab: 'vrats', vratSub: 'VRAT_KATHA' } },
      { label: 'Top 10 Festivals', section: 'Festivals & Heritage', route: { tab: 'vrats', vratSub: 'TOP_10' } },
      { label: 'Hindu Festivals', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'ALL', panchangFestFilter: 'ALL' } },
      { label: 'Tamil Festivals', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'TAMIL', panchangFestFilter: 'ALL' } },
      { label: 'Malayalam Festivals', route: { tab: 'panchang', panchangView: 'FESTIVALS', panchangTradition: 'MALAYALAM', panchangFestFilter: 'ALL' } },
      { label: 'Sankranti Festivals', route: { tab: 'vrats', vratSub: 'SANKRANTI' } },
      { label: 'Dashavatara', route: { tab: 'vrats', vratSub: 'DASHAVATARA' } },
      { label: 'Navdurga', route: { tab: 'vrats', vratSub: 'NAVDURGA' } },
      { label: 'Puja Vidhi', route: { tab: 'vrats', vratSub: 'PUJA_VIDHI' } },
      { label: 'Hindu Deities', route: { tab: 'vrats', vratSub: 'HINDU_DEITIES' } },
      { label: 'Regional Deities', route: { tab: 'vrats', vratSub: 'REGIONAL_DEITIES' } },
      { label: 'Gurus and Saints', route: { tab: 'vrats', vratSub: 'GURUS_SAINTS' } },
      { label: 'Hindu Pilgrim Places', route: { tab: 'vrats', vratSub: 'PILGRIM_PLACES' } },
    ],
  },
  {
    id: 'jyotish',
    label: 'Jyotish',
    activeTabs: ['overview', 'nadi_report', 'remedies', 'charts', 'dasha', 'paddhatis', 'samudrika', 'matchmaking', 'tools'],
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
      { label: 'Varshaphal (Solar Return)', route: { tab: 'tools', toolsSub: 'VARSHAPHAL' } },
      { label: 'Personal Muhurta Finder', route: { tab: 'tools', toolsSub: 'MUHURTA' } },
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

  const handleSelect = (route: NavRoute, menuId?: string) => {
    onNavigate(route, menuId);
    hoverOpenedRef.current = null;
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
            const locked = !isSignedIn && group.id === 'jyotish';
            return (
              <li
                key={group.id}
                className="dp-nav-item"
                onMouseEnter={() => {
                  if (!group.items) return;
                  hoverOpenedRef.current = { id: group.id, at: Date.now() };
                  setOpenMenuId(group.id);
                }}
                onMouseLeave={() => {
                  hoverOpenedRef.current = null;
                  setOpenMenuId(null);
                }}
              >
                <button
                  type="button"
                  className={`dp-nav-trigger ${isActive ? 'active' : ''} ${isOpen ? 'open' : ''}`}
                  aria-haspopup={group.items ? 'menu' : undefined}
                  aria-expanded={group.items ? isOpen : undefined}
                  onClick={() => {
                    if (group.directRoute) {
                      handleSelect(group.directRoute, group.id);
                    } else if (
                      isOpen &&
                      hoverOpenedRef.current?.id === group.id &&
                      Date.now() - hoverOpenedRef.current.at < 350
                    ) {
                      // Click immediately followed hover: pin it open instead of closing it
                      hoverOpenedRef.current = null;
                      setOpenMenuId(group.id);
                    } else {
                      hoverOpenedRef.current = null;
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
                    {!group.items[0]?.section && (
                      <div className="dp-dropdown-group-label">
                        {group.label}{locked ? ' · Sign in required' : ''}
                      </div>
                    )}
                    {group.items.map((item, idx) => (
                      <div key={`${item.label}-${idx}`} style={{ display: 'contents' }}>
                        {item.section && (
                          <div
                            className="dp-dropdown-group-label"
                            style={idx > 0 ? { marginTop: 8 } : undefined}
                          >
                            {item.section}
                          </div>
                        )}
                        <button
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
                      </div>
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
              {group.items!.map((item, idx) => (
                <div key={`${item.label}-${idx}`} style={{ display: 'contents' }}>
                  {item.section && (
                    <div
                      style={{
                        gridColumn: '1 / -1',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        color: 'var(--kumkum)',
                        padding: '6px 8px 2px',
                      }}
                    >
                      {item.section}
                    </div>
                  )}
                  <button
                    type="button"
                    className="dp-dropdown-link"
                    style={{ fontSize: '0.78rem', padding: '5px 8px' }}
                    onClick={() => handleSelect(item.route, group.id)}
                  >
                    {item.label}
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}
