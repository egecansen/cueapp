import * as Location from 'expo-location';

/** Thin wrappers over the device's location and geocoder. Each returns null rather than throwing. */

export interface Coords {
  latitude: number;
  longitude: number;
}

/** Where the phone is now. Needs "while using" location permission. */
export async function currentPosition(): Promise<Coords | null> {
  try {
    // A recent fix is instant; fall back to asking for a fresh one.
    const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000, requiredAccuracy: 200 });
    const fix = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return { latitude: fix.coords.latitude, longitude: fix.coords.longitude };
  } catch {
    return null;
  }
}

/** Find an address or place name with the platform geocoder (no API key involved). */
export async function searchAddress(query: string): Promise<Coords | null> {
  try {
    const [match] = await Location.geocodeAsync(query);
    return match ? { latitude: match.latitude, longitude: match.longitude } : null;
  } catch {
    return null;
  }
}

/** A short human label for a point, e.g. "Baker Street, Marylebone". */
export async function describeAddress({ latitude, longitude }: Coords): Promise<string> {
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (!place) return '';
    const parts = [place.street ?? place.name, place.district ?? place.city].filter((part): part is string => !!part);
    return [...new Set(parts)].join(', ');
  } catch {
    return '';
  }
}
