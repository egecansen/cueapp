import { activeKinds, KIND_ORDER, type Coords, type Spot } from './kinds';
import type { GeofenceReport } from './reports';
import { useStore } from '../store/store';

/**
 * Web preview: browsers cannot watch places in the background, and the preview
 * may not reach OpenStreetMap. A few made-up spots around the sample area show
 * what the phone would be watching.
 */

export const GEOFENCE_TASK = 'cue-geofence';
export const REGION_LIMIT = 20;

const CENTER: Coords = { latitude: 40.9903, longitude: 29.0291 };
const METRES = [140, 380, 720];

function sampleSpots(): Spot[] {
  return KIND_ORDER.flatMap((kind, k) =>
    METRES.map((metres, i) => {
      const angle = ((k * 3 + i) * 137 * Math.PI) / 180;
      return {
        id: `sample${i}`,
        kind,
        name: '',
        latitude: CENTER.latitude + (Math.cos(angle) * metres) / 111_320,
        longitude: CENTER.longitude + (Math.sin(angle) * metres) / 84_000,
      };
    }),
  );
}

export function defineGeofenceTask(): void {}

export async function syncGeofences(): Promise<GeofenceReport> {
  const kinds = activeKinds(useStore.getState().tasks);
  return {
    active: false,
    monitored: 0,
    skipped: 0,
    nearby: kinds.length ? { status: 'preview', center: CENTER, spots: sampleSpots().filter((spot) => kinds.includes(spot.kind)) } : null,
    reason: 'preview',
  };
}
