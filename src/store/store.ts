import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { deviceLanguage, resolveLanguage } from '../i18n/device';
import { freshTone, TONE_ORDER } from '../theme/tokens';
import { DEFAULT_SETTINGS, type Accent, type ID, type Tone, type Language, type Nudge, type Place, type PlaceKind, type Schedule, type Settings, type Task } from '../types';
import { sampleData } from './seed';
import { storage } from './storage';

export interface NewTask {
  title: string;
  note?: string;
  schedule?: Schedule | null;
  placeIds?: ID[];
  kinds?: PlaceKind[];
}

export interface NewPlace {
  name: string;
  icon: Place['icon'];
  latitude: number;
  longitude: number;
  radius: number;
  address?: string;
  tone?: Tone;
}

export interface NewNudge {
  label: string;
  schedule: Schedule;
}

interface Data {
  tasks: Task[];
  places: Place[];
  nudges: Nudge[];
  settings: Settings;
}

interface Actions {
  addTask: (input: NewTask) => Task;
  updateTask: (id: ID, patch: Partial<Omit<Task, 'id' | 'createdAt'>>) => void;
  setTaskDone: (id: ID, done: boolean) => void;
  snoozeTask: (id: ID, until: number) => void;
  deleteTask: (id: ID) => Task | null;
  restoreTask: (task: Task) => void;
  clearCompleted: () => number;

  addPlace: (input: NewPlace) => Place;
  updatePlace: (id: ID, patch: Partial<Omit<Place, 'id' | 'createdAt'>>) => void;
  /** Removes the place and unlinks it from every task. Returns what is needed to undo. */
  deletePlace: (id: ID) => { place: Place; taskIds: ID[] } | null;
  restorePlace: (place: Place, taskIds: ID[]) => void;

  addNudge: (input: NewNudge) => Nudge;
  updateNudge: (id: ID, patch: Partial<Omit<Nudge, 'id' | 'createdAt'>>) => void;
  deleteNudge: (id: ID) => Nudge | null;
  restoreNudge: (nudge: Nudge) => void;

  updateSettings: (patch: Partial<Settings>) => void;
  eraseAll: () => void;
}

export type Store = Data & Actions;

export const newId = (): ID => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

/** The web preview opens with sample content, written in the viewer's language. */
const SEED_TIME = Date.now();
let seededIn: Language = Platform.OS === 'web' ? deviceLanguage() : 'en';

function initialData(): Data {
  const empty: Data = { tasks: [], places: [], nudges: [], settings: DEFAULT_SETTINGS };
  return Platform.OS === 'web' ? { ...empty, ...sampleData(SEED_TIME, seededIn) } : empty;
}

export const useStore = create<Store>()(
  persist(
    (set, get) => ({
      ...initialData(),

      addTask: (input) => {
        const task: Task = {
          id: newId(),
          title: input.title.trim(),
          note: input.note?.trim() ?? '',
          done: false,
          createdAt: Date.now(),
          completedAt: null,
          schedule: input.schedule ?? null,
          placeIds: input.placeIds ?? [],
          kinds: input.kinds ?? [],
          snoozedUntil: null,
        };
        set((s) => ({ tasks: [task, ...s.tasks] }));
        return task;
      },

      updateTask: (id, patch) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) })),

      setTaskDone: (id, done) =>
        set((s) => ({
          tasks: s.tasks.map((t) =>
            t.id === id ? { ...t, done, completedAt: done ? Date.now() : null, snoozedUntil: done ? null : t.snoozedUntil } : t,
          ),
        })),

      snoozeTask: (id, until) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? { ...t, snoozedUntil: until } : t)) })),

      deleteTask: (id) => {
        const task = get().tasks.find((t) => t.id === id) ?? null;
        if (task) set((s) => ({ tasks: s.tasks.filter((t) => t.id !== id) }));
        return task;
      },

      restoreTask: (task) =>
        set((s) => (s.tasks.some((t) => t.id === task.id) ? s : { tasks: [...s.tasks, task].sort((a, b) => b.createdAt - a.createdAt) })),

      clearCompleted: () => {
        const count = get().tasks.filter((t) => t.done).length;
        if (count > 0) set((s) => ({ tasks: s.tasks.filter((t) => !t.done) }));
        return count;
      },

      addPlace: (input) => {
        const place: Place = {
          id: newId(),
          name: input.name.trim(),
          icon: input.icon,
          latitude: input.latitude,
          longitude: input.longitude,
          radius: input.radius,
          address: input.address?.trim() ?? '',
          tone: input.tone ?? freshTone(get().places),
          createdAt: Date.now(),
        };
        set((s) => ({ places: [...s.places, place] }));
        return place;
      },

      updatePlace: (id, patch) => set((s) => ({ places: s.places.map((p) => (p.id === id ? { ...p, ...patch } : p)) })),

      deletePlace: (id) => {
        const place = get().places.find((p) => p.id === id);
        if (!place) return null;
        const taskIds = get()
          .tasks.filter((t) => t.placeIds.includes(id))
          .map((t) => t.id);
        set((s) => ({
          places: s.places.filter((p) => p.id !== id),
          tasks: s.tasks.map((t) => (t.placeIds.includes(id) ? { ...t, placeIds: t.placeIds.filter((p) => p !== id) } : t)),
        }));
        return { place, taskIds };
      },

      restorePlace: (place, taskIds) =>
        set((s) =>
          s.places.some((p) => p.id === place.id)
            ? s
            : {
                places: [...s.places, place].sort((a, b) => a.createdAt - b.createdAt),
                tasks: s.tasks.map((t) =>
                  taskIds.includes(t.id) && !t.placeIds.includes(place.id) ? { ...t, placeIds: [...t.placeIds, place.id] } : t,
                ),
              },
        ),

      addNudge: (input) => {
        const nudge: Nudge = { id: newId(), label: input.label.trim(), schedule: input.schedule, enabled: true, createdAt: Date.now() };
        set((s) => ({ nudges: [...s.nudges, nudge] }));
        return nudge;
      },

      updateNudge: (id, patch) => set((s) => ({ nudges: s.nudges.map((n) => (n.id === id ? { ...n, ...patch } : n)) })),

      deleteNudge: (id) => {
        const nudge = get().nudges.find((n) => n.id === id) ?? null;
        if (nudge) set((s) => ({ nudges: s.nudges.filter((n) => n.id !== id) }));
        return nudge;
      },

      restoreNudge: (nudge) =>
        set((s) => (s.nudges.some((n) => n.id === nudge.id) ? s : { nudges: [...s.nudges, nudge].sort((a, b) => a.createdAt - b.createdAt) })),

      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),

      // How the app looks and speaks is the user's, not data: it survives an erase.
      eraseAll: () =>
        set((s) => ({
          tasks: [],
          places: [],
          nudges: [],
          settings: { ...DEFAULT_SETTINGS, theme: s.settings.theme, accent: s.settings.accent, language: s.settings.language },
        })),
    }),
    {
      name: 'cue.store',
      version: 4,
      storage: createJSONStorage(() => storage),
      // 1 -> 2: tasks gained `kinds`. 2 -> 3: the accent colours were replaced. 3 -> 4: places gained a colour.
      migrate: (persisted) => {
        const data = (persisted ?? {}) as Partial<Data>;
        const old: Record<string, Accent> = { blue: 'indigo', green: 'forest', coral: 'terracotta', violet: 'plum', graphite: 'terracotta' };
        const accent = data.settings?.accent as string | undefined;
        return {
          ...data,
          tasks: (data.tasks ?? []).map((task) => ({ ...task, kinds: task.kinds ?? [] })),
          // Given in turn, so places saved side by side get different colours.
          places: (data.places ?? []).map((place, index) => ({ ...place, tone: place.tone ?? TONE_ORDER[index % TONE_ORDER.length] })),
          ...(data.settings ? { settings: { ...data.settings, accent: (accent && old[accent]) || data.settings.accent } } : null),
        } as Data;
      },
      partialize: ({ tasks, places, nudges, settings }) => ({ tasks, places, nudges, settings }),
      // Settings gained over time fall back to their defaults.
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<Data>;
        return { ...current, ...saved, settings: { ...DEFAULT_SETTINGS, ...saved.settings } };
      },
    },
  ),
);

/** Resolves once saved data has been loaded. Background tasks must wait for this before reading. */
export function whenHydrated(): Promise<void> {
  if (useStore.persist.hasHydrated()) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = useStore.persist.onFinishHydration(() => {
      stop();
      resolve();
    });
  });
}


if (Platform.OS === 'web') {
  // Preview only: while the sample content is untouched, switching language rewrites it in that language.
  useStore.subscribe((state, previous) => {
    if (state.settings.language === previous.settings.language) return;
    const language = resolveLanguage(state.settings.language);
    if (language === seededIn) return;
    const sample = sampleData(SEED_TIME, seededIn);
    const untouched = JSON.stringify([state.tasks, state.places, state.nudges]) === JSON.stringify([sample.tasks, sample.places, sample.nudges]);
    if (!untouched) return;
    seededIn = language;
    useStore.setState(sampleData(SEED_TIME, language));
  });
}
