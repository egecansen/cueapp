export type ID = string;

/**
 * When a reminder fires. Every kind maps to wall-clock triggers the OS can keep
 * on its own, so nothing here needs the app to be running.
 *
 * Weekdays use the notification API's numbering: 1 = Sunday … 7 = Saturday.
 */
export type Schedule =
  | { kind: 'once'; at: number }
  | { kind: 'hourly'; every: number }
  | { kind: 'daily'; hour: number; minute: number }
  | { kind: 'weekly'; weekdays: number[]; hour: number; minute: number }
  | { kind: 'monthly'; day: number; hour: number; minute: number };

export type ScheduleKind = Schedule['kind'];

export interface Task {
  id: ID;
  title: string;
  note: string;
  done: boolean;
  createdAt: number;
  completedAt: number | null;
  /** Time-based reminder, or null for none. */
  schedule: Schedule | null;
  /** Places that should remind about this task on arrival. */
  placeIds: ID[];
  /** Kinds of place that should remind about it: any pharmacy, any ATM, … */
  kinds: PlaceKind[];
  /** A one-off reminder set by "Snooze", as epoch ms. */
  snoozedUntil: number | null;
}

/**
 * A kind of place rather than one particular place: "any pharmacy". Cue finds
 * the nearest ones from OpenStreetMap and watches those.
 */
export type PlaceKind = 'pharmacy' | 'atm' | 'bank' | 'supermarket' | 'bakery' | 'mall' | 'fuel' | 'post' | 'hardware';

export type PlaceIcon =
  | 'pin'
  | 'cart'
  | 'bag'
  | 'store'
  | 'home'
  | 'work'
  | 'building'
  | 'pill'
  | 'gym'
  | 'coffee'
  | 'food'
  | 'school'
  | 'fuel'
  | 'bank'
  | 'parcel'
  | 'park'
  | 'hospital'
  | 'train'
  | 'car'
  | 'plane';

/** The card colours (see src/theme/tokens.ts). */
export type Tone = 'terracotta' | 'plum' | 'lavender' | 'sage' | 'teal' | 'navy' | 'mustard' | 'charcoal';

export interface Place {
  id: ID;
  name: string;
  icon: PlaceIcon;
  /** Its card colour. Older saved places may lack one until the store migrates them. */
  tone?: Tone;
  latitude: number;
  longitude: number;
  /** Geofence radius in metres. */
  radius: number;
  address: string;
  createdAt: number;
}

/** A scheduled prompt to add things to the list. */
export interface Nudge {
  id: ID;
  label: string;
  schedule: Schedule;
  enabled: boolean;
  createdAt: number;
}

export type ThemePreference = 'system' | 'light' | 'dark';

/** The colour the buttons, ticks and highlights take. */
export type Accent = 'terracotta' | 'plum' | 'teal' | 'forest' | 'indigo';

export type Language = 'en' | 'tr';
/** `system` follows the phone's language. */
export type LanguagePreference = 'system' | Language;

export interface Settings {
  theme: ThemePreference;
  accent: Accent;
  language: LanguagePreference;
  /** Hourly reminders only fire inside this window. Minutes from midnight. */
  activeStart: number;
  activeEnd: number;
  snoozeMinutes: number;
  haptics: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  accent: 'terracotta',
  language: 'system',
  activeStart: 8 * 60,
  activeEnd: 22 * 60,
  snoozeMinutes: 60,
  haptics: true,
};
