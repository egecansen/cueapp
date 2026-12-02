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
