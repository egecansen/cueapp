// Draws the app icon, splash and notification artwork from the Cue mark.
// Usage: npm i --no-save sharp && node scripts/make-assets.mjs
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const sharp = require(process.env.SHARP_PATH ?? 'sharp');

// Ink, paper and the default accent (see src/theme/tokens.ts).
const INK = '#1D1B18';
const PAPER = '#F2EEE7';
const ACCENT = '#BF4E2E';
const ACCENT_ON_DARK = '#F08C6E';
const out = (name) => fileURLToPath(new URL(`../assets/${name}`, import.meta.url));

/**
 * The mark: a to-do ring with a cue attached. Drawn in a 72-unit box; the ring
 * is cut away around the dot with a mask so it works on any background.
 */
function mark({ ring, dot, id }) {
  return `
    <mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="72" height="72">
      <rect width="72" height="72" fill="white"/>
      <circle cx="53" cy="19" r="15" fill="black"/>
    </mask>
    <circle cx="33" cy="39" r="24" stroke="${ring}" stroke-width="5" fill="none" mask="url(#${id})"/>
    <circle cx="53" cy="19" r="10" fill="${dot}"/>`;
}

/** A square canvas with the mark centred on its visual middle and filling `fill` of the width. */
function canvas({ size, fill, background, ring, dot }) {
  const scale = (size * fill) / 72;
  // The mark's ink sits slightly right of and above the box centre; nudge it back.
  const offset = size / 2 - 36 * scale;
  const nudge = 1.25 * scale;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    ${background ? `<rect width="${size}" height="${size}" fill="${background}"/>` : ''}
    <g transform="translate(${offset + nudge} ${offset - nudge}) scale(${scale})">${mark({ ring, dot, id: 'cut' })}</g>
  </svg>`;
}

const jobs = [
  // iOS and store icon: no transparency allowed.
  ['icon.png', canvas({ size: 1024, fill: 0.56, background: INK, ring: PAPER, dot: ACCENT_ON_DARK })],
  // Android adaptive icon: launchers crop to the middle two thirds.
  ['android-icon-foreground.png', canvas({ size: 1024, fill: 0.4, ring: PAPER, dot: ACCENT_ON_DARK })],
  ['android-icon-monochrome.png', canvas({ size: 1024, fill: 0.4, ring: '#FFFFFF', dot: '#FFFFFF' })],
  ['splash-icon.png', canvas({ size: 512, fill: 0.86, ring: INK, dot: ACCENT })],
  ['splash-icon-dark.png', canvas({ size: 512, fill: 0.86, ring: PAPER, dot: ACCENT_ON_DARK })],
  // Android status-bar icon: white on transparent, the system tints it.
  ['notification-icon.png', canvas({ size: 96, fill: 0.92, ring: '#FFFFFF', dot: '#FFFFFF' })],
  ['favicon.png', canvas({ size: 96, fill: 0.7, background: INK, ring: PAPER, dot: ACCENT_ON_DARK })],
];

for (const [name, svg] of jobs) {
  await sharp(Buffer.from(svg)).png().toFile(out(name));
  console.log('wrote', name);
}
