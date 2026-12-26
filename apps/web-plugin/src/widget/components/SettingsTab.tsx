import React, { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { PortalSyncSettings, WidgetApiClient } from '../api';
import { ThemeMode } from '../App';

interface SettingsTabProps {
  api: WidgetApiClient;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSynced?: () => void;
}

function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  api,
  theme,
  onToggleTheme,
  onSynced,
}) => {
  const [settings, setSettings] = useState<PortalSyncSettings | null>(null);
  const [portalPassword, setPortalPassword] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getSyncSettings()
      .then(setSettings)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to load sync settings');
      });
  }, [api]);

  const handleToggleAutoSync = async (enabled: boolean) => {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await api.updateSyncSettings({ autoSyncEnabled: enabled });
      setSettings(updated);
      setMessage(
        enabled
          ? `Daily automatic sync enabled for ${formatTime(updated.syncHour, updated.syncMinute)}.`
          : 'Daily automatic sync paused.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update schedule');
    } finally {
      setSaving(false);
    }
  };

  const handleTimeChange = async (timeValue: string) => {
    const [hStr, mStr] = timeValue.split(':');
    const syncHour = Number.parseInt(hStr ?? '9', 10);
    const syncMinute = Number.parseInt(mStr ?? '0', 10);
    if (!Number.isFinite(syncHour) || !Number.isFinite(syncMinute)) return;

    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const updated = await api.updateSyncSettings({ syncHour, syncMinute });
      setSettings(updated);
      setMessage(
        `Daily sync schedule updated to ${formatTime(updated.syncHour, updated.syncMinute)}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update sync time');
    } finally {
      setSaving(false);
    }
  };

  const handleManualSync = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSyncing(true);
    setError(null);
    setMessage(null);
    try {
      const res = await api.refreshPortalNow(portalPassword || undefined);
      setSettings(res.settings);
      setPortalPassword('');
      setMessage(`Synced ${res.syncedModules.length} module(s) from jitsriperumbudur.org.`);
      onSynced?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Portal sync failed');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="jit-form" style={{ gap: 14 }}>
      {error && <div className="jit-error">{error}</div>}
      {message && <div className="jit-success">{message}</div>}

      <div className="jit-bento-grid">
        <div className="jit-card jit-col-12">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <h3 style={{ margin: 0 }}>Workspace Appearance</h3>
              <div className="jit-muted">Switch between crisp Light Workspace and Dark Command theme</div>
            </div>
            <button type="button" className="jit-btn jit-btn-secondary" onClick={onToggleTheme}>
              {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
              <span>{theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}</span>
            </button>
          </div>
        </div>

        <div className="jit-card jit-col-6">
          <h3>Daily Automatic ROVAN Sync</h3>
          <div className="jit-muted" style={{ marginBottom: 12 }}>
            Automatically polls <code>jitsriperumbudur.org/studentlogin/</code> once per day from
            your local server.
          </div>

          {settings ? (
            <div className="jit-form">
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span style={{ fontWeight: 600 }}>Auto-Sync Enabled (Daily)</span>
                <input
                  type="checkbox"
                  checked={settings.autoSyncEnabled}
                  disabled={saving}
                  onChange={(e) => void handleToggleAutoSync(e.target.checked)}
                />
              </label>

              <div className="jit-row" style={{ alignItems: 'center' }}>
                <label className="jit-muted" style={{ flex: 1 }}>
                  Daily Sync Time
                </label>
                <input
                  type="time"
                  className="jit-input"
                  style={{ width: 140 }}
                  value={formatTime(settings.syncHour, settings.syncMinute)}
                  disabled={saving}
                  onChange={(e) => void handleTimeChange(e.target.value)}
                />
              </div>

              <div style={{ borderTop: '1px solid var(--jit-border)', paddingTop: 10 }}>
                <div className="jit-kv-row">
                  <span className="jit-muted">Next Scheduled Sync</span>
                  <span className="jit-kv-val">
                    {settings.nextScheduledSyncAt
                      ? new Date(settings.nextScheduledSyncAt).toLocaleString()
                      : 'Paused'}
                  </span>
                </div>
                <div className="jit-kv-row">
                  <span className="jit-muted">Last Auto-Sync</span>
                  <span className="jit-kv-val">
                    {settings.lastAutoSyncAt
                      ? new Date(settings.lastAutoSyncAt).toLocaleString()
                      : 'null'}
                  </span>
                </div>
                <div className="jit-kv-row">
                  <span className="jit-muted">Last Manual Sync</span>
                  <span className="jit-kv-val">
                    {settings.lastManualSyncAt
                      ? new Date(settings.lastManualSyncAt).toLocaleString()
                      : 'null'}
                  </span>
                </div>
                <div className="jit-kv-row">
                  <span className="jit-muted">Session Status</span>
                  <span
                    className={`jit-badge ${
                      settings.hasActiveSession ? 'jit-badge-green' : 'jit-badge-amber'
                    }`}
                  >
                    {settings.hasActiveSession ? 'Active' : 'Expired'}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="jit-muted">Loading schedule settings...</div>
          )}
        </div>

        <form className="jit-card jit-form jit-col-6" onSubmit={handleManualSync}>
          <h3>Manual Portal Sync (On-Demand)</h3>
          <div className="jit-muted">
            Trigger an immediate fetch before the scheduled 09:00 AM sync.
            {!settings?.hasActiveSession &&
              ' Enter your JIT ROVAN password to refresh an expired session (never stored on disk).'}
          </div>

          <input
            type="password"
            className="jit-input"
            value={portalPassword}
            onChange={(e) => setPortalPassword(e.target.value)}
            placeholder={
              settings?.hasActiveSession
                ? 'Optional: password (blank uses active session)'
                : 'JIT ROVAN password (required if session expired)'
            }
          />

          <button type="submit" className="jit-btn jit-btn-primary" disabled={syncing}>
            {syncing ? 'Syncing with jitsriperumbudur.org...' : 'Sync Portal Now'}
          </button>
        </form>
      </div>
    </div>
  );
};
