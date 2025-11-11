/**
 * Flight booking status enum
 */
export enum BookingStatus {
  SCHEDULED = 'Scheduled',
  CANCELLED = 'Cancelled',
  RESCHEDULED = 'Rescheduled',
  COMPLETED = 'Completed',
}

/**
 * Location with latitude and longitude
 */
export interface Location {
  latitude: number;
  longitude: number;
  name?: string;
}

/**
 * Flight booking model
 */
export interface FlightBooking {
  id: string;
  studentId: string;
  scheduledDate: Date;
  departureLocation: Location;
  status: BookingStatus;
  instructorName?: string;
  aircraftId?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Create booking request
 */
export interface CreateBookingRequest {
  studentId: string;
  scheduledDate: Date | string;
  departureLocation: Location;
  instructorName?: string;
  aircraftId?: string;
  notes?: string;
}

/**
 * Update booking request
 */
export interface UpdateBookingRequest {
  scheduledDate?: Date | string;
  departureLocation?: Location;
  status?: BookingStatus;
  instructorName?: string;
  aircraftId?: string;
  notes?: string;
}

