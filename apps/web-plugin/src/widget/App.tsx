import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calculator,
  CalendarCheck,
  GraduationCap,
  IdCard,
  LifeBuoy,
  ListChecks,
  LogOut,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { StudentProfile, User } from '@jit-campus/shared';
import { WidgetApiClient } from './api';
import { AcademicsTab } from './components/AcademicsTab';
import { AllValuesTab } from './components/AllValuesTab';
import { AttendanceMarginTab } from './components/AttendanceMarginTab';
import { CircularsTab } from './components/CircularsTab';
import { HelpDeskTab } from './components/HelpDeskTab';
import { LeaveOdTab } from './components/LeaveOdTab';
import { ProfileTab } from './components/ProfileTab';
import { collectPortalDataFromDom } from './portalCollector';

type TabKey =
  | 'PROFILE'
  | 'ALL_VALUES'
  | 'ACADEMICS'
  | 'CIRCULARS'
  | 'LEAVE_OD'
  | 'HELPDESK'
  | 'MARGIN';

export const App: React.FC = () => {
  const api = useMemo(() => new WidgetApiClient(), []);
  const [open, setOpen] = useState(
    () => window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  );
  const [activeTab, setActiveTab] = useState<TabKey>('PROFILE');
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);

  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');

  const [authError, setAuthError] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [syncVersion, setSyncVersion] = useState(0);

  useEffect(() => {
    if (api.getToken()) {
      api
        .getMe()
        .then(async (me) => {
          setUser(me);
          try {
            const p = await api.getProfile();
            setProfile(p);
          } catch {
            // Optional initial fetch
          }
        })
        .catch(() => {
          api.setToken(null);
          setUser(null);
        });
    }
  }, [api]);

  const isPortalHost = () => {
    const h = window.location.hostname.toLowerCase();
    return h.endsWith('jitsriperumbudur.org') || h.endsWith('jeppiaarinstitute.org');
  };

  const syncActivePortal = async (loggedInUser: User) => {
    if (!isPortalHost()) {
      return;
    }
    const collected = collectPortalDataFromDom(loggedInUser);
    if (collected.isLoginPage) {
      return;
    }
    const res = await api.syncPortalData(collected.payload);
    setSyncVersion((v) => v + 1);
    const refreshedProfile = await api.getProfile();
    setProfile(refreshedProfile);
    if (collected.foundSubjects > 0) {
      setSyncMessage(`Synced ${collected.foundSubjects} subject(s) from ${collected.host}.`);
    } else if (res.syncedModules.length > 0) {
      setSyncMessage(`Synced portal profile from ${collected.host}.`);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAuth(true);
    setAuthError(null);
    setSyncMessage(null);
    try {
      const auth = await api.login(rollNumber, password);
      api.setToken(auth.token);
      setUser(auth.user);
      setProfile(auth.profile ?? null);
      setActiveTab('PROFILE');
      setPassword('');
      if (auth.profile) {
        setSyncMessage(
          `Connected to jitsriperumbudur.org — loaded profile (${auth.profile.fullName ?? auth.profile.rollNumber}).`
        );
      }
      await syncActivePortal(auth.user).catch(() => {
        // Portal DOM sync is optional on non-portal hosts
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoadingAuth(false);
    }
  };

  const handleManualSync = async () => {
    if (!user) return;
    setSyncMessage(null);
    setAuthError(null);
    if (!isPortalHost()) {
      setSyncMessage(
        'On localhost preview, sign out & sign in to refresh directly from jitsriperumbudur.org.'
      );
      return;
    }
    try {
      const collected = collectPortalDataFromDom(user);
      if (collected.isLoginPage) {
        setSyncMessage(
          'Portal login form detected. Sign in on jitsriperumbudur.org first, then click Sync Portal.'
        );
        return;
      }
      await syncActivePortal(user);
      const updatedUser = await api.getMe();
      setUser(updatedUser);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Portal sync failed');
    }
  };

  const handleLogout = () => {
    api.setToken(null);
    setUser(null);
    setProfile(null);
    setSyncMessage(null);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          className="jit-launcher"
          onClick={() => setOpen(true)}
          aria-label="Open JIT Campus+"
        >
          <Sparkles size={16} />
          <span>JIT Campus+</span>
        </button>
      )}

      {open && (
        <div
          className="jit-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <aside className="jit-drawer" aria-label="JIT Campus+ Drawer">
            <header className="jit-header">
              <div>
                <h2 className="jit-header-title">JIT Campus+</h2>
                <p className="jit-header-sub">
                  Jeppiaar Institute of Technology • Redesigned Portal View
                </p>
              </div>
              <button
                type="button"
                className="jit-icon-btn"
                onClick={() => setOpen(false)}
                aria-label="Close drawer"
              >
                <X size={18} />
              </button>
            </header>

            {!user ? (
              <div className="jit-body">
                {authError && <div className="jit-error">{authError}</div>}

                <form className="jit-card jit-form" onSubmit={handleLogin}>
                  <h3>JIT Portal Sign In</h3>
                  <div className="jit-muted">
                    Signs directly into <code>jitsriperumbudur.org/studentlogin/</code> using your
                    college <strong>Roll No</strong> and <strong>Password</strong> to fetch your
                    profile first.
                  </div>
                  <input
                    type="text"
                    className="jit-input"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="Roll No (e.g. 22IT014)"
                    required
                  />
                  <input
                    type="password"
                    className="jit-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    required
                  />
                  <button
                    type="submit"
                    className="jit-btn jit-btn-primary"
                    disabled={loadingAuth}
                  >
                    {loadingAuth ? 'Connecting to JIT Portal...' : 'Sign In & Fetch Profile'}
                  </button>
                </form>
              </div>
            ) : (
              <>
                <div className="jit-user-strip">
                  <div>
                    <div style={{ fontWeight: 700 }}>{user.name ?? 'null'}</div>
                    <div className="jit-muted">
                      {user.department ?? 'null'} • {user.rollNumber}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      type="button"
                      className="jit-btn jit-btn-secondary"
                      style={{ padding: '4px 8px' }}
                      onClick={handleManualSync}
                      title="Collect live data from current JIT portal page"
                    >
                      <RefreshCw size={12} />
                      <span>Sync</span>
                    </button>
                    <span className="jit-role-pill">{user.role}</span>
                    <button
                      type="button"
                      className="jit-btn jit-btn-secondary"
                      style={{ padding: '4px 8px' }}
                      onClick={handleLogout}
                      title="Sign out"
                    >
                      <LogOut size={13} />
                    </button>
                  </div>
                </div>

                {syncMessage && (
                  <div className="jit-success" style={{ margin: '8px 16px 0' }}>
                    {syncMessage}
                  </div>
                )}

                <nav className="jit-tabs" aria-label="Widget navigation">
                  <button
                    type="button"
                    className={`jit-tab ${activeTab === 'PROFILE' ? 'active' : ''}`}
                    onClick={() => setActiveTab('PROFILE')}
                  >
                    <IdCard size={15} />
                    <span>Profile</span>
                  </button>
                  <button
                    type="button"
                    className={`jit-tab ${activeTab === 'ALL_VALUES' ? 'active' : ''}`}
                    onClick={() => setActiveTab('ALL_VALUES')}
                  >
                    <ListChecks size={15} />
                    <span>All Values</span>
                  </button>
                  <button
                    type="button"
                    className={`jit-tab ${activeTab === 'ACADEMICS' ? 'active' : ''}`}
                    onClick={() => setActiveTab('ACADEMICS')}
                  >
                    <GraduationCap size={15} />
                    <span>CIA/SEA</span>
                  </button>
                  <button
                    type="button"
                    className={`jit-tab ${activeTab === 'CIRCULARS' ? 'active' : ''}`}
                    onClick={() => setActiveTab('CIRCULARS')}
                  >
                    <Bell size={15} />
                    <span>Notices</span>
                  </button>
                  <button
                    type="button"
                    className={`jit-tab ${activeTab === 'LEAVE_OD' ? 'active' : ''}`}
                    onClick={() => setActiveTab('LEAVE_OD')}
                  >
                    <CalendarCheck size={15} />
                    <span>Leave/OD</span>
                  </button>
                  <button
                    type="button"
                    className={`jit-tab ${activeTab === 'HELPDESK' ? 'active' : ''}`}
                    onClick={() => setActiveTab('HELPDESK')}
                  >
                    <LifeBuoy size={15} />
                    <span>Help Desk</span>
                  </button>
                  <button
                    type="button"
                    className={`jit-tab ${activeTab === 'MARGIN' ? 'active' : ''}`}
                    onClick={() => setActiveTab('MARGIN')}
                  >
                    <Calculator size={15} />
                    <span>75% Calc</span>
                  </button>
                </nav>

                <div className="jit-body">
                  {activeTab === 'PROFILE' && (
                    <ProfileTab
                      key={syncVersion}
                      api={api}
                      initialProfile={profile}
                      onRequireRelogin={handleLogout}
                    />
                  )}
                  {activeTab === 'ALL_VALUES' && (
                    <AllValuesTab key={syncVersion} api={api} onRequireRelogin={handleLogout} />
                  )}
                  {activeTab === 'ACADEMICS' && <AcademicsTab key={syncVersion} api={api} />}
                  {activeTab === 'CIRCULARS' && (
                    <CircularsTab api={api} defaultDepartment={user.department ?? 'ALL'} />
                  )}
                  {activeTab === 'LEAVE_OD' && <LeaveOdTab api={api} user={user} />}
                  {activeTab === 'HELPDESK' && <HelpDeskTab api={api} />}
                  {activeTab === 'MARGIN' && (
                    <AttendanceMarginTab key={syncVersion} api={api} />
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </>
  );
};
