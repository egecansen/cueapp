import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * The current time, refreshed on an interval and whenever the app comes back to
 * the foreground, so labels like "Today 18:00" and "Missed" stay true.
 */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(Date.now());
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [intervalMs]);
  return now;
}
