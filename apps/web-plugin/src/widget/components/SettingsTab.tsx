import React, { useEffect, useState } from 'react';
import { PortalSyncSettings, WidgetApiClient } from '../api';

interface SettingsTabProps {
  api: WidgetApiClient;
  onSynced?: () => void;
}

function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({ api, onSynced }) => {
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
      setMessage(`Daily sync schedule updated to ${formatTime(updated.syncHour, updated.syncMinute)}.`);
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
    <div className="jit-form">
      {error && <div className="jit-error">{error}</div>}
      {message && <div className="jit-success">{message}</div>}

      <div className="jit-card">
        <h3>Daily Automatic ROVAN Sync</h3>
        <div className="jit-muted" style={{ marginBottom: 10 }}>
          Automatically polls <code>jitsriperumbudur.org/studentlogin/</code> once per day from
          your local server (no manual sync needed).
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
                style={{ width: 130 }}
                value={formatTime(settings.syncHour, settings.syncMinute)}
                disabled={saving}
                onChange={(e) => void handleTimeChange(e.target.value)}
              />
            </div>

            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 8 }}>
              <div className="jit-muted">
                Next Scheduled Sync:{' '}
                <strong>
                  {settings.nextScheduledSyncAt
                    ? new Date(settings.nextScheduledSyncAt).toLocaleString()
                    : 'Paused'}
                </strong>
              </div>
              <div className="jit-muted" style={{ marginTop: 2 }}>
                Last Auto-Sync:{' '}
                {settings.lastAutoSyncAt
                  ? new Date(settings.lastAutoSyncAt).toLocaleString()
                  : 'null'}
              </div>
              <div className="jit-muted" style={{ marginTop: 2 }}>
                Last Manual Sync:{' '}
                {settings.lastManualSyncAt
                  ? new Date(settings.lastManualSyncAt).toLocaleString()
                  : 'null'}
              </div>
              <div className="jit-muted" style={{ marginTop: 2 }}>
                Session Status:{' '}
                <strong>
                  {settings.hasActiveSession ? 'Active Portal Session' : 'Session Expired / Re-auth Needed'}
                </strong>
              </div>
            </div>
          </div>
        ) : (
          <div className="jit-muted">Loading schedule settings...</div>
        )}
      </div>

      <form className="jit-card jit-form" onSubmit={handleManualSync}>
        <h3>Manual Portal Sync (On-Demand)</h3>
        <div className="jit-muted">
          Use this only if you need an immediate refresh before the scheduled 09:00 AM sync.
          {!settings?.hasActiveSession &&
            ' Enter your JIT ROVAN password to refresh an expired upstream session (not stored).'}
        </div>

        <input
          type="password"
          className="jit-input"
          value={portalPassword}
          onChange={(e) => setPortalPassword(e.target.value)}
          placeholder={
            settings?.hasActiveSession
              ? 'Optional: password (leave blank to use active session)'
              : 'JIT ROVAN password (required if session expired)'
          }
        />

        <button type="submit" className="jit-btn jit-btn-primary" disabled={syncing}>
          {syncing ? 'Syncing with jitsriperumbudur.org...' : 'Sync Portal Now'}
        </button>
      </form>
    </div>
  );
};
