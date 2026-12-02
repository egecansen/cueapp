/** Result of bringing scheduled notifications in line with the data. */
export interface SyncReport {
  /** False when notifications are not allowed; nothing was scheduled. */
  allowed: boolean;
  scheduled: number;
  /** How many triggers the data asks for. */
  wanted: number;
  /** How many did not fit under the OS limit. */
  dropped: number;
}

import type { Coords, Spot } from './kinds';

/** What is known about the spots watched for "any pharmacy" and the like. */
export interface NearbyReport {
  /** cached / fetched: spots are known. failed / paused: the lookup did not work. no-position: the phone could not say where it is. */
  status: 'cached' | 'fetched' | 'failed' | 'paused' | 'no-position' | 'preview';
  /** Where the spots were chosen from. Kept in memory only, for showing distances. */
  center: Coords | null;
  spots: Spot[];
}

/** Result of handing saved places and nearby spots to the OS for monitoring. */
export interface GeofenceReport {
  active: boolean;
  /** Saved places being watched. */
  monitored: number;
  /** Saved places that did not fit under the OS limit. */
  skipped: number;
  /** Null when no task uses a kind of place. */
  nearby: NearbyReport | null;
  reason?: 'permission' | 'no-places' | 'error' | 'preview';
}
