import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { FlightBooking, ConflictLog } from '@flightseer/shared';
import './Dashboard.css';

export default function Dashboard() {
  const [bookings, setBookings] = useState<FlightBooking[]>([]);
  const [conflicts, setConflicts] = useState<ConflictLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [bookingsData, conflictsData] = await Promise.all([
        apiClient.getUpcomingBookings(48),
        apiClient.getUnresolvedConflicts(),
      ]);
      setBookings(bookingsData);
      setConflicts(conflictsData);
    } catch (error) {
      console.error('Error loading dashboard data:', error);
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

  const stats = {
    upcomingFlights: bookings.length,
    activeConflicts: conflicts.length,
    weatherConflicts: conflicts.filter((c) => c.conflictType === 'Weather' || c.conflictType === 'Both').length,
    tfrConflicts: conflicts.filter((c) => c.conflictType === 'TFR' || c.conflictType === 'Both').length,
  };

  return (
    <div className="dashboard">
      <h1>Dashboard</h1>

      <div className="stats-grid">
        <div className="stat-card">
          <h3>Upcoming Flights</h3>
          <div className="stat-value">{stats.upcomingFlights}</div>
          <div className="stat-label">Next 48 hours</div>
        </div>

        <div className="stat-card alert-card">
          <h3>Active Conflicts</h3>
          <div className="stat-value">{stats.activeConflicts}</div>
          <div className="stat-label">Requiring attention</div>
        </div>

        <div className="stat-card">
          <h3>Weather Conflicts</h3>
          <div className="stat-value">{stats.weatherConflicts}</div>
          <div className="stat-label">Weather-related</div>
        </div>

        <div className="stat-card">
          <h3>TFR Conflicts</h3>
          <div className="stat-value">{stats.tfrConflicts}</div>
          <div className="stat-label">TFR-related</div>
        </div>
      </div>

      {conflicts.length > 0 && (
        <div className="alert error">
          <strong>⚠️ Active Conflicts Detected!</strong> There are {conflicts.length} unresolved
          conflicts requiring attention. Please review the Conflicts page for details.
        </div>
      )}

      <div className="card">
        <h2>Upcoming Flights (Next 48 Hours)</h2>
        {bookings.length === 0 ? (
          <p>No upcoming flights scheduled.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Location</th>
                <th>Instructor</th>
                <th>Aircraft</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => (
                <tr key={booking.id}>
                  <td>{new Date(booking.scheduledDate).toLocaleString()}</td>
                  <td>{booking.departureLocation.name || 'N/A'}</td>
                  <td>{booking.instructorName || 'N/A'}</td>
                  <td>{booking.aircraftId || 'N/A'}</td>
                  <td>
                    <span className={`badge ${booking.status.toLowerCase()}`}>
                      {booking.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

