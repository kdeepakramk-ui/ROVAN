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
  LucideIcon,
  Moon,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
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

export type ThemeMode = 'light' | 'dark';

const NAV_ITEMS: Array<{
  key: TabKey;
  label: string;
  subtitle: string;
  icon: LucideIcon;
}> = [
  {
    key: 'PROFILE',
    label: 'Digital ID & Profile',
    subtitle: 'Verified ROVAN identity card, snapshot metrics & personal directory',
    icon: IdCard,
  },
  {
    key: 'MARKS',
    label: 'Marks & Grades',
    subtitle: 'CIA internals, SEA end-semester grades, breakdowns & exam applications',
    icon: Award,
  },
  {
    key: 'MARGIN',
    label: 'Attendance & 75%',
    subtitle: 'Live attendance eligibility gauge, safe bunk margin & subject progress',
    icon: Calculator,
  },
  {
    key: 'ALL_VALUES',
    label: 'All Portal Values',
    subtitle: 'Complete structured directory & JSON inspection of synced ROVAN records',
    icon: ListChecks,
  },
  {
    key: 'CIRCULARS',
    label: 'Notices & Circulars',
    subtitle: 'Official notice board & department announcements',
    icon: Bell,
  },
  {
    key: 'LEAVE_OD',
    label: 'Leave & On-Duty',
    subtitle: 'Submit Leave/Hackathon OD & track HOD -> Admin approvals',
    icon: CalendarCheck,
  },
  {
    key: 'HELPDESK',
    label: 'Help Desk',
    subtitle: 'Raise & track Exam Cell, IT, Academic & Transport cases',
    icon: LifeBuoy,
  },
  {
    key: 'SETTINGS',
    label: 'Settings & Sync',
    subtitle: 'Daily 09:00 AM auto-sync schedule, theme & manual refresh',
    icon: Settings,
  },
];

function getInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem('jit_campus_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore
  }
  return 'light';
}

function getInitials(name: string | null, roll: string): string {
  const source = (name ?? roll).trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase() || 'ST';
}

export const App: React.FC = () => {
  const api = useMemo(() => new WidgetApiClient(), []);
  const isLocalWorkspace =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';

  const [open, setOpen] = useState(isLocalWorkspace);
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [activeTab, setActiveTab] = useState<TabKey>('PROFILE');
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<StudentProfile | null>(null);

  const [rollNumber, setRollNumber] = useState('');
  const [password, setPassword] = useState('');

  const [authError, setAuthError] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [syncVersion, setSyncVersion] = useState(0);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      try {
        window.localStorage.setItem('jit_campus_theme', next);
      } catch {
        // ignore
      }
      return next;
    });
  };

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
          `Synced ${auth.profile.fullName ?? auth.profile.rollNumber} from jitsriperumbudur.org • Next daily auto-sync at 09:00 AM.`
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

  const activeNav = NAV_ITEMS.find((n) => n.key === activeTab) ?? NAV_ITEMS[0]!;

  const workspaceBody = !user ? (
    <div className="jit-auth-shell">
      <div className="jit-auth-grid">
        <div className="jit-auth-hero">
          <div>
            <div className="jit-auth-badge">
              <Sparkles size={12} />
              <span>JEPPIAAR INSTITUTE OF TECHNOLOGY</span>
            </div>
            <h1 style={{ margin: '14px 0 8px', fontSize: 26, fontWeight: 800, lineHeight: 1.2 }}>
              JIT Campus+
            </h1>
            <p style={{ margin: 0, color: '#cbd5e1', fontSize: 13 }}>
              A modern Zoho People–style student workspace connected directly to your live ROVAN IMS
              account.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#e2e8f0' }}>
              <IdCard size={15} />
              <span>Digital Campus ID Card &amp; Structured Profile</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#e2e8f0' }}>
              <Award size={15} />
              <span>Dedicated Marks Matrix (CIA, SEA &amp; Exam Apps)</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#e2e8f0' }}>
              <ShieldCheck size={15} />
              <span>Zero stored passwords • Automatic 09:00 AM daily sync</span>
            </div>
          </div>

          <div style={{ fontSize: 11, color: '#94a3b8' }}>
            Source: https://jitsriperumbudur.org/studentlogin/
          </div>
        </div>

        <form className="jit-auth-card" onSubmit={handleLogin}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Student Portal Sign In</h2>
              <div className="jit-muted">Use your college ROVAN Roll No &amp; Password</div>
            </div>
            <button
              type="button"
              className="jit-icon-btn"
              onClick={toggleTheme}
              title="Toggle light/dark theme"
            >
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
            </button>
          </div>

          {authError && <div className="jit-error">{authError}</div>}

          <div className="jit-form">
            <div>
              <label className="jit-muted" style={{ display: 'block', marginBottom: 4 }}>
                Roll Number
              </label>
              <input
                type="text"
                className="jit-input"
                value={rollNumber}
                onChange={(e) => setRollNumber(e.target.value)}
                placeholder="e.g. 210625205084 or 22IT014"
                required
              />
            </div>

            <div>
              <label className="jit-muted" style={{ display: 'block', marginBottom: 4 }}>
                ROVAN Password
              </label>
              <input
                type="password"
                className="jit-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your ROVAN portal password"
                required
              />
            </div>

            <button type="submit" className="jit-btn jit-btn-primary" disabled={loadingAuth}>
              {loadingAuth ? 'Authenticating with JIT ROVAN...' : 'Sign In & Load Digital ID'}
            </button>
          </div>

          <div className="jit-muted" style={{ fontSize: 11 }}>
            Absent portal fields are shown transparently as <code>null</code>.
          </div>
        </form>
      </div>
    </div>
  ) : (
    <div className="jit-layout">
      <aside className="jit-sidebar" aria-label="Workspace navigation">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
          <div className="jit-brand-box">
            <div className="jit-brand-mark">JIT</div>
            <div>
              <div style={{ fontWeight: 800, fontSize: 14, lineHeight: 1.2 }}>JIT Campus+</div>
              <div className="jit-muted" style={{ fontSize: 11 }}>
                Student Workspace
              </div>
            </div>
          </div>

          <nav className="jit-nav-list">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`jit-nav-item ${activeTab === item.key ? 'active' : ''}`}
                  onClick={() => setActiveTab(item.key)}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="jit-sidebar-footer">
          <div className="jit-user-pill">
            <div className="jit-avatar">{getInitials(user.name, user.rollNumber)}</div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: 12,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {user.name ?? user.rollNumber}
              </div>
              <div className="jit-muted" style={{ fontSize: 11 }}>
                {user.department ?? 'null'} • {user.rollNumber}
              </div>
            </div>
          </div>

          <button type="button" className="jit-btn jit-btn-secondary" onClick={handleLogout}>
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="jit-main">
        <header className="jit-topbar">
          <div>
            <h1 className="jit-topbar-title">{activeNav.label}</h1>
            <div className="jit-topbar-sub">{activeNav.subtitle}</div>
          </div>

          <div className="jit-topbar-actions">
            <span className="jit-badge jit-badge-teal">09:00 AM Auto-Sync</span>
            <button
              type="button"
              className="jit-icon-btn"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
            >
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
              <span>{theme === 'light' ? 'Dark' : 'Light'}</span>
            </button>
            {!isLocalWorkspace && (
              <button
                type="button"
                className="jit-icon-btn"
                onClick={() => setOpen(false)}
                aria-label="Close workspace overlay"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </header>

        <nav className="jit-mobile-nav-strip" aria-label="Compact navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`jit-chip ${activeTab === item.key ? 'active' : ''}`}
              onClick={() => setActiveTab(item.key)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="jit-canvas">
          <div className="jit-canvas-inner">
            {syncMessage && <div className="jit-success">{syncMessage}</div>}

            {activeTab === 'PROFILE' && (
              <ProfileTab
                key={syncVersion}
                api={api}
                initialProfile={profile}
                onRequireRelogin={handleLogout}
                onNavigate={(tab) => setActiveTab(tab)}
              />
            )}
            {activeTab === 'MARKS' && <MarksTab key={syncVersion} api={api} />}
            {activeTab === 'MARGIN' && <AttendanceMarginTab key={syncVersion} api={api} />}
            {activeTab === 'ALL_VALUES' && (
              <AllValuesTab key={syncVersion} api={api} onRequireRelogin={handleLogout} />
            )}
            {activeTab === 'CIRCULARS' && (
              <CircularsTab api={api} defaultDepartment={user.department ?? 'ALL'} />
            )}
            {activeTab === 'LEAVE_OD' && <LeaveOdTab api={api} user={user} />}
            {activeTab === 'HELPDESK' && <HelpDeskTab api={api} />}
            {activeTab === 'SETTINGS' && (
              <SettingsTab
                api={api}
                theme={theme}
                onToggleTheme={toggleTheme}
                onSynced={handleSettingsSynced}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="jit-shell" data-theme={theme}>
      {!open && !isLocalWorkspace && (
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

      {open && isLocalWorkspace && (
        <div className="jit-workspace jit-fullpage">{workspaceBody}</div>
      )}

      {open && !isLocalWorkspace && (
        <div
          className="jit-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="jit-workspace" aria-label="JIT Campus+ Workspace">
            {workspaceBody}
          </div>
        </div>
      )}
    </div>
  );
};
