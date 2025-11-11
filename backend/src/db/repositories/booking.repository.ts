import {
  FlightBooking,
  BookingStatus,
  CreateBookingRequest,
  UpdateBookingRequest,
  Location,
} from '@flightseer/shared';
import { DatabaseClient } from '../client';

export class BookingRepository {
  constructor(private db: DatabaseClient) {}

  async findAll(): Promise<FlightBooking[]> {
    const result = await this.db.query<any>(
      'SELECT * FROM flight_bookings ORDER BY scheduled_date ASC'
    );
    return result.rows.map(this.mapToBooking);
  }

  async findById(id: string): Promise<FlightBooking | null> {
    const result = await this.db.query<any>(
      'SELECT * FROM flight_bookings WHERE id = $1',
      [id]
    );
    return result.rows.length > 0 ? this.mapToBooking(result.rows[0]) : null;
  }

  async findByStudentId(studentId: string): Promise<FlightBooking[]> {
    const result = await this.db.query<any>(
      'SELECT * FROM flight_bookings WHERE student_id = $1 ORDER BY scheduled_date ASC',
      [studentId]
    );
    return result.rows.map(this.mapToBooking);
  }

  async findUpcoming(hoursAhead: number = 48): Promise<FlightBooking[]> {
    const result = await this.db.query<any>(
      `SELECT * FROM flight_bookings 
       WHERE status = 'Scheduled' 
       AND scheduled_date BETWEEN NOW() AND NOW() + INTERVAL '${hoursAhead} hours'
       ORDER BY scheduled_date ASC`
    );
    return result.rows.map(this.mapToBooking);
  }

  async findByDateRange(startDate: Date, endDate: Date): Promise<FlightBooking[]> {
    const result = await this.db.query<any>(
      `SELECT * FROM flight_bookings 
       WHERE scheduled_date BETWEEN $1 AND $2
       ORDER BY scheduled_date ASC`,
      [startDate, endDate]
    );
    return result.rows.map(this.mapToBooking);
  }

  async create(data: CreateBookingRequest): Promise<FlightBooking> {
    const scheduledDate = typeof data.scheduledDate === 'string' 
      ? new Date(data.scheduledDate) 
      : data.scheduledDate;

    const result = await this.db.query<any>(
      `INSERT INTO flight_bookings 
       (student_id, scheduled_date, departure_latitude, departure_longitude, 
        departure_name, instructor_name, aircraft_id, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        data.studentId,
        scheduledDate,
        data.departureLocation.latitude,
        data.departureLocation.longitude,
        data.departureLocation.name || null,
        data.instructorName || null,
        data.aircraftId || null,
        data.notes || null,
      ]
    );
    return this.mapToBooking(result.rows[0]);
  }

  async update(id: string, data: UpdateBookingRequest): Promise<FlightBooking | null> {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.scheduledDate !== undefined) {
      const scheduledDate = typeof data.scheduledDate === 'string'
        ? new Date(data.scheduledDate)
        : data.scheduledDate;
      updates.push(`scheduled_date = $${paramIndex++}`);
      values.push(scheduledDate);
    }
    if (data.departureLocation !== undefined) {
      updates.push(`departure_latitude = $${paramIndex++}`);
      values.push(data.departureLocation.latitude);
      updates.push(`departure_longitude = $${paramIndex++}`);
      values.push(data.departureLocation.longitude);
      updates.push(`departure_name = $${paramIndex++}`);
      values.push(data.departureLocation.name || null);
    }
    if (data.status !== undefined) {
      updates.push(`status = $${paramIndex++}`);
      values.push(data.status);
    }
    if (data.instructorName !== undefined) {
      updates.push(`instructor_name = $${paramIndex++}`);
      values.push(data.instructorName);
    }
    if (data.aircraftId !== undefined) {
      updates.push(`aircraft_id = $${paramIndex++}`);
      values.push(data.aircraftId);
    }
    if (data.notes !== undefined) {
      updates.push(`notes = $${paramIndex++}`);
      values.push(data.notes);
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    const result = await this.db.query<any>(
      `UPDATE flight_bookings SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    return result.rows.length > 0 ? this.mapToBooking(result.rows[0]) : null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db.query('DELETE FROM flight_bookings WHERE id = $1', [id]);
    return (result.rowCount || 0) > 0;
  }

  private mapToBooking(row: any): FlightBooking {
    const location: Location = {
      latitude: parseFloat(row.departure_latitude),
      longitude: parseFloat(row.departure_longitude),
    };
    if (row.departure_name) {
      location.name = row.departure_name;
    }

    return {
      id: row.id,
      studentId: row.student_id,
      scheduledDate: new Date(row.scheduled_date),
      departureLocation: location,
      status: row.status as BookingStatus,
      instructorName: row.instructor_name,
      aircraftId: row.aircraft_id,
      notes: row.notes,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}

