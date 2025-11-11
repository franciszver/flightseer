import { WeatherConflict } from './weather';
import { TFRConflict } from './tfr';

/**
 * Conflict type enum
 */
export enum ConflictType {
  WEATHER = 'Weather',
  TFR = 'TFR',
  BOTH = 'Both',
}

/**
 * Conflict log model
 */
export interface ConflictLog {
  id: string;
  bookingId: string;
  conflictType: ConflictType;
  detectedAt: Date;
  weatherConflict?: WeatherConflict;
  tfrConflict?: TFRConflict;
  notificationSent: boolean;
  resolved: boolean;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Create conflict log request
 */
export interface CreateConflictLogRequest {
  bookingId: string;
  conflictType: ConflictType;
  weatherConflict?: WeatherConflict;
  tfrConflict?: TFRConflict;
}

