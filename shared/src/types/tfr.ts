/**
 * TFR (Temporary Flight Restriction) model
 */
export interface TFR {
  id: string;
  location: {
    latitude: number;
    longitude: number;
  };
  radius: number; // in nautical miles
  startTime: Date;
  endTime: Date;
  reason: string;
  notamNumber?: string;
  altitude?: {
    lower: number; // in feet MSL
    upper: number; // in feet MSL
  };
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * TFR conflict detection result
 */
export interface TFRConflict {
  hasConflict: boolean;
  conflictingTFRs: TFR[];
  distance?: number; // distance to TFR center in nautical miles
}

/**
 * Common TFR reasons
 */
export enum TFRReason {
  VIP_MOVEMENT = 'VIP Movement',
  SPORTING_EVENT = 'Sporting Event',
  FIREFIGHTING = 'Firefighting Operations',
  SECURITY = 'National Security',
  DISASTER = 'Disaster Relief',
  SPACE_OPERATIONS = 'Space Operations',
  AIRSHOW = 'Air Show',
  OTHER = 'Other',
}

