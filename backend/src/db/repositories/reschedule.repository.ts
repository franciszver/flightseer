import { RescheduleLog, CreateRescheduleLogRequest, RescheduleOption } from '@flightseer/shared';
import { DatabaseClient } from '../client';

export class RescheduleRepository {
  constructor(private db: DatabaseClient) {}

  async findAll(): Promise<RescheduleLog[]> {
    const result = await this.db.query<any>(
      'SELECT * FROM reschedule_logs ORDER BY created_at DESC'
    );
    return result.rows.map(this.mapToReschedule);
  }

  async findById(id: string): Promise<RescheduleLog | null> {
    const result = await this.db.query<any>(
      'SELECT * FROM reschedule_logs WHERE id = $1',
      [id]
    );
    return result.rows.length > 0 ? this.mapToReschedule(result.rows[0]) : null;
  }

  async findByBookingId(bookingId: string): Promise<RescheduleLog[]> {
    const result = await this.db.query<any>(
      'SELECT * FROM reschedule_logs WHERE booking_id = $1 ORDER BY created_at DESC',
      [bookingId]
    );
    return result.rows.map(this.mapToReschedule);
  }

  async findByConflictId(conflictLogId: string): Promise<RescheduleLog | null> {
    const result = await this.db.query<any>(
      'SELECT * FROM reschedule_logs WHERE conflict_log_id = $1',
      [conflictLogId]
    );
    return result.rows.length > 0 ? this.mapToReschedule(result.rows[0]) : null;
  }

  async create(data: CreateRescheduleLogRequest): Promise<RescheduleLog> {
    const result = await this.db.query<any>(
      `INSERT INTO reschedule_logs 
       (booking_id, conflict_log_id, original_date, suggested_options)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        data.bookingId,
        data.conflictLogId,
        data.originalDate,
        JSON.stringify(data.suggestedOptions),
      ]
    );
    return this.mapToReschedule(result.rows[0]);
  }

  async acceptOption(id: string, option: RescheduleOption): Promise<RescheduleLog | null> {
    const result = await this.db.query<any>(
      `UPDATE reschedule_logs 
       SET accepted_option = $1, accepted_at = NOW() 
       WHERE id = $2 
       RETURNING *`,
      [JSON.stringify(option), id]
    );
    return result.rows.length > 0 ? this.mapToReschedule(result.rows[0]) : null;
  }

  private mapToReschedule(row: any): RescheduleLog {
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
      conflictLogId: row.conflict_log_id,
      originalDate: new Date(row.original_date),
      suggestedOptions: parseJsonb(row.suggested_options) || [],
      acceptedOption: parseJsonb(row.accepted_option),
      acceptedAt: row.accepted_at ? new Date(row.accepted_at) : undefined,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}

