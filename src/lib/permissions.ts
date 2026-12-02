import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';
import { create } from 'zustand';

import { configureNotifications } from './notifications';

/** `unavailable` means the platform has no such permission (or this is the web preview). */
export type Grant = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export interface Permissions {
  notifications: Grant;
  /** Android 12+: without it, reminders may arrive a few minutes late. */
  exactAlarms: Grant;
  /** Location while the app is open: enough to pick a place on the map. */
  locationForeground: Grant;
  /** "Always" location: needed for alerts on arrival while the app is closed. */
  locationBackground: Grant;
  /** False once the OS will no longer show its prompt; the user must use system settings. */
  canAskNotifications: boolean;
  canAskLocation: boolean;
}

export const usePermissions = create<Permissions>(() => ({
  notifications: 'undetermined',
  exactAlarms: Platform.OS === 'android' ? 'undetermined' : 'unavailable',
  locationForeground: 'undetermined',
  locationBackground: 'undetermined',
  canAskNotifications: true,
  canAskLocation: true,
}));

const grant = (status: string): Grant => (status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined');

/** Re-read every permission. Called on launch and whenever the app returns to the foreground. */
export async function refreshPermissions(): Promise<Permissions> {
  const next: Partial<Permissions> = {};
  try {
    const n = await Notifications.getPermissionsAsync();
    const provisional = n.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
    next.notifications = n.granted || provisional ? 'granted' : grant(n.status);
    next.canAskNotifications = n.canAskAgain;
    if (Platform.OS === 'android') {
      const exact = await Notifications.getExactAlarmPermissionsAsync();
      next.exactAlarms = exact.granted ? 'granted' : 'denied';
    }
  } catch {
    // Leave the previous values.
  }
  try {
    const fg = await Location.getForegroundPermissionsAsync();
    next.locationForeground = grant(fg.status);
    next.canAskLocation = fg.canAskAgain;
    const bg = await Location.getBackgroundPermissionsAsync();
    next.locationBackground = grant(bg.status);
    if (fg.granted && !bg.granted) next.canAskLocation = bg.canAskAgain;
  } catch {
    // Leave the previous values.
  }
  usePermissions.setState(next);
  return usePermissions.getState();
}

export function openSystemSettings(): void {
  Linking.openSettings().catch(() => {});
}

/** Ask to send notifications. Falls back to system settings once the OS prompt is used up. */
export async function requestNotifications(): Promise<boolean> {
  try {
    await configureNotifications();
    const current = await Notifications.getPermissionsAsync();
    if (!current.granted) {
      if (current.canAskAgain) {
        await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
      } else {
        openSystemSettings();
      }
    }
  } catch {
    // Reported through the refreshed state below.
  }
  return (await refreshPermissions()).notifications === 'granted';
}

/** Ask for location while the app is in use: enough for the map and "use my location". */
export async function requestLocationWhileUsing(): Promise<boolean> {
  try {
    const current = await Location.getForegroundPermissionsAsync();
    if (!current.granted) {
      if (current.canAskAgain) await Location.requestForegroundPermissionsAsync();
      else openSystemSettings();
    }
  } catch {
    // Reported through the refreshed state below.
  }
  return (await refreshPermissions()).locationForeground === 'granted';
}

/**
 * Ask for "Always" location, which arrival alerts need. The OS only offers it
 * after "While using" is granted, so this walks both steps.
 */
export async function requestLocationAlways(): Promise<boolean> {
  try {
    if (await requestLocationWhileUsing()) {
      const background = await Location.getBackgroundPermissionsAsync();
      if (!background.granted) {
        if (background.canAskAgain) await Location.requestBackgroundPermissionsAsync();
        else openSystemSettings();
      }
    }
  } catch {
    // Reported through the refreshed state below.
  }
  return (await refreshPermissions()).locationBackground === 'granted';
}

/** Android only: opens the "Alarms & reminders" setting so reminders fire on the minute. */
export async function requestExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    await Notifications.requestExactAlarmPermissionsAsync();
  } catch {
    openSystemSettings();
  }
  return (await refreshPermissions()).exactAlarms === 'granted';
}
