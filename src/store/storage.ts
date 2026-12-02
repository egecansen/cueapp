import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StateStorage } from 'zustand/middleware';

/**
 * AsyncStorage with two additions the background tasks rely on:
 * - failures never throw into the store (the app keeps working from memory);
 * - `flushStorage()` resolves once every pending write has landed, so a headless
 *   task can finish its work before the OS suspends JavaScript again.
 */

const pending = new Set<Promise<unknown>>();

function track<T>(promise: Promise<T>): Promise<T> {
  pending.add(promise);
  const done = () => pending.delete(promise);
  promise.then(done, done);
  return promise;
}

export const storage: StateStorage = {
  getItem: async (name) => {
    try {
      return await AsyncStorage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem: async (name, value) => {
    try {
      await track(AsyncStorage.setItem(name, value));
    } catch {
      // Keep running from memory; the next write gets another chance.
    }
  },
  removeItem: async (name) => {
    try {
      await track(AsyncStorage.removeItem(name));
    } catch {
      // Nothing to do.
    }
  },
};

export async function flushStorage(): Promise<void> {
  while (pending.size > 0) {
    await Promise.allSettled([...pending]);
  }
}

/** Small JSON values kept beside the main store (geofence state, handled notification ids). */
export async function readJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function writeJSON(key: string, value: unknown): Promise<void> {
  try {
    await track(AsyncStorage.setItem(key, JSON.stringify(value)));
  } catch {
    // Best effort.
  }
}
