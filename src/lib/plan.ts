import type { Dict, NotifyWords } from '../i18n/en';
import type { Nudge, Place, PlaceKind, Settings, Task } from '../types';
import { describeSchedule, expandSchedule, nextTriggerTime, type Fmt, type TriggerSpec } from './schedule';

/**
 * Works out which notifications should exist for the current data. Pure, so the
 * foreground app, the headless background tasks and the tests all agree.
 */

/** Every notification this app schedules starts with this, so foreign ones are left alone. */
export const ID_PREFIX = 'cue_';

// Category identifiers must avoid ":" and "-".
export const CATEGORY = { task: 'cueTask', nudge: 'cueNudge' } as const;
export const CHANNEL = { reminders: 'reminders', nudges: 'nudges', places: 'places' } as const;
export const ACTION = { done: 'done', snooze: 'snooze', add: 'add' } as const;

export type CueData =
  | { kind: 'task'; taskId: string; sig: string }
  | { kind: 'nudge'; nudgeId: string; sig: string }
  | { kind: 'place'; placeId: string }
  | { kind: 'nearby'; placeKind: PlaceKind };

export interface PlannedNotification {
  id: string;
  title: string;
  body: string;
  category: string;
  channel: string;
  data: CueData;
  trigger: TriggerSpec;
  /** Lower survives first when the OS limit is hit. */
  priority: number;
}

export interface Plan {
  items: PlannedNotification[];
  /** How many triggers the data asks for. */
  wanted: number;
  /** How many did not fit under `limit`. */
  dropped: number;
}

export interface PlanInput {
  tasks: Task[];
  nudges: Nudge[];
  settings: Settings;
}

export interface PlanOptions {
  now: number;
  /** iOS keeps at most 64 pending local notifications per app. */
  limit: number;
  /** Clock style and date words for the notification text. */
  fmt: Fmt;
  /** The notification wording in the current language. */
  words: NotifyWords;
}

/** Small stable string hash (djb2), used to notice when a scheduled notification is stale. */
export function hash(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i++) h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const sign = (title: string, body: string, trigger: TriggerSpec) => hash(JSON.stringify([title, body, trigger]));

/**
 * The text is part of each notification's signature, so switching language
 * makes every scheduled one stale and the next sync rewrites them.
 */
export function buildPlan({ tasks, nudges, settings }: PlanInput, { now, limit, fmt, words }: PlanOptions): Plan {
  const items: PlannedNotification[] = [];

  for (const task of tasks) {
    if (task.done) continue;

    if (task.schedule) {
      const body = task.note.trim() || (task.schedule.kind === 'once' ? words.reminder : describeSchedule(task.schedule, fmt, now));
      for (const trigger of expandSchedule(task.schedule, settings, now)) {
        items.push({
          id: `${ID_PREFIX}t_${task.id}_${trigger.slot}`,
          title: task.title,
          body,
          category: CATEGORY.task,
          channel: CHANNEL.reminders,
          data: { kind: 'task', taskId: task.id, sig: sign(task.title, body, trigger) },
          trigger,
          priority: task.schedule.kind === 'once' ? 1 : task.schedule.kind === 'hourly' ? 4 : 2,
        });
      }
    }

    if (task.snoozedUntil && task.snoozedUntil > now) {
      const trigger: TriggerSpec = { slot: 'snooze', type: 'date', date: task.snoozedUntil };
      const body = words.snoozed;
      items.push({
        id: `${ID_PREFIX}s_${task.id}`,
        title: task.title,
        body,
        category: CATEGORY.task,
        channel: CHANNEL.reminders,
        data: { kind: 'task', taskId: task.id, sig: sign(task.title, body, trigger) },
        trigger,
        priority: 0,
      });
    }
  }

  for (const nudge of nudges) {
    if (!nudge.enabled) continue;
    const title = nudge.label.trim() || words.nudgeTitle;
    for (const trigger of expandSchedule(nudge.schedule, settings, now)) {
      items.push({
        id: `${ID_PREFIX}n_${nudge.id}_${trigger.slot}`,
        title,
        body: words.nudgeBody,
        category: CATEGORY.nudge,
        channel: CHANNEL.nudges,
        data: { kind: 'nudge', nudgeId: nudge.id, sig: sign(title, words.nudgeBody, trigger) },
        trigger,
        priority: nudge.schedule.kind === 'hourly' ? 4 : 3,
      });
    }
  }

  const wanted = items.length;
  if (wanted <= limit) return { items, wanted, dropped: 0 };

  // Over the OS limit: keep the most important, and among equals whatever fires soonest.
  const ranked = items
    .map((item) => ({ item, next: nextTriggerTime(item.trigger, now) ?? Number.MAX_SAFE_INTEGER }))
    .sort((a, b) => a.item.priority - b.item.priority || a.next - b.next)
    .slice(0, limit)
    .map((entry) => entry.item);
  return { items: ranked, wanted, dropped: wanted - limit };
}

/** The notification shown on arriving at a place, or null when nothing is waiting there. */
export function buildPlaceAlert(
  place: Place,
  tasks: Task[],
  words: NotifyWords,
): { id: string; title: string; body: string; data: CueData } | null {
  const waiting = tasks.filter((t) => !t.done && t.placeIds.includes(place.id));
  if (waiting.length === 0) return null;
  const shown = waiting.slice(0, 4).map((t) => t.title);
  const rest = waiting.length - shown.length;
  return {
    id: `${ID_PREFIX}p_${place.id}`,
    title: words.atPlace(place.name),
    body: shown.join(', ') + (rest > 0 ? words.more(rest) : ''),
    data: { kind: 'place', placeId: place.id },
  };
}

/** Which places to hand to the OS for monitoring. iOS watches at most 20 regions per app. */
export function pickRegions(places: Place[], tasks: Task[], limit: number): Place[] {
  if (places.length <= limit) return places;
  const openCount = new Map<string, number>();
  for (const task of tasks) {
    if (task.done) continue;
    for (const id of task.placeIds) openCount.set(id, (openCount.get(id) ?? 0) + 1);
  }
  return [...places]
    .sort((a, b) => (openCount.get(b.id) ?? 0) - (openCount.get(a.id) ?? 0) || b.createdAt - a.createdAt)
    .slice(0, limit);
}

/** Changes whenever the monitored regions would differ, so re-registration only happens when needed. */
export function regionSignature(regions: { id: string; latitude: number; longitude: number; radius: number }[]): string {
  return hash(
    JSON.stringify(
      [...regions]
        .sort((a, b) => a.id.localeCompare(b.id))
        .map((p) => [p.id, p.latitude.toFixed(5), p.longitude.toFixed(5), Math.round(p.radius)]),
    ),
  );
}

/**
 * The alert for arriving near a spot of a kind: "Pharmacy nearby", then the
 * spot's name and what is waiting. Null when nothing open is waiting for it.
 * One id per kind, so a newer alert replaces an older one of the same kind.
 */
export function buildKindAlert(
  kind: PlaceKind,
  spotName: string,
  tasks: Task[],
  t: Pick<Dict, 'kinds' | 'notify'>,
): { id: string; title: string; body: string; data: CueData } | null {
  const waiting = tasks.filter((task) => !task.done && (task.kinds ?? []).includes(kind));
  if (waiting.length === 0) return null;
  const shown = waiting.slice(0, 4).map((task) => task.title);
  const rest = waiting.length - shown.length;
  const list = shown.join(', ') + (rest > 0 ? t.notify.more(rest) : '');
  return {
    id: `${ID_PREFIX}k_${kind}`,
    title: t.kinds[kind].nearby,
    body: spotName ? `${spotName}: ${list}` : list,
    data: { kind: 'nearby', placeKind: kind },
  };
}
