import type { TimeWords } from '../i18n/en';
import type { Schedule, Settings } from '../types';

/**
 * Pure scheduling logic: no React Native imports, so it runs in unit tests and
 * in the headless background tasks alike. Anything that produces words takes
 * them from the caller (`Fmt`), so the same code speaks every language.
 */

export const HOURLY_STEPS = [1, 2, 3, 4, 6, 8, 12] as const;
export const MAX_MONTH_DAY = 28;

const DAY = 24 * 60;

/** Weekday numbers (1 = Sunday … 7 = Saturday) in Monday-first display order. */
export const WEEK_ORDER = [2, 3, 4, 5, 6, 7, 1];

/** How to write dates and times: the clock the phone uses and the language's words. */
export interface Fmt {
  use24h: boolean;
  w: TimeWords;
}

/** One wall-clock trigger the OS can hold. `slot` is stable, so it can key a notification. */
export type TriggerSpec =
  | { slot: string; type: 'date'; date: number }
  | { slot: string; type: 'daily'; hour: number; minute: number }
  | { slot: string; type: 'weekly'; weekday: number; hour: number; minute: number }
  | { slot: string; type: 'monthly'; day: number; hour: number; minute: number };

export type ActiveHours = Pick<Settings, 'activeStart' | 'activeEnd'>;

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (hour: number, minute: number) => `${pad(hour)}${pad(minute)}`;

/** Length of the active window in minutes. A window that crosses midnight is allowed. */
export function activeWindowLength({ activeStart, activeEnd }: ActiveHours): number {
  return (((activeEnd - activeStart) % DAY) + DAY) % DAY;
}

/**
 * Clock times an "every N hours" reminder fires at: anchored to the start of
 * the active window and never outside it.
 */
export function hourlyTimes(every: number, hours: ActiveHours): { hour: number; minute: number }[] {
  const step = Math.max(1, Math.round(every)) * 60;
  const length = activeWindowLength(hours);
  const times: { hour: number; minute: number }[] = [];
  for (let offset = 0; offset <= length; offset += step) {
    const m = (hours.activeStart + offset) % DAY;
    times.push({ hour: Math.floor(m / 60), minute: m % 60 });
  }
  return times;
}

/** Turn a schedule into the triggers that implement it. An expired one-off yields none. */
export function expandSchedule(schedule: Schedule, hours: ActiveHours, now: number): TriggerSpec[] {
  switch (schedule.kind) {
    case 'once':
      return schedule.at > now ? [{ slot: `o${Math.floor(schedule.at / 1000)}`, type: 'date', date: schedule.at }] : [];
    case 'hourly':
      return hourlyTimes(schedule.every, hours).map(({ hour, minute }) => ({
        slot: `h${hhmm(hour, minute)}`,
        type: 'daily',
        hour,
        minute,
      }));
    case 'daily':
      return [{ slot: `d${hhmm(schedule.hour, schedule.minute)}`, type: 'daily', hour: schedule.hour, minute: schedule.minute }];
    case 'weekly':
      return normalizeWeekdays(schedule.weekdays).map((weekday) => ({
        slot: `w${weekday}${hhmm(schedule.hour, schedule.minute)}`,
        type: 'weekly',
        weekday,
        hour: schedule.hour,
        minute: schedule.minute,
      }));
    case 'monthly':
      return [
        {
          slot: `m${pad(schedule.day)}${hhmm(schedule.hour, schedule.minute)}`,
          type: 'monthly',
          day: schedule.day,
          hour: schedule.hour,
          minute: schedule.minute,
        },
      ];
  }
}

export function normalizeWeekdays(weekdays: number[]): number[] {
  const set = new Set(weekdays.filter((d) => d >= 1 && d <= 7));
  return WEEK_ORDER.filter((d) => set.has(d));
}

/** How many OS triggers a schedule costs. iOS allows 64 in total. */
export function triggerCount(schedule: Schedule, hours: ActiveHours, now: number): number {
  return expandSchedule(schedule, hours, now).length;
}

/** The next moment a trigger fires, strictly after `now`. */
export function nextTriggerTime(spec: TriggerSpec, now: number): number | null {
  if (spec.type === 'date') return spec.date > now ? spec.date : null;

  const candidate = new Date(now);
  candidate.setSeconds(0, 0);
  candidate.setHours(spec.hour, spec.minute);

  if (spec.type === 'daily') {
    if (candidate.getTime() <= now) candidate.setDate(candidate.getDate() + 1);
    return candidate.getTime();
  }
  if (spec.type === 'weekly') {
    const target = spec.weekday - 1; // Date#getDay: 0 = Sunday
    let ahead = (target - candidate.getDay() + 7) % 7;
    if (ahead === 0 && candidate.getTime() <= now) ahead = 7;
    candidate.setDate(candidate.getDate() + ahead);
    return candidate.getTime();
  }
  // monthly: days are capped at 28, so every month has one
  candidate.setDate(spec.day);
  if (candidate.getTime() <= now) candidate.setMonth(candidate.getMonth() + 1);
  return candidate.getTime();
}

export function nextOccurrence(schedule: Schedule, hours: ActiveHours, now: number): number | null {
  let best: number | null = null;
  for (const spec of expandSchedule(schedule, hours, now)) {
    const t = nextTriggerTime(spec, now);
    if (t !== null && (best === null || t < best)) best = t;
  }
  return best;
}

/** A one-off reminder whose moment has passed. */
export function isExpired(schedule: Schedule | null, now: number): boolean {
  return !!schedule && schedule.kind === 'once' && schedule.at <= now;
}

// ---------------------------------------------------------------- formatting

export function formatTime(hour: number, minute: number, f: Fmt): string {
  if (f.use24h) return `${pad(hour)}:${pad(minute)}`;
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return f.w.clock12(`${h}:${pad(minute)}`, hour >= 12);
}

export function formatMinutes(minutesFromMidnight: number, f: Fmt): string {
  const m = ((minutesFromMidnight % DAY) + DAY) % DAY;
  return formatTime(Math.floor(m / 60), m % 60, f);
}

export function formatClock(ts: number, f: Fmt): string {
  const d = new Date(ts);
  return formatTime(d.getHours(), d.getMinutes(), f);
}

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Whole calendar days from `now` to `ts` (negative for the past), DST-safe. */
export function dayDiff(ts: number, now: number): number {
  return Math.round((startOfDay(ts) - startOfDay(now)) / 86_400_000);
}

/**
 * "Today", "Tomorrow", "Yesterday", "Thu", or "Thu 12 Dec" further out.
 * `lower` gives the mid-sentence form of the first three ("once, tomorrow").
 */
export function formatDay(ts: number, now: number, f: Fmt, lower = false): string {
  const { w } = f;
  const diff = dayDiff(ts, now);
  if (diff === 0) return lower ? w.todayLower : w.today;
  if (diff === 1) return lower ? w.tomorrowLower : w.tomorrow;
  if (diff === -1) return lower ? w.yesterdayLower : w.yesterday;
  const d = new Date(ts);
  if (diff > 1 && diff < 7) return w.weekdayShort[d.getDay()];
  const sameYear = d.getFullYear() === new Date(now).getFullYear();
  return w.date(w.weekdayShort[d.getDay()], d.getDate(), w.monthShort[d.getMonth()], sameYear ? undefined : d.getFullYear());
}

/** "Thu 12 Dec" */
export function formatDate(ts: number, f: Fmt): string {
  const d = new Date(ts);
  return f.w.date(f.w.weekdayShort[d.getDay()], d.getDate(), f.w.monthShort[d.getMonth()]);
}

/** "Thursday 12 December" */
export function formatDateLong(ts: number, f: Fmt): string {
  const d = new Date(ts);
  return f.w.dateLong(f.w.weekdayLong[d.getDay()], d.getDate(), f.w.monthLong[d.getMonth()]);
}

export function formatDayTime(ts: number, now: number, f: Fmt): string {
  return `${formatDay(ts, now, f)} ${formatClock(ts, f)}`;
}

/**
 * The compact "when" on a task row: the time if it is today, the day if it is
 * within a week, otherwise just "12 Dec" (the row has no room for more).
 */
export function formatSoon(ts: number, now: number, f: Fmt): string {
  const diff = dayDiff(ts, now);
  if (diff === 0) return formatClock(ts, f);
  if (diff > 0 && diff < 7) return formatDay(ts, now, f);
  const d = new Date(ts);
  return `${d.getDate()} ${f.w.monthShort[d.getMonth()]}`;
}

function describeWeekdays(weekdays: number[], w: TimeWords): string {
  const days = normalizeWeekdays(weekdays);
  const key = days.join('');
  if (days.length === 7) return w.everyDay;
  if (key === '23456') return w.weekdays;
  if (key === '71') return w.weekends;
  return days.map((d) => w.weekdayShort[d - 1]).join(', ');
}

/** The short label for a schedule: "Every day 09:00", "Every 2 hours", "Mon, Wed 18:30". */
export function describeSchedule(schedule: Schedule, f: Fmt, now: number): string {
  const { w } = f;
  switch (schedule.kind) {
    case 'once':
      return formatDayTime(schedule.at, now, f);
    case 'hourly':
      return schedule.every === 1 ? w.everyHour : w.everyNHours(schedule.every);
    case 'daily':
      return w.daily(formatTime(schedule.hour, schedule.minute, f));
    case 'weekly':
      return w.weeklyOn(describeWeekdays(schedule.weekdays, w), formatTime(schedule.hour, schedule.minute, f));
    case 'monthly':
      return w.monthlyAt(schedule.day, formatTime(schedule.hour, schedule.minute, f));
  }
}

/** The big figure on a nudge row: its time, or its interval when it has no single time. */
export function clockLabel(schedule: Schedule, f: Fmt): string {
  if (schedule.kind === 'hourly') return f.w.hoursShort(schedule.every);
  if (schedule.kind === 'once') return formatClock(schedule.at, f);
  return formatTime(schedule.hour, schedule.minute, f);
}

/** How a schedule repeats, without its time: "Every day", "Weekdays", "Once, tomorrow". */
export function repeatLabel(schedule: Schedule, f: Fmt, now: number): string {
  const { w } = f;
  switch (schedule.kind) {
    case 'once':
      return w.onceOn(formatDay(schedule.at, now, f, true));
    case 'hourly':
      return schedule.every === 1 ? w.everyHour : w.everyNHours(schedule.every);
    case 'daily':
      return w.everyDay;
    case 'weekly': {
      const days = normalizeWeekdays(schedule.weekdays);
      return days.length === 1 ? w.everyWeekday(w.weekdayLong[days[0] - 1]) : describeWeekdays(days, w);
    }
    case 'monthly':
      return w.monthlyOn(schedule.day);
  }
}

/** Whether a schedule fires more than once. */
export function repeats(schedule: Schedule): boolean {
  return schedule.kind !== 'once';
}

// ------------------------------------------------------------------- presets

export type TaskPresetId = 'inOneHour' | 'thisEvening' | 'tomorrowMorning' | 'everyHour' | 'everyDay' | 'everyWeek';
export type NudgePresetId = 'eveningDaily' | 'morningDaily' | 'weekdayEvenings' | 'sundays';

/** One-tap reminders for a task. "This evening" is only offered while the evening is still ahead. */
export function taskPresets(now: number): { id: TaskPresetId; schedule: Schedule }[] {
  const inOneHour = new Date(now + 60 * 60_000);
  // Round up to the next five minutes: "15:42:17" is not a time anyone picks.
  inOneHour.setSeconds(0, 0);
  inOneHour.setMinutes(Math.ceil(inOneHour.getMinutes() / 5) * 5);

  const evening = new Date(now);
  evening.setHours(19, 0, 0, 0);

  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);

  const presets: { id: TaskPresetId; schedule: Schedule }[] = [{ id: 'inOneHour', schedule: { kind: 'once', at: inOneHour.getTime() } }];
  if (evening.getTime() - now > 60 * 60_000) presets.push({ id: 'thisEvening', schedule: { kind: 'once', at: evening.getTime() } });
  presets.push(
    { id: 'tomorrowMorning', schedule: { kind: 'once', at: tomorrow.getTime() } },
    { id: 'everyHour', schedule: { kind: 'hourly', every: 1 } },
    { id: 'everyDay', schedule: { kind: 'daily', hour: 9, minute: 0 } },
    { id: 'everyWeek', schedule: { kind: 'weekly', weekdays: [new Date(now).getDay() + 1], hour: 9, minute: 0 } },
  );
  return presets;
}

/** One-tap times for a nudge. */
export function nudgePresets(): { id: NudgePresetId; schedule: Schedule }[] {
  return [
    { id: 'eveningDaily', schedule: { kind: 'daily', hour: 21, minute: 0 } },
    { id: 'morningDaily', schedule: { kind: 'daily', hour: 8, minute: 30 } },
    { id: 'weekdayEvenings', schedule: { kind: 'weekly', weekdays: [2, 3, 4, 5, 6], hour: 18, minute: 0 } },
    { id: 'sundays', schedule: { kind: 'weekly', weekdays: [1], hour: 19, minute: 0 } },
  ];
}

/** Whether two schedules mean the same thing (used to show which preset is active). */
export function sameSchedule(a: Schedule | null, b: Schedule | null): boolean {
  if (!a || !b) return a === b;
  if (a.kind !== b.kind) return false;
  switch (a.kind) {
    case 'once':
      return a.at === (b as typeof a).at;
    case 'hourly':
      return a.every === (b as typeof a).every;
    case 'daily':
      return a.hour === (b as typeof a).hour && a.minute === (b as typeof a).minute;
    case 'weekly': {
      const other = b as typeof a;
      return a.hour === other.hour && a.minute === other.minute && normalizeWeekdays(a.weekdays).join() === normalizeWeekdays(other.weekdays).join();
    }
    case 'monthly': {
      const other = b as typeof a;
      return a.day === other.day && a.hour === other.hour && a.minute === other.minute;
    }
  }
}

/** A sensible starting point when the user picks a kind in the editor. */
export function defaultSchedule(kind: Schedule['kind'], now: number): Schedule {
  const base = new Date(now);
  switch (kind) {
    case 'once': {
      // the next full hour, at least 30 minutes away
      const at = new Date(now + 30 * 60_000);
      at.setMinutes(0, 0, 0);
      at.setHours(at.getHours() + 1);
      return { kind, at: at.getTime() };
    }
    case 'hourly':
      return { kind, every: 2 };
    case 'daily':
      return { kind, hour: 9, minute: 0 };
    case 'weekly':
      return { kind, weekdays: [base.getDay() + 1], hour: 9, minute: 0 };
    case 'monthly':
      return { kind, day: Math.min(base.getDate(), MAX_MONTH_DAY), hour: 9, minute: 0 };
  }
}

/** Carry the chosen time across when the user switches kind, so they don't re-enter it. */
export function convertSchedule(from: Schedule | null, kind: Schedule['kind'], now: number): Schedule {
  if (from?.kind === kind) return from;
  const next = defaultSchedule(kind, now);
  if (!from) return next;

  let hour: number | null = null;
  let minute: number | null = null;
  if (from.kind === 'once') {
    const d = new Date(from.at);
    hour = d.getHours();
    minute = d.getMinutes();
  } else if (from.kind !== 'hourly') {
    hour = from.hour;
    minute = from.minute;
  }
  if (hour === null || minute === null) return next;

  if (next.kind === 'once') {
    const at = new Date(now);
    at.setHours(hour, minute, 0, 0);
    if (at.getTime() <= now) at.setDate(at.getDate() + 1);
    return { kind: 'once', at: at.getTime() };
  }
  if (next.kind === 'hourly') return next;
  return { ...next, hour, minute };
}
