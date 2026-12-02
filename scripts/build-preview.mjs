// Builds the tappable web preview into ./preview (index.html, app.js).
// Usage: node scripts/build-preview.mjs
//
// The preview is the real app compiled for the browser. Notifications and place
// alerts are replaced by stand-ins there (see the *.web.ts files in src/).
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist-web');
const out = join(root, 'preview');

rmSync(dist, { recursive: true, force: true });
execFileSync('npx', ['expo', 'export', '--platform', 'web', '--output-dir', dist], { cwd: root, stdio: 'inherit' });

const bundleDir = join(dist, '_expo', 'static', 'js', 'web');
const bundles = readdirSync(bundleDir).filter((file) => file.endsWith('.js'));
if (bundles.length !== 1) throw new Error(`Expected one web bundle, found ${bundles.length}`);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(bundleDir, bundles[0]), join(out, 'app.js'));

// The page behind the app starts in the splash colours, so there is no flash before the app paints.
const splash = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-splash-screen')[1];
const LIGHT = splash.backgroundColor;
const DARK = splash.dark.backgroundColor;

writeFileSync(
  join(out, 'index.html'),
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no">
<title>Cue app preview</title>
<link rel="icon" href="data:,">
<style>
  /* Colour behind the app. The app repaints --cue-paper when its own theme or accent setting changes. */
  :root { --cue-paper: ${LIGHT}; color-scheme: light; }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme="light"]) { --cue-paper: ${DARK}; color-scheme: dark; }
  }
  :root[data-theme="dark"] { --cue-paper: ${DARK}; color-scheme: dark; }

  html, body { height: 100%; margin: 0; }
  body {
    overflow: hidden;
    /* No pull-to-refresh or rubber-banding behind the app. */
    overscroll-behavior: none;
    background: var(--cue-paper);
    /* The phone's own typeface, as in the installed app. */
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
    /* Behave like an app under a finger: no double-tap zoom, tap flash or text selection on labels. */
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    -webkit-touch-callout: none;
    -webkit-user-select: none;
    user-select: none;
  }
  input, textarea { -webkit-user-select: text; user-select: text; }
  #root { display: flex; height: 100%; flex: 1; }
  input::placeholder, textarea::placeholder { opacity: 1; }
  /* Text fields show a caret when focused; the browser's extra outline is noise on a phone-sized layout. */
  input:focus, textarea:focus { outline: none; }
</style>
</head>
<body>
<noscript>This preview needs JavaScript.</noscript>
<div id="root"></div>
<script src="./app.js" defer></script>
</body>
</html>
`,
);

console.log(`Preview written to ${out}`);
