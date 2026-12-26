import React, { useCallback, useEffect, useState } from 'react';
import { LeaveRequest, LeaveType, User } from '@jit-campus/shared';
import { WidgetApiClient } from '../api';

interface LeaveOdTabProps {
  api: WidgetApiClient;
  user: User;
}

export const LeaveOdTab: React.FC<LeaveOdTabProps> = ({ api, user }) => {
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [type, setType] = useState<LeaveType>('ON_DUTY');
  const [startDate, setStartDate] = useState('2026-12-22');
  const [endDate, setEndDate] = useState('2026-12-23');
  const [eventName, setEventName] = useState('');
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadLeaves = useCallback(async () => {
    try {
      const items = await api.getLeaves();
      setLeaves(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch leaves');
    }
  }, [api]);

  useEffect(() => {
    void loadLeaves();
  }, [loadLeaves]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    try {
      await api.applyLeave({
        type,
        startDate,
        endDate,
        reason,
        eventName: type === 'ON_DUTY' ? eventName : undefined,
      });
      setReason('');
      setEventName('');
      setFeedback('Request submitted! Routed to HOD for Stage-1 approval.');
      await loadLeaves();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit request');
    }
  };

  const handleReview = async (leaveId: string, decision: 'APPROVED' | 'REJECTED') => {
    setError(null);
    setFeedback(null);
    try {
      await api.reviewLeave(leaveId, {
        decision,
        remarks: `${decision} via JIT Campus+ (${user.role})`,
      });
      setFeedback(`Leave request ${decision.toLowerCase()}.`);
      await loadLeaves();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review failed');
    }
  };

  const canApply = user.role === 'STUDENT' || user.role === 'FACULTY';

  return (
    <div className="jit-form" style={{ gap: 14 }}>
      {error && <div className="jit-error">{error}</div>}
      {feedback && <div className="jit-success">{feedback}</div>}

      <div className="jit-bento-grid">
        {canApply && (
          <form className="jit-card jit-form jit-col-6" onSubmit={handleSubmit}>
            <h3>Apply Leave / Hackathon OD</h3>
            <select
              className="jit-select"
              value={type}
              onChange={(e) => setType(e.target.value as LeaveType)}
            >
              <option value="ON_DUTY">Event / Hackathon On-Duty (OD)</option>
              <option value="MEDICAL">Medical Leave</option>
              <option value="CASUAL">Casual Leave</option>
            </select>
            <div className="jit-row">
              <div style={{ flex: 1 }}>
                <label className="jit-muted">From</label>
                <input
                  type="date"
                  className="jit-input"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>
              <div style={{ flex: 1 }}>
                <label className="jit-muted">To</label>
                <input
                  type="date"
                  className="jit-input"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
              </div>
            </div>
            {type === 'ON_DUTY' && (
              <input
                type="text"
                className="jit-input"
                placeholder="Event / Hackathon Name (e.g. Smart India Hackathon)"
                value={eventName}
                onChange={(e) => setEventName(e.target.value)}
                required
              />
            )}
            <textarea
              className="jit-textarea"
              rows={3}
              placeholder="Reason & supporting details..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
            <button type="submit" className="jit-btn jit-btn-primary">
              Submit to HOD -&gt; Admin
            </button>
          </form>
        )}

        <div className={canApply ? 'jit-col-6' : 'jit-col-12'} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {leaves.length === 0 ? (
            <div className="jit-card">
              <div className="jit-muted">No Leave or OD requests submitted yet.</div>
            </div>
          ) : (
            leaves.map((leave) => {
              const badgeClass =
                leave.status === 'APPROVED'
                  ? 'jit-badge-green'
                  : leave.status === 'REJECTED'
                    ? 'jit-badge-red'
                    : 'jit-badge-amber';

              const canReviewThis =
                (user.role === 'HOD' && leave.status === 'PENDING_HOD') ||
                (user.role === 'ADMIN' && leave.status === 'PENDING_ADMIN');

              return (
                <div key={leave.id} className="jit-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong>
                      {leave.type} • {leave.applicantName}
                    </strong>
                    <span className={`jit-badge ${badgeClass}`}>{leave.status}</span>
                  </div>
                  <div className="jit-muted" style={{ marginTop: 4 }}>
                    {leave.startDate} to {leave.endDate} ({leave.department})
                  </div>
                  {leave.eventName && (
                    <div style={{ marginTop: 4, fontWeight: 600 }}>Event: {leave.eventName}</div>
                  )}
                  <p style={{ margin: '6px 0', color: 'var(--jit-text-secondary)' }}>{leave.reason}</p>
                  <div className="jit-muted">
                    Pipeline: {leave.approvals.map((a) => `${a.stage}: ${a.decision}`).join('  |  ')}
                  </div>

                  {canReviewThis && (
                    <div className="jit-row" style={{ marginTop: 8 }}>
                      <button
                        type="button"
                        className="jit-btn jit-btn-primary"
                        onClick={() => handleReview(leave.id, 'APPROVED')}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        className="jit-btn jit-btn-danger"
                        onClick={() => handleReview(leave.id, 'REJECTED')}
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
