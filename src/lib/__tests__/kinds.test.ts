import { en } from '../../i18n/en';
import { tr } from '../../i18n/tr';
import type { PlaceKind, Task } from '../../types';
import {
  activeKinds,
  areaAround,
  buildQuery,
  CELL,
  distance,
  KIND_ORDER,
  kindsOf,
  marginInside,
  MAX_RANGE,
  parseRegion,
  parseSpots,
  REFRESH_REGION,
  selectSpots,
  splitBudget,
  spotRegion,
  type Spot,
} from '../kinds';
import { buildKindAlert } from '../plan';

/** Kadıköy, Istanbul. */
const HERE = { latitude: 40.9903, longitude: 29.0291 };

/** A point this many metres north and east of HERE. */
function offset(north: number, east: number) {
  return {
    latitude: HERE.latitude + north / 111_320,
    longitude: HERE.longitude + east / (111_320 * Math.cos((HERE.latitude * Math.PI) / 180)),
  };
}
const spot = (id: string, kind: PlaceKind, north: number, east = 0, name = ''): Spot => ({ id, kind, name, ...offset(north, east) });

const task = (id: string, extra: Partial<Task> = {}): Task => ({
  id,
  title: id,
  note: '',
  done: false,
  createdAt: 0,
  completedAt: null,
  schedule: null,
  placeIds: [],
  kinds: [],
  snoozedUntil: null,
  ...extra,
});

describe('distance', () => {
  it('measures metres', () => {
    expect(distance(HERE, HERE)).toBe(0);
    expect(distance(HERE, offset(1000, 0))).toBeCloseTo(1000, -1);
    expect(distance(HERE, offset(0, 1000))).toBeCloseTo(1000, -1);
    expect(distance(HERE, offset(300, 400))).toBeCloseTo(500, -1);
  });
});

describe('areas', () => {
  it('snaps to a fixed grid, so nearby points share an area and the server only learns the square', () => {
    const area = areaAround(HERE);
    expect(areaAround(offset(200, 200))).toEqual(area);
    expect(area.north - area.south).toBeCloseTo(3 * CELL, 9);
    expect(area.east - area.west).toBeCloseTo(3 * CELL, 9);
    // The point sits in the middle square, a full square from any edge.
    expect(marginInside(HERE, area)).toBeGreaterThan(CELL * 111_320 * 0.74 - 1);
  });

  it('says how far inside or outside an area a point is', () => {
    const area = areaAround(HERE);
    expect(marginInside(HERE, area)).toBeGreaterThan(0);
    expect(marginInside({ latitude: area.north + 0.01, longitude: HERE.longitude }, area)).toBeLessThan(0);
  });

  it('builds one query for every asked kind and its alternatives', () => {
    const query = buildQuery(['pharmacy', 'atm', 'pharmacy'], { key: 'k', south: 1, west: 2, north: 3, east: 4 });
    expect(query).toBe(
      '[out:json][timeout:20];(nwr["amenity"="pharmacy"](1,2,3,4);nwr["amenity"="atm"](1,2,3,4);nwr["amenity"="bank"]["atm"="yes"](1,2,3,4););out center;',
    );
  });
});

describe('reading OpenStreetMap', () => {
  const answer = {
    elements: [
      { type: 'node', id: 1, lat: 40.99, lon: 29.03, tags: { amenity: 'pharmacy', name: 'Gül Eczanesi' } },
      { type: 'way', id: 2, center: { lat: 40.991, lon: 29.031 }, tags: { amenity: 'bank', atm: 'yes', name: 'Bank Branch' } },
      { type: 'node', id: 3, lat: 40.992, lon: 29.032, tags: { shop: 'convenience', brand: 'BİM' } },
      { type: 'node', id: 4, lat: 40.993, lon: 29.033, tags: { shop: 'convenience', name: 'Corner kiosk' } },
      { type: 'node', id: 1, lat: 40.99, lon: 29.03, tags: { amenity: 'pharmacy', name: 'Gül Eczanesi' } },
      { type: 'node', id: 5, tags: { amenity: 'pharmacy' } },
      { type: 'relation', id: 6, center: { lat: 40.994, lon: 29.034 }, tags: { shop: 'mall' } },
      null,
      'garbage',
    ],
  };

  it('turns features into spots, once per kind they count as', () => {
    const spots = parseSpots(answer, ['pharmacy', 'atm', 'bank', 'supermarket']);
    expect(spots.map((s) => `${s.kind}:${s.id}:${s.name}`)).toEqual([
      'pharmacy:n1:Gül Eczanesi',
      'atm:w2:Bank Branch',
      'bank:w2:Bank Branch',
      'supermarket:n3:BİM',
    ]);
    expect(spots[1]).toMatchObject({ latitude: 40.991, longitude: 29.031 });
  });

  it('keeps only the kinds that were asked for', () => {
    expect(parseSpots(answer, ['mall']).map((s) => s.id)).toEqual(['r6']);
    expect(kindsOf({ amenity: 'bank', atm: 'yes' }, ['pharmacy'])).toEqual([]);
    expect(kindsOf({ shop: 'doityourself' }, ['hardware'])).toEqual(['hardware']);
  });

  it('never throws on a broken answer', () => {
    expect(parseSpots(null, ['pharmacy'])).toEqual([]);
    expect(parseSpots({ remark: 'runtime error: Query timed out' }, ['pharmacy'])).toEqual([]);
    expect(parseSpots('<html>busy</html>', ['pharmacy'])).toEqual([]);
  });
});

describe('which kinds are in use', () => {
  it('collects kinds from open tasks only, in display order', () => {
    const tasks = [task('a', { kinds: ['atm'] }), task('b', { kinds: ['pharmacy', 'atm'] }), task('c', { kinds: ['mall'], done: true })];
    expect(activeKinds(tasks)).toEqual(['pharmacy', 'atm']);
    expect(activeKinds([task('d')])).toEqual([]);
  });
});

describe('sharing the region slots', () => {
  it('gives every slot to saved places while no kind is in use', () => {
    expect(splitBudget(20, 5, 0)).toEqual({ places: 5, spots: 0, refresh: 0 });
    expect(splitBudget(20, 30, 0)).toEqual({ places: 20, spots: 0, refresh: 0 });
  });

  it('keeps room for spots and the refresh circle on an iPhone', () => {
    expect(splitBudget(20, 4, 1)).toEqual({ places: 4, spots: 15, refresh: 1 });
    // Many saved places: still at least six spots.
    expect(splitBudget(20, 30, 1)).toEqual({ places: 13, spots: 6, refresh: 1 });
    // Many kinds: two each.
    expect(splitBudget(20, 30, 5)).toEqual({ places: 9, spots: 10, refresh: 1 });
  });

  it('caps spots on Android, where slots are plentiful', () => {
    expect(splitBudget(100, 4, 2)).toEqual({ places: 4, spots: 40, refresh: 1 });
  });

  it('never hands out more than the limit', () => {
    for (const limit of [20, 100]) {
      for (let places = 0; places < 120; places += 7) {
        for (let kinds = 0; kinds <= KIND_ORDER.length; kinds++) {
          const split = splitBudget(limit, places, kinds);
          expect(split.places + split.spots + split.refresh).toBeLessThanOrEqual(limit);
          if (kinds > 0) expect(split.spots).toBeGreaterThanOrEqual(Math.min(6, kinds * 2));
        }
      }
    }
  });
});

describe('choosing spots to watch', () => {
  const pharmacies = [100, 250, 400, 800, 1200, 5000].map((m, i) => spot(`p${i}`, 'pharmacy', m));
  const atms = [150, 300, 600].map((m, i) => spot(`a${i}`, 'atm', 0, m));
  const area = areaAround(HERE);

  it('takes the nearest of each kind in turns', () => {
    const { spots } = selectSpots(HERE, [...pharmacies, ...atms], ['pharmacy', 'atm'], 4, area);
    expect(spots.map((s) => s.id)).toEqual(['p0', 'a0', 'p1', 'a1']);
  });

  it('gives leftover slots to the kinds that still have spots', () => {
    const { spots } = selectSpots(HERE, [...pharmacies, ...atms], ['pharmacy', 'atm'], 8, area);
    expect(spots.map((s) => s.id)).toEqual(['p0', 'a0', 'p1', 'a1', 'p2', 'a2', 'p3', 'p4']);
  });

  it('skips spots too far away to matter', () => {
    const { spots } = selectSpots(HERE, pharmacies, ['pharmacy'], 20, area);
    expect(spots.map((s) => s.id)).not.toContain('p5');
    expect(MAX_RANGE).toBeLessThan(5000);
  });

  it('ignores kinds nobody is waiting for', () => {
    const { spots } = selectSpots(HERE, [...pharmacies, ...atms], ['atm'], 10, area);
    expect(spots.every((s) => s.kind === 'atm')).toBe(true);
  });

  it('looks again before you pass the last watched spot of a kind', () => {
    const { refreshRadius } = selectSpots(HERE, [...pharmacies, ...atms], ['pharmacy', 'atm'], 4, area);
    // Watched pharmacies run out at 250 m and ATMs at 300 m. 60% of 250 m is below the
    // 250 m floor (smaller circles are unreliable), so the floor applies.
    expect(refreshRadius).toBe(250);
    // With every spot in range watched, only the edge of the looked-up area limits the circle.
    const roomy = selectSpots(HERE, [...pharmacies, ...atms], ['pharmacy', 'atm'], 8, area);
    expect(roomy.refreshRadius).toBe(Math.round(marginInside(HERE, area) * 0.6));
  });

  it('looks again before leaving the area that was looked up', () => {
    const edge = marginInside(HERE, area);
    const { refreshRadius } = selectSpots(HERE, [spot('only', 'pharmacy', 50)], ['pharmacy'], 10, area);
    expect(refreshRadius).toBeLessThanOrEqual(Math.max(250, Math.round(edge * 0.6)));
  });

  it('keeps a small circle when nothing is known yet, so it retries soon', () => {
    expect(selectSpots(HERE, [], ['pharmacy'], 10, null)).toEqual({ spots: [], refreshRadius: 480 });
  });
});

describe('region names', () => {
  it('round-trips spots, the refresh circle and saved places', () => {
    const s = spot('n42', 'atm', 0);
    expect(parseRegion(spotRegion(s))).toEqual({ type: 'spot', kind: 'atm', spotId: 'n42' });
    expect(parseRegion(REFRESH_REGION)).toEqual({ type: 'refresh' });
    expect(parseRegion('abc123xyz')).toEqual({ type: 'place', placeId: 'abc123xyz' });
    expect(parseRegion('kind:nonsense:1')).toEqual({ type: 'place', placeId: 'kind:nonsense:1' });
  });
});

describe('the alert near a spot', () => {
  const tasks = [
    task('Buy vitamins', { kinds: ['pharmacy'] }),
    task('Sunscreen', { kinds: ['pharmacy', 'supermarket'] }),
    task('Cash', { kinds: ['atm'] }),
    task('Old', { kinds: ['pharmacy'], done: true }),
  ];

  it('names the kind and the spot, and lists what is waiting', () => {
    expect(buildKindAlert('pharmacy', 'Gül Eczanesi', tasks, en)).toEqual({
      id: 'cue_k_pharmacy',
      title: 'Pharmacy nearby',
      body: 'Gül Eczanesi: Buy vitamins, Sunscreen',
      data: { kind: 'nearby', placeKind: 'pharmacy' },
    });
  });

  it('speaks Turkish, and copes with a spot that has no name', () => {
    expect(buildKindAlert('atm', '', tasks, tr)).toMatchObject({ title: 'Yakında bir ATM var', body: 'Cash' });
  });

  it('stays quiet when nothing is waiting', () => {
    expect(buildKindAlert('mall', 'Akasya', tasks, en)).toBeNull();
  });

  it('has words for every kind in every language', () => {
    for (const t of [en, tr]) {
      for (const kind of KIND_ORDER) {
        expect(t.kinds[kind].name).toBeTruthy();
        expect(t.kinds[kind].any).toBeTruthy();
        expect(t.kinds[kind].nearby).toBeTruthy();
      }
    }
  });
});
