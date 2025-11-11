import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { ConflictLog } from '@flightseer/shared';

export default function Conflicts() {
  const [conflicts, setConflicts] = useState<ConflictLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unresolved'>('unresolved');

  useEffect(() => {
    loadConflicts();
  }, [filter]);

  const loadConflicts = async () => {
    try {
      setLoading(true);
      const data =
        filter === 'unresolved'
          ? await apiClient.getUnresolvedConflicts()
          : await apiClient.getConflicts();
      setConflicts(data);
    } catch (error) {
      console.error('Error loading conflicts:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h1>Flight Conflicts</h1>
        <div>
          <button
            className={filter === 'unresolved' ? 'primary' : 'secondary'}
            onClick={() => setFilter('unresolved')}
            style={{ marginRight: '10px' }}
          >
            Unresolved Only
          </button>
          <button
            className={filter === 'all' ? 'primary' : 'secondary'}
            onClick={() => setFilter('all')}
          >
            All Conflicts
          </button>
        </div>
      </div>

      {conflicts.length === 0 ? (
        <div className="card">
          <div className="alert success">
            <strong>✓ No conflicts detected!</strong> All flights are clear to proceed.
          </div>
        </div>
      ) : (
        <div className="card">
          <h2>
            {filter === 'unresolved' ? 'Unresolved' : 'All'} Conflicts ({conflicts.length})
          </h2>
          <table>
            <thead>
              <tr>
                <th>Detected At</th>
                <th>Booking ID</th>
                <th>Conflict Type</th>
                <th>Details</th>
                <th>Notification</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {conflicts.map((conflict) => (
                <tr key={conflict.id}>
                  <td>{new Date(conflict.detectedAt).toLocaleString()}</td>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                    {conflict.bookingId.substring(0, 8)}...
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        conflict.conflictType === 'Weather'
                          ? 'cancelled'
                          : conflict.conflictType === 'TFR'
                          ? 'rescheduled'
                          : 'scheduled'
                      }`}
                    >
                      {conflict.conflictType}
                    </span>
                  </td>
                  <td>
                    {conflict.weatherConflict && (
                      <div>
                        <strong>Weather:</strong>
                        <ul style={{ margin: '5px 0', paddingLeft: '20px' }}>
                          {conflict.weatherConflict.reasons.map((reason, i) => (
                            <li key={i} style={{ fontSize: '0.875rem' }}>
                              {reason}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {conflict.tfrConflict && (
                      <div>
                        <strong>TFR:</strong> {conflict.tfrConflict.conflictingTFRs.length}{' '}
                        restriction(s)
                      </div>
                    )}
                  </td>
                  <td>
                    <span className={`badge ${conflict.notificationSent ? 'completed' : 'scheduled'}`}>
                      {conflict.notificationSent ? 'Sent' : 'Pending'}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${conflict.resolved ? 'completed' : 'cancelled'}`}>
                      {conflict.resolved ? 'Resolved' : 'Active'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

