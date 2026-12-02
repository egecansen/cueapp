import type { PlaceKind, Task } from '../types';

/**
 * "Any pharmacy": the pure part. Which OpenStreetMap features count as each
 * kind, how an area is asked for and read back, and which of the spots found
 * the phone should watch. No React Native imports, so all of it is unit-tested;
 * src/lib/nearby.ts does the fetching and the OS calls.
 */

export const KIND_ORDER: PlaceKind[] = ['pharmacy', 'atm', 'bank', 'supermarket', 'bakery', 'mall', 'fuel', 'post', 'hardware'];

interface KindSpec {
  /** Overpass tag filters; a feature matching any of them counts. */
  filters: string[];
  /** How close counts as "at" one, in metres. Malls are large and their point sits in the middle. */
  radius: number;
}

export const KINDS: Record<PlaceKind, KindSpec> = {
  pharmacy: { filters: ['["amenity"="pharmacy"]'], radius: 100 },
  // Most bank branches have a cash machine; OpenStreetMap marks them atm=yes.
  atm: { filters: ['["amenity"="atm"]', '["amenity"="bank"]["atm"="yes"]'], radius: 100 },
  bank: { filters: ['["amenity"="bank"]'], radius: 100 },
  // Chain convenience stores (BİM, A101, Şok, 7-Eleven) carry a brand tag; corner kiosks mostly do not.
  supermarket: { filters: ['["shop"="supermarket"]', '["shop"="convenience"]["brand"]'], radius: 120 },
  bakery: { filters: ['["shop"="bakery"]'], radius: 100 },
  mall: { filters: ['["shop"="mall"]'], radius: 250 },
  fuel: { filters: ['["amenity"="fuel"]'], radius: 120 },
  post: { filters: ['["amenity"="post_office"]'], radius: 100 },
  hardware: { filters: ['["shop"~"^(hardware|doityourself)$"]'], radius: 100 },
};

/** One spot of one kind. A bank with a cash machine is two spots: one bank, one ATM. */
export interface Spot {
  /** OpenStreetMap type and id, e.g. "n123456". */
  id: string;
  kind: PlaceKind;
  latitude: number;
  longitude: number;
  name: string;
}

export interface Coords {
  latitude: number;
  longitude: number;
}

// ------------------------------------------------------------------ distance

const EARTH = 6_371_000;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Metres between two points. */
export function distance(a: Coords, b: Coords): number {
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

// ---------------------------------------------------------------------- area

/**
 * The world is cut into fixed squares of this many degrees (about 2.2 km north
 * to south). A lookup asks for the square you are in plus the eight around it,
 * so the server learns which square you are in, never where in it.
 */
export const CELL = 0.02;

export interface Area {
  /** The square the lookup was made for, as "row:column". */
  key: string;
  south: number;
  west: number;
  north: number;
  east: number;
}

export function areaAround(point: Coords): Area {
  const row = Math.floor(point.latitude / CELL);
  const col = Math.floor(point.longitude / CELL);
  const round = (n: number) => Math.round(n * 1e6) / 1e6;
  return {
    key: `${row}:${col}`,
    south: round((row - 1) * CELL),
    west: round((col - 1) * CELL),
    north: round((row + 2) * CELL),
    east: round((col + 2) * CELL),
  };
}

/** How far a point is from the nearest edge of an area, in metres; negative when outside it. */
export function marginInside(point: Coords, area: Area): number {
  const inside = point.latitude >= area.south && point.latitude <= area.north && point.longitude >= area.west && point.longitude <= area.east;
  const edges = [
    distance(point, { latitude: area.south, longitude: point.longitude }),
    distance(point, { latitude: area.north, longitude: point.longitude }),
    distance(point, { latitude: point.latitude, longitude: area.west }),
    distance(point, { latitude: point.latitude, longitude: area.east }),
  ];
  return inside ? Math.min(...edges) : -Math.min(...edges);
}

// --------------------------------------------------------------------- query

/** The Overpass query for every spot of these kinds in an area. */
export function buildQuery(kinds: PlaceKind[], area: Area): string {
  const box = `(${area.south},${area.west},${area.north},${area.east})`;
  const parts = [...new Set(kinds)].flatMap((kind) => KINDS[kind].filters.map((filter) => `nwr${filter}${box};`));
  return `[out:json][timeout:20];(${parts.join('')});out center;`;
}

interface OsmElement {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

/** Which of the asked-for kinds a feature counts as, judged by its tags (the query alone cannot say). */
export function kindsOf(tags: Record<string, string>, asked: PlaceKind[]): PlaceKind[] {
  const has = (key: string, value: string) => tags[key] === value;
  const test: Record<PlaceKind, () => boolean> = {
    pharmacy: () => has('amenity', 'pharmacy'),
    atm: () => has('amenity', 'atm') || (has('amenity', 'bank') && has('atm', 'yes')),
    bank: () => has('amenity', 'bank'),
    supermarket: () => has('shop', 'supermarket') || (has('shop', 'convenience') && !!tags.brand),
    bakery: () => has('shop', 'bakery'),
    mall: () => has('shop', 'mall'),
    fuel: () => has('amenity', 'fuel'),
    post: () => has('amenity', 'post_office'),
    hardware: () => has('shop', 'hardware') || has('shop', 'doityourself'),
  };
  return asked.filter((kind) => test[kind]());
}

/** Reads an Overpass JSON answer into spots. Anything malformed is skipped, never thrown on. */
export function parseSpots(json: unknown, asked: PlaceKind[]): Spot[] {
  const elements = (json as { elements?: unknown })?.elements;
  if (!Array.isArray(elements)) return [];
  const spots: Spot[] = [];
  const seen = new Set<string>();
  for (const raw of elements as OsmElement[]) {
    const latitude = raw?.lat ?? raw?.center?.lat;
    const longitude = raw?.lon ?? raw?.center?.lon;
    if (typeof latitude !== 'number' || typeof longitude !== 'number' || typeof raw.id !== 'number' || !raw.type) continue;
    const tags = raw.tags ?? {};
    const id = `${raw.type[0]}${raw.id}`;
    const name = (tags.name ?? tags.brand ?? tags.operator ?? '').trim();
    for (const kind of kindsOf(tags, asked)) {
      const key = `${kind}:${id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      spots.push({ id, kind, latitude: Math.round(latitude * 1e6) / 1e6, longitude: Math.round(longitude * 1e6) / 1e6, name });
    }
  }
  return spots;
}

// ----------------------------------------------------------------- selection

/** Kinds that some open task is waiting for, in display order. */
export function activeKinds(tasks: Task[]): PlaceKind[] {
  const wanted = new Set<PlaceKind>();
  for (const task of tasks) if (!task.done) for (const kind of task.kinds ?? []) wanted.add(kind);
  return KIND_ORDER.filter((kind) => wanted.has(kind));
}

/**
 * How the phone's region slots are shared. Saved places come first, but while
 * any kind is in use some slots are kept for the nearest spots, plus one for
 * the wide circle whose exit means "time to look again".
 */
export function splitBudget(limit: number, placeCount: number, kindsInUse: number): { places: number; spots: number; refresh: number } {
  if (kindsInUse === 0) return { places: Math.min(placeCount, limit), spots: 0, refresh: 0 };
  // At least two spots per kind (and six in all) survive however many places are saved.
  const keep = Math.min(limit - 1, Math.max(6, kindsInUse * 2));
  const places = Math.min(placeCount, limit - 1 - keep);
  // Android allows 100 regions; more than 40 nearby spots would only cost battery.
  const spots = Math.min(40, limit - 1 - places);
  return { places, spots, refresh: 1 };
}

/** Spots further than this are not worth a slot: you will not be near them before the next look. */
export const MAX_RANGE = 4000;
const MIN_REFRESH = 250;
const MAX_REFRESH = 2500;

export interface Selection {
  spots: Spot[];
  /** Radius of the circle around `center` whose exit triggers the next look. */
  refreshRadius: number;
}

/**
 * The nearest spots of each kind, taken in turns so every kind gets its share,
 * and how far you can move before the choice is out of date: a little less
 * than the distance at which any kind runs out of watched spots, or at which
 * the known area ends.
 */
export function selectSpots(center: Coords, spots: Spot[], kinds: PlaceKind[], budget: number, area: Area | null): Selection {
  const byKind = kinds.map((kind) =>
    spots
      .filter((spot) => spot.kind === kind)
      .map((spot) => ({ spot, metres: distance(center, spot) }))
      .filter((entry) => entry.metres <= MAX_RANGE)
      .sort((a, b) => a.metres - b.metres),
  );

  const chosen: { spot: Spot; metres: number }[] = [];
  const taken = byKind.map(() => 0);
  for (let round = 0; chosen.length < budget; round++) {
    let added = false;
    for (let k = 0; k < byKind.length && chosen.length < budget; k++) {
      const next = byKind[k][round];
      if (next) {
        chosen.push(next);
        taken[k] += 1;
        added = true;
      }
    }
    if (!added) break;
  }

  // A kind with spots left over goes stale once you are past its furthest watched one.
  // With no area known yet (offline, say), look again after a short walk.
  let reach = area ? Math.max(0, marginInside(center, area)) : 800;
  byKind.forEach((list, k) => {
    if (taken[k] > 0 && taken[k] < list.length) reach = Math.min(reach, list[taken[k] - 1].metres);
  });
  const refreshRadius = Math.round(Math.min(MAX_REFRESH, Math.max(MIN_REFRESH, reach * 0.6)));

  return { spots: chosen.map((entry) => entry.spot), refreshRadius };
}

// ------------------------------------------------------------------- regions

/** Region identifiers. Saved places use their own id, which never contains ":". */
export const REFRESH_REGION = 'cue:refresh';
export const spotRegion = (spot: Spot) => `kind:${spot.kind}:${spot.id}`;

export function parseRegion(identifier: string): { type: 'refresh' } | { type: 'spot'; kind: PlaceKind; spotId: string } | { type: 'place'; placeId: string } {
  if (identifier === REFRESH_REGION) return { type: 'refresh' };
  const match = /^kind:([a-z]+):(.+)$/.exec(identifier);
  if (match && (KIND_ORDER as string[]).includes(match[1])) return { type: 'spot', kind: match[1] as PlaceKind, spotId: match[2] };
  return { type: 'place', placeId: identifier };
}
