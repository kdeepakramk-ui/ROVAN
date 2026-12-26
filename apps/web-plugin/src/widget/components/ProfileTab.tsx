import React, { useEffect, useMemo, useState } from 'react';
import { AttendanceRecord, ExamPerformance, StudentProfile } from '@jit-campus/shared';
import { Award, Calculator, Clock, ShieldCheck } from 'lucide-react';
import { WidgetApiClient } from '../api';
import {
  computeMarksOverview,
  formatPortalValue,
  groupProfileFields,
} from '../portalOrdering';

interface ProfileTabProps {
  api: WidgetApiClient;
  initialProfile?: StudentProfile | null;
  onRequireRelogin?: () => void;
  onNavigate?: (tab: 'MARKS' | 'MARGIN' | 'ALL_VALUES' | 'SETTINGS') => void;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  api,
  initialProfile,
  onRequireRelogin,
  onNavigate,
}) => {
  const [profile, setProfile] = useState<StudentProfile | null>(initialProfile ?? null);
  const [attendance, setAttendance] = useState<AttendanceRecord | null>(null);
  const [cia, setCia] = useState<ExamPerformance | null>(null);
  const [loading, setLoading] = useState(!initialProfile);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialProfile) {
      setProfile(initialProfile);
    }
    setLoading(true);
    setError(null);
    Promise.all([
      api.getProfile(),
      api.getAttendance().catch(() => null),
      api.getCIAPerformance().catch(() => null),
    ])
      .then(([p, att, ciaData]) => {
        setProfile(p);
        setAttendance(att);
        setCia(ciaData);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to fetch portal profile');
      })
      .finally(() => setLoading(false));
  }, [api, initialProfile]);

  const groups = useMemo(() => (profile ? groupProfileFields(profile) : []), [profile]);
  const ciaOverview = useMemo(() => computeMarksOverview(cia), [cia]);

  if (loading && !profile) {
    return <div className="jit-muted">Loading Digital ID &amp; portal profile...</div>;
  }

  if (error && !profile) {
    return <div className="jit-error">{error}</div>;
  }

  if (!profile) {
    return (
      <div className="jit-card">
        <div className="jit-muted">null</div>
      </div>
    );
  }

  const rawEntries = profile.rawFields ? Object.entries(profile.rawFields) : [];
  const isUnfetchedSession =
    !profile.sourceUrl && !profile.fullName && rawEntries.length === 0;

  const initials = (profile.fullName ?? profile.rollNumber)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0] ?? '')
    .join('')
    .toUpperCase();

  const attPct = attendance?.overallPercentage ?? 0;

  return (
    <div className="jit-form" style={{ gap: 14 }}>
      {isUnfetchedSession && (
        <div className="jit-error">
          <div>
            No live portal profile fetched for this cached session yet. Sign out and sign in with
            your <strong>jitsriperumbudur.org</strong> Roll No &amp; Password to load your real
            profile.
          </div>
          {onRequireRelogin && (
            <button
              type="button"
              className="jit-btn jit-btn-secondary"
              style={{ marginTop: 8 }}
              onClick={onRequireRelogin}
            >
              Sign Out &amp; Sign In Fresh
            </button>
          )}
        </div>
      )}

      {/* BENTO TOP ROW: DIGITAL ID CARD + 3 QUICK STAT CARDS */}
      <div className="jit-bento-grid">
        <div className="jit-card-hero jit-col-8">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  background: 'rgba(255,255,255,0.16)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 20,
                  fontWeight: 800,
                  flexShrink: 0,
                }}
              >
                {initials || 'ID'}
              </div>
              <div>
                <div style={{ fontSize: 10, color: '#99f6e4', fontWeight: 700, letterSpacing: 0.8 }}>
                  JEPPIAAR INSTITUTE OF TECHNOLOGY • DIGITAL STUDENT ID
                </div>
                <div style={{ fontSize: 22, fontWeight: 800, marginTop: 2, lineHeight: 1.2 }}>
                  {formatPortalValue(profile.fullName)}
                </div>
                <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 4 }}>
                  Roll: <strong>{profile.rollNumber}</strong> • Reg:{' '}
                  <strong>{formatPortalValue(profile.registerNumber)}</strong>
                </div>
              </div>
            </div>
            <span
              className="jit-badge"
              style={{ background: 'rgba(255,255,255,0.16)', color: '#ffffff' }}
            >
              {formatPortalValue(profile.department)}
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: 10,
              marginTop: 18,
              paddingTop: 14,
              borderTop: '1px solid rgba(255,255,255,0.16)',
            }}
          >
            <div>
              <div style={{ fontSize: 10, color: '#94a3b8' }}>SEMESTER</div>
              <div style={{ fontWeight: 700, fontSize: 13 }}>
                {profile.semester !== null ? `Sem ${profile.semester}` : 'null'}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: '#94a3b8' }}>BATCH</div>
              <div style={{ fontWeight: 700, fontSize: 13 }}>
                {formatPortalValue(profile.batch)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: '#94a3b8' }}>MODE</div>
              <div style={{ fontWeight: 700, fontSize: 13 }}>
                {formatPortalValue(profile.hostelOrDayScholar)}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 10, color: '#94a3b8' }}>SECTION</div>
              <div style={{ fontWeight: 700, fontSize: 13 }}>
                {formatPortalValue(profile.section)}
              </div>
            </div>
          </div>
        </div>

        <div className="jit-col-4" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div
            className="jit-card"
            style={{ cursor: onNavigate ? 'pointer' : 'default', flex: 1 }}
            onClick={() => onNavigate?.('MARGIN')}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="jit-muted">Active Attendance</span>
              <Calculator size={15} />
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
              <span className="jit-kpi-value">{attPct}%</span>
              <span className="jit-muted">
                ({attendance?.overallAttended ?? 0}/{attendance?.overallTotal ?? 0} days)
              </span>
            </div>
            <div className="jit-progress" style={{ marginTop: 8 }}>
              <div
                className="jit-progress-fill"
                style={{
                  width: `${Math.min(100, attPct)}%`,
                  background: attPct >= 75 ? 'var(--jit-accent)' : '#ef4444',
                }}
              />
            </div>
          </div>

          <div
            className="jit-card"
            style={{ cursor: onNavigate ? 'pointer' : 'default', flex: 1 }}
            onClick={() => onNavigate?.('MARKS')}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="jit-muted">
                CIA Marks {cia?.semester ? `(Sem ${cia.semester})` : ''}
              </span>
              <Award size={15} />
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
              <span className="jit-kpi-value">
                {cia && cia.subjects.length > 0
                  ? `${ciaOverview.totalScored}/${ciaOverview.totalMax}`
                  : 'null'}
              </span>
              {cia && cia.subjects.length > 0 && (
                <span className="jit-badge jit-badge-teal">{ciaOverview.percentage}%</span>
              )}
            </div>
            <div className="jit-muted" style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 5 }}>
              <Clock size={12} />
              <span>Auto-syncs daily at 09:00 AM</span>
            </div>
          </div>
        </div>
      </div>

      {/* BENTO PROFILE DIRECTORY GROUPS */}
      <div className="jit-bento-grid">
        {groups.map((group) => (
          <div key={group.id} className="jit-card jit-col-6">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h3 style={{ margin: 0 }}>{group.title}</h3>
              <span className="jit-badge jit-badge-blue">{group.rows.length}</span>
            </div>
            <div>
              {group.rows.map((r) => (
                <div key={r.label} className="jit-kv-row">
                  <span className="jit-muted">{r.label}</span>
                  <span className={`jit-kv-val ${r.value === 'null' ? 'jit-kv-null' : ''}`}>
                    {r.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="jit-muted" style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
        <ShieldCheck size={13} />
        <span>
          Source: {profile.sourceUrl ?? 'null'} • Missing ROVAN fields remain <code>null</code>.
        </span>
      </div>
    </div>
  );
};
