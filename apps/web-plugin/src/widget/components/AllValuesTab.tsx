import React, { useEffect, useState } from 'react';
import { PortalAllValuesResponse, WidgetApiClient } from '../api';

interface AllValuesTabProps {
  api: WidgetApiClient;
  onRequireRelogin?: () => void;
}

function fmt(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined || val === '') return 'null';
  return String(val);
}

export const AllValuesTab: React.FC<AllValuesTabProps> = ({ api, onRequireRelogin }) => {
  const [data, setData] = useState<PortalAllValuesResponse | null>(null);
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .getAllValues()
      .then(setData)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to load portal values');
      })
      .finally(() => setLoading(false));
  }, [api]);

  if (loading) {
    return <div className="jit-muted">Loading all portal values...</div>;
  }

  if (error) {
    return <div className="jit-error">{error}</div>;
  }

  if (!data) {
    return <div className="jit-card">No portal data loaded yet.</div>;
  }

  const isUnsyncedAfterRestart =
    !data.profile.sourceUrl && !data.profile.fullName && data.attendance.overallTotal === 0;

  const q = query.trim().toLowerCase();
  const matches = (label: string, value: string) =>
    !q || label.toLowerCase().includes(q) || value.toLowerCase().includes(q);

  const profileRows: Array<[string, string]> = [
    ['Roll No', fmt(data.profile.rollNumber)],
    ['Full Name', fmt(data.profile.fullName)],
    ['Register No', fmt(data.profile.registerNumber)],
    ['Department', fmt(data.profile.department)],
    ['Semester', fmt(data.profile.semester)],
    ['Section', fmt(data.profile.section)],
    ['Batch', fmt(data.profile.batch)],
    ['Regulation', fmt(data.profile.regulation)],
    ['Mentor', fmt(data.profile.mentorName)],
    ['Hostel / Day Scholar', fmt(data.profile.hostelOrDayScholar)],
    ['Bus Route', fmt(data.profile.busRoute)],
    ['Email', fmt(data.profile.officialEmail)],
    ['Phone', fmt(data.profile.phone)],
    ['Portal Source URL', fmt(data.profile.sourceUrl)],
    ...(data.profile.rawFields ? Object.entries(data.profile.rawFields) : []),
  ];

  // Deduplicate by case-insensitive label while preserving raw portal values
  const seenKeys = new Set<string>();
  const uniqueProfileRows = profileRows.filter(([k, v]) => {
    const norm = k.toLowerCase().replace(/\./g, '').trim();
    if (seenKeys.has(norm)) return false;
    seenKeys.add(norm);
    return matches(k, v);
  });

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="jit-form">
      {isUnsyncedAfterRestart && (
        <div className="jit-error">
          <div>
            Server has no live portal data in memory for this session yet (common after a server
            restart). Sign out and sign in again with your <strong>jitsriperumbudur.org</strong>{' '}
            Roll No &amp; Password to fetch fresh real values.
          </div>
          {onRequireRelogin && (
            <button
              type="button"
              className="jit-btn jit-btn-secondary"
              style={{ marginTop: 8 }}
              onClick={onRequireRelogin}
            >
              Sign Out &amp; Re-Connect Portal
            </button>
          )}
        </div>
      )}

      <div className="jit-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div>
            <h3 style={{ margin: 0 }}>All Portal Values</h3>
            <div className="jit-muted">
              Complete list of real fields fetched from jitsriperumbudur.org (missing fields = null)
            </div>
          </div>
          <button type="button" className="jit-btn jit-btn-secondary" onClick={handleCopyJson}>
            {copied ? 'Copied!' : 'Copy JSON'}
          </button>
        </div>
        <input
          type="text"
          className="jit-input"
          style={{ marginTop: 8 }}
          placeholder="Search any field or value..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="jit-card">
        <h3>1. Student Profile ({uniqueProfileRows.length})</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 6 }}>
          {uniqueProfileRows.map(([label, value]) => (
            <div
              key={label}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                borderBottom: '1px solid #f1f5f9',
                paddingBottom: 4,
                gap: 8,
              }}
            >
              <span className="jit-muted">{label}</span>
              <span
                style={{
                  fontWeight: 600,
                  textAlign: 'right',
                  color: value === 'null' ? '#94a3b8' : '#0f172a',
                  fontFamily: value === 'null' ? 'monospace' : 'inherit',
                }}
              >
                {value}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="jit-card">
        <h3>2. Attendance ({data.attendance.overallPercentage}%)</h3>
        <div className="jit-muted" style={{ marginBottom: 6 }}>
          Present: {data.attendance.overallAttended} / Delivered: {data.attendance.overallTotal}
        </div>
        {data.attendance.subjects.length === 0 ? (
          <div className="jit-muted">null</div>
        ) : (
          data.attendance.subjects
            .filter((s) => matches(s.subjectCode, `${s.subjectName} ${s.percentage}`))
            .map((s, idx) => (
              <div
                key={`${s.subjectCode}-${idx}`}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  borderBottom: '1px solid #f1f5f9',
                  padding: '4px 0',
                }}
              >
                <span>
                  {s.subjectCode} ({s.subjectName})
                </span>
                <strong>
                  {s.attendedClasses}/{s.totalClasses} ({s.percentage}%)
                </strong>
              </div>
            ))
        )}
      </div>

      <div className="jit-card">
        <h3>3. CIA Internal Marks ({data.cia.subjects.length})</h3>
        {data.cia.subjects.length === 0 ? (
          <div className="jit-muted">null</div>
        ) : (
          data.cia.subjects
            .filter((s) => matches(s.subjectCode, `${s.subjectName} ${s.totalScored}`))
            .map((s, idx) => (
              <div
                key={`${s.subjectCode}-${idx}`}
                style={{ borderBottom: '1px solid #f1f5f9', padding: '6px 0' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>
                    {s.subjectCode} — {s.subjectName}
                  </strong>
                  <span>
                    {s.totalScored}/{s.totalMax}
                  </span>
                </div>
                {s.assessments.length > 1 && (
                  <div className="jit-muted" style={{ marginTop: 2 }}>
                    {s.assessments
                      .map((a) => `${a.label}: ${a.scoredMarks}/${a.maxMarks}`)
                      .join(' · ')}
                  </div>
                )}
              </div>
            ))
        )}
      </div>

      <div className="jit-card">
        <h3>4. SEA &amp; Exam Applications</h3>
        <div className="jit-muted">
          SEA Subjects: {data.sea.subjects.length} · Exam Applications:{' '}
          {data.examApplications.length}
        </div>
      </div>

      <div className="jit-card">
        <h3>5. Portal Notice Board ({data.circulars.length})</h3>
        {data.circulars.length === 0 ? (
          <div className="jit-muted">null</div>
        ) : (
          data.circulars
            .filter((c) => matches(c.issuedBy, `${c.publishedAt} ${c.content}`))
            .map((c) => (
              <div
                key={c.id}
                style={{ borderBottom: '1px solid #f1f5f9', padding: '6px 0' }}
              >
                <div style={{ fontWeight: 700 }}>
                  {c.issuedBy} ({c.publishedAt})
                </div>
                <div style={{ color: '#334155', marginTop: 2 }}>{c.content}</div>
              </div>
            ))
        )}
      </div>
    </div>
  );
};
