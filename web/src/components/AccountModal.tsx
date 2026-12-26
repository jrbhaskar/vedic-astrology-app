import { useEffect, useState } from 'react';
import { Bell, Check, LogOut, Trash2, User, X } from 'lucide-react';
import {
  checkInRemedyPlan,
  deleteCloudProfile,
  deleteRemedyPlan,
  fetchCloudProfiles,
  fetchRemedyPlans,
  fetchTransitAlerts,
  loginAccount,
  markAlertRead,
  registerAccount,
  saveCloudProfile,
  type AuthUser,
  type CloudProfile,
  type CloudRemedyPlan,
  type TransitAlertItem,
} from '../api';
import type { BirthInput } from '../types';

interface AccountModalProps {
  open: boolean;
  onClose: () => void;
  token: string | null;
  user: AuthUser | null;
  currentForm: BirthInput;
  onAuthChange: (token: string | null, user: AuthUser | null) => void;
  onLoadProfile: (input: BirthInput) => void;
  onUnreadCountChange: (count: number) => void;
  refreshTick: number;
}

export function AccountModal({
  open,
  onClose,
  token,
  user,
  currentForm,
  onAuthChange,
  onLoadProfile,
  onUnreadCountChange,
  refreshTick,
}: AccountModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [section, setSection] = useState<'PROFILES' | 'REMEDIES' | 'ALERTS'>('PROFILES');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [profiles, setProfiles] = useState<CloudProfile[]>([]);
  const [plans, setPlans] = useState<CloudRemedyPlan[]>([]);
  const [alerts, setAlerts] = useState<TransitAlertItem[]>([]);

  const loadAll = async (t: string) => {
    try {
      const [pRes, rRes, aRes] = await Promise.all([
        fetchCloudProfiles(t),
        fetchRemedyPlans(t),
        fetchTransitAlerts(t),
      ]);
      setProfiles(pRes.profiles);
      setPlans(rRes.plans);
      setAlerts(aRes.alerts);
      onUnreadCountChange(aRes.alerts.filter((a) => !a.isRead).length);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to sync with C# platform-api (port 5080).');
    }
  };

  useEffect(() => {
    if (token && (open || refreshTick > 0)) {
      loadAll(token);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, token, refreshTick]);

  if (!open) return null;

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = mode === 'login'
        ? await loginAccount(email, password)
        : await registerAccount(email, password, displayName);
      onAuthChange(res.token, res.user);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCurrent = async () => {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      await saveCloudProfile(token, currentForm);
      await loadAll(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckIn = async (id: string) => {
    if (!token) return;
    try {
      const updated = await checkInRemedyPlan(token, id);
      setPlans((prev) => prev.map((p) => (p.id === id ? updated : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in failed.');
    }
  };

  const handleMarkRead = async (id: string) => {
    if (!token) return;
    try {
      const updated = await markAlertRead(token, id);
      setAlerts((prev) => {
        const next = prev.map((a) => (a.id === id ? updated : a));
        onUnreadCountChange(next.filter((a) => !a.isRead).length);
        return next;
      });
    } catch {
      // ignore transient error
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Cloud Account and Sync">
      <div className="modal-card">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <User size={18} color="#a65e1e" />
            <h3>{user ? `${user.displayName} · Cloud Sync` : 'Account & Cloud Sync'}</h3>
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

        {!token || !user ? (
          <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-secondary)' }}>
              Sign in to the C# <span className="mono">platform-api</span> (PostgreSQL / SQLite) to sync family birth profiles, track daily remedy adherence, and receive Sade Sati transit alerts.
            </p>
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className={`btn btn-sm ${mode === 'login' ? 'btn-primary' : ''}`} onClick={() => setMode('login')}>
                Sign In
              </button>
              <button type="button" className={`btn btn-sm ${mode === 'register' ? 'btn-primary' : ''}`} onClick={() => setMode('register')}>
                Create Account
              </button>
            </div>
            {mode === 'register' && (
              <div className="field">
                <label htmlFor="auth-name">Display Name</label>
                <input id="auth-name" type="text" required value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
              </div>
            )}
            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <input id="auth-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="auth-pass">Password (min 6 characters)</label>
              <input id="auth-pass" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Register & Sign In'}
            </button>
          </form>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <button type="button" className={`btn btn-sm ${section === 'PROFILES' ? 'btn-primary' : ''}`} onClick={() => setSection('PROFILES')}>
                  Profiles ({profiles.length})
                </button>
                <button type="button" className={`btn btn-sm ${section === 'REMEDIES' ? 'btn-primary' : ''}`} onClick={() => setSection('REMEDIES')}>
                  Remedy Tracker ({plans.length})
                </button>
                <button type="button" className={`btn btn-sm ${section === 'ALERTS' ? 'btn-primary' : ''}`} onClick={() => setSection('ALERTS')}>
                  <Bell size={13} /> Alerts ({alerts.filter((a) => !a.isRead).length})
                </button>
              </div>
              <button type="button" className="btn btn-sm" onClick={() => onAuthChange(null, null)}>
                <LogOut size={13} /> Sign Out
              </button>
            </div>

            {section === 'PROFILES' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button type="button" className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={handleSaveCurrent} disabled={busy}>
                  Save Current Chart (“{currentForm.full_name}”) to Cloud
                </button>
                {profiles.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>No cloud profiles saved yet.</p>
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
                          onClick={async () => {
                            await deleteCloudProfile(token, p.id);
                            setProfiles((prev) => prev.filter((x) => x.id !== p.id));
                          }}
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
                {plans.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                    No tracked remedies yet. Click <strong>“Track Remedy”</strong> on any card in the Remedies tab.
                  </p>
                ) : (
                  plans.map((pl) => {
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
                            <button type="button" className="btn btn-sm btn-primary" onClick={() => handleCheckIn(pl.id)} disabled={pl.status === 'COMPLETED'}>
                              <Check size={13} /> Check In Today
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              aria-label="Delete remedy plan"
                              onClick={async () => {
                                await deleteRemedyPlan(token, pl.id);
                                setPlans((prev) => prev.filter((x) => x.id !== pl.id));
                              }}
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

            {section === 'ALERTS' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {alerts.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
                    No transit alerts yet. The background worker checks saved profiles for active Sade Sati phases.
                  </p>
                ) : (
                  alerts.map((al) => (
                    <div key={al.id} className="panel-subtle" style={{ opacity: al.isRead ? 0.72 : 1, display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                      <div>
                        <strong>{al.profileName}: {al.title}</strong>
                        <p style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)', marginTop: 2 }}>{al.message}</p>
                      </div>
                      {!al.isRead && (
                        <button type="button" className="btn btn-sm" onClick={() => handleMarkRead(al.id)}>
                          Mark Read
                        </button>
                      )}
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
