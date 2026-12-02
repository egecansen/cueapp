import { groupTasks, nextDays, remindersOn, upNext, viewTask } from '../grouping';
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

describe('remindersOn', () => {
  const tasks = [
    task('noonToday', { schedule: { kind: 'once', at: at(1, 12) } }),
    task('pastToday', { schedule: { kind: 'once', at: at(1, 8) } }),
    task('daily9', { schedule: { kind: 'daily', hour: 9, minute: 0 } }),
    task('fridays', { schedule: { kind: 'weekly', weekdays: [6], hour: 18, minute: 30 } }),
    task('snoozedThu', { snoozedUntil: at(3, 7, 15) }),
    task('placeOnly', { placeIds: ['p'] }),
    task('doneDaily', { done: true, schedule: { kind: 'daily', hour: 10, minute: 0 } }),
  ];
  const names = (list: { task: Task; at: number }[]) => list.map((r) => `${r.task.id}@${new Date(r.at).getDate()} ${new Date(r.at).getHours()}:${String(new Date(r.at).getMinutes()).padStart(2, '0')}`);

  it('lists what is left of today, soonest first', () => {
    // 10:12 now: 08:00 and 09:00 have passed
    expect(names(remindersOn(tasks, HOURS, NOW, NOW))).toEqual(['noonToday@1 12:00']);
  });

  it('lists a later day from its start', () => {
    // Thursday 3 December
    expect(names(remindersOn(tasks, HOURS, at(3, 15), NOW))).toEqual(['snoozedThu@3 7:15', 'daily9@3 9:00']);
    // Friday 4 December
    expect(names(remindersOn(tasks, HOURS, at(4, 0), NOW))).toEqual(['daily9@4 9:00', 'fridays@4 18:30']);
  });

  it('shows nothing for a day already over', () => {
    expect(remindersOn(tasks, HOURS, at(1, 0) - 3_600_000, NOW)).toEqual([]);
  });

  it('gives seven consecutive days starting today, at midnight', () => {
    const days = nextDays(NOW);
    expect(days).toHaveLength(7);
    expect(days.map((d) => new Date(d).getDate())).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(days.every((d) => new Date(d).getHours() === 0)).toBe(true);
  });

  it('picks the next reminder', () => {
    const groups = groupTasks(tasks, HOURS, NOW);
    expect(upNext(groups)?.task.id).toBe('noonToday');
    expect(upNext(groupTasks([task('x')], HOURS, NOW))).toBeNull();
  });
});
