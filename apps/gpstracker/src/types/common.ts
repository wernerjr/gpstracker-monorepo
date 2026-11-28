import type { LocationData, LocationRecord, SyncResult } from './location';

export type { LocationData, LocationRecord, SyncResult } from './location';

export interface TrackingContextData {
  isTracking: boolean;
  startTracking: () => void;
  stopTracking: () => void;
  currentSpeed: number;
  averageSpeed: number;
  maxSpeed: number;
  accuracy: number | null;
  currentLocation: LocationData | null;
}

export interface SyncContextData {
  unsyncedCount: number;
  updateUnsyncedCount: (count?: number) => void;
  isSyncing: boolean;
  syncData: () => Promise<SyncResult>;
  getUnsyncedRecords: () => Promise<LocationRecord[]>;
}

export interface SyncManagementReturn {
  unsyncedRecords: LocationRecord[];
  isSyncing: boolean;
  isDeleting: boolean;
  isLoading: boolean;
  hasMore: boolean;
  handleSync: () => Promise<SyncResult>;
  handleDeleteRecord: (id: number) => Promise<void>;
  handleDeleteUnsynced: () => Promise<void>;
  loadUnsyncedRecords: (page: number, append?: boolean) => Promise<void>;
  loadMoreRecords: () => void;
}