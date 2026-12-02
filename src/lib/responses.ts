import type { NotificationResponse } from 'expo-notifications';

import { getFmt, getT } from '../i18n';
import { setIntent } from '../navigation/intents';
import { useStore, whenHydrated } from '../store/store';
import { flushStorage, readJSON, writeJSON } from '../store/storage';
import { DEFAULT_ACTION, dismissDelivered, readCueData } from './notifications';
import { ACTION, ID_PREFIX } from './plan';
import { formatDayTime } from './schedule';
import { syncNow } from './sync';
import { showToast } from './toast';

/**
 * Reacts to a notification being tapped or one of its buttons being used.
 *
 * The same response can reach us more than once (a live listener, a background
 * task and the "last response" read on launch can all deliver it), so each one
 * is claimed exactly once, and the claim survives restarts.
 */

const HANDLED_KEY = 'cue.handledResponses';
const claimedThisRun = new Set<string>();

async function claim(key: string): Promise<boolean> {
  if (claimedThisRun.has(key)) return false;
  claimedThisRun.add(key);
  const handled = await readJSON<string[]>(HANDLED_KEY, []);
  if (handled.includes(key)) return false;
  await writeJSON(HANDLED_KEY, [...handled, key].slice(-40));
  return true;
}

export async function handleResponse(response: NotificationResponse): Promise<void> {
  try {
    const request = response?.notification?.request;
    if (!request?.identifier?.startsWith(ID_PREFIX)) return;
    const data = readCueData(request.content);
    if (!data) return;

    const action = response.actionIdentifier;
    const isTap = action === DEFAULT_ACTION;
    const firedAt = typeof response.notification.date === 'number' ? response.notification.date : Math.floor(Date.now() / 60_000);
    const key = [request.identifier, firedAt, action, response.userText ?? ''].join('|');
    if (!(await claim(key))) return;

    await whenHydrated();
    const store = useStore.getState();
    const t = getT();

    if (data.kind === 'task') {
      const task = store.tasks.find((t) => t.id === data.taskId);
      if (task && action === ACTION.done) {
        store.setTaskDone(task.id, true);
        showToast(t.toast.done(task.title), { label: t.common.undo, run: () => useStore.getState().setTaskDone(task.id, false) });
      } else if (task && action === ACTION.snooze) {
        const until = Date.now() + store.settings.snoozeMinutes * 60_000;
        store.snoozeTask(task.id, until);
        showToast(t.toast.snoozed(task.title, formatDayTime(until, Date.now(), getFmt())));
      } else if (task && isTap) {
        setIntent({ type: 'openTask', taskId: task.id });
      }
    } else if (data.kind === 'nudge') {
      const typed = response.userText?.trim();
      if (action === ACTION.add && typed) {
        store.addTask({ title: typed });
        showToast(t.toast.added(typed));
      } else {
        setIntent({ type: 'compose' });
      }
    } else if (data.kind === 'place' && isTap) {
      setIntent({ type: 'openPlace', placeId: data.placeId });
    } else if (data.kind === 'nearby' && isTap) {
      setIntent({ type: 'openKind', placeKind: data.placeKind });
    }

    // A button handled in the background leaves its notification in the tray on Android.
    if (!isTap) await dismissDelivered(request.identifier);

    await syncNow();
    await flushStorage();
  } catch {
    // Never let a malformed payload break a background launch.
  }
}
