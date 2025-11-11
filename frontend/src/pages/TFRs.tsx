import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { TFR } from '@flightseer/shared';

export default function TFRs() {
  const [tfrs, setTfrs] = useState<TFR[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTFRs();
  }, []);

  const loadTFRs = async () => {
    try {
      setLoading(true);
      const data = await apiClient.getTFRs();
      setTfrs(data);
    } catch (error) {
      console.error('Error loading TFRs:', error);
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

  const activeTFRs = tfrs.filter((tfr) => tfr.isActive);
  const inactiveTFRs = tfrs.filter((tfr) => !tfr.isActive);

  return (
    <div>
      <h1>Temporary Flight Restrictions (TFRs)</h1>

      <div className="alert info">
        <strong>ℹ️ Note:</strong> This system displays mock TFR data for demonstration purposes. In
        production, this would integrate with the official FAA NOTAM API. Always verify TFRs with
        official FAA sources at{' '}
        <a href="https://tfr.faa.gov" target="_blank" rel="noopener noreferrer">
          https://tfr.faa.gov
        </a>
      </div>

      <div className="card">
        <h2>Active TFRs ({activeTFRs.length})</h2>
        {activeTFRs.length === 0 ? (
          <p>No active TFRs at this time.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Reason</th>
                <th>Location</th>
                <th>Radius</th>
                <th>Start Time</th>
                <th>End Time</th>
                <th>Altitude</th>
                <th>NOTAM #</th>
              </tr>
            </thead>
            <tbody>
              {activeTFRs.map((tfr) => (
                <tr key={tfr.id}>
                  <td>
                    <strong>{tfr.reason}</strong>
                  </td>
                  <td>
                    {tfr.location.latitude.toFixed(4)}, {tfr.location.longitude.toFixed(4)}
                  </td>
                  <td>{tfr.radius} NM</td>
                  <td>{new Date(tfr.startTime).toLocaleString()}</td>
                  <td>{new Date(tfr.endTime).toLocaleString()}</td>
                  <td>
                    {tfr.altitude
                      ? `${tfr.altitude.lower} - ${tfr.altitude.upper} ft MSL`
                      : 'N/A'}
                  </td>
                  <td style={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>
                    {tfr.notamNumber || 'N/A'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {inactiveTFRs.length > 0 && (
        <div className="card">
          <h2>Inactive TFRs ({inactiveTFRs.length})</h2>
          <table>
            <thead>
              <tr>
                <th>Reason</th>
                <th>Location</th>
                <th>Radius</th>
                <th>Start Time</th>
                <th>End Time</th>
              </tr>
            </thead>
            <tbody>
              {inactiveTFRs.map((tfr) => (
                <tr key={tfr.id} style={{ opacity: 0.6 }}>
                  <td>{tfr.reason}</td>
                  <td>
                    {tfr.location.latitude.toFixed(4)}, {tfr.location.longitude.toFixed(4)}
                  </td>
                  <td>{tfr.radius} NM</td>
                  <td>{new Date(tfr.startTime).toLocaleString()}</td>
                  <td>{new Date(tfr.endTime).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="card">
        <h3>FAA NOTAM API Integration</h3>
        <p>
          To integrate with the official FAA NOTAM API for real-time TFR data:
        </p>
        <ol style={{ marginLeft: '20px', lineHeight: '1.8' }}>
          <li>
            Register for API access at{' '}
            <a href="https://www.notams.faa.gov/dinsQueryWeb/" target="_blank" rel="noopener noreferrer">
              https://www.notams.faa.gov/dinsQueryWeb/
            </a>
          </li>
          <li>Obtain your API credentials</li>
          <li>Configure the credentials in your backend environment variables</li>
          <li>
            Update the <code>TFRService.fetchFromFAA()</code> method in the backend
          </li>
          <li>Replace mock data calls with real API integration</li>
        </ol>
        <p style={{ marginTop: '15px', fontSize: '0.875rem', color: '#6b7280' }}>
          The backend code is already structured with an interface for easy FAA API integration.
        </p>
      </div>
    </div>
  );
}

