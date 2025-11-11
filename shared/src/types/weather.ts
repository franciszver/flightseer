import { TrainingLevel } from './student';

/**
 * Weather data model
 */
export interface WeatherData {
  location: {
    latitude: number;
    longitude: number;
  };
  timestamp: Date;
  visibility: number; // in miles
  windSpeed: number; // in knots
  windDirection?: number; // in degrees
  cloudCover: number; // percentage
  ceiling?: number; // in feet
  temperature: number; // in Fahrenheit
  conditions: string; // description (e.g., "Clear", "Cloudy", "Rain")
  hasThunderstorms: boolean;
  hasIcing: boolean;
}

/**
 * Weather minimums by training level
 */
export interface WeatherMinimums {
  trainingLevel: TrainingLevel;
  minVisibility: number; // in miles
  maxWindSpeed: number; // in knots
  minCeiling?: number; // in feet
  requiresClearSkies: boolean;
  allowThunderstorms: boolean;
  allowIcing: boolean;
}

/**
 * Weather conflict detection result
 */
export interface WeatherConflict {
  hasConflict: boolean;
  reasons: string[];
  weatherData: WeatherData;
  minimums: WeatherMinimums;
}

/**
 * Weather minimums configuration
 */
export const WEATHER_MINIMUMS: Record<TrainingLevel, WeatherMinimums> = {
  [TrainingLevel.STUDENT]: {
    trainingLevel: TrainingLevel.STUDENT,
    minVisibility: 5,
    maxWindSpeed: 10,
    requiresClearSkies: true,
    allowThunderstorms: false,
    allowIcing: false,
  },
  [TrainingLevel.PRIVATE]: {
    trainingLevel: TrainingLevel.PRIVATE,
    minVisibility: 3,
    maxWindSpeed: 25,
    minCeiling: 1000,
    requiresClearSkies: false,
    allowThunderstorms: false,
    allowIcing: false,
  },
  [TrainingLevel.INSTRUMENT]: {
    trainingLevel: TrainingLevel.INSTRUMENT,
    minVisibility: 0, // IMC acceptable
    maxWindSpeed: 35,
    requiresClearSkies: false,
    allowThunderstorms: false,
    allowIcing: false,
  },
};

