import { useEffect, useState } from 'react';
import { apiClient } from '../services/api';
import { Student, CreateStudentRequest, TrainingLevel } from '@flightseer/shared';

export default function Students() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<CreateStudentRequest>({
    name: '',
    email: '',
    phone: '',
    trainingLevel: TrainingLevel.STUDENT,
  });

  useEffect(() => {
    loadStudents();
  }, []);

  const loadStudents = async () => {
    try {
      setLoading(true);
      const data = await apiClient.getStudents();
      setStudents(data);
    } catch (error) {
      console.error('Error loading students:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.createStudent(formData);
      setShowForm(false);
      setFormData({
        name: '',
        email: '',
        phone: '',
        trainingLevel: TrainingLevel.STUDENT,
      });
      loadStudents();
    } catch (error) {
      console.error('Error creating student:', error);
      alert('Failed to create student');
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
        <h1>Students</h1>
        <button className="primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : '+ Add Student'}
        </button>
      </div>

      {showForm && (
        <div className="card">
          <h2>Add New Student</h2>
          <form onSubmit={handleSubmit}>
            <label>
              Name *
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </label>

            <label>
              Email *
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                required
              />
            </label>

            <label>
              Phone *
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                required
                placeholder="+1-555-0100"
              />
            </label>

            <label>
              Training Level *
              <select
                value={formData.trainingLevel}
                onChange={(e) => setFormData({ ...formData, trainingLevel: e.target.value as TrainingLevel })}
                required
              >
                <option value={TrainingLevel.STUDENT}>Student Pilot</option>
                <option value={TrainingLevel.PRIVATE}>Private Pilot</option>
                <option value={TrainingLevel.INSTRUMENT}>Instrument Rated</option>
              </select>
            </label>

            <button type="submit" className="primary">
              Create Student
            </button>
          </form>
        </div>
      )}

      <div className="card">
        <h2>All Students ({students.length})</h2>
        {students.length === 0 ? (
          <p>No students found. Add your first student above.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Training Level</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.id}>
                  <td>{student.name}</td>
                  <td>{student.email}</td>
                  <td>{student.phone}</td>
                  <td>
                    <span className="badge scheduled">{student.trainingLevel}</span>
                  </td>
                  <td>{new Date(student.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

