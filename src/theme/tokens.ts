import type { Accent } from '../types';

/**
 * Colour, spacing and shape. Pure data and arithmetic (no React Native
 * imports), so the contrast of every colour pairing is checked by a unit test.
 *
 * The look: white cards on a canvas that carries a trace of the accent colour,
 * so picking another accent in Settings re-tints the whole app, not just its
 * buttons.
 */

export type Scheme = 'light' | 'dark';

export interface Palette {
  /** The canvas behind the cards. */
  bg: string;
  /** Cards and the tab bar. */
  card: string;
  /** Things that float above the cards: sheets, toasts. */
  raised: string;
  /** Text fields, unselected chips, the track of a segmented control. */
  field: string;
  text: string;
  /** Secondary information. Still readable body text. */
  textSoft: string;
  /** Placeholders and decoration only. */
  textFaint: string;
  /** Hairlines between rows of a card. */
  line: string;
  accent: string;
  onAccent: string;
  /** A wash of the accent: selected chips, time pills, icon bubbles. */
  accentSoft: string;
  /** The accent as a text colour, on a card or on `accentSoft`. */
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

export interface Theme {
  scheme: Scheme;
  accent: Accent;
  color: Palette;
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

/** Each accent as it appears on a light and on a dark background. */
export const ACCENTS: Record<Accent, Record<Scheme, string>> = {
  blue: { light: '#3F6AE0', dark: '#8FB2FF' },
  green: { light: '#267D5C', dark: '#6FD3A8' },
  coral: { light: '#C9472F', dark: '#FF9A85' },
  violet: { light: '#6C55D9', dark: '#B3A4FF' },
  graphite: { light: '#3A4252', dark: '#C9D1E0' },
};

export const ACCENT_ORDER: Accent[] = ['blue', 'green', 'coral', 'violet', 'graphite'];

function lightPalette(accent: string): Palette {
  return {
    bg: mix('#F4F5F7', accent, 0.045),
    card: '#FFFFFF',
    raised: '#FFFFFF',
    field: mix('#EEF0F3', accent, 0.05),
    text: '#161A22',
    textSoft: '#556070',
    textFaint: '#737D8D',
    line: mix('#E6E8EC', accent, 0.06),
    accent,
    onAccent: '#FFFFFF',
    accentSoft: mix('#FFFFFF', accent, 0.12),
    accentText: mix(accent, '#000000', 0.14),
    danger: '#C23B3B',
    onDanger: '#FFFFFF',
    dangerSoft: '#FCEBE9',
    success: '#1F7A54',
    onSuccess: '#FFFFFF',
    warn: '#7A5200',
    warnSoft: '#FFF2D2',
    scrim: 'rgba(16, 20, 30, 0.4)',
  };
}

function darkPalette(accent: string): Palette {
  return {
    bg: mix('#0E1014', accent, 0.03),
    card: mix('#191C22', accent, 0.04),
    raised: mix('#20242C', accent, 0.05),
    field: mix('#272B34', accent, 0.06),
    text: '#F2F4F8',
    textSoft: '#A9B1BF',
    textFaint: '#7E8797',
    line: mix('#2C313B', accent, 0.06),
    accent,
    onAccent: '#0D1220',
    accentSoft: mix('#191C22', accent, 0.2),
    accentText: accent,
    danger: '#FF8F85',
    onDanger: '#2A0B08',
    dangerSoft: '#3B1D1A',
    success: '#6FD3A8',
    onSuccess: '#06281B',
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
    theme = { scheme, accent, color: scheme === 'dark' ? darkPalette(tone) : lightPalette(tone) };
    cache.set(key, theme);
  }
  return theme;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

export const radius = { card: 22, sheet: 30, field: 16, button: 18, pill: 999 } as const;

/** The smallest thing a thumb is asked to hit. */
export const TAP = 48;

/** Splash and icon background, fixed at build time (the default accent). */
export const BRAND = { light: themeFor('light', 'blue').color.bg, dark: themeFor('dark', 'blue').color.bg, accent: ACCENTS.blue.light };
