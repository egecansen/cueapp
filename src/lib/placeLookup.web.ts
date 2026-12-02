/** Web preview: no device location or geocoder. */

export interface Coords {
  latitude: number;
  longitude: number;
}

export async function currentPosition(): Promise<Coords | null> {
  return null;
}

export async function searchAddress(_query: string): Promise<Coords | null> {
  return null;
}

export async function describeAddress(_coords: Coords): Promise<string> {
  return '';
}
