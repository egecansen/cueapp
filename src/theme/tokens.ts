import type { Accent, Place, Tone } from '../types';

export type { Tone };

/**
 * Colour, spacing and shape. Pure data and arithmetic (no React Native
 * imports), so the contrast of every colour pairing is checked by a unit test.
 *
 * The look: warm paper, near-black ink for everything you press (pills,
 * buttons, the add button), and a set of earthy card colours ("tones") that
 * give each place, kind of place and nudge its own colour. One accent colour,
 * chosen in Settings, marks what is done and what is due now.
 */

export type Scheme = 'light' | 'dark';

export interface Palette {
  /** The canvas behind everything. */
  bg: string;
  /** Plain cards. */
  card: string;
  /** Things that float above the canvas: sheets, toasts. */
  raised: string;
  /** Text fields and quiet fills. */
  field: string;
  text: string;
  /** Secondary information. Still readable body text. */
  textSoft: string;
  /** Placeholders and decoration only. */
  textFaint: string;
  /** Hairlines and outlines of unselected pills. */
  line: string;
  /** What you press: main buttons, selected pills, the add button. Ink in light mode, paper in dark. */
  primary: string;
  onPrimary: string;
  /** Done ticks, switches, what is due now. */
  accent: string;
  onAccent: string;
  /** A wash of the accent behind accent-coloured text. */
  accentSoft: string;
  /** The accent as a text colour on cards and on `accentSoft`. */
  accentText: string;
  danger: string;
  onDanger: string;
  dangerSoft: string;
  success: string;
  onSuccess: string;
  warn: string;
  warnSoft: string;
  scrim: string;
}


export interface ToneColors {
  /** A solid card. */
  fill: string;
  /** Text and icons on the solid card. */
  ink: string;
  /** Secondary text on the solid card. */
  inkSoft: string;
  /** A pale version, for icon bubbles on plain cards. */
  pastel: string;
  /** Icons on the pale version. */
  deep: string;
}

export interface Theme {
  scheme: Scheme;
  accent: Accent;
  color: Palette;
  tones: Record<Tone, ToneColors>;
}

/** `#rrggbb` → [r, g, b] */
export function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Blend `from` towards `to` by `amount` (0…1). */
export function mix(from: string, to: string, amount: number): string {
  const a = rgb(from);
  const b = rgb(to);
  return `#${a.map((channel, i) => Math.round(channel + (b[i] - channel) * amount).toString(16).padStart(2, '0')).join('')}`;
}

/** WCAG contrast ratio between two opaque colours. */
export function contrast(a: string, b: string): number {
  const luminance = (hex: string) => {
    const [r, g, bl] = rgb(hex).map((channel) => {
      const c = channel / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const INK = '#1D1B18';
const PAPER = '#F2EEE7';
const NIGHT = '#151412';

/** Each accent as it appears on a light and on a dark background. */
export const ACCENTS: Record<Accent, Record<Scheme, string>> = {
  terracotta: { light: '#BF4E2E', dark: '#F08C6E' },
  plum: { light: '#8C4A56', dark: '#E3A3AE' },
  teal: { light: '#2A7686', dark: '#7FCAD7' },
  forest: { light: '#4D7539', dark: '#A9D48F' },
  indigo: { light: '#5459B0', dark: '#AFB3F0' },
};

export const ACCENT_ORDER: Accent[] = ['terracotta', 'plum', 'teal', 'forest', 'indigo'];

/** Card colours. Pale ones carry dark text, deep ones white. */
const TONE_BASE: Record<Tone, { fill: string; dark: boolean }> = {
  terracotta: { fill: '#B84A2B', dark: false },
  plum: { fill: '#86474F', dark: false },
  lavender: { fill: '#A3A7DE', dark: true },
  sage: { fill: '#A8CB92', dark: true },
  teal: { fill: '#2C7888', dark: false },
  navy: { fill: '#203246', dark: false },
  mustard: { fill: '#D6C95A', dark: true },
  charcoal: { fill: '#3B3936', dark: false },
};

export const TONE_ORDER: Tone[] = ['terracotta', 'plum', 'lavender', 'sage', 'teal', 'navy', 'mustard', 'charcoal'];

/** The ink blended as far towards the card colour as it can go while staying readable (4.6:1). */
function softest(ink: string, fill: string): string {
  for (let amount = 0.32; amount > 0; amount -= 0.02) {
    const candidate = mix(ink, fill, amount);
    if (contrast(candidate, fill) >= 4.6) return candidate;
  }
  return ink;
}

function tonesFor(scheme: Scheme, card: string): Record<Tone, ToneColors> {
  const out = {} as Record<Tone, ToneColors>;
  for (const tone of TONE_ORDER) {
    const { fill, dark } = TONE_BASE[tone];
    const ink = dark ? INK : '#FFFFFF';
    out[tone] = {
      fill,
      ink,
      inkSoft: softest(ink, fill),
      pastel: scheme === 'light' ? mix(fill, '#FFFFFF', 0.8) : mix(fill, card, 0.72),
      deep: scheme === 'light' ? mix(fill, '#000000', dark ? 0.45 : 0.12) : mix(fill, '#FFFFFF', dark ? 0.1 : 0.45),
    };
  }
  return out;
}

function lightPalette(accent: string): Palette {
  return {
    bg: PAPER,
    card: '#FFFFFF',
    raised: '#FBF9F5',
    field: '#E8E3DA',
    text: INK,
    textSoft: '#5E584F',
    textFaint: '#7D776D',
    line: '#DCD6CC',
    primary: INK,
    onPrimary: '#FFFFFF',
    accent,
    onAccent: '#FFFFFF',
    accentSoft: mix('#FFFFFF', accent, 0.14),
    accentText: mix(accent, '#000000', 0.12),
    danger: '#B53A32',
    onDanger: '#FFFFFF',
    dangerSoft: '#F8E4E0',
    success: '#3D6B2E',
    onSuccess: '#FFFFFF',
    warn: '#7A5200',
    warnSoft: '#F7EACB',
    scrim: 'rgba(29, 27, 24, 0.42)',
  };
}

function darkPalette(accent: string): Palette {
  return {
    bg: NIGHT,
    card: '#211F1C',
    raised: '#282622',
    field: '#302D29',
    text: '#F4F0E9',
    textSoft: '#B5AEA4',
    textFaint: '#857F76',
    line: '#38352F',
    primary: '#F4F0E9',
    onPrimary: NIGHT,
    accent,
    onAccent: NIGHT,
    accentSoft: mix('#211F1C', accent, 0.2),
    accentText: accent,
    danger: '#FF9087',
    onDanger: '#2A0B08',
    dangerSoft: '#3B1D1A',
    success: '#A9D48F',
    onSuccess: '#13240B',
    warn: '#F2C261',
    warnSoft: '#372D14',
    scrim: 'rgba(0, 0, 0, 0.6)',
  };
}

const cache = new Map<string, Theme>();

export function themeFor(scheme: Scheme, accent: Accent): Theme {
  const key = `${scheme}:${accent}`;
  let theme = cache.get(key);
  if (!theme) {
    const tone = ACCENTS[accent][scheme];
    const color = scheme === 'dark' ? darkPalette(tone) : lightPalette(tone);
    theme = { scheme, accent, color, tones: tonesFor(scheme, color.card) };
    cache.set(key, theme);
  }
  return theme;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

export const radius = { card: 22, sheet: 30, field: 16, button: 999, pill: 999 } as const;

/** The smallest thing a thumb is asked to hit. */
export const TAP = 48;

/** Splash and icon colours, fixed at build time. */
export const BRAND = { light: PAPER.toLowerCase(), dark: NIGHT.toLowerCase(), icon: INK.toLowerCase(), accent: ACCENTS.terracotta.light.toLowerCase() };

/** A place's card colour: its own, or a stable stand-in for one saved before places had colours. */
export function placeTone(place: Place): Tone {
  return place.tone ?? toneForId(place.id);
}

/** The colour for a new place: the least used one, so neighbouring cards differ. */
export function freshTone(places: Place[]): Tone {
  const used = new Map<Tone, number>(TONE_ORDER.map((tone) => [tone, 0]));
  for (const place of places) used.set(placeTone(place), (used.get(placeTone(place)) ?? 0) + 1);
  return TONE_ORDER.reduce((best, tone) => ((used.get(tone) ?? 0) < (used.get(best) ?? 0) ? tone : best), TONE_ORDER[0]);
}

/** A stable colour for something that has an id but no colour of its own. */
export function toneForId(id: string): Tone {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return TONE_ORDER[h % TONE_ORDER.length];
}
