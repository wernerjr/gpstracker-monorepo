/**
 * Shared domain types for GPS Tracker apps.
 */

export interface LocationData {
  latitude: number;
  longitude: number;
  speed: number;
  timestamp: number;
}

export interface LocationRecord extends LocationData {
  id?: number;
  guid: string;
  trackingId?: string | null;
  accuracy: number;
  synced?: number;
}

export interface TrackingSession {
  locations: LocationRecord[];
  startTime: number;
  endTime: number;
  distance: number;
  maxSpeed: number;
  averageSpeed: number;
}

export interface SyncResult {
  success: boolean;
  syncedCount: number;
  error?: string;
}

export const LOCATIONS_COLLECTION = 'locations' as const;
