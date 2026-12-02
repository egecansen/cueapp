import { useSyncExternalStore } from 'react';

import type { ThemePreference } from '../types';
import type { Scheme } from './tokens';

/**
 * Web preview: follow the host page's theme. A viewer may pin it with
 * data-theme on <html>; otherwise the browser's colour scheme decides.
 */

const query = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function read(): Scheme {
  const pinned = typeof document !== 'undefined' ? document.documentElement.getAttribute('data-theme') : null;
  if (pinned === 'dark' || pinned === 'light') return pinned;
  return query?.matches ? 'dark' : 'light';
}

function subscribe(onChange: () => void): () => void {
  query?.addEventListener('change', onChange);
  const observer = typeof MutationObserver !== 'undefined' ? new MutationObserver(onChange) : null;
  observer?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => {
    query?.removeEventListener('change', onChange);
    observer?.disconnect();
  };
}

export function useSystemScheme(): Scheme {
  return useSyncExternalStore(subscribe, read, () => 'light');
}

export function applyNativeScheme(_preference: ThemePreference): void {}

/** Keep the page behind the app the same colour as the app. */
export function paintRoot(color: string): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty('--cue-paper', color);
}
