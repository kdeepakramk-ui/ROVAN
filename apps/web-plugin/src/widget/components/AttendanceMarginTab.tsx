import React, { useEffect, useState } from 'react';
import { AttendanceRecord, calculateAttendanceMargin } from '@jit-campus/shared';
import { WidgetApiClient } from '../api';
import { sortAttendanceSubjects } from '../portalOrdering';

interface AttendanceMarginTabProps {
  api: WidgetApiClient;
}

const AttendanceRing: React.FC<{ percentage: number; isSafe: boolean }> = ({
  percentage,
  isSafe,
}) => {
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, percentage));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <svg width="112" height="112" viewBox="0 0 112 112" aria-label={`Attendance ${percentage}%`}>
      <circle
        cx="56"
        cy="56"
        r={radius}
        fill="none"
        stroke="var(--jit-border)"
        strokeWidth="10"
      />
      <circle
        cx="56"
        cy="56"
        r={radius}
        fill="none"
        stroke={isSafe ? 'var(--jit-accent)' : '#ef4444'}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform="rotate(-90 56 56)"
      />
      <text
        x="56"
        y="53"
        textAnchor="middle"
        fill="var(--jit-text)"
        fontSize="18"
        fontWeight="800"
      >
        {percentage}%
      </text>
      <text x="56" y="70" textAnchor="middle" fill="var(--jit-muted)" fontSize="10" fontWeight="600">
        {isSafe ? 'ELIGIBLE' : 'SHORTAGE'}
      </text>
    </svg>
  );
};

export const AttendanceMarginTab: React.FC<AttendanceMarginTabProps> = ({ api }) => {
  const [record, setRecord] = useState<AttendanceRecord | null>(null);
  const [attendedInput, setAttendedInput] = useState(0);
  const [totalInput, setTotalInput] = useState(0);
  const [targetPct, setTargetPct] = useState(75);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getAttendance()
      .then((data) => {
        setRecord(data);
        setAttendedInput(data.overallAttended);
        setTotalInput(data.overallTotal);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Unable to load synced attendance');
      });
  }, [api]);

  const margin = calculateAttendanceMargin(attendedInput, totalInput, targetPct);

  return (
    <div className="jit-form" style={{ gap: 14 }}>
      {error && <div className="jit-error">{error}</div>}

      <div className="jit-bento-grid">
        <div className="jit-card jit-col-8">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div>
              <h3 style={{ margin: 0 }}>What-If Attendance Simulator</h3>
              <div className="jit-muted">
                Anna University / JIT {targetPct}% Eligibility (synced daily at 09:00 AM)
              </div>
            </div>
            <button
              type="button"
              className="jit-btn jit-btn-secondary"
              onClick={() => {
                if (record) {
                  setAttendedInput(record.overallAttended);
                  setTotalInput(record.overallTotal);
                  setTargetPct(75);
                }
              }}
            >
              Reset to Live
            </button>
          </div>

          <div className="jit-row">
            <div style={{ flex: 1 }}>
              <label className="jit-muted">Attended Hours</label>
              <input
                type="number"
                className="jit-input"
                value={attendedInput}
                min={0}
                onChange={(e) => setAttendedInput(Number(e.target.value) || 0)}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label className="jit-muted">Delivered Hours</label>
              <input
                type="number"
                className="jit-input"
                value={totalInput}
                min={0}
                onChange={(e) => setTotalInput(Number(e.target.value) || 0)}
              />
            </div>
            <div style={{ flex: 1 }}>
              <label className="jit-muted">Target %</label>
              <input
                type="number"
                className="jit-input"
                value={targetPct}
                min={50}
                max={95}
                onChange={(e) => setTargetPct(Number(e.target.value) || 75)}
              />
            </div>
          </div>

          {totalInput > 0 ? (
            <div
              className={margin.isSafe ? 'jit-success' : 'jit-error'}
              style={{ marginTop: 12 }}
            >
              <div style={{ fontWeight: 700, fontSize: 14 }}>
                {margin.currentPercentage}% ({margin.isSafe ? 'SAFE MARGIN' : 'SHORTAGE RISK'})
              </div>
              <div style={{ marginTop: 3 }}>
                {margin.isSafe
                  ? `You can miss up to ${margin.canMissClasses} upcoming hour(s) and stay >= ${targetPct}%.`
                  : `Attend ${margin.classesNeeded} consecutive hour(s) to recover to ${targetPct}%.`}
              </div>
            </div>
          ) : (
            <div className="jit-muted" style={{ marginTop: 12 }}>
              No attendance hours synced yet. Auto-sync runs daily at 09:00 AM, or open{' '}
              <strong>Settings &amp; Sync</strong>.
            </div>
          )}
        </div>

        <div
          className="jit-card jit-col-4"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <AttendanceRing percentage={margin.currentPercentage} isSafe={margin.isSafe} />
          <div className="jit-muted" style={{ textAlign: 'center' }}>
            Sem {record?.semester ?? 'null'} • {attendedInput}/{totalInput} hrs
          </div>
        </div>
      </div>

      {record && record.subjects.length > 0 && (
        <div className="jit-bento-grid">
          {sortAttendanceSubjects(record.subjects).map((sub) => {
            const subMargin = calculateAttendanceMargin(
              sub.attendedClasses,
              sub.totalClasses,
              targetPct
            );
            return (
              <div key={sub.subjectCode} className="jit-card jit-col-6">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {sub.subjectCode} — {sub.subjectName}
                    </div>
                    <div className="jit-muted">
                      {sub.attendedClasses}/{sub.totalClasses} hrs delivered
                    </div>
                  </div>
                  <span
                    className={`jit-badge ${subMargin.isSafe ? 'jit-badge-green' : 'jit-badge-red'}`}
                  >
                    {sub.percentage}%
                  </span>
                </div>
                <div className="jit-progress" style={{ marginTop: 10 }}>
                  <div
                    className="jit-progress-fill"
                    style={{
                      width: `${Math.min(100, sub.percentage)}%`,
                      background: subMargin.isSafe ? 'var(--jit-accent)' : '#ef4444',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
