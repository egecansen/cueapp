import type { Task } from '../types';
import { dayDiff, isExpired, nextOccurrence, type ActiveHours } from './schedule';

/**
 * Sorts the list into the sections the To do screen shows. Pure, so the
 * sectioning is covered by unit tests.
 */

export interface TaskView {
  task: Task;
  /** When it will next remind by time (its schedule or a snooze), or null. */
  next: number | null;
  /** A one-off reminder whose moment passed while the task was still open. */
  missed: boolean;
  snoozed: boolean;
}

export interface TaskGroups {
  missed: TaskView[];
  today: TaskView[];
  upcoming: TaskView[];
  /** No time set, but tied to at least one place or kind of place. */
  places: TaskView[];
  /** Neither a time nor a place. */
  anytime: TaskView[];
  done: TaskView[];
  /** Everything not done. */
  open: number;
  /** Missed, or reminding later today. */
  dueToday: number;
}

export function viewTask(task: Task, hours: ActiveHours, now: number): TaskView {
  const snoozed = !task.done && !!task.snoozedUntil && task.snoozedUntil > now;
  const scheduled = !task.done && task.schedule ? nextOccurrence(task.schedule, hours, now) : null;
  const next = snoozed ? Math.min(task.snoozedUntil as number, scheduled ?? Number.POSITIVE_INFINITY) : scheduled;
  const missed = !task.done && !snoozed && isExpired(task.schedule, now);
  return { task, next, missed, snoozed };
}

export function groupTasks(tasks: Task[], hours: ActiveHours, now: number): TaskGroups {
  const groups: TaskGroups = { missed: [], today: [], upcoming: [], places: [], anytime: [], done: [], open: 0, dueToday: 0 };

  for (const task of tasks) {
    const view = viewTask(task, hours, now);
    if (task.done) groups.done.push(view);
    else if (view.missed) groups.missed.push(view);
    else if (view.next !== null) (dayDiff(view.next, now) === 0 ? groups.today : groups.upcoming).push(view);
    else if (task.placeIds.length > 0 || (task.kinds ?? []).length > 0) groups.places.push(view);
    else groups.anytime.push(view);
  }

  const bySoonest = (a: TaskView, b: TaskView) => (a.next ?? 0) - (b.next ?? 0);
  groups.today.sort(bySoonest);
  groups.upcoming.sort(bySoonest);
  // The most recently missed first: it is the one most likely still wanted.
  groups.missed.sort((a, b) => missedAt(b.task) - missedAt(a.task));
  groups.done.sort((a, b) => (b.task.completedAt ?? 0) - (a.task.completedAt ?? 0));

  groups.open = tasks.length - groups.done.length;
  groups.dueToday = groups.missed.length + groups.today.length;
  return groups;
}

const missedAt = (task: Task) => (task.schedule?.kind === 'once' ? task.schedule.at : 0);

// ------------------------------------------------------------------ day view

/** One reminder that falls on a given day. */
export interface DayReminder {
  task: Task;
  at: number;
}

const dayStart = (ts: number) => {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};
const nextDayStart = (ts: number) => {
  const d = new Date(dayStart(ts));
  d.setDate(d.getDate() + 1); // not +24 h: days around a clock change are 23 or 25 hours long
  return d.getTime();
};

/**
 * The open tasks that remind on the day containing `day`, each at its first
 * time that day, soonest first. Only times still ahead of `now` count, so
 * today shows what is left of it.
 */
export function remindersOn(tasks: Task[], hours: ActiveHours, day: number, now: number): DayReminder[] {
  const start = dayStart(day);
  const end = nextDayStart(day);
  if (end <= now) return [];
  const from = Math.max(start - 1, now);
  const found: DayReminder[] = [];
  for (const task of tasks) {
    if (task.done) continue;
    const times: number[] = [];
    if (task.snoozedUntil && task.snoozedUntil > from && task.snoozedUntil < end) times.push(task.snoozedUntil);
    if (task.schedule) {
      const t = nextOccurrence(task.schedule, hours, from);
      if (t !== null && t < end) times.push(t);
    }
    if (times.length) found.push({ task, at: Math.min(...times) });
  }
  return found.sort((a, b) => a.at - b.at);
}

/** The start of each of the `count` days from today on, for the day strip. */
export function nextDays(now: number, count = 7): number[] {
  const days: number[] = [];
  let day = dayStart(now);
  for (let i = 0; i < count; i++) {
    days.push(day);
    day = nextDayStart(day);
  }
  return days;
}

/** The soonest open task that reminds by time: the "up next" card. */
export function upNext(groups: TaskGroups): TaskView | null {
  return groups.today[0] ?? groups.upcoming[0] ?? null;
}
