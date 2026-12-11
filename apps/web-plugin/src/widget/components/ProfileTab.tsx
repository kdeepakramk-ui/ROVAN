import React, { useEffect, useState } from 'react';
import { StudentProfile } from '@jit-campus/shared';
import { WidgetApiClient } from '../api';

interface ProfileTabProps {
  api: WidgetApiClient;
  initialProfile?: StudentProfile | null;
}

export const ProfileTab: React.FC<ProfileTabProps> = ({ api, initialProfile }) => {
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
        <div className="jit-muted">No profile data loaded yet.</div>
      </div>
    );
  }

  const rows: Array<{ label: string; value: string }> = [
    { label: 'Full Name', value: profile.fullName },
    { label: 'Roll No', value: profile.rollNumber },
    { label: 'Register No', value: profile.registerNumber || '—' },
    { label: 'Department', value: profile.department },
    { label: 'Semester', value: `Semester ${profile.semester}${profile.section ? ` (${profile.section})` : ''}` },
    { label: 'Batch', value: profile.batch || '—' },
    { label: 'Regulation', value: profile.regulation || '—' },
    { label: 'Mentor', value: profile.mentorName || '—' },
    { label: 'Mode', value: profile.hostelOrDayScholar + (profile.busRoute ? ` (${profile.busRoute})` : '') },
    { label: 'Email', value: profile.officialEmail },
    { label: 'Phone', value: profile.phone || '—' },
  ];

  return (
    <div className="jit-form">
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
        <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>{profile.fullName}</div>
        <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 2 }}>
          Roll No: {profile.rollNumber} • Dept: {profile.department}
        </div>
      </div>

      <div className="jit-card">
        <h3>Student / Portal Details</h3>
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
              <span style={{ fontWeight: 600, textAlign: 'right' }}>{r.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
