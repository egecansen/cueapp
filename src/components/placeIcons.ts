import type { PlaceIcon, PlaceKind } from '../types';
import type { Tone } from '../theme/tokens';
import type { IconName } from './Icon';

/** Place categories, in the order the picker shows them. Their names live in the language files. */
export const PLACE_ICON_ORDER: PlaceIcon[] = [
  'pin', 'cart', 'bag', 'store', 'home', 'work', 'building', 'pill', 'gym', 'coffee',
  'food', 'school', 'fuel', 'bank', 'parcel', 'park', 'hospital', 'train', 'car', 'plane',
];

export const PLACE_ICONS: Record<PlaceIcon, IconName> = {
  pin: 'pin', cart: 'cart', bag: 'bag', store: 'store', home: 'home', work: 'work', building: 'building', pill: 'pill',
  gym: 'gym', coffee: 'coffee', food: 'food', school: 'school', fuel: 'fuel', bank: 'bank', parcel: 'parcel', park: 'park',
  hospital: 'hospital', train: 'train', car: 'car', plane: 'plane',
};

/**
 * Words in a place's name that give its kind away, in English and Turkish.
 * Matched against the name folded to plain lower-case letters (see `fold`),
 * so "İş" and "is", "Eczane" and "ECZANE" all hit.
 */
const HINTS: [RegExp, PlaceIcon][] = [
  [/\b(super)?market\b|grocer|\bbakkal|\bmanav|\bpazar\b|\bmigros|\bbim\b|\ba101\b|\bsok\b|carrefour/, 'cart'],
  [/\bmall\b|shopping|\bavm\b|alisveris/, 'bag'],
  [/\bhome\b|\bhouse\b|\bflat\b|apartment|\bev(im)?\b|\bdaire\b/, 'home'],
  // Before "work": İş Bankası is a bank, and "iş" alone means work.
  [/\bbank\b|\batm\b|\bbanka/, 'bank'],
  [/\bwork\b|office|\bis\b|\bis ?yeri|\bofis/, 'work'],
  [/pharmac|chemist|drugstore|eczane/, 'pill'],
  [/\bgym\b|fitness|spor salonu|\bspor\b/, 'gym'],
  [/\bcafe\b|coffee|\bkafe\b|kahve/, 'coffee'],
  [/restaurant|diner|canteen|restoran|lokanta|yemek/, 'food'],
  [/school|universit|college|campus|\bokul|universite|kampus/, 'school'],
  [/petrol|\bgas\b|fuel|benzin|akaryakit/, 'fuel'],
  [/post office|parcel|locker|\bkargo|\bptt\b|\bposta/, 'parcel'],
  [/\bpark\b|garden|\bbahce/, 'park'],
  [/hospital|clinic|doctor|dentist|hastane|klinik|doktor|disci/, 'hospital'],
  [/station|metro|subway|istasyon|\bgar\b|durak/, 'train'],
  [/parking|garage|otopark|\bgaraj/, 'car'],
  [/airport|havaliman|havaalan/, 'plane'],
  [/\bshop\b|\bstore\b|\bdukkan|\bmagaza/, 'store'],
];

/** Lower-case and strip Turkish diacritics, so one pattern covers every spelling. */
function fold(text: string): string {
  return text
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .replace(/[âîû]/g, (c) => ({ â: 'a', î: 'i', û: 'u' })[c] ?? c);
}

/** Guess a fitting icon from what the user is typing, so most places need no picking at all. */
export function suggestIcon(name: string): PlaceIcon | null {
  const folded = fold(name);
  for (const [pattern, icon] of HINTS) if (pattern.test(folded)) return icon;
  return null;
}

export const formatRadius = (metres: number) => (metres >= 1000 ? `${metres / 1000} km` : `${metres} m`);

/** The icon for each kind of place ("any pharmacy"). */
export const KIND_ICONS: Record<PlaceKind, IconName> = {
  pharmacy: 'pill',
  atm: 'banknote',
  bank: 'bank',
  supermarket: 'cart',
  bakery: 'croissant',
  mall: 'bag',
  fuel: 'fuel',
  post: 'parcel',
  hardware: 'hammer',
};

/** The card colour of each kind of place. */
export const KIND_TONES: Record<PlaceKind, Tone> = {
  pharmacy: 'sage',
  atm: 'teal',
  bank: 'navy',
  supermarket: 'terracotta',
  bakery: 'mustard',
  mall: 'lavender',
  fuel: 'charcoal',
  post: 'plum',
  hardware: 'charcoal',
};
