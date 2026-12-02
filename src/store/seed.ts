import type { Language, Nudge, Place, Task } from '../types';

/**
 * Sample content for the web preview, so it opens in a working state.
 * The installed app starts empty.
 */

const TEXT = {
  en: {
    market: 'Greengrocer',
    mall: 'Mall',
    home: 'Home',
    sample: 'Sample place',
    vitamins: 'Take vitamins',
    groceries: 'Tomatoes, lemons, parsley',
    water: 'Stand up and drink water',
    dentist: 'Call the dentist',
    parcel: 'Pick up the parcel',
    plants: 'Water the plants',
    rent: 'Pay the rent',
    soap: 'Dish soap',
    vitaminsBuy: 'Buy vitamins',
    cash: 'Withdraw cash for the rent',
    passport: 'Renew passport',
    gym: 'Renew gym membership',
    tickets: 'Book train tickets',
    evening: 'Evening check-in',
    week: 'Plan the week',
    lunch: 'Lunch-break check',
  },
  tr: {
    market: 'Manav',
    mall: 'AVM',
    home: 'Ev',
    sample: 'Örnek yer',
    vitamins: 'Vitamin al',
    groceries: 'Domates, limon, maydanoz',
    water: 'Kalk, su iç',
    dentist: 'Dişçiyi ara',
    parcel: 'Kargoyu teslim al',
    plants: 'Çiçekleri sula',
    rent: 'Kirayı öde',
    soap: 'Bulaşık deterjanı',
    vitaminsBuy: 'Vitamin satın al',
    cash: 'Kira için para çek',
    passport: 'Pasaportu yenile',
    gym: 'Spor salonu üyeliğini yenile',
    tickets: 'Tren bileti al',
    evening: 'Akşam kontrolü',
    week: 'Haftayı planla',
    lunch: 'Öğle arası kontrolü',
  },
} satisfies Record<Language, Record<string, string>>;

export function sampleData(now: number, language: Language): { tasks: Task[]; places: Place[]; nudges: Nudge[] } {
  const text = TEXT[language];
  const minute = 60_000;

  const tomorrowEvening = new Date(now);
  tomorrowEvening.setDate(tomorrowEvening.getDate() + 1);
  tomorrowEvening.setHours(18, 0, 0, 0);

  // Later today when there is still a later; otherwise it lands on tomorrow morning.
  const soon = new Date(now + 150 * minute);
  soon.setMinutes(soon.getMinutes() < 30 ? 0 : 30, 0, 0);
  if (soon.getHours() < 8) soon.setHours(10, 0, 0, 0);

  const place = (id: string, name: string, icon: Place['icon'], tone: Place['tone'], latitude: number, longitude: number, radius: number, age: number): Place => ({
    id,
    name,
    icon,
    tone,
    latitude,
    longitude,
    radius,
    address: text.sample,
    createdAt: now - age * minute,
  });

  const places: Place[] = [
    place('pmarket', text.market, 'cart', 'sage', 40.9903, 29.0291, 150, 9000),
    place('pmall', text.mall, 'bag', 'plum', 40.9998, 29.0336, 250, 8000),
    place('phome', text.home, 'home', 'charcoal', 40.9861, 29.0368, 100, 7000),
  ];

  const task = (id: string, title: string, age: number, extra: Partial<Task> = {}): Task => ({
    id,
    title,
    note: '',
    done: false,
    createdAt: now - age * minute,
    completedAt: null,
    schedule: null,
    placeIds: [],
    kinds: [],
    snoozedUntil: null,
    ...extra,
  });

  const tasks: Task[] = [
    task('t1', text.vitamins, 10, { schedule: { kind: 'daily', hour: 9, minute: 0 } }),
    task('t2', text.groceries, 25, { placeIds: ['pmarket'] }),
    task('t3', text.water, 40, { schedule: { kind: 'hourly', every: 2 } }),
    task('t4', text.dentist, 60, { schedule: { kind: 'once', at: soon.getTime() } }),
    task('t5', text.parcel, 90, { schedule: { kind: 'once', at: tomorrowEvening.getTime() }, placeIds: ['pmall'] }),
    task('t6', text.plants, 200, { schedule: { kind: 'weekly', weekdays: [7], hour: 10, minute: 0 }, placeIds: ['phome'] }),
    task('t7', text.rent, 400, { schedule: { kind: 'monthly', day: 1, hour: 10, minute: 0 } }),
    task('t8', text.soap, 500, { kinds: ['supermarket'] }),
    task('t9', text.vitaminsBuy, 600, { kinds: ['pharmacy'] }),
    task('t13', text.cash, 650, { kinds: ['atm'] }),
    task('t10', text.passport, 700),
    task('t11', text.gym, 1500, { done: true, completedAt: now - 300 * minute }),
    task('t12', text.tickets, 2500, { done: true, completedAt: now - 1200 * minute }),
  ];

  const nudges: Nudge[] = [
    { id: 'n1', label: text.evening, schedule: { kind: 'daily', hour: 21, minute: 0 }, enabled: true, createdAt: now - 5000 * minute },
    { id: 'n2', label: text.week, schedule: { kind: 'weekly', weekdays: [1], hour: 19, minute: 0 }, enabled: true, createdAt: now - 4000 * minute },
    { id: 'n3', label: text.lunch, schedule: { kind: 'weekly', weekdays: [2, 3, 4, 5, 6], hour: 12, minute: 30 }, enabled: false, createdAt: now - 3000 * minute },
  ];

  return { tasks, places, nudges };
}
