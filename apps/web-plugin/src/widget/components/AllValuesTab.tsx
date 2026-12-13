import React, { useEffect, useMemo, useState } from 'react';
import { PortalAllValuesResponse, WidgetApiClient } from '../api';
import {
  groupProfileFields,
  sortAssessments,
  sortAttendanceSubjects,
  sortCircularsNewestFirst,
  sortExamApplications,
  sortSubjectsByCode,
} from '../portalOrdering';

interface AllValuesTabProps {
  api: WidgetApiClient;
  onRequireRelogin?: () => void;
}

type SectionFilter = 'ALL' | 'PROFILE' | 'ATTENDANCE' | 'MARKS' | 'EXAMS' | 'NOTICES';

export const AllValuesTab: React.FC<AllValuesTabProps> = ({ api, onRequireRelogin }) => {
  const [data, setData] = useState<PortalAllValuesResponse | null>(null);
  const [query, setQuery] = useState('');
  const [section, setSection] = useState<SectionFilter>('ALL');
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

  const q = query.trim().toLowerCase();
  const matches = (label: string, value: string) =>
    !q || label.toLowerCase().includes(q) || value.toLowerCase().includes(q);

  const groupedProfile = useMemo(() => {
    if (!data) return [];
    return groupProfileFields(data.profile)
      .map((g) => ({
        ...g,
        rows: g.rows.filter((r) => matches(r.label, r.value)),
      }))
      .filter((g) => g.rows.length > 0);
  }, [data, q]);

  const orderedAttendance = useMemo(
    () => (data ? sortAttendanceSubjects(data.attendance.subjects) : []),
    [data]
  );

  const orderedCiaSubjects = useMemo(
    () => (data ? sortSubjectsByCode(data.cia.subjects) : []),
    [data]
  );

  const orderedSeaSubjects = useMemo(
    () => (data ? sortSubjectsByCode(data.sea.subjects) : []),
    [data]
  );

  const orderedApps = useMemo(
    () => (data ? sortExamApplications(data.examApplications) : []),
    [data]
  );

  const orderedCirculars = useMemo(
    () => (data ? sortCircularsNewestFirst(data.circulars) : []),
    [data]
  );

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

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const showSection = (target: SectionFilter) => section === 'ALL' || section === target;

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
            <h3 style={{ margin: 0 }}>Structured Portal Directory</h3>
            <div className="jit-muted">
              Ordered by section, semester, and course code (missing fields = null)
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
          placeholder="Search any field, subject code, mark, or notice..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="jit-chips" style={{ marginTop: 8 }}>
          {(
            [
              ['ALL', 'All Sections'],
              ['PROFILE', '1. Profile'],
              ['ATTENDANCE', '2. Attendance'],
              ['MARKS', '3. Marks'],
              ['EXAMS', '4. Exam Apps'],
              ['NOTICES', '5. Notices'],
            ] as Array<[SectionFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`jit-chip ${section === key ? 'active' : ''}`}
              onClick={() => setSection(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION 1: PROFILE */}
      {showSection('PROFILE') && (
        <div className="jit-form">
          {groupedProfile.map((group) => (
            <div key={group.id} className="jit-card">
              <h3>
                Profile • {group.title} ({group.rows.length})
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginTop: 6 }}>
                {group.rows.map((row) => (
                  <div
                    key={row.label}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      borderBottom: '1px solid #f1f5f9',
                      paddingBottom: 4,
                      gap: 8,
                    }}
                  >
                    <span className="jit-muted">{row.label}</span>
                    <span
                      style={{
                        fontWeight: 600,
                        textAlign: 'right',
                        color: row.value === 'null' ? '#94a3b8' : '#0f172a',
                        fontFamily: row.value === 'null' ? 'monospace' : 'inherit',
                      }}
                    >
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* SECTION 2: ATTENDANCE */}
      {showSection('ATTENDANCE') && (
        <div className="jit-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '10px 12px', borderBottom: '1px solid #e2e8f0' }}>
            <h3 style={{ margin: 0 }}>
              Attendance — Sem {data.attendance.semester ?? 'null'} ({data.attendance.overallPercentage}%)
            </h3>
            <div className="jit-muted">
              Present: {data.attendance.overallAttended} / Delivered: {data.attendance.overallTotal}
            </div>
          </div>

          {orderedAttendance.length === 0 ? (
            <div className="jit-muted" style={{ padding: 12 }}>
              null
            </div>
          ) : (
            <div className="jit-table-wrap">
              <table className="jit-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Subject</th>
                    <th style={{ textAlign: 'right' }}>Attended / Total</th>
                    <th style={{ textAlign: 'right' }}>%</th>
                  </tr>
                </thead>
                <tbody>
                  {orderedAttendance
                    .filter((s) => matches(s.subjectCode, `${s.subjectName} ${s.percentage}`))
                    .map((s) => (
                      <tr key={s.subjectCode}>
                        <td style={{ fontWeight: 700 }}>{s.subjectCode}</td>
                        <td>{s.subjectName}</td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          {s.attendedClasses}/{s.totalClasses}
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 700 }}>{s.percentage}%</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: MARKS (CIA + SEA) */}
      {showSection('MARKS') && (
        <div className="jit-form">
          <div className="jit-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '10px 12px', borderBottom: '1px solid #e2e8f0' }}>
              <h3 style={{ margin: 0 }}>
                CIA Internal Marks — Sem {data.cia.semester ?? 'null'} ({orderedCiaSubjects.length})
              </h3>
            </div>
            {orderedCiaSubjects.length === 0 ? (
              <div className="jit-muted" style={{ padding: 12 }}>
                null
              </div>
            ) : (
              <div className="jit-table-wrap">
                <table className="jit-table">
                  <thead>
                    <tr>
                      <th>Course</th>
                      <th>Component Breakdown</th>
                      <th style={{ textAlign: 'right' }}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderedCiaSubjects
                      .filter((s) => matches(s.subjectCode, `${s.subjectName} ${s.totalScored}`))
                      .map((s) => (
                        <tr key={s.subjectCode}>
                          <td style={{ verticalAlign: 'top' }}>
                            <div style={{ fontWeight: 700 }}>{s.subjectCode}</div>
                            <div className="jit-muted" style={{ fontSize: 11 }}>
                              {s.subjectName}
                            </div>
                          </td>
                          <td style={{ fontSize: 11, color: '#334155' }}>
                            {sortAssessments(s.assessments)
                              .map((a) => `${a.label}: ${a.scoredMarks}/${a.maxMarks}`)
                              .join(' · ')}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>
                            {s.totalScored}/{s.totalMax}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="jit-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '10px 12px', borderBottom: '1px solid #e2e8f0' }}>
              <h3 style={{ margin: 0 }}>
                SEA End-Sem Marks — Sem {data.sea.semester ?? 'null'} ({orderedSeaSubjects.length})
              </h3>
            </div>
            {orderedSeaSubjects.length === 0 ? (
              <div className="jit-muted" style={{ padding: 12 }}>
                null
              </div>
            ) : (
              <div className="jit-table-wrap">
                <table className="jit-table">
                  <thead>
                    <tr>
                      <th>Course</th>
                      <th style={{ textAlign: 'right' }}>Total</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderedSeaSubjects
                      .filter((s) => matches(s.subjectCode, `${s.subjectName} ${s.totalScored}`))
                      .map((s) => (
                        <tr key={s.subjectCode}>
                          <td>
                            <div style={{ fontWeight: 700 }}>{s.subjectCode}</div>
                            <div className="jit-muted" style={{ fontSize: 11 }}>
                              {s.subjectName}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700 }}>
                            {s.totalScored}/{s.totalMax}
                          </td>
                          <td style={{ textAlign: 'center' }}>{s.gradeStatus}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 4: EXAM APPLICATIONS */}
      {showSection('EXAMS') && (
        <div className="jit-card">
          <h3>Exam Applications ({orderedApps.length})</h3>
          {orderedApps.length === 0 ? (
            <div className="jit-muted">null</div>
          ) : (
            <div className="jit-table-wrap">
              <table className="jit-table">
                <thead>
                  <tr>
                    <th>Sem</th>
                    <th>Course</th>
                    <th>Type</th>
                    <th style={{ textAlign: 'right' }}>Fee</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orderedApps
                    .filter((a) => matches(a.subjectCode, `${a.subjectName} ${a.examSession}`))
                    .map((a) => (
                      <tr key={a.id}>
                        <td>{a.semester}</td>
                        <td>
                          <strong>{a.subjectCode}</strong> — {a.subjectName}
                        </td>
                        <td>{a.examType}</td>
                        <td style={{ textAlign: 'right' }}>₹{a.feeAmountInr}</td>
                        <td>{a.paymentStatus}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SECTION 5: NOTICES */}
      {showSection('NOTICES') && (
        <div className="jit-card">
          <h3>Portal Notice Board ({orderedCirculars.length})</h3>
          {orderedCirculars.length === 0 ? (
            <div className="jit-muted">null</div>
          ) : (
            orderedCirculars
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
      )}
    </div>
  );
};
