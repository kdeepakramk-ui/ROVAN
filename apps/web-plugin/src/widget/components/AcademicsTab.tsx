import React, { useEffect, useState } from 'react';
import { ExamApplication, ExamPerformance } from '@jit-campus/shared';
import { WidgetApiClient } from '../api';

interface AcademicsTabProps {
  api: WidgetApiClient;
}

type Segment = 'CIA' | 'SEA' | 'EXAMS';

export const AcademicsTab: React.FC<AcademicsTabProps> = ({ api }) => {
  const [segment, setSegment] = useState<Segment>('CIA');
  const [cia, setCia] = useState<ExamPerformance | null>(null);
  const [sea, setSea] = useState<ExamPerformance | null>(null);
  const [apps, setApps] = useState<ExamApplication[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
      });
  }, [api]);

  const activePerf = segment === 'CIA' ? cia : sea;

  return (
    <div className="jit-form">
      {error && <div className="jit-error">{error}</div>}

      <div className="jit-chips">
        {(['CIA', 'SEA', 'EXAMS'] as Segment[]).map((seg) => (
          <button
            key={seg}
            type="button"
            className={`jit-chip ${segment === seg ? 'active' : ''}`}
            onClick={() => setSegment(seg)}
          >
            {seg === 'EXAMS' ? 'Exam Apps' : `${seg} Marks`}
          </button>
        ))}
      </div>

      {segment !== 'EXAMS' && activePerf && (
        <>
          {activePerf.subjects.length === 0 ? (
            <div className="jit-card">
              <div className="jit-muted">No {segment} records available for this session.</div>
            </div>
          ) : (
            activePerf.subjects.map((sub, idx) => (
              <div key={`${sub.subjectCode}-${idx}`} className="jit-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <strong>
                    {sub.subjectCode} — {sub.subjectName}
                  </strong>
                  <span className="jit-badge jit-badge-blue">
                    {sub.totalScored} / {sub.totalMax}
                  </span>
                </div>
                {sub.assessments.map((a) => (
                  <div
                    key={a.label}
                    className="jit-muted"
                    style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}
                  >
                    <span>{a.label}</span>
                    <span>
                      {a.scoredMarks} / {a.maxMarks}
                    </span>
                  </div>
                ))}
              </div>
            ))
          )}
        </>
      )}

      {segment === 'EXAMS' && (
        <>
          {apps.length === 0 ? (
            <div className="jit-card">
              <div className="jit-muted">No exam application records.</div>
            </div>
          ) : (
            apps.map((app) => (
              <div key={app.id} className="jit-card">
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong>
                    {app.subjectCode} — {app.subjectName}
                  </strong>
                  <span className="jit-badge jit-badge-green">{app.paymentStatus}</span>
                </div>
                <div className="jit-muted" style={{ marginTop: 4 }}>
                  {app.examSession} • Fee ₹{app.feeAmountInr}
                </div>
              </div>
            ))
          )}
        </>
      )}
    </div>
  );
};
