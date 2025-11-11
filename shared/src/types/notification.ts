import { RescheduleOption } from './reschedule';

/**
 * Notification channel enum
 */
export enum NotificationChannel {
  EMAIL = 'Email',
  SMS = 'SMS',
  IN_APP = 'InApp',
}

/**
 * Notification template type
 */
export enum NotificationTemplate {
  WEATHER_CONFLICT = 'WeatherConflict',
  TFR_CONFLICT = 'TFRConflict',
  COMBINED_CONFLICT = 'CombinedConflict',
  RESCHEDULE_SUGGESTION = 'RescheduleSuggestion',
}

/**
 * Notification data for weather conflict
 */
export interface WeatherConflictNotificationData {
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  bookingId: string;
  scheduledDate: Date;
  location: string;
  weatherConditions: string;
  conflictReasons: string[];
  rescheduleOptions?: RescheduleOption[];
}

/**
 * Notification data for TFR conflict
 */
export interface TFRConflictNotificationData {
  studentName: string;
  studentEmail: string;
  studentPhone: string;
  bookingId: string;
  scheduledDate: Date;
  location: string;
  tfrReason: string;
  tfrStartTime: Date;
  tfrEndTime: Date;
  rescheduleOptions?: RescheduleOption[];
}

/**
 * Notification request
 */
export interface NotificationRequest {
  channels: NotificationChannel[];
  template: NotificationTemplate;
  data: WeatherConflictNotificationData | TFRConflictNotificationData;
}

/**
 * Disclaimer text by form
 */
export const DISCLAIMERS = {
  SHORT: 'FlightSeer provides informational updates only. Verify conditions with official FAA and weather sources before flying.',
  MEDIUM: 'Notice: FlightSeer alerts are informational. Weather and TFR data are provided from third-party sources and may change without notice. FlightSeer does not guarantee accuracy or completeness and assumes no liability for flight decisions. Always confirm conditions with official FAA and weather sources before flying.',
  LONG: 'FlightSeer provides weather updates, Temporary Flight Restrictions (TFRs), and scheduling suggestions for planning purposes only. FlightSeer does not issue flight clearance, operational advice, or safety guarantees. All information is sourced from third-party providers and may change without notice. Final responsibility for flight decisions rests solely with the pilot and instructor. By using FlightSeer, you acknowledge that the service assumes no liability for flight operations, accidents, or damages resulting from reliance on its information.',
};

