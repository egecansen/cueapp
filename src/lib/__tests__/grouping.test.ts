import { groupTasks, viewTask } from '../grouping';
import type { Task } from '../../types';

const HOURS = { activeStart: 8 * 60, activeEnd: 22 * 60 };
/** Tuesday 1 December 2026, 10:12 local time. */
const NOW = new Date(2026, 11, 1, 10, 12, 0).getTime();
const at = (d: number, h: number, min = 0) => new Date(2026, 11, d, h, min, 0, 0).getTime();

const task = (id: string, extra: Partial<Task> = {}): Task => ({
  id,
  title: id,
  note: '',
  done: false,
  createdAt: NOW,
  completedAt: null,
  schedule: null,
  placeIds: [],
  kinds: [],
  snoozedUntil: null,
  ...extra,
});

const ids = (views: { task: Task }[]) => views.map((view) => view.task.id);

describe('groupTasks', () => {
  const tasks = [
    task('plain'),
    task('market', { placeIds: ['p1'] }),
    task('tonight', { schedule: { kind: 'once', at: at(1, 19) } }),
    task('noon', { schedule: { kind: 'once', at: at(1, 12) } }),
    task('tomorrow', { schedule: { kind: 'once', at: at(2, 9) }, placeIds: ['p1'] }),
    task('missedEarlier', { schedule: { kind: 'once', at: at(1, 8) } }),
    task('missedYesterday', { schedule: { kind: 'once', at: at(1, 8) - 86_400_000 } }),
    task('hourly', { schedule: { kind: 'hourly', every: 2 } }),
    task('daily9', { schedule: { kind: 'daily', hour: 9, minute: 0 } }),
    task('oldDone', { done: true, completedAt: at(1, 7), schedule: { kind: 'daily', hour: 12, minute: 0 } }),
    task('newDone', { done: true, completedAt: at(1, 9) }),
  ];
  const groups = groupTasks(tasks, HOURS, NOW);

  it('puts each task in exactly one section', () => {
    const all = [...groups.missed, ...groups.today, ...groups.upcoming, ...groups.places, ...groups.anytime, ...groups.done];
    expect(ids(all).sort()).toEqual(tasks.map((t) => t.id).sort());
  });

  it('sorts what reminds today by time, soonest first', () => {
    // hourly fires at 12:00 next (08:00 anchor, every 2 h), the same minute as "noon"
    expect(ids(groups.today)).toEqual(['noon', 'hourly', 'tonight']);
  });

  it('sends later reminders to "coming up", even when they also have a place', () => {
    // 09:00 has passed today, so the daily one is next due tomorrow
    expect(ids(groups.upcoming)).toEqual(['tomorrow', 'daily9']);
  });

  it('shows missed one-offs, most recent first', () => {
    expect(ids(groups.missed)).toEqual(['missedEarlier', 'missedYesterday']);
    expect(groups.missed.every((view) => view.missed && view.next === null)).toBe(true);
  });

  it('separates place-only tasks from ones with nothing set', () => {
    expect(ids(groups.places)).toEqual(['market']);
    expect(ids(groups.anytime)).toEqual(['plain']);
  });

  it('lists done tasks newest first and never treats them as due', () => {
    expect(ids(groups.done)).toEqual(['newDone', 'oldDone']);
    expect(groups.done.every((view) => view.next === null && !view.missed)).toBe(true);
  });

  it('counts what is open and what is due today', () => {
    expect(groups.open).toBe(9);
    expect(groups.dueToday).toBe(5);
  });
});

describe('viewTask', () => {
  it('lets a snooze bring a task forward, and clears "missed" while it runs', () => {
    const snoozed = viewTask(task('a', { schedule: { kind: 'once', at: at(1, 8) }, snoozedUntil: at(1, 11) }), HOURS, NOW);
    expect(snoozed).toMatchObject({ snoozed: true, missed: false, next: at(1, 11) });
  });

  it('ignores a snooze that has run out', () => {
    const lapsed = viewTask(task('a', { schedule: { kind: 'once', at: at(1, 8) }, snoozedUntil: at(1, 9) }), HOURS, NOW);
    expect(lapsed).toMatchObject({ snoozed: false, missed: true, next: null });
  });

  it('takes the earlier of a snooze and the regular schedule', () => {
    const view = viewTask(task('a', { schedule: { kind: 'daily', hour: 11, minute: 0 }, snoozedUntil: at(1, 15) }), HOURS, NOW);
    expect(view.next).toBe(at(1, 11));
  });
});
