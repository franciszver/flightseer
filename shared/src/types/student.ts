/**
 * Training level enum for students
 */
export enum TrainingLevel {
  STUDENT = 'Student',
  PRIVATE = 'Private',
  INSTRUMENT = 'Instrument',
}

/**
 * Student model
 */
export interface Student {
  id: string;
  name: string;
  email: string;
  phone: string;
  trainingLevel: TrainingLevel;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Create student request
 */
export interface CreateStudentRequest {
  name: string;
  email: string;
  phone: string;
  trainingLevel: TrainingLevel;
}

/**
 * Update student request
 */
export interface UpdateStudentRequest {
  name?: string;
  email?: string;
  phone?: string;
  trainingLevel?: TrainingLevel;
}

