import { create } from 'zustand';

/** Web preview: there is nothing to grant, so every permission reads as unavailable. */

export type Grant = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export interface Permissions {
  notifications: Grant;
  exactAlarms: Grant;
  locationForeground: Grant;
  locationBackground: Grant;
  canAskNotifications: boolean;
  canAskLocation: boolean;
}

export const usePermissions = create<Permissions>(() => ({
  notifications: 'unavailable',
  exactAlarms: 'unavailable',
  locationForeground: 'unavailable',
  locationBackground: 'unavailable',
  canAskNotifications: false,
  canAskLocation: false,
}));

export async function refreshPermissions(): Promise<Permissions> {
  return usePermissions.getState();
}

export function openSystemSettings(): void {}

export async function requestNotifications(): Promise<boolean> {
  return false;
}

export async function requestLocationWhileUsing(): Promise<boolean> {
  return false;
}

export async function requestLocationAlways(): Promise<boolean> {
  return false;
}

export async function requestExactAlarms(): Promise<boolean> {
  return false;
}
