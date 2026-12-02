import { create } from 'zustand';

import type { PlaceKind } from '../types';

/**
 * Where a tapped notification wants the app to go. It is parked here because the
 * tap can arrive before the navigator exists (cold start) and is picked up by
 * RootNavigator once it is ready.
 */
export type Intent =
  | { type: 'openTask'; taskId: string }
  | { type: 'openPlace'; placeId: string }
  | { type: 'openKind'; placeKind: PlaceKind }
  | { type: 'compose' };

export const useIntent = create<{ intent: Intent | null }>(() => ({ intent: null }));

export const setIntent = (intent: Intent) => useIntent.setState({ intent });
export const clearIntent = () => useIntent.setState({ intent: null });
