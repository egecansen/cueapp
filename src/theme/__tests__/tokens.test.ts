import { ACCENT_ORDER, BRAND, contrast, themeFor, type Scheme } from '../tokens';

/**
 * Every accent, in light and in dark, has to keep text readable. WCAG AA asks
 * 4.5:1 for body text and 3:1 for large text and for the shapes of controls.
 */
const SCHEMES: Scheme[] = ['light', 'dark'];

describe.each(SCHEMES)('%s theme', (scheme) => {
  describe.each(ACCENT_ORDER)('%s accent', (accent) => {
    const c = themeFor(scheme, accent).color;

    it('keeps body text readable on every surface', () => {
      for (const surface of [c.bg, c.card, c.raised, c.field]) {
        expect(contrast(c.text, surface)).toBeGreaterThanOrEqual(7);
        expect(contrast(c.textSoft, surface)).toBeGreaterThanOrEqual(4.5);
      }
    });

    it('keeps placeholders visible', () => {
      expect(contrast(c.textFaint, c.card)).toBeGreaterThanOrEqual(3);
      expect(contrast(c.textFaint, c.field)).toBeGreaterThanOrEqual(3);
    });

    it('keeps the accent readable as a fill and as text', () => {
      expect(contrast(c.onAccent, c.accent)).toBeGreaterThanOrEqual(4.5);
      for (const surface of [c.card, c.raised, c.accentSoft, c.bg]) {
        expect(contrast(c.accentText, surface)).toBeGreaterThanOrEqual(4.5);
      }
      // The accent as a shape (a filled tick, a switch) against what it sits on.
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
    expect(config.android.adaptiveIcon.backgroundColor.toLowerCase()).toBe(BRAND.accent.toLowerCase());
    expect(notifications.color.toLowerCase()).toBe(BRAND.accent.toLowerCase());
  });
});
