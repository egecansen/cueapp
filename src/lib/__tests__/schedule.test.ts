import {
  clockLabel,
  convertSchedule,
  dayDiff,
  describeSchedule,
  expandSchedule,
  formatDateLong,
  formatDay,
  formatSoon,
  formatTime,
  hourlyTimes,
  isExpired,
  nextOccurrence,
  nextTriggerTime,
  normalizeWeekdays,
  nudgePresets,
  repeatLabel,
  sameSchedule,
  taskPresets,
  type Fmt,
} from '../schedule';
import { en } from '../../i18n/en';
import { tr } from '../../i18n/tr';
import type { Schedule } from '../../types';

const EN: Fmt = { use24h: true, w: en.time };
const EN12: Fmt = { use24h: false, w: en.time };
const TR: Fmt = { use24h: true, w: tr.time };
const TR12: Fmt = { use24h: false, w: tr.time };

const HOURS = { activeStart: 8 * 60, activeEnd: 22 * 60 };
/** Tuesday 1 December 2026, 22:12 local time. */
const NOW = new Date(2026, 11, 1, 22, 12, 0).getTime();
const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min, 0, 0).getTime();
const clock = (times: { hour: number; minute: number }[]) => times.map((t) => formatTime(t.hour, t.minute, EN));

describe('hourlyTimes', () => {
  it('anchors to the start of the active window and includes its end', () => {
    expect(clock(hourlyTimes(2, HOURS))).toEqual(['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00']);
    expect(clock(hourlyTimes(3, HOURS))).toEqual(['08:00', '11:00', '14:00', '17:00', '20:00']);
    expect(clock(hourlyTimes(12, HOURS))).toEqual(['08:00', '20:00']);
  });

  it('never fires outside the window', () => {
    for (const every of [1, 2, 3, 4, 6, 8, 12]) {
      for (const { hour, minute } of hourlyTimes(every, HOURS)) {
        const m = hour * 60 + minute;
        expect(m).toBeGreaterThanOrEqual(HOURS.activeStart);
        expect(m).toBeLessThanOrEqual(HOURS.activeEnd);
      }
    }
  });

  it('supports a window that crosses midnight', () => {
    const night = { activeStart: 22 * 60, activeEnd: 6 * 60 };
    expect(clock(hourlyTimes(2, night))).toEqual(['22:00', '00:00', '02:00', '04:00', '06:00']);
  });

  it('keeps half-hour starts', () => {
    expect(clock(hourlyTimes(4, { activeStart: 7 * 60 + 30, activeEnd: 20 * 60 }))).toEqual(['07:30', '11:30', '15:30', '19:30']);
  });

  it('still fires once when the window has no length', () => {
    expect(clock(hourlyTimes(1, { activeStart: 9 * 60, activeEnd: 9 * 60 }))).toEqual(['09:00']);
  });
});

describe('expandSchedule', () => {
  it('turns a future one-off into a single dated trigger and a past one into nothing', () => {
    const future = at(2026, 12, 2, 18, 0);
    expect(expandSchedule({ kind: 'once', at: future }, HOURS, NOW)).toEqual([{ slot: `o${future / 1000}`, type: 'date', date: future }]);
    expect(expandSchedule({ kind: 'once', at: NOW - 1 }, HOURS, NOW)).toEqual([]);
  });

  it('gives every trigger of a schedule a distinct, stable slot', () => {
    const specs = expandSchedule({ kind: 'hourly', every: 1 }, HOURS, NOW);
    expect(specs).toHaveLength(15);
    expect(new Set(specs.map((s) => s.slot)).size).toBe(15);
    expect(specs[0]).toEqual({ slot: 'h0800', type: 'daily', hour: 8, minute: 0 });
  });

  it('makes one weekly trigger per chosen day, Monday first, ignoring junk', () => {
    const specs = expandSchedule({ kind: 'weekly', weekdays: [1, 6, 2, 2, 9], hour: 18, minute: 30 }, HOURS, NOW);
    expect(specs.map((s) => s.slot)).toEqual(['w21830', 'w61830', 'w11830']);
    expect(normalizeWeekdays([7, 1, 2])).toEqual([2, 7, 1]);
  });

  it('maps daily and monthly one to one', () => {
    expect(expandSchedule({ kind: 'daily', hour: 9, minute: 5 }, HOURS, NOW)).toEqual([{ slot: 'd0905', type: 'daily', hour: 9, minute: 5 }]);
    expect(expandSchedule({ kind: 'monthly', day: 1, hour: 10, minute: 0 }, HOURS, NOW)).toEqual([
      { slot: 'm011000', type: 'monthly', day: 1, hour: 10, minute: 0 },
    ]);
  });
});

describe('nextTriggerTime', () => {
  it('daily: later today if still ahead, otherwise tomorrow', () => {
    expect(nextTriggerTime({ slot: '', type: 'daily', hour: 23, minute: 0 }, NOW)).toBe(at(2026, 12, 1, 23, 0));
    expect(nextTriggerTime({ slot: '', type: 'daily', hour: 9, minute: 0 }, NOW)).toBe(at(2026, 12, 2, 9, 0));
    // exactly now counts as passed
    expect(nextTriggerTime({ slot: '', type: 'daily', hour: 22, minute: 12 }, NOW)).toBe(at(2026, 12, 2, 22, 12));
  });

  it('weekly: finds the next matching weekday', () => {
    // 1 Dec 2026 is a Tuesday (weekday 3)
    expect(nextTriggerTime({ slot: '', type: 'weekly', weekday: 3, hour: 23, minute: 0 }, NOW)).toBe(at(2026, 12, 1, 23, 0));
    expect(nextTriggerTime({ slot: '', type: 'weekly', weekday: 3, hour: 9, minute: 0 }, NOW)).toBe(at(2026, 12, 8, 9, 0));
    expect(nextTriggerTime({ slot: '', type: 'weekly', weekday: 7, hour: 10, minute: 0 }, NOW)).toBe(at(2026, 12, 5, 10, 0));
    expect(nextTriggerTime({ slot: '', type: 'weekly', weekday: 2, hour: 10, minute: 0 }, NOW)).toBe(at(2026, 12, 7, 10, 0));
  });

  it('monthly: rolls into the next month and across the year end', () => {
    expect(nextTriggerTime({ slot: '', type: 'monthly', day: 15, hour: 10, minute: 0 }, NOW)).toBe(at(2026, 12, 15, 10, 0));
    expect(nextTriggerTime({ slot: '', type: 'monthly', day: 1, hour: 10, minute: 0 }, NOW)).toBe(at(2027, 1, 1, 10, 0));
  });

  it('date: null once it has passed', () => {
    expect(nextTriggerTime({ slot: '', type: 'date', date: NOW + 1000 }, NOW)).toBe(NOW + 1000);
    expect(nextTriggerTime({ slot: '', type: 'date', date: NOW }, NOW)).toBeNull();
  });
});

describe('nextOccurrence', () => {
  it('picks the soonest trigger of an hourly schedule', () => {
    expect(nextOccurrence({ kind: 'hourly', every: 2 }, HOURS, NOW)).toBe(at(2026, 12, 2, 8, 0));
    expect(nextOccurrence({ kind: 'hourly', every: 2 }, HOURS, at(2026, 12, 1, 9, 30))).toBe(at(2026, 12, 1, 10, 0));
  });

  it('is null for an expired one-off', () => {
    expect(nextOccurrence({ kind: 'once', at: NOW - 60_000 }, HOURS, NOW)).toBeNull();
    expect(isExpired({ kind: 'once', at: NOW - 60_000 }, NOW)).toBe(true);
    expect(isExpired({ kind: 'daily', hour: 9, minute: 0 }, NOW)).toBe(false);
    expect(isExpired(null, NOW)).toBe(false);
  });
});

describe('labels in English', () => {
  it('describes each kind', () => {
    expect(describeSchedule({ kind: 'once', at: at(2026, 12, 2, 18, 0) }, EN, NOW)).toBe('Tomorrow 18:00');
    expect(describeSchedule({ kind: 'hourly', every: 1 }, EN, NOW)).toBe('Every hour');
    expect(describeSchedule({ kind: 'hourly', every: 3 }, EN, NOW)).toBe('Every 3 hours');
    expect(describeSchedule({ kind: 'daily', hour: 9, minute: 0 }, EN, NOW)).toBe('Every day 09:00');
    expect(describeSchedule({ kind: 'weekly', weekdays: [2, 3, 4, 5, 6], hour: 12, minute: 30 }, EN, NOW)).toBe('Weekdays 12:30');
    expect(describeSchedule({ kind: 'weekly', weekdays: [1, 7], hour: 10, minute: 0 }, EN, NOW)).toBe('Weekends 10:00');
    expect(describeSchedule({ kind: 'weekly', weekdays: [4, 2], hour: 18, minute: 0 }, EN, NOW)).toBe('Mon, Wed 18:00');
    expect(describeSchedule({ kind: 'weekly', weekdays: [1, 2, 3, 4, 5, 6, 7], hour: 7, minute: 0 }, EN, NOW)).toBe('Every day 07:00');
    expect(describeSchedule({ kind: 'monthly', day: 1, hour: 10, minute: 0 }, EN, NOW)).toBe('Monthly on the 1st, 10:00');
    expect(describeSchedule({ kind: 'monthly', day: 22, hour: 10, minute: 0 }, EN, NOW)).toBe('Monthly on the 22nd, 10:00');
    expect(describeSchedule({ kind: 'monthly', day: 13, hour: 10, minute: 0 }, EN, NOW)).toBe('Monthly on the 13th, 10:00');
  });

  it('formats 12-hour times', () => {
    expect(formatTime(0, 5, EN12)).toBe('12:05 AM');
    expect(formatTime(12, 0, EN12)).toBe('12:00 PM');
    expect(formatTime(21, 30, EN12)).toBe('9:30 PM');
  });

  it('names days relative to today', () => {
    expect(formatDay(NOW, NOW, EN)).toBe('Today');
    expect(formatDay(at(2026, 12, 2, 0, 1), NOW, EN)).toBe('Tomorrow');
    expect(formatDay(at(2026, 11, 30, 23, 59), NOW, EN)).toBe('Yesterday');
    expect(formatDay(at(2026, 12, 5, 10), NOW, EN)).toBe('Sat');
    expect(formatDay(at(2026, 12, 20, 10), NOW, EN)).toBe('Sun 20 Dec');
    expect(formatDay(at(2027, 1, 4, 10), NOW, EN)).toBe('Mon 4 Jan 2027');
    expect(formatDay(at(2026, 12, 2, 9), NOW, EN, true)).toBe('tomorrow');
    expect(formatDay(at(2026, 12, 5, 10), NOW, EN, true)).toBe('Sat');
    expect(dayDiff(at(2026, 12, 2, 0, 1), NOW)).toBe(1);
    expect(formatDateLong(NOW, EN)).toBe('Tuesday 1 December');
  });

  it('shows a time for today and a day for later', () => {
    expect(formatSoon(at(2026, 12, 1, 23, 30), NOW, EN)).toBe('23:30');
    expect(formatSoon(at(2026, 12, 2, 9, 0), NOW, EN)).toBe('Tomorrow');
    expect(formatSoon(at(2026, 12, 4, 9, 0), NOW, EN)).toBe('Fri');
    expect(formatSoon(at(2027, 1, 1, 10, 0), NOW, EN)).toBe('1 Jan');
    expect(formatSoon(at(2027, 1, 1, 10, 0), NOW, TR)).toBe('1 Oca');
  });

  it('labels a nudge row', () => {
    expect(clockLabel({ kind: 'daily', hour: 21, minute: 30 }, EN)).toBe('21:30');
    expect(clockLabel({ kind: 'hourly', every: 2 }, EN)).toBe('2 h');
    expect(repeatLabel({ kind: 'hourly', every: 2 }, EN, NOW)).toBe('Every 2 hours');
    expect(repeatLabel({ kind: 'weekly', weekdays: [1], hour: 18, minute: 0 }, EN, NOW)).toBe('Sundays');
    expect(repeatLabel({ kind: 'weekly', weekdays: [2, 3, 4, 5, 6], hour: 18, minute: 0 }, EN, NOW)).toBe('Weekdays');
    expect(repeatLabel({ kind: 'once', at: at(2026, 12, 2, 9) }, EN, NOW)).toBe('Once, tomorrow');
    expect(repeatLabel({ kind: 'monthly', day: 3, hour: 9, minute: 0 }, EN, NOW)).toBe('Monthly on the 3rd');
  });
});

describe('labels in Turkish', () => {
  it('describes each kind', () => {
    expect(describeSchedule({ kind: 'once', at: at(2026, 12, 2, 18, 0) }, TR, NOW)).toBe('Yarın 18:00');
    expect(describeSchedule({ kind: 'hourly', every: 1 }, TR, NOW)).toBe('Saatte bir');
    expect(describeSchedule({ kind: 'hourly', every: 3 }, TR, NOW)).toBe('3 saatte bir');
    expect(describeSchedule({ kind: 'daily', hour: 9, minute: 0 }, TR, NOW)).toBe('Her gün 09:00');
    expect(describeSchedule({ kind: 'weekly', weekdays: [2, 3, 4, 5, 6], hour: 12, minute: 30 }, TR, NOW)).toBe('Hafta içi 12:30');
    expect(describeSchedule({ kind: 'weekly', weekdays: [1, 7], hour: 10, minute: 0 }, TR, NOW)).toBe('Hafta sonu 10:00');
    expect(describeSchedule({ kind: 'weekly', weekdays: [4, 2], hour: 18, minute: 0 }, TR, NOW)).toBe('Pzt, Çar 18:00');
    expect(describeSchedule({ kind: 'monthly', day: 1, hour: 10, minute: 0 }, TR, NOW)).toBe('Her ayın 1. günü 10:00');
  });

  it('names days and dates', () => {
    expect(formatDay(NOW, NOW, TR)).toBe('Bugün');
    expect(formatDay(at(2026, 12, 2, 0, 1), NOW, TR)).toBe('Yarın');
    expect(formatDay(at(2026, 11, 30, 23, 59), NOW, TR)).toBe('Dün');
    expect(formatDay(at(2026, 12, 5, 10), NOW, TR)).toBe('Cmt');
    expect(formatDay(at(2026, 12, 20, 10), NOW, TR)).toBe('20 Ara Paz');
    expect(formatDay(at(2027, 1, 4, 10), NOW, TR)).toBe('4 Oca 2027 Pzt');
    expect(formatDateLong(NOW, TR)).toBe('1 Aralık Salı');
  });

  it('puts the half of the day before a 12-hour time', () => {
    expect(formatTime(21, 30, TR12)).toBe('ÖS 9:30');
    expect(formatTime(0, 5, TR12)).toBe('ÖÖ 12:05');
  });

  it('labels a nudge row', () => {
    expect(clockLabel({ kind: 'hourly', every: 2 }, TR)).toBe('2 sa');
    expect(repeatLabel({ kind: 'weekly', weekdays: [1], hour: 18, minute: 0 }, TR, NOW)).toBe('Her Pazar');
    expect(repeatLabel({ kind: 'once', at: at(2026, 12, 2, 9) }, TR, NOW)).toBe('Bir kez, yarın');
    expect(repeatLabel({ kind: 'monthly', day: 3, hour: 9, minute: 0 }, TR, NOW)).toBe('Her ayın 3. günü');
  });

  it('has a name for every weekday and month', () => {
    for (const words of [en.time, tr.time]) {
      expect(words.weekdayShort).toHaveLength(7);
      expect(words.weekdayLong).toHaveLength(7);
      expect(words.weekdayTiny).toHaveLength(7);
      expect(words.monthShort).toHaveLength(12);
      expect(words.monthLong).toHaveLength(12);
    }
  });
});

describe('presets', () => {
  /** Tuesday 1 December 2026, 10:12 local time. */
  const MORNING = at(2026, 12, 1, 10, 12);

  it('offers one-tap reminders for a task', () => {
    const presets = taskPresets(MORNING);
    expect(presets.map((p) => p.id)).toEqual(['inOneHour', 'thisEvening', 'tomorrowMorning', 'everyHour', 'everyDay', 'everyWeek']);
    const byId = Object.fromEntries(presets.map((p) => [p.id, p.schedule]));
    // 11:12 rounds up to a time someone would pick.
    expect(byId.inOneHour).toEqual({ kind: 'once', at: at(2026, 12, 1, 11, 15) });
    expect(byId.thisEvening).toEqual({ kind: 'once', at: at(2026, 12, 1, 19, 0) });
    expect(byId.tomorrowMorning).toEqual({ kind: 'once', at: at(2026, 12, 2, 9, 0) });
    expect(byId.everyHour).toEqual({ kind: 'hourly', every: 1 });
    expect(byId.everyDay).toEqual({ kind: 'daily', hour: 9, minute: 0 });
    // 1 December 2026 is a Tuesday: weekday 3 where Sunday is 1.
    expect(byId.everyWeek).toEqual({ kind: 'weekly', weekdays: [3], hour: 9, minute: 0 });
  });

  it('leaves out "this evening" once the evening is here', () => {
    expect(taskPresets(at(2026, 12, 1, 18, 30)).map((p) => p.id)).not.toContain('thisEvening');
    expect(taskPresets(NOW).map((p) => p.id)).not.toContain('thisEvening');
  });

  it('rolls "in one hour" over midnight', () => {
    const late = at(2026, 12, 1, 23, 58);
    expect(taskPresets(late)[0].schedule).toEqual({ kind: 'once', at: at(2026, 12, 2, 1, 0) });
  });

  it('only ever offers reminders that are still ahead', () => {
    for (const now of [MORNING, NOW, at(2026, 12, 31, 23, 59)]) {
      for (const { schedule } of [...taskPresets(now), ...nudgePresets()]) {
        expect(nextOccurrence(schedule, HOURS, now)).not.toBeNull();
      }
    }
  });

  it('recognises the same schedule written differently', () => {
    expect(sameSchedule({ kind: 'weekly', weekdays: [4, 2], hour: 9, minute: 0 }, { kind: 'weekly', weekdays: [2, 4], hour: 9, minute: 0 })).toBe(true);
    expect(sameSchedule({ kind: 'daily', hour: 9, minute: 0 }, { kind: 'daily', hour: 9, minute: 30 })).toBe(false);
    expect(sameSchedule({ kind: 'daily', hour: 9, minute: 0 }, { kind: 'weekly', weekdays: [2], hour: 9, minute: 0 })).toBe(false);
    expect(sameSchedule(null, null)).toBe(true);
    expect(sameSchedule(null, { kind: 'hourly', every: 1 })).toBe(false);
  });
});

describe('convertSchedule', () => {
  it('keeps the chosen time when the kind changes', () => {
    const daily: Schedule = { kind: 'daily', hour: 7, minute: 45 };
    expect(convertSchedule(daily, 'weekly', NOW)).toEqual({ kind: 'weekly', weekdays: [3], hour: 7, minute: 45 });
    expect(convertSchedule(daily, 'monthly', NOW)).toEqual({ kind: 'monthly', day: 1, hour: 7, minute: 45 });
    expect(convertSchedule(daily, 'once', NOW)).toEqual({ kind: 'once', at: at(2026, 12, 2, 7, 45) });
    expect(convertSchedule({ kind: 'once', at: at(2026, 12, 9, 16, 20) }, 'daily', NOW)).toEqual({ kind: 'daily', hour: 16, minute: 20 });
  });

  it('returns the same schedule when the kind is unchanged, and a default from nothing', () => {
    const weekly: Schedule = { kind: 'weekly', weekdays: [2, 4], hour: 8, minute: 0 };
    expect(convertSchedule(weekly, 'weekly', NOW)).toBe(weekly);
    expect(convertSchedule(null, 'daily', NOW)).toEqual({ kind: 'daily', hour: 9, minute: 0 });
    expect(convertSchedule({ kind: 'hourly', every: 3 }, 'daily', NOW)).toEqual({ kind: 'daily', hour: 9, minute: 0 });
  });

  it('starts a one-off in the future', () => {
    const once = convertSchedule(null, 'once', NOW);
    expect(once.kind === 'once' && once.at > NOW + 30 * 60_000).toBe(true);
  });
});
