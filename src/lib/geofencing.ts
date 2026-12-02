import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform } from 'react-native';

import { getT } from '../i18n';
import { useStore, whenHydrated } from '../store/store';
import { flushStorage, readJSON, writeJSON } from '../store/storage';
import type { PlaceKind } from '../types';
import { activeKinds, distance, KINDS, parseRegion, REFRESH_REGION, selectSpots, splitBudget, spotRegion, type Coords, type Spot } from './kinds';
import { positionNow, spotsAround } from './nearby';
import { notificationsAllowed, presentNow } from './notifications';
import { buildKindAlert, buildPlaceAlert, CHANNEL, pickRegions, regionSignature } from './plan';
import type { GeofenceReport, NearbyReport } from './reports';

/**
 * Arrival alerts. The OS watches circles and wakes the app (even when it is
 * closed) as the phone crosses one. Three kinds of circle share the OS's slots:
 *
 * - one around each saved place;
 * - one around each of the nearest spots of a kind a task is waiting for
 *   ("any pharmacy"), found on OpenStreetMap (src/lib/nearby.ts);
 * - while any kind is in use, one wider circle around where those spots were
 *   chosen. Leaving it means the choice is out of date, so the app wakes,
 *   picks the spots nearest to where it now is, and draws a new wide circle.
 */

export const GEOFENCE_TASK = 'cue-geofence';

/** iOS monitors at most 20 regions per app, Android 100. */
export const REGION_LIMIT = Platform.OS === 'ios' ? 20 : 100;

/** Location fixes wobble at the edge of a circle; don't alert twice for one visit. */
const COOLDOWN_MS = 20 * 60_000;
/** Walking down a high street passes pharmacy after pharmacy: one reminder per kind per hour. */
const KIND_COOLDOWN_MS = 60 * 60_000;

const STATE_KEY = 'cue.geofence';

interface Watched {
  /** Where the spots were chosen from, and how far one can move before choosing again. */
  center: Coords;
  radius: number;
  kinds: PlaceKind[];
  spots: Spot[];
  /** How many spot slots there were: more or fewer slots means choosing again. */
  budget: number;
  status: NearbyReport['status'];
}

interface GeofenceState {
  /** Identifies the region set last handed to the OS. */
  signature: string | null;
  inside: Record<string, boolean>;
  alertedAt: Record<string, number>;
  kindAlertedAt: Partial<Record<PlaceKind, number>>;
  nearby: Watched | null;
}

const emptyState = (): GeofenceState => ({ signature: null, inside: {}, alertedAt: {}, kindAlertedAt: {}, nearby: null });

async function readState(): Promise<GeofenceState> {
  // Older saved state lacks the newer fields.
  return { ...emptyState(), ...(await readJSON<Partial<GeofenceState>>(STATE_KEY, {})) };
}

// Region events and syncs all touch the same small state, so they run one at a time.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => {});
  return next;
}

interface RegionEvent {
  eventType: Location.GeofencingEventType;
  region: Location.LocationRegion;
}

/** Must run at module scope before the app renders, so headless launches find the task. */
export function defineGeofenceTask(): void {
  if (TaskManager.isTaskDefined(GEOFENCE_TASK)) return;
  TaskManager.defineTask<RegionEvent>(GEOFENCE_TASK, async ({ data, error }) => {
    const identifier = data?.region?.identifier;
    if (error || !identifier) return;
    await serial(() => onRegionEvent(data.eventType, identifier));
  });
}

async function onRegionEvent(eventType: Location.GeofencingEventType, identifier: string): Promise<void> {
  const region = parseRegion(identifier);

  if (region.type === 'refresh') {
    // Left the wide circle: choose the spots nearest to here. Entering it is only the OS restating where we are.
    if (eventType === Location.GeofencingEventType.Exit) {
      await whenHydrated();
      await reconcile(AppState.currentState === 'active' ? 'foreground' : 'background');
      await flushStorage();
    }
    return;
  }

  const state = await readState();

  if (eventType === Location.GeofencingEventType.Exit) {
    if (state.inside[identifier]) {
      state.inside[identifier] = false;
      await writeJSON(STATE_KEY, state);
      await flushStorage();
    }
    return;
  }
  if (eventType !== Location.GeofencingEventType.Enter) return;

  // The OS reports the current state again whenever regions are (re)registered.
  // Only a real outside-to-inside change counts as arriving.
  const alreadyInside = state.inside[identifier] === true;
  state.inside[identifier] = true;

  if (!alreadyInside) {
    await whenHydrated();
    const { places, tasks } = useStore.getState();
    const t = getT();
    const now = Date.now();
    const recently = now - (state.alertedAt[identifier] ?? 0) < COOLDOWN_MS;

    let alert: ReturnType<typeof buildPlaceAlert> = null;
    if (region.type === 'place') {
      const place = places.find((p) => p.id === region.placeId);
      alert = place ? buildPlaceAlert(place, tasks, t.notify) : null;
    } else {
      const kindRecently = now - (state.kindAlertedAt[region.kind] ?? 0) < KIND_COOLDOWN_MS;
      const spot = state.nearby?.spots.find((s) => s.kind === region.kind && s.id === region.spotId);
      alert = kindRecently ? null : buildKindAlert(region.kind, spot?.name ?? '', tasks, t);
    }

    if (alert && !recently && (await notificationsAllowed())) {
      state.alertedAt[identifier] = now;
      if (region.type === 'spot') state.kindAlertedAt[region.kind] = now;
      try {
        await presentNow({ ...alert, channel: CHANNEL.places });
      } catch {
        // Missing the alert is better than crashing a background launch.
      }
    }
  }

  await writeJSON(STATE_KEY, state);
  await flushStorage();
}

/** Hand the current places and nearby spots to the OS, or stop monitoring when there is nothing to watch. */
export function syncGeofences(): Promise<GeofenceReport> {
  return serial(() => reconcile('foreground'));
}

interface Region {
  id: string;
  latitude: number;
  longitude: number;
  radius: number;
  notifyOnEnter: boolean;
}

/**
 * Bring the OS's regions in line with the data. In the background (woken by
 * leaving the wide circle) there are only seconds, so position and lookup get
 * short time limits there.
 */
async function reconcile(mode: 'foreground' | 'background'): Promise<GeofenceReport> {
  const { places, tasks } = useStore.getState();
  const kinds = activeKinds(tasks);
  try {
    const started = await Location.hasStartedGeofencingAsync(GEOFENCE_TASK).catch(() => false);
    const state = await readState();

    if (places.length === 0 && kinds.length === 0) {
      if (started) await Location.stopGeofencingAsync(GEOFENCE_TASK);
      if (state.signature !== null || state.nearby) await writeJSON(STATE_KEY, emptyState());
      return { active: false, monitored: 0, skipped: 0, nearby: null, reason: 'no-places' };
    }

    const permission = await Location.getBackgroundPermissionsAsync();
    if (!permission.granted) {
      return { active: false, monitored: 0, skipped: 0, nearby: kinds.length ? toReport(state.nearby) : null, reason: 'permission' };
    }

    const split = splitBudget(REGION_LIMIT, places.length, kinds.length);
    const chosenPlaces = pickRegions(places, tasks, split.places);

    // Nearby spots: keep the current choice while it still holds, choose again when it does not.
    let watched = kinds.length > 0 ? state.nearby : null;
    let position: Coords | null = null;
    if (kinds.length > 0) {
      position = await positionNow(mode === 'background' ? 4000 : 10_000);
      const sameKinds = !!watched && watched.kinds.join() === kinds.join();
      const moved = !!watched && !!position && distance(position, watched.center) > watched.radius * 0.9;
      // A failed lookup is retried whenever the app is opened, not only after moving.
      const retry = !!watched && mode === 'foreground' && (watched.status === 'failed' || watched.status === 'paused');
      const stale = !watched || !sameKinds || moved || retry || watched.budget !== split.spots;
      if (stale && position) {
        const lookup = await spotsAround(position, kinds, mode === 'background' ? 5000 : 15_000);
        const selection = selectSpots(position, lookup.spots, kinds, split.spots, lookup.area);
        watched = { center: position, radius: selection.refreshRadius, kinds, spots: selection.spots, budget: split.spots, status: lookup.status };
      } else if (stale && !watched) {
        watched = null;
      }
    }

    const regions: Region[] = chosenPlaces.map((place) => ({
      id: place.id,
      latitude: place.latitude,
      longitude: place.longitude,
      radius: place.radius,
      notifyOnEnter: true,
    }));
    if (watched) {
      for (const spot of watched.spots) {
        regions.push({ id: spotRegion(spot), latitude: spot.latitude, longitude: spot.longitude, radius: KINDS[spot.kind].radius, notifyOnEnter: true });
      }
      regions.push({ id: REFRESH_REGION, ...watched.center, radius: watched.radius, notifyOnEnter: false });
    }

    const signature = regionSignature(regions);
    if (!started || state.signature !== signature) {
      await Location.startGeofencingAsync(
        GEOFENCE_TASK,
        regions.map((region) => ({
          identifier: region.id,
          latitude: region.latitude,
          longitude: region.longitude,
          radius: region.radius,
          notifyOnEnter: region.notifyOnEnter,
          notifyOnExit: true,
        })),
      );
      // Regions no longer watched lose their state; the OS will tell us again where
      // the phone is for the ones that remain.
      const ids = new Set(regions.map((region) => region.id));
      const keep = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([id]) => ids.has(id)));
      const inside = keep(state.inside);
      // Choosing spots with the app open (adding a task while standing in a pharmacy, say)
      // should not set off an alert for the one you are already at. In the background the
      // choice is made because you are on the move, and being near one is worth an alert.
      if (mode === 'foreground' && position && watched) {
        for (const spot of watched.spots) {
          const id = spotRegion(spot);
          if (!(id in inside) && distance(position, spot) <= KINDS[spot.kind].radius) inside[id] = true;
        }
      }
      state.signature = signature;
      state.inside = inside;
      state.alertedAt = keep(state.alertedAt);
    }
    state.nearby = watched;
    await writeJSON(STATE_KEY, state);

    return {
      active: true,
      monitored: chosenPlaces.length,
      skipped: places.length - chosenPlaces.length,
      nearby: kinds.length > 0 ? (watched ? toReport(watched) : { status: 'no-position', center: null, spots: [] }) : null,
    };
  } catch {
    return { active: false, monitored: 0, skipped: 0, nearby: null, reason: 'error' };
  }
}

const toReport = (watched: Watched | null): NearbyReport | null =>
  watched ? { status: watched.status, center: watched.center, spots: watched.spots } : null;
