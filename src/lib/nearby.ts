import * as Location from 'expo-location';

import { APP_VERSION } from '../config';
import { readJSON, writeJSON } from '../store/storage';
import type { PlaceKind } from '../types';
import { areaAround, buildQuery, marginInside, parseSpots, type Area, type Coords, type Spot } from './kinds';

/**
 * Finding spots of a kind near the phone, from OpenStreetMap's public Overpass
 * servers. An area (the 2 km square you are in plus the eight around it) is
 * looked up once and cached for two weeks, so moving around town mostly reads
 * the cache. That matters twice over: the public servers ask for light use,
 * and after a geofence event iOS gives the app only about ten seconds.
 */

const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const CACHE_KEY = 'cue.nearby';
const MAX_AGE = 14 * 24 * 60 * 60_000;
const KEEP_AREAS = 10;
/** A cached area is good enough while you are at least this far inside it. */
const MIN_MARGIN = 600;

interface CachedArea {
  area: Area;
  kinds: PlaceKind[];
  fetchedAt: number;
  spots: Spot[];
}

interface Cache {
  areas: CachedArea[];
  /** After an error the servers are left alone until then. */
  pausedUntil: number;
}

export type LookupStatus = 'cached' | 'fetched' | 'failed' | 'paused';

export interface Lookup {
  spots: Spot[];
  /** The area the spots cover, or null when nothing is known about this spot on the map. */
  area: Area | null;
  status: LookupStatus;
}

const covers = (entry: CachedArea, kinds: PlaceKind[]) => kinds.every((kind) => entry.kinds.includes(kind));

/** Spots of these kinds around a point, from the cache when it covers the point, otherwise from the network. */
export async function spotsAround(point: Coords, kinds: PlaceKind[], timeoutMs: number): Promise<Lookup> {
  const cache = await readJSON<Cache>(CACHE_KEY, { areas: [], pausedUntil: 0 });
  const now = Date.now();
  const usable = cache.areas
    .filter((entry) => covers(entry, kinds))
    .map((entry) => ({ entry, margin: marginInside(point, entry.area) }))
    .sort((a, b) => b.margin - a.margin);

  const good = usable.find(({ entry, margin }) => margin >= MIN_MARGIN && now - entry.fetchedAt < MAX_AGE);
  if (good) return { spots: good.entry.spots, area: good.entry.area, status: 'cached' };

  // Whatever we have for this point, however old or close to its edge, beats nothing if the lookup fails.
  const fallback = usable.find(({ margin }) => margin > 0)?.entry ?? null;
  const fail = (status: LookupStatus): Lookup => ({ spots: fallback?.spots ?? [], area: fallback?.area ?? null, status });

  if (now < cache.pausedUntil) return fail('paused');

  const area = areaAround(point);
  // Ask for every kind this square was already known for too, so the cache entry stays complete.
  const previous = cache.areas.find((entry) => entry.area.key === area.key);
  const asked = [...new Set([...kinds, ...(previous?.kinds ?? [])])];
  const result = await fetchArea(area, asked, timeoutMs);

  if (result === 'busy' || result === 'error') {
    cache.pausedUntil = now + (result === 'busy' ? 30 : 10) * 60_000;
    await writeJSON(CACHE_KEY, cache);
    return fail('failed');
  }

  const entry: CachedArea = { area, kinds: asked, fetchedAt: now, spots: result };
  cache.areas = [entry, ...cache.areas.filter((other) => other.area.key !== area.key)].slice(0, KEEP_AREAS);
  cache.pausedUntil = 0;
  await writeJSON(CACHE_KEY, cache);
  return { spots: result, area, status: 'fetched' };
}

/** Tries each server in turn. 'busy' means a server asked us to slow down. */
async function fetchArea(area: Area, kinds: PlaceKind[], timeoutMs: number): Promise<Spot[] | 'busy' | 'error'> {
  const body = `data=${encodeURIComponent(buildQuery(kinds, area))}`;
  const deadline = Date.now() + timeoutMs;
  let outcome: 'busy' | 'error' = 'error';
  for (const endpoint of ENDPOINTS) {
    const left = deadline - Date.now();
    if (left < 1500) break;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), left);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
          // The servers ask apps to identify themselves.
          'User-Agent': `Cue/${APP_VERSION} (personal to-do app)`,
        },
        body,
        signal: controller.signal,
      });
      if (response.status === 429 || response.status === 406) {
        outcome = 'busy';
        continue;
      }
      if (!response.ok) continue;
      const json: unknown = await response.json();
      // A query that ran out of time answers 200 with a "remark" and no elements; treat it as a failure.
      if ((json as { remark?: string })?.remark && !(json as { elements?: unknown[] }).elements?.length) continue;
      return parseSpots(json, kinds);
    } catch {
      // Timed out or offline: try the next server.
    } finally {
      clearTimeout(timer);
    }
  }
  return outcome;
}

/**
 * Where the phone is. In the background there is little time, so a recent fix
 * is preferred and a fresh one is only waited for briefly.
 */
export async function positionNow(timeoutMs: number): Promise<Coords | null> {
  try {
    const last = await Location.getLastKnownPositionAsync({ maxAge: 3 * 60_000, requiredAccuracy: 300 });
    if (last) return { latitude: last.coords.latitude, longitude: last.coords.longitude };
    const fresh = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    return fresh ? { latitude: fresh.coords.latitude, longitude: fresh.coords.longitude } : null;
  } catch {
    return null;
  }
}
