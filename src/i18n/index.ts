import { useCalendars, useLocales } from 'expo-localization';
import { useMemo } from 'react';

import type { Fmt } from '../lib/schedule';
import { useStore } from '../store/store';
import type { Language } from '../types';
import { resolveLanguage, uses24h } from './device';
import { en, type Dict } from './en';
import { tr } from './tr';

export type { Dict, NotifyWords, TimeWords } from './en';
export { deviceLanguage, resolveLanguage, uses24h } from './device';

const DICTS: Record<Language, Dict> = { en, tr };

export const LANGUAGE_NAMES: Record<Language, string> = { en: 'English', tr: 'Türkçe' };

export function dictFor(language: Language): Dict {
  return DICTS[language];
}

/** The current language's text, for code that runs outside React (notifications, background tasks, toasts). */
export function getT(): Dict {
  return DICTS[resolveLanguage(useStore.getState().settings.language)];
}

/** The current language's text. Re-renders when the setting or the phone's language changes. */
export function useT(): Dict {
  const preference = useStore((s) => s.settings.language);
  useLocales(); // subscribes to the phone's language, so "Auto" follows a change made in system settings
  return DICTS[resolveLanguage(preference)];
}

/** 12- or 24-hour clock, following the phone. */
export function useClock(): boolean {
  useCalendars();
  return uses24h();
}

/** How to write dates and times right now: the phone's clock style with the current language's words. */
export function useFmt(): Fmt {
  const t = useT();
  const use24h = useClock();
  return useMemo(() => ({ use24h, w: t.time }), [use24h, t]);
}

export function getFmt(): Fmt {
  return { use24h: uses24h(), w: getT().time };
}
