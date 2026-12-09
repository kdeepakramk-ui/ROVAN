import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calculator,
  CalendarCheck,
  LifeBuoy,
  LogOut,
  Sparkles,
  X,
} from 'lucide-react';
import { DemoAccountInfo, User } from '@jit-campus/shared';
import { WidgetApiClient } from './api';
import { AttendanceMarginTab } from './components/AttendanceMarginTab';
import { CircularsTab } from './components/CircularsTab';
import { HelpDeskTab } from './components/HelpDeskTab';
import { LeaveOdTab } from './components/LeaveOdTab';

type TabKey = 'CIRCULARS' | 'LEAVE_OD' | 'HELPDESK' | 'MARGIN';

export const App: React.FC = () => {
  const api = useMemo(() => new WidgetApiClient(), []);
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('CIRCULARS');
  const [user, setUser] = useState<User | null>(null);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountInfo[]>([]);
  const [email, setEmail] = useState('aravind.it@jeppiaarinstitute.org');
  const [password, setPassword] = useState('jit@2026');
  const [authError, setAuthError] = useState<string | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(false);

  useEffect(() => {
    api
      .getDemoAccounts()
      .then(setDemoAccounts)
      .catch(() => {
        // Server may be offline during isolated static render
      });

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

  const handleLogin = async (loginEmail: string, loginPass: string) => {
    setLoadingAuth(true);
    setAuthError(null);
    try {
      const auth = await api.login(loginEmail, loginPass);
      api.setToken(auth.token);
      setUser(auth.user);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoadingAuth(false);
    }
  };

  const handleLogout = () => {
    api.setToken(null);
    setUser(null);
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          className="jit-launcher"
          onClick={() => setOpen(true)}
          aria-label="Open JIT Campus Suite"
        >
          <Sparkles size={16} />
          <span>JIT Campus Suite</span>
        </button>
      )}

      {open && (
        <div
          className="jit-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <aside className="jit-drawer" aria-label="JIT Campus Suite Drawer">
            <header className="jit-header">
              <div>
                <h2 className="jit-header-title">JIT Campus Suite</h2>
                <p className="jit-header-sub">
                  Jeppiaar Institute of Technology • Zoho-Style Overlay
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

                <form
                  className="jit-card jit-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleLogin(email, password);
                  }}
                >
                  <h3>Sign In to JIT Suite</h3>
                  <input
                    type="email"
                    className="jit-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Official @jeppiaarinstitute.org email"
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

                {demoAccounts.length > 0 && (
                  <div className="jit-card jit-form">
                    <h3>Quick Demo Switcher (jit@2026)</h3>
                    <div className="jit-muted">
                      Test Student, Faculty, HOD, and Admin RBAC workflows instantly:
                    </div>
                    {demoAccounts.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        className="jit-btn jit-btn-secondary"
                        style={{ justifyContent: 'space-between' }}
                        onClick={() => handleLogin(acc.email, acc.password)}
                      >
                        <span>
                          {acc.name} ({acc.department})
                        </span>
                        <span className="jit-role-pill">{acc.role}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="jit-user-strip">
                  <div>
                    <div style={{ fontWeight: 700 }}>{user.name}</div>
                    <div className="jit-muted">
                      {user.department} • {user.registerNumber ?? user.employeeId ?? user.email}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
                  {activeTab === 'MARGIN' && <AttendanceMarginTab api={api} />}
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </>
  );
};
