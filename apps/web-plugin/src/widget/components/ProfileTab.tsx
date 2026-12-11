import React, { useEffect, useState } from 'react';
import { StudentProfile } from '@jit-campus/shared';
import { WidgetApiClient } from '../api';

interface ProfileTabProps {
  api: WidgetApiClient;
  initialProfile?: StudentProfile | null;
  onRequireRelogin?: () => void;
}

function formatOrNull(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return 'null';
  }
  return String(value);
}

export const ProfileTab: React.FC<ProfileTabProps> = ({
  api,
  initialProfile,
  onRequireRelogin,
}) => {
  const [profile, setProfile] = useState<StudentProfile | null>(initialProfile ?? null);
  const [loading, setLoading] = useState(!initialProfile);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialProfile) {
      setProfile(initialProfile);
    }
    setLoading(true);
    setError(null);
    api
      .getProfile()
      .then(setProfile)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to fetch portal profile');
      })
      .finally(() => setLoading(false));
  }, [api, initialProfile]);

  if (loading && !profile) {
    return <div className="jit-muted">Fetching profile from jitsriperumbudur.org...</div>;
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

  const rows: Array<{ label: string; value: string }> = [
    { label: 'Full Name', value: formatOrNull(profile.fullName) },
    { label: 'Roll No', value: formatOrNull(profile.rollNumber) },
    { label: 'Register No', value: formatOrNull(profile.registerNumber) },
    { label: 'Department', value: formatOrNull(profile.department) },
    {
      label: 'Semester',
      value: profile.semester !== null ? `Semester ${profile.semester}` : 'null',
    },
    { label: 'Section', value: formatOrNull(profile.section) },
    { label: 'Batch', value: formatOrNull(profile.batch) },
    { label: 'Regulation', value: formatOrNull(profile.regulation) },
    { label: 'Mentor', value: formatOrNull(profile.mentorName) },
    {
      label: 'Hostel / Day Scholar',
      value: formatOrNull(profile.hostelOrDayScholar),
    },
    { label: 'Bus Route', value: formatOrNull(profile.busRoute) },
    { label: 'Email', value: formatOrNull(profile.officialEmail) },
    { label: 'Phone', value: formatOrNull(profile.phone) },
  ];

  const rawEntries = profile.rawFields ? Object.entries(profile.rawFields) : [];
  const isUnfetchedSession =
    !profile.sourceUrl && !profile.fullName && rawEntries.length === 0;

  return (
    <div className="jit-form">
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
      <div
        className="jit-card"
        style={{
          background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%)',
          color: '#ffffff',
          border: 'none',
        }}
      >
        <div style={{ fontSize: 11, color: '#5eead4', fontWeight: 700, letterSpacing: 0.4 }}>
          JEPPIAAR INSTITUTE OF TECHNOLOGY • LIVE PORTAL PROFILE
        </div>
        <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>
          {formatOrNull(profile.fullName)}
        </div>
        <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 2 }}>
          Roll No: {profile.rollNumber} • Dept: {formatOrNull(profile.department)}
        </div>
        {profile.sourceUrl && (
          <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 4 }}>
            Source: {profile.sourceUrl}
          </div>
        )}
      </div>

      <div className="jit-card">
        <h3>Portal Profile Fields</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
          {rows.map((r) => (
            <div
              key={r.label}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                borderBottom: '1px solid #f1f5f9',
                paddingBottom: 5,
                gap: 8,
              }}
            >
              <span className="jit-muted">{r.label}</span>
              <span
                style={{
                  fontWeight: 600,
                  textAlign: 'right',
                  color: r.value === 'null' ? '#94a3b8' : '#0f172a',
                  fontFamily: r.value === 'null' ? 'monospace' : 'inherit',
                }}
              >
                {r.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {rawEntries.length > 0 && (
        <div className="jit-card">
          <h3>Additional Extracted Portal Data</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
            {rawEntries.map(([k, v]) => (
              <div
                key={k}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid #f1f5f9',
                  paddingBottom: 5,
                  gap: 8,
                }}
              >
                <span className="jit-muted">{k}</span>
                <span style={{ fontWeight: 600, textAlign: 'right' }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
