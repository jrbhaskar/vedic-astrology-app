import { ArrowLeft } from 'lucide-react';

export type LegalPageKey = 'about' | 'guide' | 'privacy' | 'terms' | 'disclaimer' | 'contact';

interface LegalPagesProps {
  page: LegalPageKey;
  onBackHome: () => void;
  onNavigatePage: (page: LegalPageKey) => void;
}

const CONTACT_EMAIL = 'contact@spanchang.com';

const SECTION_STYLE = {
  display: 'flex',
  flexDirection: 'column' as const,
  gap: 8,
  borderTop: '1px solid var(--hair)',
  paddingTop: 14,
};

const H3_STYLE = {
  fontSize: '1.02rem',
  color: 'var(--kumkum)',
  fontWeight: 800,
};

const P_STYLE = {
  fontSize: '0.9rem',
  color: 'var(--ink)',
  lineHeight: 1.6,
};

export function LegalPages({ page, onBackHome, onNavigatePage }: LegalPagesProps) {
  const titles: Record<LegalPageKey, { label: string; heading: string; sub: string }> = {
    about: {
      label: 'About Us',
      heading: 'About Spanchang',
      sub: 'Fast, transparent Vedic Panchang, Hindu calendar traditions, and multi-paddhati Jyotish.',
    },
    guide: {
      label: 'Panchang Guide',
      heading: 'Understanding Panchang, Siddhantas & Calendar Traditions',
      sub: 'A practical reference guide to Tithi, Vara, Nakshatra, Yoga, Karana, Surya Siddhanta vs Drik Ganita, and regional Hindu calendars.',
    },
    privacy: {
      label: 'Privacy Policy',
      heading: 'Privacy Policy',
      sub: 'Last updated: December 27, 2026 · Applies to spanchang.com',
    },
    terms: {
      label: 'Terms of Service',
      heading: 'Terms of Service',
      sub: 'Last updated: December 27, 2026 · Terms governing use of spanchang.com',
    },
    disclaimer: {
      label: 'Disclaimer',
      heading: 'Informational & Cultural Disclaimer',
      sub: 'Important boundaries on astrological, festival, and remedy content.',
    },
    contact: {
      label: 'Contact Us',
      heading: 'Contact Spanchang',
      sub: 'Questions, corrections, city requests, or privacy inquiries.',
    },
  };

  const meta = titles[page];

  return (
    <section aria-label={meta.label} style={{ maxWidth: 880, margin: '18px auto 8px' }}>
      <article className="pc-sheet">
        <div className="pc-bind">
          <span>{meta.label}</span>
          <span>spanchang.com</span>
        </div>
        <div className="pc-perf" aria-hidden="true" />

        <div style={{ padding: '20px 24px 26px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <h1 style={{ fontSize: '1.65rem' }}>{meta.heading}</h1>
              <p style={{ fontSize: '0.86rem', color: 'var(--muted)', marginTop: 4 }}>{meta.sub}</p>
            </div>
            <button type="button" className="btn btn-sm" onClick={onBackHome}>
              <ArrowLeft size={14} /> Today&apos;s Panchang
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 2 }}>
            {(
              [
                ['about', 'About'],
                ['guide', 'Panchang Guide'],
                ['privacy', 'Privacy Policy'],
                ['terms', 'Terms'],
                ['disclaimer', 'Disclaimer'],
                ['contact', 'Contact'],
              ] as Array<[LegalPageKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`pc-pill ${page === key ? 'active' : ''}`}
                style={{ height: 30, padding: '0 12px', fontSize: '0.76rem' }}
                onClick={() => onNavigatePage(key)}
              >
                {label}
              </button>
            ))}
          </div>

          {page === 'about' && (
            <>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Why Spanchang exists</h3>
                <p style={P_STYLE}>
                  Spanchang (<strong>spanchang.com</strong>) is a fast, clean online Hindu almanac and Vedic astrology reference built for everyday families, students, and researchers. Instead of cluttering daily timings behind dense pop-ups, Spanchang presents today&apos;s Panchang like a classic Indian tear-off wall calendar—with exact sunrise-to-sunrise limbs, live Choghadiya and Gowri slots, and countdowns to the next Hindu month and new year.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Two astronomical engines side by side</h3>
                <p style={P_STYLE}>
                  Families across India follow different almanac traditions. Spanchang calculates every day, month, festival, and countdown using both <strong>classical Surya Siddhanta (Ardharatrika Paksha)</strong> and modern <strong>Drik Ganita (Swiss Ephemeris with Lahiri ayanamsa)</strong>, computed for your exact latitude, longitude, and historical IANA timezone.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>10 regional &amp; sectarian traditions</h3>
                <p style={P_STYLE}>
                  Spanchang supports North Indian Purnimanta, Jammu/Rajouri &amp; Kashmiri, Telugu &amp; Kannada Amanta, Tamil Solar, Malayalam Solar, Marathi &amp; Gujarati, Bengali/Odia/Assamese, Sikh, Jain, and Vaishnava / ISKCON festival rules—including Arunodaya (sunrise minus 96 minutes) checks comparing Smarta and Vaishnava Ekadashi dates.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Honest, transparent calculations</h3>
                <p style={P_STYLE}>
                  All planetary longitudes, dashas, divisional charts, yogas, and Panchang timings are computed deterministically. When optional user-provided data or a specific tradition variant is unavailable, Spanchang states it clearly rather than inventing values or pushing unnecessary gemstones.
                </p>
              </div>
            </>
          )}

          {page === 'guide' && (
            <>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>What are the Five Limbs (Pancha-Anga)?</h3>
                <p style={P_STYLE}>
                  A Hindu day runs from local sunrise to the following local sunrise and is characterized by five astronomical elements:
                </p>
                <ul style={{ margin: '2px 0 0 20px', fontSize: '0.88rem', lineHeight: 1.65 }}>
                  <li><strong>Tithi (Lunar Day):</strong> Each 12° separation between Moon and Sun marks one tithi—15 during Shukla Paksha (waxing) and 15 during Krishna Paksha (waning).</li>
                  <li><strong>Vara (Weekday):</strong> The seven planetary days from Sunday (Ravivara) through Saturday (Shanivara), ruled by Sun, Moon, Mars, Mercury, Jupiter, Venus, and Saturn.</li>
                  <li><strong>Nakshatra (Lunar Mansion):</strong> The 27 equal divisions (13°20&apos; each) of the sidereal zodiac occupied by the Moon.</li>
                  <li><strong>Yoga:</strong> The 27 angular sums of sidereal Sun and Moon longitudes, divided into 13°20&apos; segments from Vishkambha to Vaidhriti.</li>
                  <li><strong>Karana:</strong> Half of a tithi (6° elongation). There are 4 fixed karanas and 7 repeating movable karanas.</li>
                </ul>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Surya Siddhanta vs. Drik Ganita</h3>
                <p style={P_STYLE}>
                  <strong>Surya Siddhanta</strong> uses classical Indian mean-motion and manda-correction formulas anchored to the Kali Yuga epoch at Ujjain, preserved by traditional panchang makers and peethas. <strong>Drik Ganita</strong> computes observed apparent planetary positions using modern ephemeris data (Swiss Ephemeris with Lahiri/Chitrapaksha ayanamsa). Comparing both explains why a tithi end time or solar Sankranti date occasionally differs between family panchangams.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Purnimanta, Amanta, and Solar Months</h3>
                <p style={P_STYLE}>
                  <strong>Purnimanta</strong> months (common across North India, Jammu, Kashmir, and parts of Central India) end on Purnima (full moon). <strong>Amanta</strong> months (used in Telangana, Andhra Pradesh, Karnataka, Maharashtra, and Gujarat) end on Amavasya (new moon). <strong>Solar months</strong> (Tamil, Malayalam, Bengali, Odia, Assamese, and Punjabi traditions) begin on each Sankranti when the Sun enters a new sidereal zodiac sign. When no solar ingress occurs between two consecutive new moons, that lunar month is observed as <strong>Adhika Masa</strong> (intercalary month).
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Smarta vs. Vaishnava Ekadashi (Arunodaya Rule)</h3>
                <p style={P_STYLE}>
                  Ekadashi fasting dates can differ by one day when Dashami touches <strong>Arunodaya</strong> (the 96-minute period before sunrise). Smarta traditions may observe the earlier day when Ekadashi covers sunrise or specific afternoon rules, while Vaishnava / ISKCON traditions strictly require pure Ekadashi at Arunodaya (Dashami-viddha avoidance). Spanchang flags shifted Ekadashi dates directly in the festival calendar.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Daily Muhurta Slots: Rahu Kaal, Choghadiya &amp; Gowri</h3>
                <p style={P_STYLE}>
                  Daytime (sunrise to sunset) and nighttime (sunset to next sunrise) are each divided into 8 equal segments. <strong>Rahu Kalam</strong>, <strong>Yamaganda</strong>, and <strong>Gulikai Kalam</strong> identify traditional cautionary segments by weekday. <strong>Choghadiya</strong> (popular in North and West India) and <strong>Gowri Panchangam</strong> (popular in South India) rate each segment as favorable (<em>Amrit, Shubh, Labh, Char</em>), neutral, or cautionary (<em>Kaal, Rog, Udveg, Visha</em>), while <strong>Abhijit Muhurta</strong> marks the auspicious midday window.
                </p>
              </div>
            </>
          )}

          {page === 'privacy' && (
            <>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>1. Information we process</h3>
                <p style={P_STYLE}>
                  You can read Today&apos;s Panchang, monthly calendars, festivals, live planetary positions, daily Rashifal, and public calculators without creating an account. If you choose to sign in with Google (powered by Firebase Authentication), we receive your basic account identifier, display name, and email address so we can store your saved birth profiles, remedy tracker check-ins, and compatibility history privately in Cloud Firestore under your user account.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>2. Anonymous visit counter &amp; browser storage</h3>
                <p style={P_STYLE}>
                  Spanchang maintains a simple aggregate hit counter (total and daily counts in IST) without recording IP addresses or personal identities. We use browser <code>sessionStorage</code> so refreshing a page in the same tab does not double-count your visit.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>3. Google Analytics</h3>
                <p style={P_STYLE}>
                  We use <strong>Google Analytics</strong> to understand how Spanchang is used, such as which pages are visited, roughly where visitors are and what kind of device or browser they use. Google Analytics uses cookies and sends this usage data to Google. You can opt out with the{' '}
                  <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--kumkum)', fontWeight: 700 }}>
                    Google Analytics opt-out browser add-on
                  </a>{' '}
                  or by blocking cookies in your browser.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>4. Advertising &amp; Google AdSense cookies</h3>
                <p style={P_STYLE}>
                  To keep Spanchang free, we may display ads served by <strong>Google AdSense</strong> and third-party vendors. Third-party vendors, including Google, use cookies to serve ads based on a user&apos;s prior visits to this website or other websites. Google&apos;s use of advertising cookies enables it and its partners to serve ads to users based on their visit to Spanchang and/or other sites on the Internet.
                </p>
                <p style={P_STYLE}>
                  Users may opt out of personalized advertising by visiting{' '}
                  <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--kumkum)', fontWeight: 700 }}>
                    Google Ads Settings
                  </a>{' '}
                  or{' '}
                  <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--kumkum)', fontWeight: 700 }}>
                    www.aboutads.info/choices
                  </a>.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>5. Geocoding &amp; third-party services</h3>
                <p style={P_STYLE}>
                  City searches that are not in the built-in town index may query the public Open-Meteo geocoding API with only the city text you type. Optional hand/face image analysis (when signed in) runs locally inside your browser—images are not uploaded to our servers.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>6. Data deletion &amp; contact</h3>
                <p style={P_STYLE}>
                  Signed-in users can delete any saved birth profile or remedy plan directly from the Account dialog. To request deletion of your account data or ask privacy questions, contact <strong>{CONTACT_EMAIL}</strong>.
                </p>
              </div>
            </>
          )}

          {page === 'terms' && (
            <>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Acceptance of terms</h3>
                <p style={P_STYLE}>
                  By accessing <strong>spanchang.com</strong>, you agree to use the site for lawful, personal, informational, or cultural purposes and not to abuse, scrape, overload, or disrupt the API or infrastructure.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Accounts &amp; security</h3>
                <p style={P_STYLE}>
                  Account sign-in uses Google OAuth via Firebase Authentication. You are responsible for safeguarding access to your Google account and any profiles you save inside Spanchang.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Accuracy &amp; availability</h3>
                <p style={P_STYLE}>
                  While we strive for astronomical precision across Surya Siddhanta and Drik Ganita methods, regional temple, matha, or family customs may observe minor local variations in festival dates or muhurtas. The service is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability or suitability for specific decisions.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Changes</h3>
                <p style={P_STYLE}>
                  We may update these terms as new features or advertising/paid offerings are added. Continued use of Spanchang after updates constitutes acceptance of the revised terms.
                </p>
              </div>
            </>
          )}

          {page === 'disclaimer' && (
            <>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Cultural &amp; informational reference only</h3>
                <p style={P_STYLE}>
                  All Panchang timings, festival observances, horoscopes (Kundli), dashas, transits, Rashifal, Nadi reports, numerology scores, and Samudrika insights provided on Spanchang are strictly for <strong>informational, educational, and cultural reference</strong>.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>No medical, legal, psychological, or financial advice</h3>
                <p style={P_STYLE}>
                  Astrological interpretations and remedies must never replace qualified medical, mental-health, legal, relationship, or financial professionals. Do not make urgent health, legal, or investment decisions solely on the basis of astrological calculations.
                </p>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Gemstone &amp; ritual caution</h3>
                <p style={P_STYLE}>
                  Spanchang emphasizes safe, non-invasive traditional practices (routine, charity, reflection, mantra) and flags gemstone suitability cautions. Always consult a qualified practitioner and verify personal circumstances before adopting any costly or intensive practice.
                </p>
              </div>
            </>
          )}

          {page === 'contact' && (
            <>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Get in touch</h3>
                <p style={P_STYLE}>
                  Spanchang welcomes feedback, regional Panchang tradition corrections, missing town or village requests, partnership inquiries, and privacy requests.
                </p>
                <div className="panel-subtle" style={{ border: '1.5px solid var(--ink)' }}>
                  <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', fontWeight: 800, color: 'var(--kumkum)', letterSpacing: '0.05em' }}>
                    Email
                  </div>
                  <div style={{ fontSize: '1.05rem', fontWeight: 800, marginTop: 2 }}>
                    <a href={`mailto:${CONTACT_EMAIL}`} style={{ color: 'var(--ink)' }}>{CONTACT_EMAIL}</a>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted)', marginTop: 4 }}>
                    Website: <strong>https://spanchang.com</strong> · Please include your city, date, and calculation method (Surya Siddhanta or Drik Ganita) when reporting a timing difference.
                  </div>
                </div>
              </div>
              <div style={SECTION_STYLE}>
                <h3 style={H3_STYLE}>Privacy &amp; data requests</h3>
                <p style={P_STYLE}>
                  For requests concerning saved charts or account deletion, email us from the same address you used to sign in, or delete records directly inside the Account dialog after signing in.
                </p>
              </div>
            </>
          )}
        </div>
      </article>
    </section>
  );
}
