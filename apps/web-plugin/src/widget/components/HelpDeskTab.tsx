import React, { useCallback, useEffect, useState } from 'react';
import { HelpDeskTicket, TicketCategory, TicketPriority } from '@jit-campus/shared';
import { WidgetApiClient } from '../api';

interface HelpDeskTabProps {
  api: WidgetApiClient;
}

export const HelpDeskTab: React.FC<HelpDeskTabProps> = ({ api }) => {
  const [tickets, setTickets] = useState<HelpDeskTicket[]>([]);
  const [category, setCategory] = useState<TicketCategory>('EXAM_CELL');
  const [priority, setPriority] = useState<TicketPriority>('MEDIUM');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [commentText, setCommentText] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    try {
      const list = await api.getTickets();
      setTickets(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load tickets');
    }
  }, [api]);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createTicket({ category, priority, subject, description });
      setSubject('');
      setDescription('');
      await loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create ticket');
    }
  };

  const handleAddComment = async (ticketId: string) => {
    const text = (commentText[ticketId] ?? '').trim();
    if (!text) return;
    setError(null);
    try {
      await api.addTicketComment(ticketId, text);
      setCommentText((prev) => ({ ...prev, [ticketId]: '' }));
      await loadTickets();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to post comment');
    }
  };

  return (
    <div className="jit-form" style={{ gap: 14 }}>
      {error && <div className="jit-error">{error}</div>}

      <div className="jit-bento-grid">
        <form className="jit-card jit-form jit-col-6" onSubmit={handleCreate}>
          <h3>Raise HR / Academic Case</h3>
          <div className="jit-row">
            <select
              className="jit-select"
              value={category}
              onChange={(e) => setCategory(e.target.value as TicketCategory)}
            >
              <option value="EXAM_CELL">Exam Cell</option>
              <option value="ACADEMIC">Academic / Bonafide</option>
              <option value="IT_SUPPORT">IT / Wi-Fi Support</option>
              <option value="INFRASTRUCTURE">Infrastructure</option>
              <option value="HOSTEL_TRANSPORT">Hostel / Bus</option>
              <option value="FEES_ACCOUNTS">Fees &amp; Accounts</option>
            </select>
            <select
              className="jit-select"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TicketPriority)}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>
          <input
            type="text"
            className="jit-input"
            placeholder="Case Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
          />
          <textarea
            className="jit-textarea"
            rows={3}
            placeholder="Describe your issue..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
          <button type="submit" className="jit-btn jit-btn-primary">
            Create Help Desk Ticket
          </button>
        </form>

        <div className="jit-col-6" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {tickets.length === 0 ? (
            <div className="jit-card">
              <div className="jit-muted">No help desk tickets created yet.</div>
            </div>
          ) : (
            tickets.map((ticket) => {
              const statusBadge =
                ticket.status === 'RESOLVED'
                  ? 'jit-badge-green'
                  : ticket.status === 'IN_PROGRESS'
                    ? 'jit-badge-amber'
                    : 'jit-badge-blue';

              return (
                <div key={ticket.id} className="jit-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="jit-muted" style={{ fontWeight: 700 }}>
                      {ticket.ticketNumber} • {ticket.category}
                    </span>
                    <span className={`jit-badge ${statusBadge}`}>{ticket.status}</span>
                  </div>
                  <h4 style={{ marginTop: 6 }}>{ticket.subject}</h4>
                  <p style={{ margin: '4px 0 8px', color: 'var(--jit-text-secondary)' }}>
                    {ticket.description}
                  </p>

                  {ticket.comments.length > 0 && (
                    <div
                      style={{
                        borderTop: '1px solid var(--jit-border)',
                        paddingTop: 8,
                        marginTop: 8,
                      }}
                    >
                      {ticket.comments.map((c) => (
                        <div key={c.id} className="jit-muted" style={{ marginBottom: 4 }}>
                          <strong>{c.authorName}:</strong> {c.message}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="jit-row" style={{ marginTop: 8 }}>
                    <input
                      type="text"
                      className="jit-input"
                      placeholder="Add reply..."
                      value={commentText[ticket.id] ?? ''}
                      onChange={(e) =>
                        setCommentText((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="jit-btn jit-btn-secondary"
                      onClick={() => handleAddComment(ticket.id)}
                    >
                      Send
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
