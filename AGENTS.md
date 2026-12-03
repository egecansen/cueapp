Cue is an Expo / React Native app (Android and iOS) for to-dos with time, place and "add something" reminders, in English and Turkish. README.md explains what it does and how the alerts work; read it first.

## Expo changes fast: check the docs for the installed version

Before writing code that touches an Expo, EAS or React Native API:

1. Read the major version of `expo` in `package.json`.
2. Read the matching docs at `https://docs.expo.dev/versions/v<major>.0.0/`, or the type definitions in `node_modules/<package>/build/*.d.ts`, which are always right for the installed version.

## Commands

```bash
npx expo install <package>   # always, instead of npm install: picks SDK-compatible versions
npm run typecheck            # tsc --noEmit
npm test                     # jest
npm run preview              # web preview into ./preview
npx expo-doctor              # dependency and config checks
```

Run typecheck and tests before calling a change done.

## How this project is put together

- **Navigation is four tabs and a stack of bottom sheets**, with no navigation library. `src/sheets/store.ts` holds which tab is showing and which sheets are open; `src/navigation/Tabs.tsx` draws the tabs and `src/sheets/SheetHost.tsx` the sheets. There are no pushed screens and no top bars.
- **Everything tappable belongs in the lower half of the screen.** New actions go in a sheet's footer or the tab bar, never in a header. A sheet that commits something has Cancel next to its main button; a sheet with a text field puts that field in its footer, where it rides on the keyboard.
- **All text comes from `src/i18n/`.** No string literals in components. `en.ts` is the shape; `tr.ts` must match it. Do not attach grammatical endings to variables (names, times): restructure the sentence instead. Use `useT()` in components and `getT()` outside React.
- **Scheduling logic is pure** and lives in `src/lib/schedule.ts`, `src/lib/plan.ts` and `src/lib/grouping.ts`. Change behaviour there and cover it with a test; `notifications.ts` only carries the plan out. Anything that produces words takes them as an argument (`Fmt`, `NotifyWords`).
- **Kinds of place ("any pharmacy") follow the same split.** `src/lib/kinds.ts` is pure and tested: which OSM tags count as each kind, the query, the parser, how region slots are shared, which spots to watch, and how wide the refresh circle is. `src/lib/nearby.ts` only fetches and caches; `geofencing.ts` only registers. Keep network calls rare and short: an area is cached for two weeks, and a background wake-up on iOS has about 10 seconds in total. Lookups must keep sending the snapped grid area, never the raw position.
- **The app talks to two outside services, and only these:** Overpass for kinds of place (`src/lib/nearby.ts`) and GitHub's latest-release endpoint for the update notice (`src/lib/updates.ts`, Android only, at most every 12 hours). Adding any other request means updating the privacy text in Settings (`settings.dataNote`) and the README.
- **The app's version comes from `app.json`** (`APP_VERSION` in `src/config.ts`). The release workflow writes the tag into it before bundling; between releases it holds the next version number.
- **Every reminder is a wall-clock OS trigger** (date, daily, weekly, monthly). Do not add interval timers: re-syncing would restart them.
- **Background entry points are registered at module scope** in `src/background.ts`, imported first by `index.ts`. The OS can start the app with no UI, so nothing there may depend on React.
- **The keyboard is handled in one place**: `src/lib/keyboard.ts` (react-native-keyboard-controller on phones, the visual viewport on the web). Both phones draw edge to edge, so the window never resizes for the keyboard; `Sheet` moves itself. Do not add `KeyboardAvoidingView`.
- **Sheets guard what is under them.** For `SETTLE_MS` after a sheet opens or closes, `SheetHost` lays a shield over the whole screen, and `openSheet` refuses a second sheet of a kind already open. Without both, a doubled tap on Cancel falls through the leaving sheet and presses what is underneath ("New place" or the add button reopened the map). Open and close sheets only through `src/sheets/store.ts`.
- **Pass `pointerEvents` as a prop, not inside `style`.** react-native-web ignores `box-none` given as an inline style, and the full-screen sheet layer then swallows every tap in the preview. The flow script catches this.
- **`*.web.ts(x)` files are stand-ins** for native features in the web preview. When a native module gains or loses an export, update its `.web` twin.
- **All colours and spacing come from `src/theme/tokens.ts`, all type from `src/theme/type.ts`.** There are three colour roles: `primary` (ink black, paper in dark mode) for main buttons and selected pills; `accent` (the user's choice) for ticks, switches and today; and eight `tones` (solid card colours with their own text colours) for places and kinds of place. A place stores its tone (`Place.tone`); new places get the least-used one (`freshTone`). Do not tint backgrounds with the accent. `src/theme/__tests__/tokens.test.ts` checks the contrast of every pairing for every accent and tone in light and dark, and that the splash, icon and notification colours in `app.json` match. Text goes through `Txt`, presses through `Tap`. The typeface is the system's: do not add font files.
- `ios/` and `android/` are generated by `expo prebuild`. Configure native behaviour in `app.json` and config plugins, never by editing those folders.
