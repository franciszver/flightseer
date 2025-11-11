import { Student, TrainingLevel, CreateStudentRequest, UpdateStudentRequest } from '@flightseer/shared';
import { DatabaseClient } from '../client';

export class StudentRepository {
  constructor(private db: DatabaseClient) {}

  async findAll(): Promise<Student[]> {
    const result = await this.db.query<Student>(
      'SELECT * FROM students ORDER BY created_at DESC'
    );
    return result.rows.map(this.mapToStudent);
  }

  async findById(id: string): Promise<Student | null> {
    const result = await this.db.query<Student>(
      'SELECT * FROM students WHERE id = $1',
      [id]
    );
    return result.rows.length > 0 ? this.mapToStudent(result.rows[0]) : null;
  }

  async findByEmail(email: string): Promise<Student | null> {
    const result = await this.db.query<Student>(
      'SELECT * FROM students WHERE email = $1',
      [email]
    );
    return result.rows.length > 0 ? this.mapToStudent(result.rows[0]) : null;
  }

  async create(data: CreateStudentRequest): Promise<Student> {
    const result = await this.db.query<Student>(
      `INSERT INTO students (name, email, phone, training_level)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [data.name, data.email, data.phone, data.trainingLevel]
    );
    return this.mapToStudent(result.rows[0]);
  }

  async update(id: string, data: UpdateStudentRequest): Promise<Student | null> {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (data.name !== undefined) {
      updates.push(`name = $${paramIndex++}`);
      values.push(data.name);
    }
    if (data.email !== undefined) {
      updates.push(`email = $${paramIndex++}`);
      values.push(data.email);
    }
    if (data.phone !== undefined) {
      updates.push(`phone = $${paramIndex++}`);
      values.push(data.phone);
    }
    if (data.trainingLevel !== undefined) {
      updates.push(`training_level = $${paramIndex++}`);
      values.push(data.trainingLevel);
    }

    if (updates.length === 0) {
      return this.findById(id);
    }

    values.push(id);
    const result = await this.db.query<Student>(
      `UPDATE students SET ${updates.join(', ')} WHERE id = $${paramIndex} RETURNING *`,
      values
    );

    return result.rows.length > 0 ? this.mapToStudent(result.rows[0]) : null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await this.db.query('DELETE FROM students WHERE id = $1', [id]);
    return (result.rowCount || 0) > 0;
  }

  private mapToStudent(row: any): Student {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      trainingLevel: row.training_level as TrainingLevel,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}

