import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bell,
  Calculator,
  CalendarCheck,
  IdCard,
  LifeBuoy,
  ListChecks,
  LogOut,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { StudentProfile, User } from '@jit-campus/shared';
import { WidgetApiClient } from './api';
import { AllValuesTab } from './components/AllValuesTab';
import { AttendanceMarginTab } from './components/AttendanceMarginTab';
import { CircularsTab } from './components/CircularsTab';
import { HelpDeskTab } from './components/HelpDeskTab';
import { LeaveOdTab } from './components/LeaveOdTab';
import { MarksTab } from './components/MarksTab';
import { ProfileTab } from './components/ProfileTab';
import { SettingsTab } from './components/SettingsTab';

type TabKey =
  | 'PROFILE'
  | 'MARKS'
  | 'MARGIN'
  | 'ALL_VALUES'
  | 'CIRCULARS'
  | 'LEAVE_OD'
  | 'HELPDESK'
  | 'SETTINGS';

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
          `Connected to jitsriperumbudur.org — loaded profile (${auth.profile.fullName ?? auth.profile.rollNumber}). Daily auto-sync scheduled at 09:00 AM.`
        );
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoadingAuth(false);
    }
  };

  const handleSettingsSynced = async () => {
    setSyncVersion((v) => v + 1);
    try {
      const refreshedProfile = await api.getProfile();
      setProfile(refreshedProfile);
      const updatedUser = await api.getMe();
      setUser(updatedUser);
    } catch {
      // Ignore refresh hydration warning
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
                  Jeppiaar Institute of Technology • Redesigned Student Portal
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
                  <h3>JIT Student Portal Sign In</h3>
                  <div className="jit-muted">
                    Signs directly into <code>jitsriperumbudur.org/studentlogin/</code> using your
                    student <strong>Roll No</strong> and <strong>Password</strong>. Auto-syncs daily
                    at 09:00 AM.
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
                    className={`jit-tab ${activeTab === 'MARKS' ? 'active' : ''}`}
                    onClick={() => setActiveTab('MARKS')}
                  >
                    <Award size={15} />
                    <span>Marks</span>
                  </button>
                  <button
                    type="button"
                    className={`jit-tab ${activeTab === 'MARGIN' ? 'active' : ''}`}
                    onClick={() => setActiveTab('MARGIN')}
                  >
                    <Calculator size={15} />
                    <span>75% Calc</span>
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
                    className={`jit-tab ${activeTab === 'SETTINGS' ? 'active' : ''}`}
                    onClick={() => setActiveTab('SETTINGS')}
                  >
                    <Settings size={15} />
                    <span>Settings</span>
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
                  {activeTab === 'MARKS' && <MarksTab key={syncVersion} api={api} />}
                  {activeTab === 'MARGIN' && (
                    <AttendanceMarginTab key={syncVersion} api={api} />
                  )}
                  {activeTab === 'ALL_VALUES' && (
                    <AllValuesTab key={syncVersion} api={api} onRequireRelogin={handleLogout} />
                  )}
                  {activeTab === 'CIRCULARS' && (
                    <CircularsTab api={api} defaultDepartment={user.department ?? 'ALL'} />
                  )}
                  {activeTab === 'LEAVE_OD' && <LeaveOdTab api={api} user={user} />}
                  {activeTab === 'HELPDESK' && <HelpDeskTab api={api} />}
                  {activeTab === 'SETTINGS' && (
                    <SettingsTab api={api} onSynced={handleSettingsSynced} />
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
