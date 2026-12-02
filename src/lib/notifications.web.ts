import { getT, uses24h } from '../i18n';
import { useStore } from '../store/store';
import { buildPlan, type CueData } from './plan';
import type { SyncReport } from './reports';

/**
 * Web preview: browsers cannot schedule these alerts, so nothing is sent.
 * The plan is still computed, so Settings can show what the phone would hold.
 */

export const NOTIFICATION_LIMIT = 64;
export const DEFAULT_ACTION: string = 'expo.modules.notifications.actions.DEFAULT';

export function installNotificationHandler(): void {}

export function configureNotifications(): Promise<void> {
  return Promise.resolve();
}

export async function notificationsAllowed(): Promise<boolean> {
  return false;
}

export function readCueData(_content: unknown): CueData | null {
  return null;
}

export async function syncNotifications(): Promise<SyncReport> {
  const { tasks, nudges, settings } = useStore.getState();
  const t = getT();
  const plan = buildPlan(
    { tasks, nudges, settings },
    { now: Date.now(), limit: NOTIFICATION_LIMIT, fmt: { use24h: uses24h(), w: t.time }, words: t.notify },
  );
  return { allowed: false, scheduled: 0, wanted: plan.wanted, dropped: plan.dropped };
}

export async function presentNow(_input: { id: string; title: string; body: string; data: CueData; channel: string }): Promise<void> {}

export async function dismissDelivered(_identifier: string): Promise<void> {}
