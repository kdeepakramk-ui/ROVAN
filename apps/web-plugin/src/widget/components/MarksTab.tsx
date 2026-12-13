import React, { useEffect, useMemo, useState } from 'react';
import { ExamApplication, ExamPerformance, SubjectAssessment } from '@jit-campus/shared';
import { WidgetApiClient } from '../api';
import {
  computeMarksOverview,
  sortAssessments,
  sortExamApplications,
  sortSubjectsByCode,
} from '../portalOrdering';

interface MarksTabProps {
  api: WidgetApiClient;
}

type Segment = 'CIA' | 'SEA' | 'EXAMS';
type SortMode = 'CODE' | 'HIGHEST' | 'LOWEST';

function subjectPercentage(sub: SubjectAssessment): number {
  if (sub.totalMax <= 0) return 0;
  return Math.round((sub.totalScored / sub.totalMax) * 1000) / 10;
}

function statusBadgeClass(status: SubjectAssessment['gradeStatus']): string {
  if (status === 'PASS') return 'jit-badge-green';
  if (status === 'REAPPEAR') return 'jit-badge-red';
  return 'jit-badge-amber';
}

export const MarksTab: React.FC<MarksTabProps> = ({ api }) => {
  const [segment, setSegment] = useState<Segment>('CIA');
  const [sortMode, setSortMode] = useState<SortMode>('CODE');
  const [search, setSearch] = useState('');
  const [expandedCode, setExpandedCode] = useState<string | null>(null);

  const [cia, setCia] = useState<ExamPerformance | null>(null);
  const [sea, setSea] = useState<ExamPerformance | null>(null);
  const [apps, setApps] = useState<ExamApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      api.getCIAPerformance(),
      api.getSEAPerformance(),
      api.getExamApplications(),
    ])
      .then(([ciaData, seaData, appData]) => {
        setCia(ciaData);
        setSea(seaData);
        setApps(appData);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to load academic marks');
      })
      .finally(() => setLoading(false));
  }, [api]);

  const activePerf = segment === 'CIA' ? cia : sea;
  const overview = useMemo(() => computeMarksOverview(activePerf), [activePerf]);

  const orderedSubjects = useMemo(() => {
    if (!activePerf) return [];
    const q = search.trim().toLowerCase();
    const filtered = activePerf.subjects.filter(
      (s) =>
        !q ||
        s.subjectCode.toLowerCase().includes(q) ||
        s.subjectName.toLowerCase().includes(q)
    );
    if (sortMode === 'HIGHEST') {
      return [...filtered].sort((a, b) => subjectPercentage(b) - subjectPercentage(a));
    }
    if (sortMode === 'LOWEST') {
      return [...filtered].sort((a, b) => subjectPercentage(a) - subjectPercentage(b));
    }
    return sortSubjectsByCode(filtered);
  }, [activePerf, search, sortMode]);

  const orderedApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortExamApplications(apps).filter(
      (app) =>
        !q ||
        app.subjectCode.toLowerCase().includes(q) ||
        app.subjectName.toLowerCase().includes(q) ||
        app.examSession.toLowerCase().includes(q)
    );
  }, [apps, search]);

  if (loading) {
    return <div className="jit-muted">Loading structured marks &amp; exam records...</div>;
  }

  return (
    <div className="jit-form">
      {error && <div className="jit-error">{error}</div>}

      {/* Segment Switcher */}
      <div className="jit-card" style={{ padding: '10px 12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <div>
            <h3 style={{ margin: 0 }}>Marks &amp; Assessments</h3>
            <div className="jit-muted">Structured semester marks, component splits &amp; exam apps</div>
          </div>
          {activePerf?.semester && (
            <span className="jit-badge jit-badge-blue">Sem {activePerf.semester}</span>
          )}
        </div>

        <div className="jit-chips">
          <button
            type="button"
            className={`jit-chip ${segment === 'CIA' ? 'active' : ''}`}
            onClick={() => setSegment('CIA')}
          >
            CIA Internals ({cia?.subjects.length ?? 0})
          </button>
          <button
            type="button"
            className={`jit-chip ${segment === 'SEA' ? 'active' : ''}`}
            onClick={() => setSegment('SEA')}
          >
            SEA Grades ({sea?.subjects.length ?? 0})
          </button>
          <button
            type="button"
            className={`jit-chip ${segment === 'EXAMS' ? 'active' : ''}`}
            onClick={() => setSegment('EXAMS')}
          >
            Exam Apps ({apps.length})
          </button>
        </div>

        <div className="jit-row" style={{ marginTop: 8, alignItems: 'center' }}>
          <input
            type="text"
            className="jit-input"
            placeholder="Filter by course code or subject..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {segment !== 'EXAMS' && (
          <div className="jit-chips" style={{ marginTop: 8 }}>
            <span className="jit-muted" style={{ alignSelf: 'center', marginRight: 2 }}>
              Order:
            </span>
            {(
              [
                ['CODE', 'Course Code'],
                ['HIGHEST', 'Highest %'],
                ['LOWEST', 'Lowest %'],
              ] as Array<[SortMode, string]>
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                className={`jit-chip ${sortMode === mode ? 'active' : ''}`}
                onClick={() => setSortMode(mode)}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {segment !== 'EXAMS' && (
        <>
          {/* KPI Summary Strip */}
          {activePerf && activePerf.subjects.length > 0 && (
            <div className="jit-kpi-grid">
              <div className="jit-kpi-card">
                <div className="jit-kpi-value">
                  {overview.totalScored}/{overview.totalMax}
                </div>
                <div className="jit-kpi-label">{segment} Aggregate</div>
              </div>
              <div className="jit-kpi-card">
                <div className="jit-kpi-value">{overview.percentage}%</div>
                <div className="jit-kpi-label">Score Percentage</div>
              </div>
              <div className="jit-kpi-card">
                <div className="jit-kpi-value">
                  {overview.passedCount}/{activePerf.subjects.length}
                </div>
                <div className="jit-kpi-label">Above Threshold</div>
              </div>
              <div className="jit-kpi-card">
                <div className="jit-kpi-value">
                  {activePerf.cgpa !== null && activePerf.cgpa !== undefined
                    ? activePerf.cgpa
                    : 'null'}
                </div>
                <div className="jit-kpi-label">CGPA</div>
              </div>
            </div>
          )}

          {/* Structured Summary Matrix Table */}
          {orderedSubjects.length === 0 ? (
            <div className="jit-card">
              <div className="jit-muted">
                No {segment} marks available matching this filter.
              </div>
            </div>
          ) : (
            <>
              <div className="jit-card" style={{ padding: 0, overflow: 'hidden' }}>
                <div
                  style={{
                    padding: '10px 12px',
                    borderBottom: '1px solid #e2e8f0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <strong style={{ fontSize: 13 }}>
                    Subject Marks Overview ({orderedSubjects.length})
                  </strong>
                  <span className="jit-muted" style={{ fontSize: 11 }}>
                    Click any row to highlight breakdown
                  </span>
                </div>
                <div className="jit-table-wrap">
                  <table className="jit-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Subject</th>
                        <th style={{ textAlign: 'right' }}>Marks</th>
                        <th style={{ textAlign: 'right' }}>%</th>
                        <th style={{ textAlign: 'center' }}>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orderedSubjects.map((sub) => {
                        const pct = subjectPercentage(sub);
                        return (
                          <tr
                            key={sub.subjectCode}
                            onClick={() =>
                              setExpandedCode(
                                expandedCode === sub.subjectCode ? null : sub.subjectCode
                              )
                            }
                            style={{ cursor: 'pointer' }}
                          >
                            <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                              {sub.subjectCode}
                            </td>
                            <td>{sub.subjectName}</td>
                            <td style={{ textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>
                              {sub.totalScored}/{sub.totalMax}
                            </td>
                            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{pct}%</td>
                            <td style={{ textAlign: 'center' }}>
                              <span className={`jit-badge ${statusBadgeClass(sub.gradeStatus)}`}>
                                {sub.gradeStatus}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Detailed Ordered Component Cards */}
              {orderedSubjects.map((sub) => {
                const pct = subjectPercentage(sub);
                const sortedParts = sortAssessments(sub.assessments);
                const isHighlighted = expandedCode === sub.subjectCode;
                return (
                  <div
                    key={`card-${sub.subjectCode}`}
                    className="jit-card"
                    style={
                      isHighlighted
                        ? { borderColor: '#0f766e', boxShadow: '0 0 0 2px rgba(15,118,110,0.14)' }
                        : undefined
                    }
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        gap: 8,
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>
                          {sub.subjectCode} — {sub.subjectName}
                        </div>
                        <div className="jit-muted" style={{ fontSize: 11 }}>
                          Credits: {sub.credits} • Overall: {pct}%
                        </div>
                      </div>
                      <span className={`jit-badge ${statusBadgeClass(sub.gradeStatus)}`}>
                        {sub.totalScored} / {sub.totalMax}
                      </span>
                    </div>

                    <div className="jit-progress" style={{ marginTop: 8 }}>
                      <div
                        className="jit-progress-fill"
                        style={{
                          width: `${Math.min(100, Math.max(0, pct))}%`,
                          background: sub.gradeStatus === 'REAPPEAR' ? '#dc2626' : '#0f766e',
                        }}
                      />
                    </div>

                    <div className="jit-table-wrap" style={{ marginTop: 8 }}>
                      <table className="jit-table jit-table-compact">
                        <thead>
                          <tr>
                            <th>Assessment Component</th>
                            <th style={{ textAlign: 'right' }}>Scored</th>
                            <th style={{ textAlign: 'right' }}>Max</th>
                            <th style={{ textAlign: 'right' }}>%</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sortedParts.map((part) => {
                            const partPct =
                              part.maxMarks > 0
                                ? Math.round((part.scoredMarks / part.maxMarks) * 1000) / 10
                                : 0;
                            return (
                              <tr key={part.label}>
                                <td>{part.label}</td>
                                <td style={{ textAlign: 'right', fontWeight: 600 }}>
                                  {part.scoredMarks}
                                </td>
                                <td style={{ textAlign: 'right' }}>{part.maxMarks}</td>
                                <td style={{ textAlign: 'right' }}>{partPct}%</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </>
          )}
        </>
      )}

      {segment === 'EXAMS' && (
        <>
          {orderedApps.length === 0 ? (
            <div className="jit-card">
              <div className="jit-muted">No exam application records found.</div>
            </div>
          ) : (
            <div className="jit-card" style={{ padding: 0, overflow: 'hidden' }}>
              <div className="jit-table-wrap">
                <table className="jit-table">
                  <thead>
                    <tr>
                      <th>Sem</th>
                      <th>Course</th>
                      <th>Type</th>
                      <th style={{ textAlign: 'right' }}>Fee</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orderedApps.map((app) => (
                      <tr key={app.id}>
                        <td>{app.semester}</td>
                        <td>
                          <div style={{ fontWeight: 700 }}>{app.subjectCode}</div>
                          <div className="jit-muted" style={{ fontSize: 11 }}>
                            {app.subjectName}
                          </div>
                        </td>
                        <td>{app.examType}</td>
                        <td style={{ textAlign: 'right' }}>₹{app.feeAmountInr}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span
                            className={`jit-badge ${
                              app.paymentStatus === 'PAID' ? 'jit-badge-green' : 'jit-badge-amber'
                            }`}
                          >
                            {app.paymentStatus}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
