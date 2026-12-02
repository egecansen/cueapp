import type { Place } from '../../types';
import { ACCENT_ORDER, BRAND, contrast, freshTone, placeTone, themeFor, TONE_ORDER, toneForId, type Scheme } from '../tokens';

/**
 * Every accent, in light and in dark, has to keep text readable. WCAG AA asks
 * 4.5:1 for body text and 3:1 for large text and for the shapes of controls.
 */
const SCHEMES: Scheme[] = ['light', 'dark'];

describe.each(SCHEMES)('%s theme', (scheme) => {
  describe.each(ACCENT_ORDER)('%s accent', (accent) => {
    const { color: c, tones } = themeFor(scheme, accent);

    it('keeps body text readable on every surface', () => {
      for (const surface of [c.bg, c.card, c.raised, c.field]) {
        expect(contrast(c.text, surface)).toBeGreaterThanOrEqual(7);
        expect(contrast(c.textSoft, surface)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it('keeps placeholders and outlines visible', () => {
      expect(contrast(c.textFaint, c.card)).toBeGreaterThanOrEqual(3);
      expect(contrast(c.textFaint, c.field)).toBeGreaterThanOrEqual(3);
    });

    it('keeps the main buttons readable', () => {
      expect(contrast(c.onPrimary, c.primary)).toBeGreaterThanOrEqual(7);
      for (const surface of [c.bg, c.card, c.raised]) expect(contrast(c.primary, surface)).toBeGreaterThanOrEqual(7);
    });

    it('keeps the accent readable as a fill and as text', () => {
      expect(contrast(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5);
      for (const surface of [c.card, c.raised, c.accentSoft, c.bg]) {
        expect(contrast(c.accentText, surface)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(c.accent, c.card)).toBeGreaterThanOrEqual(3);
    });

    it('keeps warnings and destructive actions readable', () => {
      expect(contrast(c.onDanger, c.danger)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.danger, c.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.danger, c.dangerSoft)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.onSuccess, c.success)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.warn, c.warnSoft)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.text, c.warnSoft)).toBeGreaterThanOrEqual(7);
    });

    it.each(TONE_ORDER)('keeps text readable on %s cards and their pale bubbles', (name) => {
      const tone = tones[name];
      expect(contrast(tone.ink, tone.fill)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(tone.inkSoft, tone.fill)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(tone.deep, tone.pastel)).toBeGreaterThanOrEqual(3);
    });
  });
});

describe('tone for an id', () => {
  it('is stable and spreads across the tones', () => {
    expect(toneForId('abc')).toBe(toneForId('abc'));
    const seen = new Set(Array.from({ length: 60 }, (_, i) => toneForId(`place-${i}`)));
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });
});

describe('place colours', () => {
  const place = (id: string, tone?: Place['tone']): Place => ({ id, name: id, icon: 'pin', tone, latitude: 0, longitude: 0, radius: 100, address: '', createdAt: 0 });

  it('gives a new place the least used colour, so neighbours differ', () => {
    expect(freshTone([])).toBe('terracotta');
    expect(freshTone([place('a', 'terracotta'), place('b', 'plum')])).toBe('lavender');
    const everyOnce = TONE_ORDER.map((tone, i) => place(String(i), tone));
    expect(freshTone([...everyOnce, place('x', 'terracotta')])).toBe('plum');
  });

  it('keeps a stored colour and falls back to a stable one', () => {
    expect(placeTone(place('a', 'navy'))).toBe('navy');
    expect(placeTone(place('legacy'))).toBe(toneForId('legacy'));
  });
});

describe('build-time colours', () => {
  // The splash screen and icon are drawn before any JavaScript runs, so their
  // colours are written into app.json by hand. This keeps them equal to the theme.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const config = require('../../../app.json').expo;
  const splash = config.plugins.find((plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen')[1];
  const notifications = config.plugins.find((plugin: unknown) => Array.isArray(plugin) && plugin[0] === 'expo-notifications')[1];

  it('match the default theme', () => {
    expect(splash.backgroundColor.toLowerCase()).toBe(BRAND.light);
    expect(splash.dark.backgroundColor.toLowerCase()).toBe(BRAND.dark);
    expect(config.android.adaptiveIcon.backgroundColor.toLowerCase()).toBe(BRAND.icon);
    expect(notifications.color.toLowerCase()).toBe(BRAND.accent);
  });
});
