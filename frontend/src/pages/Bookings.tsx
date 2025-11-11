import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { FlightBooking, CreateBookingRequest, Student } from '@flightseer/shared';

export default function Bookings() {
  const [bookings, setBookings] = useState<FlightBooking[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<CreateBookingRequest>({
    studentId: '',
    scheduledDate: '',
    departureLocation: {
      latitude: 33.9425,
      longitude: -118.4081,
      name: '',
    },
    instructorName: '',
    aircraftId: '',
    notes: '',
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [bookingsData, studentsData] = await Promise.all([
        apiClient.getBookings(),
        apiClient.getStudents(),
      ]);
      setBookings(bookingsData);
      setStudents(studentsData);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.createBooking(formData);
      setShowForm(false);
      setFormData({
        studentId: '',
        scheduledDate: '',
        departureLocation: {
          latitude: 33.9425,
          longitude: -118.4081,
          name: '',
        },
        instructorName: '',
        aircraftId: '',
        notes: '',
      });
      loadData();
    } catch (error) {
      console.error('Error creating booking:', error);
      alert('Failed to create booking');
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
        <h1>Flight Bookings</h1>
        <button className="primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ New Booking'}
        </button>
      </div>

      {showForm && (
        <div className="card">
          <h2>Create New Booking</h2>
          <form onSubmit={handleSubmit}>
            <label>
              Student *
              <select
                value={formData.studentId}
                onChange={(e) => setFormData({ ...formData, studentId: e.target.value })}
                required
              >
                <option value="">Select a student...</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name} ({student.trainingLevel})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Scheduled Date & Time *
              <input
                type="datetime-local"
                value={typeof formData.scheduledDate === 'string' ? formData.scheduledDate : ''}
                onChange={(e) => setFormData({ ...formData, scheduledDate: e.target.value })}
                required
              />
            </label>

            <label>
              Location Name
              <input
                type="text"
                value={formData.departureLocation.name}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    departureLocation: { ...formData.departureLocation, name: e.target.value },
                  })
                }
                placeholder="e.g., Hawthorne Municipal Airport (HHR)"
              />
            </label>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
              <label>
                Latitude *
                <input
                  type="number"
                  step="0.0001"
                  value={formData.departureLocation.latitude}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      departureLocation: {
                        ...formData.departureLocation,
                        latitude: parseFloat(e.target.value),
                      },
                    })
                  }
                  required
                />
              </label>

              <label>
                Longitude *
                <input
                  type="number"
                  step="0.0001"
                  value={formData.departureLocation.longitude}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      departureLocation: {
                        ...formData.departureLocation,
                        longitude: parseFloat(e.target.value),
                      },
                    })
                  }
                  required
                />
              </label>
            </div>

            <label>
              Instructor Name
              <input
                type="text"
                value={formData.instructorName}
                onChange={(e) => setFormData({ ...formData, instructorName: e.target.value })}
                placeholder="e.g., Captain John Smith"
              />
            </label>

            <label>
              Aircraft ID
              <input
                type="text"
                value={formData.aircraftId}
                onChange={(e) => setFormData({ ...formData, aircraftId: e.target.value })}
                placeholder="e.g., N12345"
              />
            </label>

            <label>
              Notes
              <textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={3}
                placeholder="Additional notes about this flight..."
              />
            </label>

            <button type="submit" className="primary">
              Create Booking
            </button>
          </form>
        </div>
      )}

      <div className="card">
        <h2>All Bookings ({bookings.length})</h2>
        {bookings.length === 0 ? (
          <p>No bookings found. Create your first booking above.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Location</th>
                <th>Instructor</th>
                <th>Aircraft</th>
                <th>Status</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => (
                <tr key={booking.id}>
                  <td>{new Date(booking.scheduledDate).toLocaleString()}</td>
                  <td>{booking.departureLocation.name || `${booking.departureLocation.latitude}, ${booking.departureLocation.longitude}`}</td>
                  <td>{booking.instructorName || 'N/A'}</td>
                  <td>{booking.aircraftId || 'N/A'}</td>
                  <td>
                    <span className={`badge ${booking.status.toLowerCase()}`}>
                      {booking.status}
                    </span>
                  </td>
                  <td>{booking.notes || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

