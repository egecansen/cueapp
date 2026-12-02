import { create } from 'zustand';

import { useStore } from '../store/store';
import { syncGeofences } from './geofencing';
import { syncNotifications } from './notifications';
import type { GeofenceReport, SyncReport } from './reports';

/** What the OS currently holds for us. Settings shows this so limits are visible, not silent. */
export const useSyncStatus = create<{ alerts: SyncReport | null; places: GeofenceReport | null }>(() => ({
  alerts: null,
  places: null,
}));

/** Bring scheduled notifications and monitored places in line with the data. */
export async function syncNow(): Promise<void> {
  const alerts = await syncNotifications();
  const places = await syncGeofences();
  useSyncStatus.setState({ alerts, places });
}

let timer: ReturnType<typeof setTimeout> | null = null;

/** Coalesce bursts of edits (typing, rapid adds) into one sync. */
export function requestSync(delayMs = 300): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, delayMs);
}

let unsubscribe: (() => void) | null = null;

/** Re-sync whenever something that affects alerts changes. */
export function startAutoSync(): void {
  if (unsubscribe) return;
  unsubscribe = useStore.subscribe((state, previous) => {
    if (
      state.tasks !== previous.tasks ||
      state.nudges !== previous.nudges ||
      state.places !== previous.places ||
      state.settings.activeStart !== previous.settings.activeStart ||
      state.settings.activeEnd !== previous.settings.activeEnd ||
      // Notification text and button labels are written in the app's language.
      state.settings.language !== previous.settings.language
    ) {
      requestSync();
    }
  });
}
