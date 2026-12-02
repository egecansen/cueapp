import { DEFAULT_SETTINGS, type Nudge, type Place, type Task } from '../../types';
import { en } from '../../i18n/en';
import { tr } from '../../i18n/tr';
import { buildPlaceAlert, buildPlan, CATEGORY, CHANNEL, pickRegions, regionSignature, type PlanOptions } from '../plan';

const NOW = new Date(2026, 11, 1, 22, 12, 0).getTime();
const OPTS: PlanOptions = { now: NOW, limit: 64, fmt: { use24h: true, w: en.time }, words: en.notify };
const OPTS_TR: PlanOptions = { now: NOW, limit: 64, fmt: { use24h: true, w: tr.time }, words: tr.notify };

const task = (id: string, extra: Partial<Task> = {}): Task => ({
  id,
  title: `Task ${id}`,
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

const nudge = (id: string, extra: Partial<Nudge> = {}): Nudge => ({
  id,
  label: 'Evening brain-dump',
  schedule: { kind: 'daily', hour: 21, minute: 30 },
  enabled: true,
  createdAt: NOW,
  ...extra,
});

const place = (id: string, extra: Partial<Place> = {}): Place => ({
  id,
  name: `Place ${id}`,
  icon: 'pin',
  latitude: 41,
  longitude: 29,
  radius: 150,
  address: '',
  createdAt: NOW,
  ...extra,
});

const plan = (tasks: Task[], nudges: Nudge[] = [], limit = 64) => buildPlan({ tasks, nudges, settings: DEFAULT_SETTINGS }, { ...OPTS, limit });

describe('buildPlan', () => {
  it('schedules nothing for tasks without a cue, done tasks or switched-off nudges', () => {
    const result = plan(
      [task('a'), task('b', { done: true, schedule: { kind: 'daily', hour: 9, minute: 0 } })],
      [nudge('n', { enabled: false })],
    );
    expect(result).toEqual({ items: [], wanted: 0, dropped: 0 });
  });

  it('gives a daily task one notification with a stable identifier', () => {
    const [item] = plan([task('a', { schedule: { kind: 'daily', hour: 9, minute: 0 } })]).items;
    expect(item).toMatchObject({
      id: 'cue_t_a_d0900',
      title: 'Task a',
      body: 'Every day 09:00',
      category: CATEGORY.task,
      channel: CHANNEL.reminders,
      trigger: { type: 'daily', hour: 9, minute: 0 },
    });
    expect(item.data).toMatchObject({ kind: 'task', taskId: 'a' });
  });

  it('uses the note as the body when there is one', () => {
    const [item] = plan([task('a', { note: '  2 litres, lactose-free ', schedule: { kind: 'daily', hour: 9, minute: 0 } })]).items;
    expect(item.body).toBe('2 litres, lactose-free');
  });

  it('expands an hourly task across the active hours', () => {
    const result = plan([task('a', { schedule: { kind: 'hourly', every: 2 } })]);
    expect(result.items.map((i) => i.id)).toEqual([
      'cue_t_a_h0800', 'cue_t_a_h1000', 'cue_t_a_h1200', 'cue_t_a_h1400', 'cue_t_a_h1600', 'cue_t_a_h1800', 'cue_t_a_h2000', 'cue_t_a_h2200',
    ]);
  });

  it('adds a snooze as its own one-off, and drops it once passed or once the task is done', () => {
    const until = NOW + 60 * 60_000;
    expect(plan([task('a', { snoozedUntil: until })]).items).toMatchObject([{ id: 'cue_s_a', trigger: { type: 'date', date: until } }]);
    expect(plan([task('a', { snoozedUntil: NOW - 1 })]).items).toEqual([]);
    expect(plan([task('a', { snoozedUntil: until, done: true })]).items).toEqual([]);
  });

  it('schedules an enabled nudge, falling back to a default title', () => {
    const [item] = plan([], [nudge('n', { label: '  ' })]).items;
    expect(item).toMatchObject({ id: 'cue_n_n_d2130', title: 'Anything to add?', category: CATEGORY.nudge, channel: CHANNEL.nudges });
  });

  it('changes the signature when the visible content changes, and only then', () => {
    const sig = (t: Task) => (plan([t]).items[0].data as { sig: string }).sig;
    const base = task('a', { schedule: { kind: 'daily', hour: 9, minute: 0 } });
    expect(sig(base)).toBe(sig({ ...base, createdAt: 1 }));
    expect(sig(base)).not.toBe(sig({ ...base, title: 'Renamed' }));
    expect(sig(base)).not.toBe(sig({ ...base, note: 'now with a note' }));
  });

  it('under the OS limit keeps one-offs and fixed reminders ahead of hourly ones', () => {
    const tasks = [
      task('hourly1', { schedule: { kind: 'hourly', every: 1 } }), // 15 triggers
      task('hourly2', { schedule: { kind: 'hourly', every: 1 } }), // 15 triggers
      task('daily', { schedule: { kind: 'daily', hour: 9, minute: 0 } }),
      task('once', { schedule: { kind: 'once', at: NOW + 3 * 86_400_000 } }),
      task('snoozed', { snoozedUntil: NOW + 5 * 86_400_000 }),
    ];
    const result = plan(tasks, [nudge('n')], 10);
    expect(result.wanted).toBe(34);
    expect(result.dropped).toBe(24);
    expect(result.items).toHaveLength(10);
    const ids = result.items.map((i) => i.id);
    expect(ids.slice(0, 4)).toEqual(['cue_s_snoozed', expect.stringMatching(/^cue_t_once_o/), 'cue_t_daily_d0900', 'cue_n_n_d2130']);
    // the rest are the hourly triggers that fire soonest: tomorrow 08:00, 09:00, 10:00 for both tasks
    expect(ids.slice(4).sort()).toEqual(['cue_t_hourly1_h0800', 'cue_t_hourly1_h0900', 'cue_t_hourly1_h1000', 'cue_t_hourly2_h0800', 'cue_t_hourly2_h0900', 'cue_t_hourly2_h1000']);
  });

  it('never produces two notifications with the same identifier', () => {
    const tasks = [
      task('a', { schedule: { kind: 'hourly', every: 1 }, snoozedUntil: NOW + 1000 }),
      task('b', { schedule: { kind: 'weekly', weekdays: [1, 2, 3, 4, 5, 6, 7], hour: 9, minute: 0 } }),
    ];
    const ids = plan(tasks, [nudge('a'), nudge('b', { schedule: { kind: 'hourly', every: 1 } })]).items.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('buildPlan in another language', () => {
  const daily = task('a', { schedule: { kind: 'daily', hour: 9, minute: 0 } });
  const quiet = nudge('n', { label: '' });
  const options = (base: PlanOptions) => ({ ...base });
  const english = buildPlan({ tasks: [daily], nudges: [quiet], settings: DEFAULT_SETTINGS }, options(OPTS)).items;
  const turkish = buildPlan({ tasks: [daily], nudges: [quiet], settings: DEFAULT_SETTINGS }, options(OPTS_TR)).items;

  it('writes the notification text in that language', () => {
    expect(turkish.map((item) => [item.title, item.body])).toEqual([
      ['Task a', 'Her gün 09:00'],
      ['Eklenecek bir şey var mı?', 'Aklından çıkmadan listene ekle.'],
    ]);
  });

  it('keeps identifiers but changes signatures, so a sync rewrites what is already scheduled', () => {
    expect(turkish.map((item) => item.id)).toEqual(english.map((item) => item.id));
    for (const [index, item] of turkish.entries()) {
      const before = english[index].data;
      expect('sig' in item.data && 'sig' in before && item.data.sig !== before.sig).toBe(true);
    }
  });
});

describe('buildPlaceAlert', () => {
  const market = place('m', { name: 'Market' });

  it('is null when nothing open is waiting there', () => {
    expect(buildPlaceAlert(market, [task('a'), task('b', { placeIds: ['m'], done: true })], en.notify)).toBeNull();
  });

  it('lists what is waiting, capped at four', () => {
    const waiting = ['Milk', 'Eggs', 'Bread', 'Soap', 'Rice', 'Tea'].map((title, i) => task(String(i), { title, placeIds: ['m'] }));
    expect(buildPlaceAlert(market, waiting.slice(0, 2), en.notify)).toMatchObject({ id: 'cue_p_m', title: 'At Market', body: 'Milk, Eggs' });
    expect(buildPlaceAlert(market, waiting, en.notify)?.body).toBe('Milk, Eggs, Bread, Soap +2 more');
  });

  it('speaks Turkish without bending the place name', () => {
    const waiting = ['Süt', 'Yumurta', 'Ekmek', 'Sabun', 'Pirinç'].map((title, i) => task(String(i), { title, placeIds: ['m'] }));
    expect(buildPlaceAlert(market, waiting, tr.notify)).toMatchObject({ title: 'Market yakınındasın', body: 'Süt, Yumurta, Ekmek, Sabun +1 tane daha' });
  });
});

describe('regions', () => {
  it('watches every place while under the limit', () => {
    const places = [place('a'), place('b')];
    expect(pickRegions(places, [], 20)).toBe(places);
  });

  it('over the limit, prefers places with open tasks', () => {
    const places = [place('a', { createdAt: 1 }), place('b', { createdAt: 2 }), place('c', { createdAt: 3 })];
    const tasks = [task('1', { placeIds: ['a'] }), task('2', { placeIds: ['c'], done: true })];
    expect(pickRegions(places, tasks, 2).map((p) => p.id)).toEqual(['a', 'c']);
  });

  it('signs the region set independent of order, sensitive to position and radius', () => {
    const a = place('a');
    const b = place('b', { latitude: 41.01 });
    expect(regionSignature([a, b])).toBe(regionSignature([b, a]));
    expect(regionSignature([a, b])).not.toBe(regionSignature([a, { ...b, radius: 250 }]));
    expect(regionSignature([a, b])).not.toBe(regionSignature([a]));
    // renaming a place does not need the OS to re-register anything
    const renamed: Place = { ...a, name: 'Other', icon: 'cart' };
    expect(regionSignature([a])).toBe(regionSignature([renamed]));
  });
});
