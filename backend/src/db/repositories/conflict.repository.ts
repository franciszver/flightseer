import { ConflictLog, ConflictType, CreateConflictLogRequest } from '@flightseer/shared';
import { DatabaseClient } from '../client';

export class ConflictRepository {
  constructor(private db: DatabaseClient) {}

  async findAll(): Promise<ConflictLog[]> {
    const result = await this.db.query<any>(
      'SELECT * FROM conflict_logs ORDER BY detected_at DESC'
    );
    return result.rows.map(this.mapToConflict);
  }

  async findById(id: string): Promise<ConflictLog | null> {
    const result = await this.db.query<any>(
      'SELECT * FROM conflict_logs WHERE id = $1',
      [id]
    );
    return result.rows.length > 0 ? this.mapToConflict(result.rows[0]) : null;
  }

  async findByBookingId(bookingId: string): Promise<ConflictLog[]> {
    const result = await this.db.query<any>(
      'SELECT * FROM conflict_logs WHERE booking_id = $1 ORDER BY detected_at DESC',
      [bookingId]
    );
    return result.rows.map(this.mapToConflict);
  }

  async findUnresolved(): Promise<ConflictLog[]> {
    const result = await this.db.query<any>(
      'SELECT * FROM conflict_logs WHERE resolved = false ORDER BY detected_at DESC'
    );
    return result.rows.map(this.mapToConflict);
  }

  async create(data: CreateConflictLogRequest): Promise<ConflictLog> {
    const result = await this.db.query<any>(
      `INSERT INTO conflict_logs 
       (booking_id, conflict_type, weather_data, tfr_data)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        data.bookingId,
        data.conflictType,
        data.weatherConflict ? JSON.stringify(data.weatherConflict) : null,
        data.tfrConflict ? JSON.stringify(data.tfrConflict) : null,
      ]
    );
    return this.mapToConflict(result.rows[0]);
  }

  async markNotificationSent(id: string): Promise<ConflictLog | null> {
    const result = await this.db.query<any>(
      'UPDATE conflict_logs SET notification_sent = true WHERE id = $1 RETURNING *',
      [id]
    );
    return result.rows.length > 0 ? this.mapToConflict(result.rows[0]) : null;
  }

  async markResolved(id: string): Promise<ConflictLog | null> {
    const result = await this.db.query<any>(
      'UPDATE conflict_logs SET resolved = true, resolved_at = NOW() WHERE id = $1 RETURNING *',
      [id]
    );
    return result.rows.length > 0 ? this.mapToConflict(result.rows[0]) : null;
  }

  private mapToConflict(row: any): ConflictLog {
    // PostgreSQL JSONB columns are already parsed as objects by pg library
    // Only parse if it's a string (shouldn't happen, but safe fallback)
    const parseJsonb = (value: any) => {
      if (!value) return undefined;
      if (typeof value === 'string') {
        try {
          return JSON.parse(value);
        } catch {
          return undefined;
        }
      }
      return value; // Already an object
    };

    return {
      id: row.id,
      bookingId: row.booking_id,
      conflictType: row.conflict_type as ConflictType,
      detectedAt: new Date(row.detected_at),
      weatherConflict: parseJsonb(row.weather_data),
      tfrConflict: parseJsonb(row.tfr_data),
      notificationSent: row.notification_sent,
      resolved: row.resolved,
      resolvedAt: row.resolved_at ? new Date(row.resolved_at) : undefined,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}

