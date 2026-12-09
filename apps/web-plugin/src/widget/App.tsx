import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calculator,
  CalendarCheck,
  LifeBuoy,
  LogOut,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { DEPARTMENTS, Department, Role, User } from '@jit-campus/shared';
import { WidgetApiClient } from './api';
import { AttendanceMarginTab } from './components/AttendanceMarginTab';
import { CircularsTab } from './components/CircularsTab';
import { HelpDeskTab } from './components/HelpDeskTab';
import { LeaveOdTab } from './components/LeaveOdTab';
import { collectPortalDataFromDom } from './portalCollector';

type TabKey = 'CIRCULARS' | 'LEAVE_OD' | 'HELPDESK' | 'MARGIN';
type AuthMode = 'LOGIN' | 'REGISTER';

export const App: React.FC = () => {
  const api = useMemo(() => new WidgetApiClient(), []);
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('CIRCULARS');
  const [authMode, setAuthMode] = useState<AuthMode>('LOGIN');
  const [user, setUser] = useState<User | null>(null);

  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState<Department>('IT');
  const [role, setRole] = useState<Role>('STUDENT');

  const [authError, setAuthError] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [syncVersion, setSyncVersion] = useState(0);

  useEffect(() => {
    if (api.getToken()) {
      api
        .getMe()
        .then(setUser)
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
    try {
      const auth = await api.login(rollNumber, password);
      api.setToken(auth.token);
      setUser(auth.user);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoadingAuth(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAuth(true);
    setAuthError(null);
    try {
      const auth = await api.register({
        rollNumber,
        password,
        name,
        department,
        role,
      });
      api.setToken(auth.token);
      setUser(auth.user);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoadingAuth(false);
    }
  };

  const handleSyncFromPortal = async () => {
    if (!user) return;
    setSyncMessage(null);
    setAuthError(null);
    try {
      const collected = collectPortalDataFromDom(user);
      if (collected.isLoginPage) {
        setSyncMessage(
          'Portal login form detected. Sign in on jitsriperumbudur.org first, then click Sync.'
        );
        return;
      }
      const res = await api.syncPortalData(collected.payload);
      setSyncVersion((v) => v + 1);
      setSyncMessage(
        collected.foundSubjects > 0
          ? `Synced ${collected.foundSubjects} subject(s) from ${collected.host}.`
          : `Synced profile from ${collected.host} (${res.syncedModules.join(', ')}).`
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Portal sync failed');
    }
  };

  const handleLogout = () => {
    api.setToken(null);
    setUser(null);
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
                  Jeppiaar Institute of Technology • Live Portal Companion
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

                <div className="jit-chips">
                  <button
                    type="button"
                    className={`jit-chip ${authMode === 'LOGIN' ? 'active' : ''}`}
                    onClick={() => {
                      setAuthMode('LOGIN');
                      setAuthError(null);
                    }}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    className={`jit-chip ${authMode === 'REGISTER' ? 'active' : ''}`}
                    onClick={() => {
                      setAuthMode('REGISTER');
                      setAuthError(null);
                    }}
                  >
                    Create Account
                  </button>
                </div>

                {authMode === 'LOGIN' ? (
                  <form className="jit-card jit-form" onSubmit={handleLogin}>
                    <h3>Sign In with Roll No</h3>
                    <div className="jit-muted">
                      Enter your JIT Roll No and password to connect and sync real data from{' '}
                      <code>jitsriperumbudur.org/studentlogin/</code>.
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
                      {loadingAuth ? 'Signing in...' : 'Sign In'}
                    </button>
                  </form>
                ) : (
                  <form className="jit-card jit-form" onSubmit={handleRegister}>
                    <h3>Create Account</h3>
                    <input
                      type="text"
                      className="jit-input"
                      value={rollNumber}
                      onChange={(e) => setRollNumber(e.target.value)}
                      placeholder="Roll No / Employee ID"
                      required
                    />
                    <input
                      type="text"
                      className="jit-input"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full Name"
                      required
                    />
                    <div className="jit-row">
                      <select
                        className="jit-select"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value as Department)}
                      >
                        {DEPARTMENTS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                      <select
                        className="jit-select"
                        value={role}
                        onChange={(e) => setRole(e.target.value as Role)}
                      >
                        <option value="STUDENT">STUDENT</option>
                        <option value="FACULTY">FACULTY</option>
                        <option value="HOD">HOD</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </div>
                    <input
                      type="password"
                      className="jit-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password (min 4 chars)"
                      required
                    />
                    <button
                      type="submit"
                      className="jit-btn jit-btn-primary"
                      disabled={loadingAuth}
                    >
                      {loadingAuth ? 'Creating...' : 'Create Account'}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <>
                <div className="jit-user-strip">
                  <div>
                    <div style={{ fontWeight: 700 }}>{user.name}</div>
                    <div className="jit-muted">
                      {user.department} • {user.rollNumber}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      type="button"
                      className="jit-btn jit-btn-secondary"
                      style={{ padding: '4px 8px' }}
                      onClick={handleSyncFromPortal}
                      title="Collect real data from current JIT portal tab"
                    >
                      <RefreshCw size={12} />
                      <span>Sync Portal</span>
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
                    className={`jit-tab ${activeTab === 'CIRCULARS' ? 'active' : ''}`}
                    onClick={() => setActiveTab('CIRCULARS')}
                  >
                    <Bell size={15} />
                    <span>Circulars</span>
                  </button>
                  <button
                    type="button"
                    className={`jit-tab ${activeTab === 'LEAVE_OD' ? 'active' : ''}`}
                    onClick={() => setActiveTab('LEAVE_OD')}
                  >
                    <CalendarCheck size={15} />
                    <span>Leave / OD</span>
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
                  {activeTab === 'CIRCULARS' && (
                    <CircularsTab api={api} defaultDepartment={user.department} />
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
