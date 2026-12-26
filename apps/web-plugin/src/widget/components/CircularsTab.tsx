import React, { useEffect, useState } from 'react';
import { Circular, CircularAudience, DEPARTMENTS } from '@jit-campus/shared';
import { WidgetApiClient } from '../api';
import { sortCircularsNewestFirst } from '../portalOrdering';

interface CircularsTabProps {
  api: WidgetApiClient;
  defaultDepartment: CircularAudience;
}

export const CircularsTab: React.FC<CircularsTabProps> = ({ api, defaultDepartment }) => {
  const [selectedDept, setSelectedDept] = useState<CircularAudience>(defaultDepartment);
  const [circulars, setCirculars] = useState<Circular[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getCirculars(selectedDept)
      .then((items) => {
        if (active) setCirculars(sortCircularsNewestFirst(items));
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load circulars');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, selectedDept]);

  const audiences: CircularAudience[] = ['ALL', ...DEPARTMENTS];

  return (
    <div className="jit-form" style={{ gap: 14 }}>
      <div className="jit-card">
        <div className="jit-chips">
          {audiences.map((dept) => (
            <button
              key={dept}
              type="button"
              className={`jit-chip ${selectedDept === dept ? 'active' : ''}`}
              onClick={() => setSelectedDept(dept)}
            >
              {dept}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="jit-error">{error}</div>}
      {loading && <div className="jit-muted">Loading department circulars...</div>}

      {!loading && circulars.length === 0 && (
        <div className="jit-card">
          <div className="jit-muted">No circulars found for {selectedDept}.</div>
        </div>
      )}

      <div className="jit-bento-grid">
        {circulars.map((item) => (
          <div key={item.id} className="jit-card jit-col-6">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="jit-badge jit-badge-blue">{item.department}</span>
              {item.isPinned && <span className="jit-badge jit-badge-amber">PINNED</span>}
            </div>
            <h4 style={{ margin: '0 0 6px' }}>{item.title}</h4>
            <p style={{ margin: '0 0 10px', color: 'var(--jit-text-secondary)' }}>{item.content}</p>
            <div className="jit-muted" style={{ fontSize: 11 }}>
              {item.referenceCode} • {item.issuedBy}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
