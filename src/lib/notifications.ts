import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getT, uses24h, type Dict } from '../i18n';
import { useStore } from '../store/store';
import type { Language } from '../types';
import { ACTION, buildPlan, CATEGORY, CHANNEL, ID_PREFIX, type CueData, type PlannedNotification } from './plan';
import type { SyncReport } from './reports';
import type { TriggerSpec } from './schedule';

/**
 * Local notifications only: nothing here talks to a server. Every reminder is
 * handed to the OS as a wall-clock trigger, so it fires with the app closed.
 */

/** iOS keeps at most 64 pending local notifications per app; Android allows about 500 alarms. */
export const NOTIFICATION_LIMIT = Platform.OS === 'ios' ? 64 : 400;

/** The identifier a response carries when the notification itself was tapped. */
export const DEFAULT_ACTION: string = Notifications.DEFAULT_ACTION_IDENTIFIER;

/** Show reminders even while the app is open. Has no text in it, so it can be set before saved data has loaded. */
export function installNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

let configuredFor: Language | null = null;
let configuring: Promise<void> = Promise.resolve();

/**
 * Channels and action buttons. Their names are in the app's language, so this
 * runs again whenever the language has changed; otherwise it is a no-op.
 */
export function configureNotifications(): Promise<void> {
  const t = getT();
  if (configuredFor === t.lang) return configuring;
  configuredFor = t.lang;
  configuring = configuring
    .then(() => configure(t))
    .catch(() => {
      configuredFor = null;
    });
  return configuring;
}

async function configure(t: Dict): Promise<void> {
  const words = t.notify;
  installNotificationHandler();

  if (Platform.OS === 'android') {
    // Channels must exist before Android 13 will show the permission prompt.
    // Setting one again only renames it; the user's own choices for it are kept.
    await Notifications.setNotificationChannelAsync(CHANNEL.reminders, {
      name: words.channelReminders,
      description: words.channelRemindersAbout,
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 180, 120, 180],
    });
    await Notifications.setNotificationChannelAsync(CHANNEL.places, {
      name: words.channelPlaces,
      description: words.channelPlacesAbout,
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 180, 120, 180],
    });
    await Notifications.setNotificationChannelAsync(CHANNEL.nudges, {
      name: words.channelNudges,
      description: words.channelNudgesAbout,
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  // On Android a button tap can run in the background without opening the app.
  // iOS only promises that while the app is still in memory, so there the buttons
  // open the app: slower, but a tap on "Done" is never lost.
  const opensAppToForeground = Platform.OS !== 'android';

  await Notifications.setNotificationCategoryAsync(CATEGORY.task, [
    { identifier: ACTION.done, buttonTitle: words.actionDone, options: { opensAppToForeground } },
    { identifier: ACTION.snooze, buttonTitle: words.actionSnooze, options: { opensAppToForeground } },
  ]);
  await Notifications.setNotificationCategoryAsync(CATEGORY.nudge, [
    {
      identifier: ACTION.add,
      buttonTitle: words.actionAdd,
      textInput: { submitButtonTitle: words.addSubmit, placeholder: words.addPlaceholder },
      options: { opensAppToForeground },
    },
  ]);
}

export async function notificationsAllowed(): Promise<boolean> {
  try {
    const status = await Notifications.getPermissionsAsync();
    return status.granted || status.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
  } catch {
    return false;
  }
}

function toTrigger(spec: TriggerSpec, channelId: string): Notifications.NotificationTriggerInput {
  switch (spec.type) {
    case 'date':
      return { type: Notifications.SchedulableTriggerInputTypes.DATE, date: spec.date, channelId };
    case 'daily':
      return { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: spec.hour, minute: spec.minute, channelId };
    case 'weekly':
      return {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: spec.weekday,
        hour: spec.hour,
        minute: spec.minute,
        channelId,
      };
    case 'monthly':
      return { type: Notifications.SchedulableTriggerInputTypes.MONTHLY, day: spec.day, hour: spec.hour, minute: spec.minute, channelId };
  }
}

function toRequest(item: PlannedNotification): Notifications.NotificationRequestInput {
  return {
    identifier: item.id,
    content: {
      title: item.title,
      body: item.body,
      data: { ...item.data },
      categoryIdentifier: item.category,
      sound: 'default',
    },
    trigger: toTrigger(item.trigger, item.channel),
  };
}

/** `content.data` as scheduled; raw background payloads carry it as a JSON string instead. */
export function readCueData(content: unknown): CueData | null {
  const c = content as { data?: unknown; dataString?: unknown } | null | undefined;
  let data: unknown = c?.data;
  if ((!data || typeof data !== 'object' || !('kind' in data)) && typeof c?.dataString === 'string') {
    try {
      data = JSON.parse(c.dataString);
    } catch {
      data = null;
    }
  }
  if (!data || typeof data !== 'object') return null;
  const kind = (data as { kind?: unknown }).kind;
  return kind === 'task' || kind === 'nudge' || kind === 'place' || kind === 'nearby' ? (data as CueData) : null;
}

let running: Promise<SyncReport> = Promise.resolve({ allowed: false, scheduled: 0, wanted: 0, dropped: 0 });

/**
 * Make the OS's scheduled notifications match the data: cancel what is stale,
 * add what is missing, leave the rest untouched. All triggers are wall-clock
 * times, so running this as often as needed never shifts a reminder.
 */
export function syncNotifications(): Promise<SyncReport> {
  running = running.then(reconcile, reconcile);
  return running;
}

async function reconcile(): Promise<SyncReport> {
  const { tasks, nudges, settings } = useStore.getState();
  const t = getT();
  const plan = buildPlan(
    { tasks, nudges, settings },
    { now: Date.now(), limit: NOTIFICATION_LIMIT, fmt: { use24h: uses24h(), w: t.time }, words: t.notify },
  );
  const report: SyncReport = { allowed: false, scheduled: 0, wanted: plan.wanted, dropped: plan.dropped };

  try {
    await configureNotifications();
    if (!(await notificationsAllowed())) return report;
    report.allowed = true;

    const wanted = new Map(plan.items.map((item) => [item.id, item]));
    const existing = await Notifications.getAllScheduledNotificationsAsync();

    for (const request of existing) {
      if (!request.identifier.startsWith(ID_PREFIX)) continue;
      const item = wanted.get(request.identifier);
      const current = readCueData(request.content);
      const upToDate = item && current && 'sig' in current && 'sig' in item.data && current.sig === item.data.sig;
      if (upToDate) {
        wanted.delete(request.identifier);
        report.scheduled += 1;
      } else {
        await Notifications.cancelScheduledNotificationAsync(request.identifier);
      }
    }

    for (const item of wanted.values()) {
      try {
        await Notifications.scheduleNotificationAsync(toRequest(item));
        report.scheduled += 1;
      } catch {
        // One bad trigger must not stop the rest.
      }
    }
  } catch {
    // Scheduling is best effort; the next sync tries again.
  }
  return report;
}

/** Show a notification right now (used for arriving at a place and for the test button). */
export async function presentNow(input: { id: string; title: string; body: string; data: CueData; channel: string }): Promise<void> {
  await configureNotifications();
  await Notifications.scheduleNotificationAsync({
    identifier: input.id,
    content: {
      title: input.title,
      body: input.body,
      data: { ...input.data },
      sound: 'default',
    },
    trigger: Platform.OS === 'android' ? { channelId: input.channel } : null,
  });
}

/** Remove a delivered notification from the tray, e.g. after its button was handled in the background. */
export async function dismissDelivered(identifier: string): Promise<void> {
  try {
    await Notifications.dismissNotificationAsync(identifier);
  } catch {
    // Already gone.
  }
}
