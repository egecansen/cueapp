import type { StateStorage } from 'zustand/middleware';

/**
 * The web build is a preview: it always opens with the sample data and keeps
 * changes in memory only, so it never depends on browser storage.
 */

const memory = new Map<string, string>();

export const storage: StateStorage = {
  getItem: (name) => memory.get(name) ?? null,
  setItem: (name, value) => {
    memory.set(name, value);
  },
  removeItem: (name) => {
    memory.delete(name);
  },
};

export async function flushStorage(): Promise<void> {}

export async function readJSON<T>(key: string, fallback: T): Promise<T> {
  const raw = memory.get(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function writeJSON(key: string, value: unknown): Promise<void> {
  memory.set(key, JSON.stringify(value));
}
