# Cue

A to-do list that reminds you by time and by place. One codebase for Android and iOS (Expo SDK 58, React Native 0.88, TypeScript).

- **Reminders on a task**: one tap for "in 1 hour", "this evening", "tomorrow morning", "every hour", "every day" or "every week", or a custom one: once, hourly, daily, weekly or monthly.
- **Nudges**: scheduled prompts to add things to the list, once or on repeat, as many as you like. You can type the new task straight into the notification.
- **Places**: save a market, a mall or home. Tasks attached to a place alert you when you arrive.
- **Any place of a kind**: tie a task to *any* pharmacy, ATM, bank, supermarket, bakery, mall, fuel station, post office or hardware store, and Cue reminds you near whichever one you pass. "Buy vitamins" pops up next to the first pharmacy you walk by.
- **English and Turkish.** The app follows the phone's language and can be switched in Settings. Notifications and their buttons follow too.
- **A calm To do tab**: today's date in large type, the next reminder on its own card (tick it there or tap to open), and a seven-day strip. Tap a day to see only what is due then.
- **A colour for every place.** Each saved place gets its own card colour, chosen when you save it and changeable later; kinds of place have fixed colours.
- **Light, dark or automatic theme, and five accent colours** (terracotta, plum, teal, forest, indigo) for ticks, switches and today's date. Main buttons stay ink black (paper white in dark mode).
- **Update notice** (Android): when a newer release is out, Settings says so with a Download button, and a dot appears on the Settings tab.
- Your lists stay on the phone. There is no account and no server. Two things leave the device: the rough area you are in, sent to OpenStreetMap to find spots for "any pharmacy" and the like (see below), and, on Android, a question to GitHub at most twice a day about whether a newer version is out.

## Built for one hand

Everything you tap is in the lower half of the screen.

- Four tabs and one round add button sit at the bottom. The button adds whatever the current tab holds: a task, a place or a nudge.
- Nothing opens as a full screen with buttons at the top. Adding and editing happen in sheets that rise from the bottom edge and sit directly on the keyboard. Their buttons (Cancel, Delete, Save) are at the bottom of the sheet.
- A sheet closes with its own button, a tap outside it, a pull down on its handle, or the Android back gesture.
- Quick add stays open after each task, so a shopping list is type, send, type, send.
- Swipe a task right to complete it and left to delete it. Both offer Undo, and both also exist as ordinary buttons.
- The large date and titles at the top of each tab are deliberate: they hold nothing to tap and push the first rows down towards the thumb.

## Try it

Needs Node 22.13 or newer.

```bash
npm install
npx expo start        # then press a (Android), i (iOS simulator) or w (web)
npm run preview       # builds the tappable web preview into ./preview
```

Expo Go is enough to look around and to try timed reminders, if your Expo Go matches SDK 58. Arrival alerts and notification buttons that run in the background need a real build (below), because Expo Go does not include background location.

The web build is only a preview: browsers cannot schedule these reminders or watch places, so the `*.web.ts` files in `src/` swap those parts for stand-ins. It opens with sample content in the viewer's language.

## Put it on your phone

The app's identifier is `com.egecansen.cue` (`ios.bundleIdentifier` and `android.package` in `app.json`). Keep it: Android treats a different identifier as a different app, and Google Play never lets you change it after the first upload.

### Android

| Route | What you need | How |
| --- | --- | --- |
| GitHub Actions | This repo | Every push to `main` builds `cue.apk` into **Releases > Latest build** (about 15–20 minutes). A tag such as `v1.2.0` makes a numbered release, the one to share (below). **Actions > Android APK > Run workflow** rebuilds by hand. |
| EAS Build | A free Expo account | `npx eas-cli@latest build -p android --profile preview`, then open the link it prints on the phone. |
| Local | Android Studio (JDK 17, SDK 37) | `npx expo run:android --variant release` with the phone plugged in. |

### Signing key

Android installs a new version over an old one only when both are signed with the same key. Set your own key up before anyone else installs Cue:

1. Create it once: `keytool -genkeypair -storetype PKCS12 -keystore cue-release.p12 -alias cue -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Cue"`.
2. On GitHub, open **Settings > Secrets and variables > Actions > New repository secret** and add two secrets:
   - `ANDROID_KEYSTORE_BASE64`: the output of `base64 -w0 cue-release.p12` (on a Mac, `base64 -i cue-release.p12`).
   - `ANDROID_KEYSTORE_PASSWORD`: the password you chose.
3. Back up the `.p12` file and the password, for example in a password manager. If you lose them, the next version cannot be installed over the old one. Everyone then has to uninstall, which deletes their lists.

Without the secrets, builds from `main` use the Expo template's shared debug key, which is fine for your own phone. Tag builds stop with an error, so an APK signed with a public key is never the one you share.

### Share it with friends (Android)

1. Make a numbered release. Either push a tag (`git tag v1.2.0 && git push origin v1.2.0`), or on GitHub go to **Releases > Draft a new release**, type a new tag such as `v1.2.0` and publish. The workflow builds the APK and attaches it to that release.
2. Once the build is done, send this link. It always points at the newest numbered release: `https://github.com/egecansen/cueapp/releases/latest/download/cue.apk`
3. On their phone: open the link, then open the downloaded file. Android asks them to allow the browser to install apps. Play Protect may warn that the app is unknown; **Install anyway** continues.
4. For an update, make the next numbered release (`v1.3.0`). They open the same link and install over the old version. Their lists stay. From 1.3.0 on, the app tells them itself: within about 12 hours of the APK being attached, Settings shows "Cue 1.3.0 is out" with a Download button, and the Settings tab gets a dot.

The `version` in `app.json` is the number of the *next* release. A tag build replaces it with the tag; builds from `main` keep it. Keep it ahead of the newest release, or your own phone (running a `main` build) will be told to update to an older-numbered release.

Android is starting to require that apps installed on certified phones are registered by a verified developer. Since 30 September 2026 this applies in Brazil, Indonesia, Singapore and Thailand, and Google plans to roll it out worldwide in 2027. Registering needs the package name and the signing key above. A free "limited distribution" account covers a small circle of devices without an ID check. See [developer.android.com/developer-verification](https://developer.android.com/developer-verification).

### iOS

Apple requires every app on a real iPhone to be signed, so there is no APK-style shortcut.

| Route | What you need | How |
| --- | --- | --- |
| Xcode | A Mac. A free Apple ID works; the app then expires after 7 days. | `npx expo run:ios --device`. The first time, open `ios/Cue.xcworkspace` in Xcode and pick your team under Signing & Capabilities. |
| EAS Build | Apple Developer Program (paid) | `npx eas-cli@latest build -p ios --profile preview`, register the phone when asked, install from the link. |

Push notifications are switched off in `app.json` (`enableRemoteNotifications: false`), so no push entitlement is needed. Only local notifications are used.

## Check it on the device

These are the behaviours that only a real phone can prove. None of them has been run on a device by the author of this code: the logic behind them is unit-tested and the interface is exercised in a browser, but a phone has the last word. Run through them after the first install.

| # | Do this | Expect |
| --- | --- | --- |
| 1 | Tap the add button. | The sheet rises together with the keyboard and its text field sits directly on top of it, on Android and on iPhone. Type, send, type, send: the keyboard stays up. |
| 2 | Open a task and edit its note. Open **Places > add**, type a name. | The field being typed in is never covered by the keyboard. |
| 3 | Settings > Send a test notification | A notification appears, also with the app open. |
| 4 | Add a task, **Remind me > Custom… > Once**, two minutes from now. Close the app. | It fires at that minute. On Android without "On-the-minute timing" it may be a few minutes late. |
| 5 | On that notification, press **Done** | Android: the task is done without the app opening. iOS: the app opens and the task is done. |
| 6 | Same again, press **Snooze** | It fires again after the snooze length set in Settings. |
| 7 | Add a nudge for two minutes from now. Use **Add a task** on the notification and type something. | The typed task is in the list. |
| 8 | Add a task with **Every hour**. Check Settings > On this phone. | The count of alerts in use rises by the number of hours in your active window, plus one. Mark the task done: the count drops back. |
| 9 | Save a place where you are, attach a task, allow location **Always**. Walk 300 m away, wait a few minutes, walk back. | "At <place>" with the task, with the app closed. |
| 10 | Restart the phone, do not open the app, repeat 4 and 9. | Both still fire (Android restores them on boot). |
| 14 | Add a task with **At a place > Pharmacy**. Open **Places > Pharmacy**. | Within a few seconds the sheet says how many nearby pharmacies it is watching and lists the nearest with distances. |
| 15 | With location on **Always**, close the app and walk past a pharmacy. | "Pharmacy nearby" with the pharmacy's name and the task, within a few minutes. Walking past a second one within the hour stays quiet. |
| 16 | Travel a few kilometres (a bus or metro ride), close the app, then walk past a pharmacy there. | It still alerts: leaving the wide circle made Cue choose the pharmacies near the new spot. If it does not, open Places > Pharmacy and check the count. |
| 11 | Settings > Language > Türkçe. | The whole app switches at once. Notifications scheduled from then on, their Done and Snooze buttons and (on Android) the notification channel names are in Turkish. |
| 12 | Settings > Theme and Colour. | The whole app follows, including the date and time pickers. Ticks, switches and today's date take the colour; main buttons stay black (white in dark mode). |
| 13 | Swipe a task right, then another left. Pull a sheet down by its handle. On Android, use the back gesture with a sheet open. | Done, deleted (each with Undo), sheet closed, sheet closed. |
| 17 | With a release newer than the installed version out, open the app. | Settings shows "Cue x.y.z is out" and the Settings tab has a dot. Download opens the APK in the browser. After installing it, both are gone. |

## How the alerts work, and their limits

**Timed reminders** are handed to the OS as wall-clock triggers (`src/lib/plan.ts` decides which, `src/lib/notifications.ts` reconciles them). Nothing needs the app to be running. Because every trigger is a clock time, the app can re-sync as often as it likes without shifting a reminder.

- *Hourly* means "every N hours inside your active hours" (Settings, 08:00 to 22:00 by default). It is stored as one daily trigger per clock time, so it stays quiet at night.
- **iOS keeps at most 64 scheduled notifications per app.** A task reminding every hour uses 15. Settings shows the running total, and the To do tab warns when something will not fire. When over the limit, one-off and fixed reminders are kept ahead of hourly ones.
- **Android 12+** delivers reminders a few minutes late unless "On-the-minute timing" is allowed (Settings). Some phone makers (Xiaomi, Huawei, Samsung and others) also stop background work for apps under battery optimisation: exclude Cue there if reminders go missing.
- Monthly reminders stop at the 28th, because the two platforms disagree about what "the 31st" means in a short month.
- A notification's text is written when it is scheduled. Switching language re-schedules everything, so only one already on screen keeps its old wording.

**Arrival alerts** use OS geofencing (`src/lib/geofencing.ts`).

- They need location set to **Always**, and notifications allowed.
- The radius starts at 100 m: smaller circles are unreliable on both platforms. Expect the alert within a few minutes of arriving, not at the door.
- iOS watches at most 20 places per app, Android 100. Over the limit, places with waiting tasks are watched first.
- One alert per visit: re-entering within 20 minutes does not alert again.

**Any place of a kind** (`src/lib/kinds.ts` decides, `src/lib/nearby.ts` looks up, `src/lib/geofencing.ts` registers).

- Spots come from [OpenStreetMap](https://www.openstreetmap.org) through its public Overpass servers. No API key and no cost. How complete it is depends on the area: in Istanbul, pharmacies, banks and fuel stations are well mapped; small corner shops less so. A supermarket here means a `supermarket`, or a `convenience` store with a brand (BİM, A101, Şok, Migros Jet and the like), not every kiosk.
- The phone cannot watch every pharmacy in a city. Cue watches the ones nearest to you (on iPhone, about 15 spots shared between the kinds in use, after your saved places; on Android up to 40), plus one wider circle around where it chose them. Leaving that circle wakes the app, which picks the spots nearest to where you are now.
- **Privacy:** a lookup sends a box made of the 2 km square you are in and the eight around it, snapped to a fixed grid. The server learns which square you are in, never where in it. Nothing is sent while no task uses a kind of place.
- **Rate:** each area is cached on the phone for two weeks, so daily life in one part of town needs a handful of lookups in total. After a server error Cue waits 10 to 30 minutes before trying again. The public servers ask for light use. This fits one person; an app with many users would need its own server or a paid one.
- **Timing:** after a crossing, iOS gives the app about 10 seconds. A lookup that does not fit is retried on the next move or when the app is opened; until then the previous spots stay watched.
- One reminder per kind per hour, so walking down a street of pharmacies does not ring at each one. Choosing spots while the app is open never alerts for a spot you are already standing at.

**Notification buttons**: on Android they run in the background. On iOS they open the app, because iOS only delivers a background button press while the app is still in memory, and a lost "Done" is worse than a slower one.

## Languages

All text lives in `src/i18n/en.ts` and `src/i18n/tr.ts`. English is also the type every other language must match, so a missing translation fails `npm run typecheck`.

To add a language:

1. Copy `src/i18n/tr.ts`, translate it, and register it in `src/i18n/index.ts` (`DICTS`, `LANGUAGE_NAMES`).
2. Add its code to `Language` in `src/types.ts`, to `deviceLanguage()` in `src/i18n/device.ts`, and to the language control in `src/screens/SettingsScreen.tsx`.
3. In `app.json`, add it to `supportedLocales` and, for the iOS permission prompts, add a file under `locales/`.

Sentences that contain a name or a time are written so the variable never needs a grammatical ending ("Tamamlandı: Süt al", not "Süt al tamamlandı"). Keep to that when translating into languages with case endings or vowel harmony.

On Android the system date and time dialogs follow the phone's language (or the per-app language chosen in system settings), not the in-app setting.

## Before publishing to a store

- **Google Play** wants an App Bundle (`.aab`) signed with an upload key, not the APK above. `npx eas-cli@latest build -p android --profile production` makes one. A new personal Play Console account must also run a closed test with at least 12 testers for 14 days before the app can go public. An internal test (up to 100 testers, no review wait) works from day one.
- **Map tiles**: the place picker loads OpenStreetMap's public tiles, which are for light use only. Switch `TILE_URL` in `src/components/MapPicker.tsx` to a provider with terms for apps.
- **Nearby lookups**: the public Overpass servers are fine for personal use. For many users, run your own instance or use a paid one, and change `ENDPOINTS` in `src/lib/nearby.ts`.
- **The update notice** must go: Google Play does not allow an app to point people to updates from outside Play. Set `UPDATE_CHECK` in `src/lib/updates.ts` to false for a Play build.
- **Background location** is reviewed by both stores. Google Play asks for a declaration and a short video; Apple asks why "Always" is needed. The reason is arrival alerts, and the strings in `app.json` and `locales/tr.json` say so.
- A privacy policy. It can be short: lists never leave the device, and the only requests are the two described above.

## Project layout

```
App.tsx, index.ts          entry; index.ts registers background tasks before anything renders
src/
  background.ts            geofence task, notification listeners (module scope)
  types.ts                 Task, Place, Nudge, Schedule, Settings
  i18n/                    en.ts, tr.ts (all text), device.ts (phone language, 12/24 h clock)
  lib/
    schedule.ts            pure: schedules -> triggers, next occurrence, labels, presets  (tested)
    plan.ts                pure: data -> the notifications that should exist             (tested)
    kinds.ts               pure: kinds of place, OSM query and parsing, which spots to watch (tested)
    nearby.ts              looks spots up on OpenStreetMap and caches the areas
    grouping.ts            pure: the To do tab's sections                                (tested)
    release.ts             pure: reading GitHub's latest release, comparing versions     (tested)
    updates.ts             asks GitHub whether a newer release is out (Android only)
    notifications.ts       expo-notifications: channels, buttons, reconcile
    geofencing.ts          expo-location geofences: saved places, nearby spots, the refresh circle
    responses.ts           what a tap or button press on a notification does
    actions.ts             complete, delete, clear: each with its Undo
    keyboard.ts            where the keyboard is, so sheets can ride on it
    permissions.ts         asking for and tracking permissions
    sync.ts                keeps the OS in step with the data
  store/                   zustand store persisted to AsyncStorage
  theme/                   tokens.ts (colour, spacing; contrast-tested), type.ts (type scale)
  components/              buttons, chips, rows, the swipeable task row, pickers, map
  sheets/                  the bottom sheets and the store that stacks them
  screens/                 the four tabs
  navigation/              tab bar and tab switching
locales/                   iOS permission prompts in Turkish
scripts/                   build-preview, gen-icons, make-assets
.github/workflows/         Android APK build
```

Files ending in `.web.ts(x)` replace their native twin in the web preview.

## Scripts

```bash
npm run typecheck   # tsc
npm test            # jest: scheduling, planning, list sections, kinds of place, sheets, both languages, colour contrast
npm run preview     # web preview into ./preview
node scripts/gen-icons.mjs     # regenerate src/components/icons.ts (needs lucide-static)
node scripts/make-assets.mjs   # redraw icon, splash, notification artwork (needs sharp)
```

## Ideas for later

- Leaving a place as a cue ("when I leave home").
- A home-screen widget and a share-sheet target for capturing from other apps.
- Reminders that escalate when ignored.
- Opening hours for nearby spots, so a closed pharmacy does not remind you.
- Shared lists with sync.
- A weekly review of what keeps getting snoozed.
- Dragging tasks into your own order.

## Credits

Icons from [Lucide](https://lucide.dev) (ISC). Keyboard tracking by [react-native-keyboard-controller](https://github.com/kirillzyusko/react-native-keyboard-controller) (MIT), which builds on [Reanimated](https://github.com/software-mansion/react-native-reanimated) (MIT). Map: [Leaflet](https://leafletjs.com) (BSD-2-Clause) with map data and tiles © OpenStreetMap contributors. Nearby spots: © OpenStreetMap contributors (ODbL), via the Overpass API (overpass-api.de, operated by FOSSGIS, with overpass.private.coffee as fallback). Type is the phone's own.
