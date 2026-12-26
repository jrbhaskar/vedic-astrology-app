import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock, LogIn } from 'lucide-react';
import { getStandaloneUrl, isEmbeddedPreview, signInWithGoogle } from '../firebase';

interface SignInScreenProps {
  requestedFeature?: string;
  onBackToPanchang: () => void;
  onSignedIn?: () => void;
}

const MEMBER_FEATURES = [
  'Janam Kundli & Divisional Charts (D1–D60, Shadbala, KP)',
  'Bhrigu Nandi Nadi Report (11 life areas & remedies)',
  'Kundli Matching (36-point Ashta Koota & Mangal Dosha)',
  'Calendars, Muhurat & All 10-Tradition Vrat / Festivals',
  'Dasha, Gochara Transits, Live Sky, Eclipses & Rashifal',
  'Numerology, Lo Shu Grid, Baby Names & Ghati Converter',
  'Samudrika Hand & Face Analysis, Saved Charts & Remedy Tracker',
];

export function SignInScreen({ requestedFeature, onBackToPanchang, onSignedIn }: SignInScreenProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showOpenLink, setShowOpenLink] = useState(isEmbeddedPreview());

  const handleSignIn = async () => {
    setBusy(true);
    setError(null);
    try {
      const user = await signInWithGoogle();
      if (user) {
        onSignedIn?.();
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setShowOpenLink(true);
        setError('Please complete Google Sign-In in a standalone browser window.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Sign in required"
      style={{ maxWidth: 580, margin: '28px auto 16px' }}
    >
      <article className="pc-sheet">
        <div className="pc-bind">
          <span>Member Access</span>
          <span>Jyotish Studio</span>
        </div>
        <div className="pc-perf" aria-hidden="true" />

        <div style={{ padding: '22px 24px 26px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 0,
                border: '2px solid var(--ink)',
                background: 'var(--kumkum-tint)',
                color: 'var(--kumkum)',
                display: 'grid',
                placeItems: 'center',
                flexShrink: 0,
              }}
            >
              <Lock size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.38rem', lineHeight: 1.15 }}>
                {requestedFeature
                  ? `Sign in to open ${requestedFeature}`
                  : 'Sign in to Jyotish Studio'}
              </h2>
              <p style={{ fontSize: '0.88rem', color: 'var(--muted)', marginTop: 4 }}>
                Today&apos;s Panchang is always open to everyone. Sign in with Google to unlock charts, calendars, festivals, Muhurat, calculators, and saved profiles.
              </p>
            </div>
          </div>

          {error && (
            <div className="notice notice-error">
              <span>{error}</span>
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              onClick={handleSignIn}
              disabled={busy}
              className="btn btn-primary"
              style={{
                height: 46,
                fontSize: '0.94rem',
                fontWeight: 800,
                background: 'var(--ink)',
                borderColor: 'var(--ink)',
                color: 'var(--paper)',
              }}
            >
              <LogIn size={16} />
              {busy ? 'Opening Google Sign-In...' : 'Sign in with Google'}
            </button>

            {showOpenLink && (
              <a
                href={getStandaloneUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="btn"
                style={{ textDecoration: 'none', textAlign: 'center', height: 42 }}
              >
                Open in Browser to Sign In
              </a>
            )}

            <button
              type="button"
              className="btn"
              style={{ height: 40 }}
              onClick={onBackToPanchang}
            >
              <ArrowLeft size={15} />
              Back to Today&apos;s Panchang
            </button>
          </div>

          <div style={{ borderTop: '2px solid var(--ink)', paddingTop: 14 }}>
            <div
              style={{
                fontSize: '0.7rem',
                fontWeight: 800,
                letterSpacing: '0.06em',
                textTransform: 'uppercase',
                color: 'var(--kumkum)',
                marginBottom: 8,
              }}
            >
              Included after sign-in
            </div>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {MEMBER_FEATURES.map((feat) => (
                <li
                  key={feat}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: '0.84rem',
                    color: 'var(--ink)',
                    fontWeight: 600,
                  }}
                >
                  <CheckCircle2 size={14} color="#2e6b3a" style={{ flexShrink: 0 }} />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </article>
    </section>
  );
}
