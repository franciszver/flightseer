import { TFR, TFRConflict, TFRReason } from '@flightseer/shared';
import { TFRRepository } from '../db/repositories';
import { DatabaseClient } from '../db/client';

/**
 * Calculate distance between two points using Haversine formula
 * Returns distance in nautical miles
 */
function calculateDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 3440.065; // Earth's radius in nautical miles
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * TFR service for checking flight restrictions
 */
export class TFRService {
  private tfrRepo: TFRRepository;

  constructor(db: DatabaseClient) {
    this.tfrRepo = new TFRRepository(db);
  }

  /**
   * Check if a flight conflicts with any active TFRs
   */
  async checkTFRConflict(
    latitude: number,
    longitude: number,
    flightTime: Date
  ): Promise<TFRConflict> {
    // Get TFRs active at the flight time
    const activeTFRs = await this.tfrRepo.findByTimeRange(flightTime, flightTime);

    const conflictingTFRs: TFR[] = [];
    let minDistance: number | undefined;

    for (const tfr of activeTFRs) {
      const distance = calculateDistance(
        latitude,
        longitude,
        tfr.location.latitude,
        tfr.location.longitude
      );

      // Check if flight is within TFR radius
      if (distance <= tfr.radius) {
        conflictingTFRs.push(tfr);
        if (minDistance === undefined || distance < minDistance) {
          minDistance = distance;
        }
      }
    }

    return {
      hasConflict: conflictingTFRs.length > 0,
      conflictingTFRs,
      distance: minDistance,
    };
  }

  /**
   * Get all active TFRs
   */
  async getActiveTFRs(): Promise<TFR[]> {
    return await this.tfrRepo.findActive();
  }

  /**
   * Generate mock TFR data for demonstration
   * This simulates what would come from the FAA NOTAM API
   */
  async generateMockTFRs(): Promise<void> {
    const now = new Date();

    const mockTFRs = [
      {
        location: { latitude: 38.8977, longitude: -77.0365 },
        radius: 15,
        startTime: new Date(now.getTime() - 12 * 60 * 60 * 1000),
        endTime: new Date(now.getTime() + 36 * 60 * 60 * 1000),
        reason: TFRReason.VIP_MOVEMENT,
        notamNumber: 'FDC 1/2345',
        altitude: { lower: 0, upper: 18000 },
        isActive: true,
      },
      {
        location: { latitude: 34.0522, longitude: -118.2437 },
        radius: 3,
        startTime: new Date(now.getTime() + 20 * 60 * 60 * 1000),
        endTime: new Date(now.getTime() + 28 * 60 * 60 * 1000),
        reason: TFRReason.SPORTING_EVENT,
        notamNumber: 'FDC 1/2346',
        altitude: { lower: 0, upper: 3000 },
        isActive: true,
      },
    ];

    for (const tfr of mockTFRs) {
      await this.tfrRepo.create(tfr);
    }
  }

  /**
   * Interface for FAA NOTAM API integration (to be implemented)
   * 
   * To integrate with the real FAA NOTAM API:
   * 1. Register at https://www.notams.faa.gov/dinsQueryWeb/
   * 2. Obtain API credentials
   * 3. Implement fetchFromFAA() method below
   * 4. Replace mock data with real API calls
   */
  async fetchFromFAA(): Promise<TFR[]> {
    // TODO: Implement FAA NOTAM API integration
    // Example endpoint: https://notams.aim.faa.gov/notamSearch/
    
    throw new Error('FAA NOTAM API integration not yet implemented. Using mock data.');
  }
}

