import { TFR } from '@flightseer/shared';
import { DatabaseClient } from '../client';

export class TFRRepository {
  constructor(private db: DatabaseClient) {}

  async findAll(): Promise<TFR[]> {
    const result = await this.db.query<any>(
      'SELECT * FROM tfrs ORDER BY start_time DESC'
    );
    return result.rows.map(this.mapToTFR);
  }

  async findActive(currentTime: Date = new Date()): Promise<TFR[]> {
    const result = await this.db.query<any>(
      `SELECT * FROM tfrs 
       WHERE is_active = true 
       AND start_time <= $1 
       AND end_time >= $1
       ORDER BY start_time ASC`,
      [currentTime]
    );
    return result.rows.map(this.mapToTFR);
  }

  async findById(id: string): Promise<TFR | null> {
    const result = await this.db.query<any>(
      'SELECT * FROM tfrs WHERE id = $1',
      [id]
    );
    return result.rows.length > 0 ? this.mapToTFR(result.rows[0]) : null;
  }

  async findByTimeRange(startTime: Date, endTime: Date): Promise<TFR[]> {
    const result = await this.db.query<any>(
      `SELECT * FROM tfrs 
       WHERE is_active = true 
       AND (
         (start_time BETWEEN $1 AND $2) OR
         (end_time BETWEEN $1 AND $2) OR
         (start_time <= $1 AND end_time >= $2)
       )
       ORDER BY start_time ASC`,
      [startTime, endTime]
    );
    return result.rows.map(this.mapToTFR);
  }

  async create(data: Omit<TFR, 'id' | 'createdAt' | 'updatedAt'>): Promise<TFR> {
    const result = await this.db.query<any>(
      `INSERT INTO tfrs 
       (latitude, longitude, radius, start_time, end_time, reason, 
        notam_number, altitude_lower, altitude_upper, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        data.location.latitude,
        data.location.longitude,
        data.radius,
        data.startTime,
        data.endTime,
        data.reason,
        data.notamNumber || null,
        data.altitude?.lower || null,
        data.altitude?.upper || null,
        data.isActive,
      ]
    );
    return this.mapToTFR(result.rows[0]);
  }

  async update(id: string, isActive: boolean): Promise<TFR | null> {
    const result = await this.db.query<any>(
      'UPDATE tfrs SET is_active = $1 WHERE id = $2 RETURNING *',
      [isActive, id]
    );
    return result.rows.length > 0 ? this.mapToTFR(result.rows[0]) : null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db.query('DELETE FROM tfrs WHERE id = $1', [id]);
    return (result.rowCount || 0) > 0;
  }

  private mapToTFR(row: any): TFR {
    const tfr: TFR = {
      id: row.id,
      location: {
        latitude: parseFloat(row.latitude),
        longitude: parseFloat(row.longitude),
      },
      radius: parseFloat(row.radius),
      startTime: new Date(row.start_time),
      endTime: new Date(row.end_time),
      reason: row.reason,
      notamNumber: row.notam_number,
      isActive: row.is_active,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };

    if (row.altitude_lower !== null && row.altitude_upper !== null) {
      tfr.altitude = {
        lower: row.altitude_lower,
        upper: row.altitude_upper,
      };
    }

    return tfr;
  }
}

