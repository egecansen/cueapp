import { Linking, Platform } from 'react-native';
import { create } from 'zustand';

import { APP_VERSION, IS_PREVIEW } from '../config';
import { storage } from '../store/storage';
import { isNewer, readRelease } from './release';

/**
 * Tells friends who installed the APK from the link that a newer one is out.
 * It only points at the download; Android has the user install it.
 *
 * One request to GitHub at most every 12 hours. GitHub learns the phone's IP
 * address and nothing else: no data from the app is sent.
 */

/** GitHub's newest numbered release (never a pre-release such as "Latest build"). */
export const RELEASES_API = 'https://api.github.com/repos/egecansen/cueapp/releases/latest';
/** Always the APK of that release. */
export const DOWNLOAD_URL = 'https://github.com/egecansen/cueapp/releases/latest/download/cue.apk';

/**
 * Only the Android app is installed from the link. Turn this off for a Google
 * Play build: Play does not allow pointing people to updates from elsewhere.
 */
export const UPDATE_CHECK = Platform.OS === 'android' && !IS_PREVIEW;

const KEY = 'cue.update';
const EVERY = 12 * 60 * 60 * 1000;
const TIMEOUT = 8000;

interface Saved {
  checkedAt: number;
  /** The newest released version, or null if there was none. */
  latest: string | null;
}

/** The newer version that is out, or null. */
export const useUpdate = create<{ available: string | null }>(() => ({ available: null }));

const offer = (latest: string | null) => useUpdate.setState({ available: latest && isNewer(latest, APP_VERSION) ? latest : null });

function readSaved(text: string | null): Saved | null {
  try {
    const saved = text ? (JSON.parse(text) as Saved) : null;
    return saved && typeof saved.checkedAt === 'number' ? saved : null;
  } catch {
    return null;
  }
}

let running = false;

/** Shows what the last check found, then asks GitHub again if that was long enough ago. Never throws. */
export async function checkForUpdate(now = Date.now()): Promise<void> {
  if (!UPDATE_CHECK || running) return;
  running = true;
  try {
    const saved = readSaved(await storage.getItem(KEY));
    if (saved) offer(saved.latest);
    if (saved && now - saved.checkedAt < EVERY) return;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT);
    try {
      const response = await fetch(RELEASES_API, { headers: { Accept: 'application/vnd.github+json' }, signal: controller.signal });
      // 404 means there is no release yet; anything else is a passing problem, tried again next time.
      if (!response.ok && response.status !== 404) return;
      const release = response.ok ? readRelease(await response.json()) : null;
      // Published but still building: ask again next time rather than wait 12 hours.
      if (release && !release.ready) return;
      await storage.setItem(KEY, JSON.stringify({ checkedAt: now, latest: release?.version ?? null } satisfies Saved));
      offer(release?.version ?? null);
    } finally {
      clearTimeout(timer);
    }
  } catch {
    // Offline or blocked: the next check will try again.
  } finally {
    running = false;
  }
}

export function openDownload(): void {
  void Linking.openURL(DOWNLOAD_URL).catch(() => {});
}
