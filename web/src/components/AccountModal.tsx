import { useState } from 'react';
import { Check, LogOut, Trash2, User, X } from 'lucide-react';
import type { User as FirebaseUser } from 'firebase/auth';
import { getStandaloneUrl, isEmbeddedPreview, signInWithGoogle, signOutUser } from '../firebase';
import {
  checkInRemedyPlanDoc,
  createBirthProfileDoc,
  removeBirthProfileDoc,
  removeRemedyPlanDoc,
  type SavedBirthProfile,
  type SavedMatchmaking,
  type TrackedRemedyPlan,
} from '../firestoreService';
import type { BirthInput } from '../types';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  user: FirebaseUser | null;
  currentForm: BirthInput;
  profiles: SavedBirthProfile[];
  remedyPlans: TrackedRemedyPlan[];
  matchHistory: SavedMatchmaking[];
  onLoadProfile: (input: BirthInput) => void;
}

export function AccountModal({
  open,
  onClose,
  user,
  currentForm,
  profiles,
  remedyPlans,
  matchHistory,
  onLoadProfile,
}: AccountModalProps) {
  const [section, setSection] = useState<'PROFILES' | 'REMEDIES' | 'MATCHES'>('PROFILES');
  const [error, setError] = useState<string | null>(null);
  const [showOpenLink, setShowOpenLink] = useState(isEmbeddedPreview());
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSignIn = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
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

  const handleSaveCurrent = async () => {
    if (!user) return;
    setBusy(true);
    setError(null);
    try {
      await createBirthProfileDoc(user.uid, currentForm);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save birth profile.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Account and Saved Charts">
      <div className="modal-card">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <User size={18} color="#a65e1e" />
            <h3>{user ? `${user.displayName || user.email} · Saved Charts` : 'Sign In & Saved Charts'}</h3>
          </div>
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="notice notice-error" style={{ marginBottom: 12 }}>
            <span>{error}</span>
          </div>
        )}

        {!user ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ fontSize: '0.88rem', color: 'var(--ink-secondary)' }}>
              Sign in with Google to save family birth charts, track your daily Upaya adherence, and keep compatibility comparisons synced across devices.
            </p>
            <button type="button" className="btn btn-primary" onClick={handleSignIn} disabled={busy}>
              {busy ? 'Opening Google Sign-In...' : 'Sign in with Google'}
            </button>
            {showOpenLink && (
              <a
                href={getStandaloneUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="btn"
                style={{ textDecoration: 'none', textAlign: 'center' }}
              >
                Open in Browser to Sign In
              </a>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className={`btn btn-sm ${section === 'PROFILES' ? 'btn-primary' : ''}`} onClick={() => setSection('PROFILES')}>
                  Profiles ({profiles.length})
                </button>
                <button type="button" className={`btn btn-sm ${section === 'REMEDIES' ? 'btn-primary' : ''}`} onClick={() => setSection('REMEDIES')}>
                  Remedy Tracker ({remedyPlans.length})
                </button>
                <button type="button" className={`btn btn-sm ${section === 'MATCHES' ? 'btn-primary' : ''}`} onClick={() => setSection('MATCHES')}>
                  Matches ({matchHistory.length})
                </button>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => signOutUser()}>
                <LogOut size={13} /> Sign Out
              </button>
            </div>

            {section === 'PROFILES' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button type="button" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={handleSaveCurrent} disabled={busy}>
                  Save Current Chart (“{currentForm.full_name}”)
                </button>
                {profiles.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>No saved birth profiles yet.</p>
                ) : (
                  profiles.map((p) => (
                    <div key={p.id} className="panel-subtle" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <div>
                        <strong>{p.fullName}</strong>
                        <div className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-secondary)' }}>
                          {p.birthDate} {p.birthTime} · {p.placeName} ({p.ayanamsa})
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            onLoadProfile({
                              full_name: p.fullName,
                              birth_date: p.birthDate,
                              birth_time: p.birthTime,
                              place_name: p.placeName,
                              latitude: p.latitude,
                              longitude: p.longitude,
                              iana_timezone: p.ianaTimezone,
                              ayanamsa: p.ayanamsa,
                              node_type: p.nodeType,
                              house_system: 'WHOLE_SIGN',
                            });
                            onClose();
                          }}
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          aria-label="Delete profile"
                          onClick={() => removeBirthProfileDoc(p.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {section === 'REMEDIES' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {remedyPlans.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                    No tracked remedies yet. Click <strong>“Track Remedy”</strong> on any card in the Remedies tab.
                  </p>
                ) : (
                  remedyPlans.map((pl) => {
                    const pct = Math.min(100, Math.round((pl.completedDays / pl.targetDays) * 100));
                    return (
                      <div key={pl.id} className="panel-subtle" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <div>
                            <span className="badge badge-accent" style={{ marginRight: 6 }}>{pl.planet}</span>
                            <strong>{pl.title}</strong>
                          </div>
                          <span className={`badge ${pl.status === 'COMPLETED' ? 'badge-support' : 'badge-watch'}`}>{pl.status}</span>
                        </div>
                        <div className="score-bar-track">
                          <div className="score-bar-fill" style={{ width: `${pct}%`, background: 'var(--support)' }} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
                          <span className="mono">{pl.completedDays} / {pl.targetDays} days ({pct}%)</span>
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              onClick={() => checkInRemedyPlanDoc(pl)}
                              disabled={pl.status === 'COMPLETED'}
                            >
                              <Check size={13} /> Check In Today
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              aria-label="Delete remedy plan"
                              onClick={() => removeRemedyPlanDoc(pl.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {section === 'MATCHES' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {matchHistory.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>No saved compatibility comparisons yet.</p>
                ) : (
                  matchHistory.map((m) => (
                    <div key={m.id} className="panel-subtle">
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{m.partnerAName} × {m.partnerBName}</strong>
                        <span className="mono badge badge-support">{m.totalScore} / 36</span>
                      </div>
                      <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 3 }}>{m.verdict}</p>
                      <p style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 2 }}>{m.summary}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
