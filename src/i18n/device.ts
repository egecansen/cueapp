import { getCalendars, getLocales } from 'expo-localization';

import type { Language, LanguagePreference } from '../types';

/**
 * What the phone itself is set to. Kept apart from the store so the store's own
 * setup (sample data) can ask for the language without a circular import.
 */

/** The first of the phone's languages that Cue speaks; English otherwise. */
export function deviceLanguage(): Language {
  try {
    for (const locale of getLocales()) {
      if (locale.languageCode === 'tr') return 'tr';
      if (locale.languageCode === 'en') return 'en';
    }
  } catch {
    // Fall through to English.
  }
  return 'en';
}

export function resolveLanguage(preference: LanguagePreference): Language {
  return preference === 'system' ? deviceLanguage() : preference;
}

/** Whether this phone shows times as 14:30 rather than 2:30 PM. */
export function uses24h(): boolean {
  try {
    const setting = getCalendars()[0]?.uses24hourClock;
    if (typeof setting === 'boolean') return setting;
  } catch {
    // Fall through to what the JS engine reports.
  }
  try {
    const resolved = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions() as Intl.ResolvedDateTimeFormatOptions & {
      hourCycle?: string;
    };
    return resolved.hourCycle ? resolved.hourCycle === 'h23' || resolved.hourCycle === 'h24' : resolved.hour12 === false;
  } catch {
    return true;
  }
}
