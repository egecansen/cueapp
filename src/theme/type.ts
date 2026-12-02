import { Platform, type TextStyle } from 'react-native';

/**
 * The type scale. Everything is set in the phone's own typeface: San Francisco
 * on iPhone, Roboto (or the maker's font) on Android. Titles and clock figures
 * ask iOS for the rounded cut of that same face, which is what gives the app
 * its soft look there.
 */
const ROUNDED = Platform.select({
  ios: 'ui-rounded',
  web: 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif',
  default: undefined,
});

const TABULAR: TextStyle['fontVariant'] = ['tabular-nums'];

export const type = {
  /** The screen title. */
  display: { fontFamily: ROUNDED, fontSize: 34, lineHeight: 40, fontWeight: '800', letterSpacing: -0.8 },
  /** The day of the month at the top of To do. */
  hero: { fontFamily: ROUNDED, fontSize: 84, lineHeight: 84, fontWeight: '800', letterSpacing: -3, fontVariant: TABULAR },
  /** The month under it. */
  month: { fontFamily: ROUNDED, fontSize: 30, lineHeight: 34, fontWeight: '500', letterSpacing: 0.5 },
  /** Titles on colour cards. */
  cardTitle: { fontFamily: ROUNDED, fontSize: 24, lineHeight: 28, fontWeight: '700', letterSpacing: -0.4 },
  /** Sheet titles and empty states. */
  title: { fontFamily: ROUNDED, fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.2 },
  /** Section headings above a card. */
  heading: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  /** Chips, segmented controls, row values. */
  label: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  secondary: { fontSize: 14, lineHeight: 19, fontWeight: '400' },
  caption: { fontSize: 12.5, lineHeight: 16, fontWeight: '500' },
  button: { fontSize: 16.5, lineHeight: 22, fontWeight: '600' },
  /** The time on a nudge row. */
  clock: { fontFamily: ROUNDED, fontSize: 30, lineHeight: 34, fontWeight: '700', fontVariant: TABULAR, letterSpacing: -0.6 },
  /** A time inside running text or a pill. */
  time: { fontSize: 14, lineHeight: 18, fontWeight: '600', fontVariant: TABULAR },
  tab: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
} satisfies Record<string, TextStyle>;

export type TypeVariant = keyof typeof type;
