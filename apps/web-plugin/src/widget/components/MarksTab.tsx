import React, { useEffect, useMemo, useState } from 'react';
import {
  ExamApplication,
  ExamPerformance,
  SemesterMarks,
  SubjectAssessment,
} from '@jit-campus/shared';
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

function resolveSemesterView(
  perf: ExamPerformance | null,
  selectedSem: number | null
): {
  semester: number | null;
  subjects: SubjectAssessment[];
  cgpa: number | null | undefined;
  academicYear: string | null | undefined;
} {
  if (!perf) {
    return { semester: selectedSem, subjects: [], cgpa: null, academicYear: null };
  }
  if (selectedSem === null) {
    return {
      semester: perf.semester,
      subjects: perf.subjects,
      cgpa: perf.cgpa,
      academicYear: perf.academicYear,
    };
  }
  const matched: SemesterMarks | undefined = perf.semesterRecords?.find(
    (r) => r.semester === selectedSem
  );
  if (matched) {
    return {
      semester: matched.semester,
      subjects: matched.subjects,
      cgpa: matched.cgpa ?? perf.cgpa,
      academicYear: matched.academicYear ?? perf.academicYear,
    };
  }
  if (perf.semester === selectedSem) {
    return {
      semester: perf.semester,
      subjects: perf.subjects,
      cgpa: perf.cgpa,
      academicYear: perf.academicYear,
    };
  }
  return { semester: selectedSem, subjects: [], cgpa: null, academicYear: null };
}

export const MarksTab: React.FC<MarksTabProps> = ({ api }) => {
  const [segment, setSegment] = useState<Segment>('CIA');
  const [selectedSemester, setSelectedSemester] = useState<number | null>(null);
  const [sortMode, setSortMode] = useState<SortMode>('CODE');
  const [search, setSearch] = useState('');
  const [expandedCode, setExpandedCode] = useState<string | null>(null);

  const [cia, setCia] = useState<ExamPerformance | null>(null);
  const [sea, setSea] = useState<ExamPerformance | null>(null);
  const [apps, setApps] = useState<ExamApplication[]>([]);
  const [profileSem, setProfileSem] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    Promise.all([
      api.getCIAPerformance(),
      api.getSEAPerformance(),
      api.getExamApplications(),
      api.getProfile().catch(() => null),
    ])
      .then(([ciaData, seaData, appData, prof]) => {
        setCia(ciaData);
        setSea(seaData);
        setApps(appData);
        setProfileSem(prof?.semester ?? null);
        const initialSem =
          ciaData.semesterRecords?.[0]?.semester ??
          ciaData.semester ??
          seaData.semesterRecords?.[0]?.semester ??
          seaData.semester ??
          prof?.semester ??
          null;
        setSelectedSemester(initialSem);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to load academic marks');
      })
      .finally(() => setLoading(false));
  }, [api]);

  const availableSemesters = useMemo(() => {
    const semSet = new Set<number>();
    const maxSem = Math.max(
      profileSem ?? 0,
      cia?.semester ?? 0,
      sea?.semester ?? 0,
      ...(cia?.semesterRecords?.map((r) => r.semester) ?? [0]),
      ...(sea?.semesterRecords?.map((r) => r.semester) ?? [0]),
      ...(apps.map((a) => a.semester) ?? [0])
    );
    for (let s = 1; s <= maxSem; s++) {
      semSet.add(s);
    }
    if (semSet.size === 0) {
      return [];
    }
    return Array.from(semSet).sort((a, b) => b - a);
  }, [profileSem, cia, sea, apps]);

  const activePerf = segment === 'CIA' ? cia : sea;

  const handleSegmentChange = (nextSeg: Segment) => {
    setSegment(nextSeg);
    if (nextSeg === 'CIA') {
      const hasCurrent =
        selectedSemester !== null &&
        (cia?.semester === selectedSemester ||
          cia?.semesterRecords?.some((r) => r.semester === selectedSemester));
      if (!hasCurrent) {
        const bestCiaSem = cia?.semesterRecords?.[0]?.semester ?? cia?.semester ?? selectedSemester;
        setSelectedSemester(bestCiaSem);
      }
    } else if (nextSeg === 'SEA') {
      const hasCurrent =
        selectedSemester !== null &&
        (sea?.semester === selectedSemester ||
          sea?.semesterRecords?.some((r) => r.semester === selectedSemester));
      if (!hasCurrent) {
        const bestSeaSem = sea?.semesterRecords?.[0]?.semester ?? sea?.semester ?? selectedSemester;
        setSelectedSemester(bestSeaSem);
      }
    }
  };

  const semesterView = useMemo(
    () => resolveSemesterView(activePerf, selectedSemester),
    [activePerf, selectedSemester]
  );

  const syntheticPerfForStats = useMemo<ExamPerformance | null>(() => {
    if (!activePerf) return null;
    return {
      ...activePerf,
      semester: semesterView.semester,
      cgpa: semesterView.cgpa,
      academicYear: semesterView.academicYear ?? null,
      subjects: semesterView.subjects,
    };
  }, [activePerf, semesterView]);

  const overview = useMemo(
    () => computeMarksOverview(syntheticPerfForStats),
    [syntheticPerfForStats]
  );

  const orderedSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = semesterView.subjects.filter(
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
  }, [semesterView.subjects, search, sortMode]);

  const orderedApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortExamApplications(apps).filter((app) => {
      if (selectedSemester !== null && app.semester !== selectedSemester) {
        return false;
      }
      return (
        !q ||
        app.subjectCode.toLowerCase().includes(q) ||
        app.subjectName.toLowerCase().includes(q) ||
        app.examSession.toLowerCase().includes(q)
      );
    });
  }, [apps, search, selectedSemester]);

  if (loading) {
    return <div className="jit-muted">Loading structured marks &amp; exam records...</div>;
  }

  return (
    <div className="jit-form" style={{ gap: 14 }}>
      {error && <div className="jit-error">{error}</div>}

      {/* Top Controls + Semester Switcher Card */}
      <div className="jit-card">
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <div className="jit-chips">
            <button
              type="button"
              className={`jit-chip ${segment === 'CIA' ? 'active' : ''}`}
              onClick={() => handleSegmentChange('CIA')}
            >
              CIA Internals ({cia?.subjects.length ?? 0})
            </button>
            <button
              type="button"
              className={`jit-chip ${segment === 'SEA' ? 'active' : ''}`}
              onClick={() => handleSegmentChange('SEA')}
            >
              SEA Grades ({sea?.subjects.length ?? 0})
            </button>
            <button
              type="button"
              className={`jit-chip ${segment === 'EXAMS' ? 'active' : ''}`}
              onClick={() => handleSegmentChange('EXAMS')}
            >
              Exam Apps ({apps.length})
            </button>
          </div>

          {availableSemesters.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <label className="jit-muted" htmlFor="marks-sem-select" style={{ fontWeight: 600 }}>
                Semester:
              </label>
              <select
                id="marks-sem-select"
                className="jit-select"
                style={{ width: 'auto', minWidth: 135 }}
                value={selectedSemester ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedSemester(val ? Number.parseInt(val, 10) : null);
                }}
              >
                {segment === 'EXAMS' && <option value="">All Semesters</option>}
                {availableSemesters.map((sem) => {
                  const hasCia =
                    cia?.semester === sem ||
                    cia?.semesterRecords?.some((r) => r.semester === sem);
                  const hasSea =
                    sea?.semester === sem ||
                    sea?.semesterRecords?.some((r) => r.semester === sem);
                  const hasData = segment === 'CIA' ? hasCia : segment === 'SEA' ? hasSea : true;
                  return (
                    <option key={sem} value={sem}>
                      Semester {sem}
                      {!hasData && segment !== 'EXAMS' ? ' (No data)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          )}
        </div>

        {availableSemesters.length > 1 && (
          <div className="jit-chips" style={{ marginTop: 10 }}>
            <span className="jit-muted" style={{ alignSelf: 'center', marginRight: 2 }}>
              Quick Sem:
            </span>
            {availableSemesters.map((sem) => (
              <button
                key={`sem-pill-${sem}`}
                type="button"
                className={`jit-chip ${selectedSemester === sem ? 'active' : ''}`}
                onClick={() => setSelectedSemester(sem)}
              >
                Sem {sem}
              </button>
            ))}
          </div>
        )}

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 10,
            marginTop: 10,
            alignItems: 'center',
          }}
        >
          <input
            type="text"
            className="jit-input"
            style={{ flex: 1, minWidth: 220 }}
            placeholder="Filter by course code or subject name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {segment !== 'EXAMS' && (
            <div className="jit-chips">
              {(
                [
                  ['CODE', 'Code (A-Z)'],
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
      </div>

      {segment !== 'EXAMS' && (
        <>
          {semesterView.subjects.length > 0 && (
            <div className="jit-kpi-grid">
              <div className="jit-kpi-card">
                <div className="jit-kpi-value">
                  {overview.totalScored}/{overview.totalMax}
                </div>
                <div className="jit-kpi-label">
                  {segment} Sem {semesterView.semester ?? 'null'} Total
                </div>
              </div>
              <div className="jit-kpi-card">
                <div className="jit-kpi-value">{overview.percentage}%</div>
                <div className="jit-kpi-label">Score Percentage</div>
              </div>
              <div className="jit-kpi-card">
                <div className="jit-kpi-value">
                  {overview.passedCount}/{semesterView.subjects.length}
                </div>
                <div className="jit-kpi-label">Above Threshold</div>
              </div>
              <div className="jit-kpi-card">
                <div className="jit-kpi-value">
                  {semesterView.cgpa !== null && semesterView.cgpa !== undefined
                    ? semesterView.cgpa
                    : 'null'}
                </div>
                <div className="jit-kpi-label">CGPA</div>
              </div>
            </div>
          )}

          {orderedSubjects.length === 0 ? (
            <div className="jit-card">
              <div className="jit-muted">
                No {segment} records published on ROVAN for{' '}
                {selectedSemester ? `Semester ${selectedSemester}` : 'this filter'}.
              </div>
            </div>
          ) : (
            <>
              <div className="jit-card" style={{ padding: 0, overflow: 'hidden' }}>
                <div
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid var(--jit-border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <strong style={{ fontSize: 13 }}>
                    Sem {semesterView.semester ?? 'null'} • Subject Marks Summary (
                    {orderedSubjects.length})
                  </strong>
                  <span className="jit-muted" style={{ fontSize: 11 }}>
                    Click a row to highlight its breakdown card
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

              <div className="jit-bento-grid">
                {orderedSubjects.map((sub) => {
                  const pct = subjectPercentage(sub);
                  const sortedParts = sortAssessments(sub.assessments);
                  const isHighlighted = expandedCode === sub.subjectCode;
                  return (
                    <div
                      key={`card-${sub.subjectCode}`}
                      className="jit-card jit-col-6"
                      style={
                        isHighlighted
                          ? {
                              borderColor: 'var(--jit-accent)',
                              boxShadow: '0 0 0 2px var(--jit-accent-soft)',
                            }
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
                          <div style={{ fontWeight: 700 }}>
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

                      <div className="jit-progress" style={{ marginTop: 10 }}>
                        <div
                          className="jit-progress-fill"
                          style={{
                            width: `${Math.min(100, Math.max(0, pct))}%`,
                            background:
                              sub.gradeStatus === 'REAPPEAR' ? '#ef4444' : 'var(--jit-accent)',
                          }}
                        />
                      </div>

                      <div className="jit-table-wrap" style={{ marginTop: 10 }}>
                        <table className="jit-table jit-table-compact">
                          <thead>
                            <tr>
                              <th>Component</th>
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
              </div>
            </>
          )}
        </>
      )}

      {segment === 'EXAMS' && (
        <>
          {orderedApps.length === 0 ? (
            <div className="jit-card">
              <div className="jit-muted">
                No exam application records found
                {selectedSemester ? ` for Semester ${selectedSemester}` : ''}.
              </div>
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
