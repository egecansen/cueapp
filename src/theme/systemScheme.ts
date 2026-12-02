import { Appearance, useColorScheme } from 'react-native';

import type { ThemePreference } from '../types';
import type { Scheme } from './tokens';

/** The device's light/dark setting. */
export function useSystemScheme(): Scheme {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}

/**
 * Make native pieces the app does not draw itself (date pickers, keyboards,
 * system sheets) follow the theme chosen in Settings.
 */
export function applyNativeScheme(preference: ThemePreference): void {
  try {
    Appearance.setColorScheme(preference === 'system' ? 'unspecified' : preference);
  } catch {
    // Older platforms without an override keep following the system.
  }
}

export function paintRoot(_color: string): void {}
