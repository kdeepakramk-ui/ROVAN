import React, { useEffect, useState } from 'react';
import {
  AttendanceRecord,
  calculateAttendanceMargin,
  JIT_CAMPUS_COORDS,
} from '@jit-campus/shared';
import { WidgetApiClient } from '../api';

interface AttendanceMarginTabProps {
  api: WidgetApiClient;
}

export const AttendanceMarginTab: React.FC<AttendanceMarginTabProps> = ({ api }) => {
  const [record, setRecord] = useState<AttendanceRecord | null>(null);
  const [attendedInput, setAttendedInput] = useState(0);
  const [totalInput, setTotalInput] = useState(0);
  const [targetPct, setTargetPct] = useState(75);
  const [checkInMsg, setCheckInMsg] = useState<string | null>(null);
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

  const handleCampusCheckIn = async () => {
    setError(null);
    setCheckInMsg(null);
    try {
      const res = await api.checkInCampus(
        JIT_CAMPUS_COORDS.latitude,
        JIT_CAMPUS_COORDS.longitude,
        'Checked in via Web Plugin'
      );
      setCheckInMsg(
        `Verified within JIT Geo-Fence (${res.distanceMeters}m from campus center).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Geo-fence check-in failed');
    }
  };

  return (
    <div className="jit-form">
      {error && <div className="jit-error">{error}</div>}
      {checkInMsg && <div className="jit-success">{checkInMsg}</div>}

      <div className="jit-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ margin: 0 }}>Attendance Margin Calculator</h3>
            <div className="jit-muted">Anna University / JIT {targetPct}% Eligibility</div>
          </div>
          <button type="button" className="jit-btn jit-btn-primary" onClick={handleCampusCheckIn}>
            Campus Check-In
          </button>
        </div>

        <div className="jit-row" style={{ marginTop: 10 }}>
          <div style={{ flex: 1 }}>
            <label className="jit-muted">Attended</label>
            <input
              type="number"
              className="jit-input"
              value={attendedInput}
              min={0}
              onChange={(e) => setAttendedInput(Number(e.target.value) || 0)}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label className="jit-muted">Total Hours</label>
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
            style={{
              marginTop: 10,
              padding: 10,
              borderRadius: 8,
              background: margin.isSafe ? '#f0fdf4' : '#fef2f2',
              border: `1px solid ${margin.isSafe ? '#bbf7d0' : '#fecaca'}`,
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 15 }}>
              Current: {margin.currentPercentage}% ({margin.isSafe ? 'SAFE' : 'SHORTAGE RISK'})
            </div>
            <div style={{ marginTop: 2 }}>
              {margin.isSafe
                ? `You can safely miss ${margin.canMissClasses} upcoming class(es) and stay >= ${targetPct}%.`
                : `Attend ${margin.classesNeeded} consecutive class(es) to recover to ${targetPct}%.`}
            </div>
          </div>
        ) : (
          <div className="jit-muted" style={{ marginTop: 10 }}>
            No portal attendance synced yet. Sign in on{' '}
            <code>jitsriperumbudur.org/studentlogin/</code> and click <strong>Sync Portal</strong>,
            or enter hours above.
          </div>
        )}
      </div>

      {record && record.subjects.length > 0 && (
        <div className="jit-card">
          <h3>Subject Breakdown (Sem {record.semester})</h3>
          <div className="jit-muted" style={{ marginBottom: 8 }}>
            Roll / Reg No: {record.registerNumber ?? 'null'} • Synced:{' '}
            {record.lastSyncedAt ? new Date(record.lastSyncedAt).toLocaleString() : 'null'}
          </div>
          <div className="jit-form">
            {record.subjects.map((sub) => {
              const subMargin = calculateAttendanceMargin(
                sub.attendedClasses,
                sub.totalClasses,
                targetPct
              );
              return (
                <div
                  key={sub.subjectCode}
                  style={{
                    borderTop: '1px solid #e2e8f0',
                    paddingTop: 6,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600 }}>
                      {sub.subjectCode} — {sub.subjectName}
                    </div>
                    <div className="jit-muted">
                      {sub.attendedClasses}/{sub.totalClasses} hrs
                    </div>
                  </div>
                  <span
                    className={`jit-badge ${subMargin.isSafe ? 'jit-badge-green' : 'jit-badge-red'}`}
                  >
                    {sub.percentage}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
